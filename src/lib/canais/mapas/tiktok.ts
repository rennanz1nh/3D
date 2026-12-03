/* TikTok Shop Order API 202309 → our order rows (pure). TikTok lists one line item per unit,
   so equal SKUs are grouped back into one item with a quantity. */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PagamentoPedido, PedidoCanal } from "../tipos";
import { arred, clienteDe, dataIso, emailLimpo, endereco, num, paisLimpo, txt } from "./comum";

export type PedidoTikTok = {
  id: string;
  status?: string;
  create_time?: number;
  update_time?: number;
  paid_time?: number;
  buyer_email?: string;
  tracking_number?: string;
  shipping_provider?: string;
  payment?: { currency?: string; sub_total?: string; shipping_fee?: string; tax?: string; total_amount?: string; seller_discount?: string; platform_discount?: string };
  recipient_address?: {
    name?: string;
    phone_number?: string;
    address_line1?: string;
    address_line2?: string;
    postal_code?: string;
    region_code?: string;
    district_info?: { address_level_name?: string; address_name?: string }[];
  };
  line_items?: {
    id?: string;
    product_id?: string;
    product_name?: string;
    sku_id?: string;
    sku_name?: string;
    seller_sku?: string;
    sale_price?: string;
    original_price?: string;
  }[];
};

export function statusTikTok(s: string | undefined): { status: StatusPedido; pagamento: PagamentoPedido } {
  switch (s) {
    case "UNPAID":
      return { status: "novo", pagamento: "pendente" };
    case "CANCELLED":
      return { status: "cancelado", pagamento: "pendente" };
    case "IN_TRANSIT":
    case "AWAITING_COLLECTION":
      return { status: "enviado", pagamento: "pago" };
    case "DELIVERED":
    case "COMPLETED":
      return { status: "entregue", pagamento: "pago" };
    default: // ON_HOLD, AWAITING_SHIPMENT, PARTIALLY_SHIPPING
      return { status: "novo", pagamento: "pago" };
  }
}

export function mapearPedidoTikTok(o: PedidoTikTok): PedidoCanal {
  const { status, pagamento } = statusTikTok(o.status);
  const p = o.payment ?? {};
  const a = o.recipient_address ?? {};
  const nivel = (n: string) => a.district_info?.find((d) => (d.address_level_name ?? "").toLowerCase() === n)?.address_name;
  const pais = paisLimpo(a.region_code);

  const grupos = new Map<string, PedidoCanal["itens"][number]>();
  for (const l of o.line_items ?? []) {
    const chave = l.sku_id ?? l.seller_sku ?? l.id ?? l.product_name ?? "?";
    const atual = grupos.get(chave);
    if (atual) {
      atual.quantity += 1;
      continue;
    }
    grupos.set(chave, {
      name: (txt(l.product_name) ?? "Item TikTok Shop").slice(0, 300),
      sku: txt(l.seller_sku),
      listing_id: txt(l.product_id),
      options: txt(l.sku_name) ? { Variant: txt(l.sku_name)! } : null,
      quantity: 1,
      unit_price: arred(num(l.sale_price)),
    });
  }

  const pedido: PedidoCanal["pedido"] = {
    channel: "TikTok Shop",
    channel_order_id: o.id,
    status,
    payment_status: pagamento,
    customer_name: txt(a.name),
    customer_email: emailLimpo(o.buyer_email),
    customer_phone: txt(a.phone_number),
    shipping_address: endereco({ line1: a.address_line1, line2: a.address_line2, city: nivel("city"), state: nivel("state"), zip: a.postal_code, country: pais ?? undefined }),
    country: pais,
    subtotal: arred(num(p.sub_total)),
    shipping: arred(num(p.shipping_fee)),
    tax: arred(num(p.tax)),
    discount: arred(num(p.seller_discount)),
    fees: 0,
    total: arred(num(p.total_amount)),
    currency: p.currency ?? "USD",
    carrier: txt(o.shipping_provider),
    tracking_number: txt(o.tracking_number),
    placed_at: dataIso(o.create_time),
    shipped_at: status === "enviado" || status === "entregue" ? dataIso(o.update_time ?? o.create_time) : null,
    raw: o,
  };
  return { pedido, itens: [...grupos.values()], cliente: clienteDe(pedido) };
}
