/* Types shared by the sales-channel connectors (Amazon, eBay, Etsy, Walmart, TikTok Shop).
   Client-safe: no secrets, no server imports. */
import type { CanalPedido, StatusPedido } from "@/lib/loja/tipos";

/** Channels that sell and sync orders (the rows of prophecy_3d.channel_connections, minus instagram/stripe). */
export const CANAIS_VENDA = ["amazon", "ebay", "etsy", "walmart", "tiktok"] as const;
export type CanalVenda = (typeof CANAIS_VENDA)[number];

export const ehCanalVenda = (c: string): c is CanalVenda => (CANAIS_VENDA as readonly string[]).includes(c);

export type PagamentoPedido = "pendente" | "pago" | "reembolsado" | "falhou";

export type Endereco = { line1?: string; line2?: string; city?: string; state?: string; zip?: string; country?: string };

/** One marketplace order already translated to our tables (orders / order_items / clients). */
export type PedidoCanal = {
  pedido: {
    channel: CanalPedido;
    channel_order_id: string;
    status: StatusPedido;
    payment_status: PagamentoPedido;
    customer_name: string | null;
    customer_email: string | null;
    customer_phone: string | null;
    shipping_address: Endereco | null;
    country: string | null;
    subtotal: number;
    shipping: number;
    tax: number;
    discount: number;
    fees: number;
    total: number;
    currency: string;
    carrier: string | null;
    tracking_number: string | null;
    placed_at: string;
    shipped_at: string | null;
    raw: unknown;
  };
  itens: {
    name: string;
    sku: string | null;
    /** Listing/product id on the channel, used to find our store product through store_products.channel_ids. */
    listing_id: string | null;
    options: Record<string, string> | null;
    quantity: number;
    unit_price: number;
  }[];
  cliente: {
    name: string;
    email: string | null;
    phone: string | null;
    address_line1: string | null;
    address_line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    country: string | null;
  } | null;
};

/** What sincronizarPedidos() returns (also saved in cron_runs.message). */
export type ResultadoSync =
  | { pulado: "desconectado" | "sem-servico" | "sem-env" | "desligado"; detalhe?: string }
  | { ok: true; vistos: number; novos: number; atualizados: number; ignorados: number }
  | { ok: false; erro: string };
