/* eBay Sell Fulfillment API (getOrders) → our order rows (pure). */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PagamentoPedido, PedidoCanal } from "../tipos";
import { arred, clienteDe, dataIso, emailLimpo, endereco, num, paisLimpo, txt } from "./comum";

type Valor = { value?: string; currency?: string } | undefined;
type EnderecoEbay = { addressLine1?: string; addressLine2?: string; city?: string; stateOrProvince?: string; postalCode?: string; countryCode?: string };

export type PedidoEbay = {
  orderId: string;
  creationDate: string;
  lastModifiedDate?: string;
  orderFulfillmentStatus?: string;
  orderPaymentStatus?: string;
  cancelStatus?: { cancelState?: string };
  pricingSummary?: { priceSubtotal?: Valor; deliveryCost?: Valor; priceDiscount?: Valor; deliveryDiscount?: Valor; tax?: Valor; total?: Valor };
  totalMarketplaceFee?: Valor;
  buyer?: { username?: string; buyerRegistrationAddress?: { fullName?: string; email?: string; primaryPhone?: { phoneNumber?: string } } };
  fulfillmentStartInstructions?: { shippingStep?: { shipTo?: { fullName?: string; email?: string; primaryPhone?: { phoneNumber?: string }; contactAddress?: EnderecoEbay }; shippingCarrierCode?: string } }[];
  lineItems?: {
    lineItemId?: string;
    legacyItemId?: string;
    sku?: string;
    title?: string;
    quantity?: number;
    lineItemCost?: Valor;
    variationAspects?: { name?: string; value?: string }[];
    ebayCollectAndRemitTaxes?: { amount?: Valor }[];
  }[];
};

export function statusEbay(o: PedidoEbay): { status: StatusPedido; pagamento: PagamentoPedido } {
  const pag = o.orderPaymentStatus;
  const pagamento: PagamentoPedido =
    pag === "FULLY_REFUNDED" ? "reembolsado" : pag === "FAILED" ? "falhou" : pag === "PENDING" ? "pendente" : "pago";
  if (o.cancelStatus?.cancelState === "CANCELED") return { status: "cancelado", pagamento };
  if (pagamento === "reembolsado") return { status: "reembolsado", pagamento };
  if (o.orderFulfillmentStatus === "FULFILLED") return { status: "enviado", pagamento };
  return { status: "novo", pagamento };
}

export function mapearPedidoEbay(o: PedidoEbay): PedidoCanal {
  const { status, pagamento } = statusEbay(o);
  const ps = o.pricingSummary ?? {};
  const shipTo = o.fulfillmentStartInstructions?.[0]?.shippingStep?.shipTo;
  const reg = o.buyer?.buyerRegistrationAddress;
  const a = shipTo?.contactAddress ?? {};
  const linhas = o.lineItems ?? [];
  const taxRemit = linhas.reduce((s, l) => s + (l.ebayCollectAndRemitTaxes ?? []).reduce((t, x) => t + num(x.amount?.value), 0), 0);
  const pais = paisLimpo(a.countryCode);
  const pedido: PedidoCanal["pedido"] = {
    channel: "eBay",
    channel_order_id: o.orderId,
    status,
    payment_status: pagamento,
    customer_name: txt(shipTo?.fullName) ?? txt(reg?.fullName) ?? txt(o.buyer?.username),
    customer_email: emailLimpo(shipTo?.email) ?? emailLimpo(reg?.email),
    customer_phone: txt(shipTo?.primaryPhone?.phoneNumber) ?? txt(reg?.primaryPhone?.phoneNumber),
    shipping_address: endereco({ line1: a.addressLine1, line2: a.addressLine2, city: a.city, state: a.stateOrProvince, zip: a.postalCode, country: pais ?? undefined }),
    country: pais,
    subtotal: arred(num(ps.priceSubtotal?.value)),
    shipping: arred(num(ps.deliveryCost?.value)),
    tax: arred(num(ps.tax?.value) || taxRemit),
    discount: arred(Math.abs(num(ps.priceDiscount?.value)) + Math.abs(num(ps.deliveryDiscount?.value))),
    fees: arred(num(o.totalMarketplaceFee?.value)),
    total: arred(num(ps.total?.value)),
    currency: ps.total?.currency ?? "USD",
    carrier: null,
    tracking_number: null,
    placed_at: dataIso(o.creationDate),
    shipped_at: status === "enviado" ? dataIso(o.lastModifiedDate ?? o.creationDate) : null,
    raw: o,
  };
  return {
    pedido,
    itens: linhas.map((l) => {
      const q = Math.max(1, l.quantity ?? 1);
      const opts = Object.fromEntries((l.variationAspects ?? []).filter((v) => v.name && v.value).map((v) => [v.name!, v.value!]));
      return {
        name: (txt(l.title) ?? "Item eBay").slice(0, 300),
        sku: txt(l.sku),
        listing_id: txt(l.legacyItemId),
        options: Object.keys(opts).length ? opts : null,
        quantity: q,
        unit_price: arred(num(l.lineItemCost?.value) / q),
      };
    }),
    cliente: clienteDe(pedido),
  };
}
