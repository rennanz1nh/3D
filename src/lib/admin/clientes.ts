/* Client totals from their orders (Cosmetic "Clientes" page logic). Pure (clientes.test.ts). */
import type { CanalPedido, Cliente, Pedido, StatusPedido } from "@/lib/loja/tipos";
import { contaComoVenda } from "./pedidos";

export type PedidoDoCliente = Pick<Pedido, "id" | "client_id" | "customer_email" | "channel" | "status" | "total" | "placed_at"> & { unidades?: number };

export type TotaisCliente = {
  pedidos: number;
  cancelados: number;
  unidades: number;
  total: number;
  primeira: string | null;
  ultima: string | null;
  /** Channel of the first order: where the client came from. */
  origem: CanalPedido | null;
};

export const totaisVazios = (): TotaisCliente => ({ pedidos: 0, cancelados: 0, unidades: 0, total: 0, primeira: null, ultima: null, origem: null });

/**
 * Totals per client id. Orders are matched by client_id, or by e-mail when the order has no client
 * (orders typed before the client existed). Cancelled/refunded orders don't add to the totals.
 */
export function totaisPorCliente(clientes: Pick<Cliente, "id" | "email">[], pedidos: PedidoDoCliente[]) {
  const porEmail = new Map<string, string>();
  for (const c of clientes) if (c.email) porEmail.set(c.email.trim().toLowerCase(), c.id);
  const out = new Map<string, TotaisCliente>();
  for (const p of pedidos) {
    const id = p.client_id ?? (p.customer_email ? porEmail.get(p.customer_email.trim().toLowerCase()) : undefined);
    if (!id) continue;
    const t = out.get(id) ?? totaisVazios();
    if (!t.primeira || p.placed_at < t.primeira) {
      t.primeira = p.placed_at;
      t.origem = p.channel;
    }
    if (!contaComoVenda(p.status as StatusPedido)) {
      t.cancelados++;
    } else {
      t.pedidos++;
      t.total += Number(p.total) || 0;
      t.unidades += p.unidades ?? 0;
      if (!t.ultima || p.placed_at > t.ultima) t.ultima = p.placed_at;
    }
    out.set(id, t);
  }
  return out;
}

export function enderecoCliente(c: Pick<Cliente, "address_line1" | "address_line2" | "city" | "state" | "zip" | "country">) {
  const l1 = [c.address_line1, c.address_line2].filter(Boolean).join(", ");
  const l2 = [c.city, [c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const pais = c.country && c.country.toUpperCase() !== "US" ? c.country : "";
  return [l1, l2, pais].filter(Boolean).join("\n");
}

/** "@handle" from a typed Instagram ("instagram.com/handle/", "@handle", "handle"). */
export function lerInstagram(s: string) {
  const t = s.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@/, "");
  return t ? `@${t}` : "";
}

/** Digits for a wa.me / tel link ("+1 (305) 555-0100" → "13055550100"; 10 digits get the US +1). */
export function telefoneDigitos(s: string | null | undefined) {
  const d = (s ?? "").replace(/\D/g, "");
  return d.length === 10 ? `1${d}` : d;
}

export const ORIGENS_CLIENTE = ["Site", "Etsy", "eBay", "Amazon", "TikTok Shop", "Instagram", "Feira", "Indicação", "Manual"];
