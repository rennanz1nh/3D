/* Dashboard numbers from orders/order_items (same ideas as the Cosmetic Marketplace Dashboard2). Pure (dashboard.test.ts). */
import type { CanalPedido, ItemPedido, Pedido, ProdutoLoja } from "@/lib/loja/tipos";
import { diaNY, diasEntre, noIntervalo, rotuloCurto, rotuloMes, somarDias, type Intervalo } from "./datas";
import { contaComoVenda } from "./pedidos";

export type ItemDash = Pick<ItemPedido, "product_id" | "name" | "quantity" | "unit_price"> & { options?: ItemPedido["options"] };

export type PedidoDash = Pick<
  Pedido,
  "id" | "order_number" | "channel" | "status" | "payment_status" | "total" | "tax" | "fees" | "shipping" | "discount" | "placed_at" | "customer_name" | "client_id"
> & { itens: ItemDash[] };

export type ProdutoDash = Pick<ProdutoLoja, "id" | "name" | "cost" | "stock" | "made_to_order" | "status" | "images" | "store_visible">;

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export type Resumo = {
  receita: number;
  pedidos: number;
  unidades: number;
  ticket: number;
  /** Product cost (store_products.cost × quantity). */
  custo: number;
  /** Platform fees typed on the orders. */
  taxas: number;
  /** Sales tax collected (belongs to the state, not revenue for profit). */
  impostos: number;
  /** Revenue − sales tax − fees − product cost. */
  lucro: number;
  margem: number;
  cancelados: number;
  /** Items whose product has no cost filled in (profit is optimistic). */
  semCusto: number;
};

/** Totals of the orders that count as sales (cancelled/refunded only counted apart). */
export function resumir(pedidos: PedidoDash[], custos: Map<string, number | null>): Resumo {
  let receita = 0,
    qtd = 0,
    unidades = 0,
    custo = 0,
    taxas = 0,
    impostos = 0,
    cancelados = 0,
    semCusto = 0;
  for (const p of pedidos) {
    if (!contaComoVenda(p.status)) {
      cancelados++;
      continue;
    }
    qtd++;
    receita += n(p.total);
    taxas += n(p.fees);
    impostos += n(p.tax);
    for (const i of p.itens) {
      const q = n(i.quantity);
      unidades += q;
      const c = i.product_id ? custos.get(i.product_id) : null;
      if (c == null) semCusto += q;
      else custo += q * n(c);
    }
  }
  const lucro = receita - impostos - taxas - custo;
  return { receita, pedidos: qtd, unidades, ticket: qtd ? receita / qtd : 0, custo, taxas, impostos, lucro, margem: receita > 0 ? lucro / receita : 0, cancelados, semCusto };
}

/** % change (0.25 = +25%); null when there is nothing to compare with. */
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return (atual - anterior) / Math.abs(anterior);
}

export const filtrarPeriodo = (pedidos: PedidoDash[], i: Intervalo) => pedidos.filter((p) => noIntervalo(diaNY(p.placed_at), i));

export type LinhaCanal = { canal: CanalPedido; receita: number; pedidos: number };

export function porCanal(pedidos: PedidoDash[]): LinhaCanal[] {
  const m = new Map<CanalPedido, LinhaCanal>();
  for (const p of pedidos) {
    if (!contaComoVenda(p.status)) continue;
    const l = m.get(p.channel) ?? { canal: p.channel, receita: 0, pedidos: 0 };
    l.receita += n(p.total);
    l.pedidos++;
    m.set(p.channel, l);
  }
  return [...m.values()].sort((a, b) => b.receita - a.receita || b.pedidos - a.pedidos);
}

export type Ponto = { chave: string; rotulo: string; receita: number; pedidos: number };

/**
 * Revenue/orders per day between `de` and `ate` (every day present, zeros included), or per month when the
 * range is longer than ~3 months. With no range ("tudo") it covers the orders' own span (at least 30 days).
 */
