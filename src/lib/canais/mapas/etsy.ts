/* Etsy Open API v3 shop receipts → our order rows (pure). Etsy money is {amount, divisor}. */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PagamentoPedido, PedidoCanal } from "../tipos";
import { arred, clienteDe, dataIso, emailLimpo, endereco, paisLimpo, txt } from "./comum";

export type DinheiroEtsy = { amount?: number; divisor?: number; currency_code?: string } | null | undefined;

export type ReciboEtsy = {
  receipt_id: number;
  name?: string;
  first_line?: string;
  second_line?: string | null;
  city?: string;
  state?: string | null;
  zip?: string;
  country_iso?: string;
  buyer_email?: string | null;
  status?: string;
  is_paid?: boolean;
  is_shipped?: boolean;
  created_timestamp?: number;
  create_timestamp?: number;
  updated_timestamp?: number;
  grandtotal?: DinheiroEtsy;
  subtotal?: DinheiroEtsy;
  total_shipping_cost?: DinheiroEtsy;
  total_tax_cost?: DinheiroEtsy;
  total_vat_cost?: DinheiroEtsy;
  discount_amt?: DinheiroEtsy;
  shipments?: { carrier_name?: string; tracking_code?: string; shipment_notification_timestamp?: number }[];
  transactions?: {
    transaction_id?: number;
    listing_id?: number;
    title?: string;
    sku?: string | null;
    quantity?: number;
    price?: DinheiroEtsy;
    variations?: { formatted_name?: string; formatted_value?: string }[];
  }[];
};

export const dinheiroEtsy = (m: DinheiroEtsy) => (m && m.amount != null ? m.amount / (m.divisor || 100) : 0);

export function statusEtsy(r: ReciboEtsy): { status: StatusPedido; pagamento: PagamentoPedido } {
  const s = (r.status ?? "").toLowerCase();
  if (s === "canceled" || s === "cancelled") return { status: "cancelado", pagamento: r.is_paid ? "reembolsado" : "pendente" };
  if (s === "fully refunded") return { status: "reembolsado", pagamento: "reembolsado" };
  const pagamento: PagamentoPedido = r.is_paid || s === "paid" || s === "completed" ? "pago" : "pendente";
  if (r.is_shipped || s === "completed") return { status: "enviado", pagamento };
  return { status: "novo", pagamento };
}

export function mapearReciboEtsy(r: ReciboEtsy): PedidoCanal {
  const { status, pagamento } = statusEtsy(r);
  const envio = r.shipments?.find((s) => s.tracking_code) ?? r.shipments?.[0];
  const pais = paisLimpo(r.country_iso);
  const pedido: PedidoCanal["pedido"] = {
    channel: "Etsy",
    channel_order_id: String(r.receipt_id),
    status,
    payment_status: pagamento,
    customer_name: txt(r.name),
    customer_email: emailLimpo(r.buyer_email),
    customer_phone: null,
    shipping_address: endereco({ line1: r.first_line, line2: r.second_line ?? undefined, city: r.city, state: r.state ?? undefined, zip: r.zip, country: pais ?? undefined }),
    country: pais,
    subtotal: arred(dinheiroEtsy(r.subtotal)),
    shipping: arred(dinheiroEtsy(r.total_shipping_cost)),
    tax: arred(dinheiroEtsy(r.total_tax_cost) + dinheiroEtsy(r.total_vat_cost)),
    discount: arred(dinheiroEtsy(r.discount_amt)),
    fees: 0,
    total: arred(dinheiroEtsy(r.grandtotal)),
    currency: r.grandtotal?.currency_code ?? "USD",
    carrier: txt(envio?.carrier_name),
    tracking_number: txt(envio?.tracking_code),
    placed_at: dataIso(r.created_timestamp ?? r.create_timestamp),
    shipped_at: status === "enviado" && envio?.shipment_notification_timestamp ? dataIso(envio.shipment_notification_timestamp) : null,
    raw: r,
  };
  return {
    pedido,
    itens: (r.transactions ?? []).map((t) => {
      const opts = Object.fromEntries((t.variations ?? []).filter((v) => v.formatted_name && v.formatted_value).map((v) => [v.formatted_name!, v.formatted_value!]));
      return {
        name: (txt(t.title) ?? "Item Etsy").slice(0, 300),
        sku: txt(t.sku),
        listing_id: t.listing_id != null ? String(t.listing_id) : null,
        options: Object.keys(opts).length ? opts : null,
        quantity: Math.max(1, t.quantity ?? 1),
        unit_price: arred(dinheiroEtsy(t.price)),
      };
    }),
    cliente: clienteDe(pedido),
  };
}
