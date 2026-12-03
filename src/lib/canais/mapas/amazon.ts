/* Amazon SP-API Orders v0 → our order rows (pure). Buyer name/e-mail need a Restricted Data Token,
   so Amazon orders usually come without a client: city/state/ZIP/country only. */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PagamentoPedido, PedidoCanal } from "../tipos";
import { arred, clienteDe, dataIso, emailLimpo, endereco, num, paisLimpo, txt } from "./comum";

type Dinheiro = { CurrencyCode?: string; Amount?: string } | undefined;

export type PedidoAmazon = {
  AmazonOrderId: string;
  PurchaseDate: string;
  LastUpdateDate?: string;
  OrderStatus?: string;
  FulfillmentChannel?: string;
  OrderTotal?: Dinheiro;
  MarketplaceId?: string;
  ShippingAddress?: { Name?: string; AddressLine1?: string; AddressLine2?: string; City?: string; StateOrRegion?: string; PostalCode?: string; CountryCode?: string; Phone?: string };
  BuyerInfo?: { BuyerEmail?: string; BuyerName?: string };
};

export type ItemAmazon = {
  ASIN?: string;
  SellerSKU?: string;
  OrderItemId?: string;
  Title?: string;
  QuantityOrdered?: number;
  ItemPrice?: Dinheiro;
  ShippingPrice?: Dinheiro;
  ItemTax?: Dinheiro;
  ShippingTax?: Dinheiro;
  PromotionDiscount?: Dinheiro;
  ShippingDiscount?: Dinheiro;
};

export function statusAmazon(s: string | undefined): { status: StatusPedido; pagamento: PagamentoPedido } {
  switch (s) {
    case "Shipped":
      return { status: "enviado", pagamento: "pago" };
    case "Canceled":
      return { status: "cancelado", pagamento: "pendente" };
    case "Unshipped":
    case "PartiallyShipped":
    case "InvoiceUnconfirmed":
    case "Unfulfillable":
      return { status: "novo", pagamento: "pago" };
    default: // Pending, PendingAvailability: not paid yet
      return { status: "novo", pagamento: "pendente" };
  }
}

const valor = (m: Dinheiro) => num(m?.Amount);

export function mapearPedidoAmazon(o: PedidoAmazon, itens: ItemAmazon[]): PedidoCanal {
  const { status, pagamento } = statusAmazon(o.OrderStatus);
  const subtotal = itens.reduce((s, i) => s + valor(i.ItemPrice), 0);
  const shipping = itens.reduce((s, i) => s + valor(i.ShippingPrice), 0);
  const tax = itens.reduce((s, i) => s + valor(i.ItemTax) + valor(i.ShippingTax), 0);
  const discount = itens.reduce((s, i) => s + valor(i.PromotionDiscount) + valor(i.ShippingDiscount), 0);
  const a = o.ShippingAddress ?? {};
  const pedido: PedidoCanal["pedido"] = {
    channel: "Amazon",
    channel_order_id: o.AmazonOrderId,
    status,
    payment_status: pagamento,
    customer_name: txt(o.BuyerInfo?.BuyerName) ?? txt(a.Name),
    customer_email: emailLimpo(o.BuyerInfo?.BuyerEmail),
    customer_phone: txt(a.Phone),
    shipping_address: endereco({ line1: a.AddressLine1, line2: a.AddressLine2, city: a.City, state: a.StateOrRegion, zip: a.PostalCode, country: paisLimpo(a.CountryCode) ?? undefined }),
    country: paisLimpo(a.CountryCode) ?? (o.MarketplaceId === "ATVPDKIKX0DER" ? "US" : null),
    subtotal: arred(subtotal),
    shipping: arred(shipping),
    tax: arred(tax),
    discount: arred(discount),
    fees: 0,
    total: o.OrderTotal?.Amount != null ? arred(valor(o.OrderTotal)) : arred(subtotal + shipping + tax - discount),
    currency: o.OrderTotal?.CurrencyCode ?? "USD",
    carrier: null,
    tracking_number: null,
    placed_at: dataIso(o.PurchaseDate),
    shipped_at: status === "enviado" ? dataIso(o.LastUpdateDate ?? o.PurchaseDate) : null,
    raw: { order: o, items: itens },
  };
  return {
    pedido,
    itens: itens.map((i) => {
      const q = Math.max(1, i.QuantityOrdered ?? 1);
      return {
        name: (txt(i.Title) ?? i.SellerSKU ?? i.ASIN ?? "Item Amazon").slice(0, 300),
        sku: txt(i.SellerSKU),
        listing_id: txt(i.ASIN),
        options: null,
        quantity: q,
        unit_price: arred(valor(i.ItemPrice) / q),
      };
    }),
    cliente: clienteDe(pedido),
  };
}

/** New orders are imported once paid (Pending orders have no total yet) and not cancelled. */
export const amazonImportavel = (o: PedidoAmazon) => o.OrderStatus !== "Canceled" && o.OrderTotal?.Amount != null;