export function serie(pedidos: PedidoDash[], i: Intervalo, hoje: string): { pontos: Ponto[]; porMes: boolean } {
  const vendas = pedidos.filter((p) => contaComoVenda(p.status));
  const dias = vendas.map((p) => diaNY(p.placed_at)).filter(Boolean).sort();
  const ate = i.ate ?? hoje;
  const de = i.de ?? (dias[0] && dias[0] < somarDias(ate, -29) ? dias[0] : somarDias(ate, -29));
  const porMes = diasEntre(de, ate) > 92;
  const pontos: Ponto[] = [];
  if (porMes) {
    let [a, m] = de.split("-").map(Number);
    const [aFim, mFim] = ate.split("-").map(Number);
    while (a < aFim || (a === aFim && m <= mFim)) {
      const chave = `${a}-${String(m).padStart(2, "0")}`;
      pontos.push({ chave, rotulo: rotuloMes(chave), receita: 0, pedidos: 0 });
      m++;
      if (m > 12) {
        m = 1;
        a++;
      }
    }
  } else {
    for (let d = de; d <= ate; d = somarDias(d, 1)) pontos.push({ chave: d, rotulo: rotuloCurto(d), receita: 0, pedidos: 0 });
  }
  const idx = new Map(pontos.map((p) => [p.chave, p]));
  for (const p of vendas) {
    const dia = diaNY(p.placed_at);
    const ponto = idx.get(porMes ? dia.slice(0, 7) : dia);
    if (!ponto) continue;
    ponto.receita += n(p.total);
    ponto.pedidos++;
  }
  return { pontos, porMes };
}

export type TopProduto = { chave: string; product_id: string | null; nome: string; unidades: number; receita: number };

/** Best sellers by revenue (items without product_id grouped by name). */
export function topProdutos(pedidos: PedidoDash[], limite = 5): TopProduto[] {
  const m = new Map<string, TopProduto>();
  for (const p of pedidos) {
    if (!contaComoVenda(p.status)) continue;
    for (const i of p.itens) {
      const chave = i.product_id ?? `nome:${i.name.trim().toLowerCase()}`;
      const t = m.get(chave) ?? { chave, product_id: i.product_id, nome: i.name, unidades: 0, receita: 0 };
      t.unidades += n(i.quantity);
      t.receita += n(i.quantity) * n(i.unit_price);
      m.set(chave, t);
    }
  }
  return [...m.values()].sort((a, b) => b.receita - a.receita || b.unidades - a.unidades).slice(0, limite);
}

/** Orders waiting for the printer (new or printing), oldest first. */
export const paraImprimir = (pedidos: PedidoDash[]) =>
  pedidos.filter((p) => p.status === "novo" || p.status === "imprimindo").sort((a, b) => a.placed_at.localeCompare(b.placed_at));

/** Units to print grouped by product (what goes on the plate). */
export function filaDeImpressao(pedidos: PedidoDash[]) {
  const m = new Map<string, { nome: string; unidades: number; pedidos: number[] }>();
  for (const p of paraImprimir(pedidos)) {
    for (const i of p.itens) {
      const chave = i.product_id ?? i.name;
      const l = m.get(chave) ?? { nome: i.name, unidades: 0, pedidos: [] };
      l.unidades += n(i.quantity);
      if (!l.pedidos.includes(p.order_number)) l.pedidos.push(p.order_number);
      m.set(chave, l);
    }
  }
  return [...m.values()].sort((a, b) => b.unidades - a.unidades);
}

/** Ready-made products (not made to order) with stock at or below `limite`. */
export const estoqueBaixo = (produtos: ProdutoDash[], limite = 3) =>
  produtos.filter((p) => !p.made_to_order && p.status !== "archived" && n(p.stock) <= limite).sort((a, b) => n(a.stock) - n(b.stock));

/** Most recent orders first. */
export const recentes = (pedidos: PedidoDash[], limite = 6) => [...pedidos].sort((a, b) => b.placed_at.localeCompare(a.placed_at)).slice(0, limite);

/** Revenue per weekday (0 = Sunday), New York days. */
export function porDiaDaSemana(pedidos: PedidoDash[]) {
  const out = Array.from({ length: 7 }, () => ({ receita: 0, pedidos: 0 }));
  for (const p of pedidos) {
    if (!contaComoVenda(p.status)) continue;
    const dia = diaNY(p.placed_at);
    if (!dia) continue;
    const [a, m, d] = dia.split("-").map(Number);
    const w = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    out[w].receita += n(p.total);
    out[w].pedidos++;
  }
  return out;
}

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
