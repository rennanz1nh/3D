import "server-only";
/* Saves mapped channel orders in prophecy_3d.orders / order_items / clients (service_role).
   New paid orders are inserted (the DB trigger sends the "Nova venda" push); orders we already have
   only get the changes allowed by mudancasPedido (the studio's own status is kept). */
import type { Db } from "@/lib/db/cliente";
import type { StatusPedido } from "@/lib/loja/tipos";
import { importarNovo, mudancasPedido } from "./regras-sync";
import type { CanalVenda, PedidoCanal } from "./tipos";

type Existente = { id: string; channel_order_id: string; status: StatusPedido; payment_status: string; carrier: string | null; tracking_number: string | null; shipped_at: string | null };
type ProdutoRef = { id: string; sku: string | null; channel_ids: Record<string, string> | null };

const escaparIlike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

async function acharOuCriarCliente(db: Db, c: NonNullable<PedidoCanal["cliente"]>, origem: string): Promise<string | null> {
  if (c.email) {
    const { data } = await db.from("clients").select("id").ilike("email", escaparIlike(c.email)).limit(1).maybeSingle();
    if (data?.id) return data.id as string;
  } else if (c.zip) {
    const { data } = await db.from("clients").select("id").eq("name", c.name).eq("zip", c.zip).limit(1).maybeSingle();
    if (data?.id) return data.id as string;
  } else {
    return null; // name only: not enough to tell buyers apart
  }
  const { data, error } = await db.from("clients").insert({ ...c, source: origem, country: c.country ?? "US" }).select("id").single();
  if (!error) return data.id as string;
  if (error.code === "23505" && c.email) {
    const { data: outro } = await db.from("clients").select("id").ilike("email", escaparIlike(c.email)).limit(1).maybeSingle();
    return (outro?.id as string | undefined) ?? null;
  }
  return null;
}

function produtoDoItem(produtos: ProdutoRef[], canal: CanalVenda, item: PedidoCanal["itens"][number]) {
  if (item.listing_id) {
    const p = produtos.find((x) => x.channel_ids && String(x.channel_ids[canal] ?? "") === item.listing_id);
    if (p) return p.id;
  }
  if (item.sku) {
    const sku = item.sku.toLowerCase();
    const p = produtos.find((x) => x.sku?.toLowerCase() === sku);
    if (p) return p.id;
  }
  return null;
}

export async function gravarPedidos(db: Db, canal: CanalVenda, lista: PedidoCanal[]) {
  const r = { novos: 0, atualizados: 0, ignorados: 0 };
  const unicos = [...new Map(lista.map((p) => [p.pedido.channel_order_id, p])).values()];
  if (!unicos.length) return r;
  const nomeCanal = unicos[0].pedido.channel;

  const existentes = new Map<string, Existente>();
  const ids = unicos.map((p) => p.pedido.channel_order_id);
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from("orders")
      .select("id, channel_order_id, status, payment_status, carrier, tracking_number, shipped_at")
      .eq("channel", nomeCanal)
      .in("channel_order_id", ids.slice(i, i + 100));
    if (error) throw new Error(`orders: ${error.message}`);
    for (const e of (data ?? []) as Existente[]) existentes.set(e.channel_order_id, e);
  }

  let produtos: ProdutoRef[] | null = null;

  for (const p of unicos) {
    const atual = existentes.get(p.pedido.channel_order_id);
    if (atual) {
      const m = mudancasPedido(atual, p.pedido);
      if (Object.keys(m).length) {
        const { error } = await db.from("orders").update({ ...m, raw: p.pedido.raw, updated_at: new Date().toISOString() }).eq("id", atual.id);
        if (error) throw new Error(`orders (atualizar): ${error.message}`);
        r.atualizados++;
      }
      continue;
    }
    if (!importarNovo(p.pedido)) {
      r.ignorados++;
      continue;
    }
    if (!produtos) {
      const { data } = await db.from("store_products").select("id, sku, channel_ids");
      produtos = (data ?? []) as ProdutoRef[];
    }
    const clientId = p.cliente ? await acharOuCriarCliente(db, p.cliente, nomeCanal) : null;
    const { data: criado, error } = await db.from("orders").insert({ ...p.pedido, client_id: clientId }).select("id").single();
    if (error) {
      if (error.code === "23505") continue; // another run inserted it a moment ago
      throw new Error(`orders (inserir): ${error.message}`);
    }
    if (p.itens.length) {
      const itens = p.itens.map((i) => ({
        order_id: criado.id,
        product_id: produtoDoItem(produtos!, canal, i),
        name: i.name,
        sku: i.sku,
        options: i.options,
        quantity: i.quantity,
        unit_price: i.unit_price,
      }));
      const { error: e2 } = await db.from("order_items").insert(itens);
      if (e2) throw new Error(`order_items: ${e2.message}`);
    }
    r.novos++;
  }
  return r;
}
