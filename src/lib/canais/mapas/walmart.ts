/* Walmart Marketplace Orders API v3 → our order rows (pure). */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PagamentoPedido, PedidoCanal } from "../tipos";
import { arred, clienteDe, dataIso, emailLimpo, endereco, num, paisLimpo, txt } from "./comum";

type Valor = { currency?: string; amount?: number | string } | undefined;

export type PedidoWalmart = {
  purchaseOrderId: string;
  customerOrderId?: string;
  customerEmailId?: string;
  orderDate?: number | string;
  shippingInfo?: {
    phone?: string;
    postalAddress?: { name?: string; address1?: string; address2?: string | null; city?: string; state?: string; postalCode?: string; country?: string };
  };
  orderLines?: {
    orderLine?: {
      lineNumber?: string;
      item?: { productName?: string; sku?: string };
      charges?: { charge?: { chargeType?: string; chargeAmount?: Valor; tax?: { taxAmount?: Valor } | null }[] };
      orderLineQuantity?: { amount?: string | number };
      orderLineStatuses?: {
        orderLineStatus?: { status?: string; trackingInfo?: { shipDateTime?: number; carrierName?: { carrier?: string; otherCarrier?: string | null }; trackingNumber?: string } | null }[];
      };
    }[];
  };
};

/** Order status from the line statuses (Created → Acknowledged → Shipped → Delivered, or Cancelled). */
export function statusWalmart(o: PedidoWalmart): { status: StatusPedido; pagamento: PagamentoPedido } {
  const st = (o.orderLines?.orderLine ?? []).flatMap((l) => (l.orderLineStatuses?.orderLineStatus ?? []).map((s) => s.status ?? ""));
  if (st.length && st.every((s) => s === "Cancelled")) return { status: "cancelado", pagamento: "pendente" };
  if (st.length && st.every((s) => s === "Delivered" || s === "Cancelled")) return { status: "entregue", pagamento: "pago" };
  if (st.length && st.every((s) => s === "Shipped" || s === "Delivered" || s === "Cancelled")) return { status: "enviado", pagamento: "pago" };
  return { status: "novo", pagamento: "pago" };
}

export function mapearPedidoWalmart(o: PedidoWalmart): PedidoCanal {
  const { status, pagamento } = statusWalmart(o);
  const linhas = o.orderLines?.orderLine ?? [];
  let subtotal = 0, shipping = 0, tax = 0, currency = "USD";
  const itens = linhas.map((l) => {
    const q = Math.max(1, Math.round(num(l.orderLineQuantity?.amount)) || 1);
    let produto = 0;
    for (const c of l.charges?.charge ?? []) {
      const v = num(c.chargeAmount?.amount);
      currency = c.chargeAmount?.currency ?? currency;
      if (c.chargeType === "SHIPPING") shipping += v;
      else {
        subtotal += v;
        produto += v;
      }
      tax += num(c.tax?.taxAmount?.amount);
    }
    return {
      name: (txt(l.item?.productName) ?? "Item Walmart").slice(0, 300),
      sku: txt(l.item?.sku),
      listing_id: txt(l.item?.sku),
      options: null,
      quantity: q,
      unit_price: arred(produto / q),
    };
  });
  const rastreio = linhas.flatMap((l) => l.orderLineStatuses?.orderLineStatus ?? []).find((s) => s.trackingInfo?.trackingNumber)?.trackingInfo;
  const a = o.shippingInfo?.postalAddress ?? {};
  const pais = paisLimpo(a.country);
  const pedido: PedidoCanal["pedido"] = {
    channel: "Walmart",
    channel_order_id: o.purchaseOrderId,
    status,
    payment_status: pagamento,
    customer_name: txt(a.name),
    customer_email: emailLimpo(o.customerEmailId),
    customer_phone: txt(o.shippingInfo?.phone),
    shipping_address: endereco({ line1: a.address1, line2: a.address2 ?? undefined, city: a.city, state: a.state, zip: a.postalCode, country: pais ?? undefined }),
    country: pais,
    subtotal: arred(subtotal),
    shipping: arred(shipping),
    tax: arred(tax),
    discount: 0,
    fees: 0,
    total: arred(subtotal + shipping + tax),
    currency,
    carrier: txt(rastreio?.carrierName?.carrier) ?? txt(rastreio?.carrierName?.otherCarrier),
    tracking_number: txt(rastreio?.trackingNumber),
    placed_at: dataIso(o.orderDate),
    shipped_at: rastreio?.shipDateTime ? dataIso(rastreio.shipDateTime) : null,
    raw: o,
  };
  return { pedido, itens, cliente: clienteDe(pedido) };
}
