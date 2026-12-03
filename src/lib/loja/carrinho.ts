/* Store cart math (pure functions, no browser APIs): lines, totals and the shipping rule.
   The browser side (localStorage + events) lives in carrinho-local.ts. */
import { z } from "zod";

export type OpcoesLinha = Record<string, string>;

export type LinhaCarrinho = {
  /** product id + chosen options, so the same product in two colours is two lines. */
  key: string;
  id: string;
  slug: string;
  name: string;
  /** Unit price shown to the customer; the checkout always re-reads it from the database. */
  price: number;
  image: string | null;
  options: OpcoesLinha;
  quantity: number;
  madeToOrder?: boolean;
  productionDays?: number;
};

export type RegraFrete = { flat_shipping: number | null; free_shipping_over: number | null };

export const QTD_MAXIMA = 20;

export const arred = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

const qtdValida = (n: number) => Math.min(QTD_MAXIMA, Math.max(1, Math.floor(Number.isFinite(n) ? n : 1)));

/** Options sorted by name so {Color, Size} and {Size, Color} make the same key. */
export function chaveLinha(id: string, options: OpcoesLinha = {}) {
  const partes = Object.keys(options)
    .sort()
    .filter((k) => options[k])
    .map((k) => `${k}=${options[k]}`);
  return partes.length ? `${id}|${partes.join("|")}` : id;
}

export function adicionarLinha(linhas: LinhaCarrinho[], item: Omit<LinhaCarrinho, "key" | "quantity">, quantidade = 1): LinhaCarrinho[] {
  const key = chaveLinha(item.id, item.options);
  const atual = linhas.find((l) => l.key === key);
  if (atual) return linhas.map((l) => (l.key === key ? { ...l, ...item, key, quantity: qtdValida(l.quantity + quantidade) } : l));
  return [...linhas, { ...item, key, quantity: qtdValida(quantidade) }];
}

export function mudarQuantidade(linhas: LinhaCarrinho[], key: string, quantidade: number): LinhaCarrinho[] {
  if (!Number.isFinite(quantidade) || quantidade <= 0) return removerLinha(linhas, key);
  return linhas.map((l) => (l.key === key ? { ...l, quantity: qtdValida(quantidade) } : l));
}

export const removerLinha = (linhas: LinhaCarrinho[], key: string) => linhas.filter((l) => l.key !== key);

export const subtotalCarrinho = (linhas: LinhaCarrinho[]) => arred(linhas.reduce((s, l) => s + l.price * l.quantity, 0));

export const contarItens = (linhas: LinhaCarrinho[]) => linhas.reduce((s, l) => s + l.quantity, 0);

/** Flat rate, free from `free_shipping_over` (inclusive). Empty cart ships for $0. */
export function calcularFrete(subtotal: number, regra: RegraFrete) {
  if (subtotal <= 0) return 0;
  const gratisAcima = regra.free_shipping_over;
  if (gratisAcima != null && gratisAcima > 0 && subtotal >= gratisAcima) return 0;
  return arred(Math.max(0, regra.flat_shipping ?? 0));
}

/** How much more to spend for free shipping (null when there is no free tier or it is already reached). */
export function faltaParaFreteGratis(subtotal: number, regra: RegraFrete) {
  const gratisAcima = regra.free_shipping_over;
  if (gratisAcima == null || gratisAcima <= 0 || (regra.flat_shipping ?? 0) <= 0) return null;
  const falta = arred(gratisAcima - subtotal);
  return falta > 0 ? falta : null;
}

export function resumoCarrinho(linhas: LinhaCarrinho[], regra: RegraFrete) {
  const subtotal = subtotalCarrinho(linhas);
  const frete = calcularFrete(subtotal, regra);
  return {
    subtotal,
    frete,
    total: arred(subtotal + frete),
    itens: contarItens(linhas),
    falta: faltaParaFreteGratis(subtotal, regra),
    /** The shop has a free-shipping tier worth showing. */
    temFreteGratis: (regra.free_shipping_over ?? 0) > 0 && (regra.flat_shipping ?? 0) > 0,
    /** 0–1 progress towards free shipping, for the drawer bar. */
    progresso: regra.free_shipping_over && regra.free_shipping_over > 0 ? Math.min(1, subtotal / regra.free_shipping_over) : 1,
  };
}

const linhaSchema = z.object({
  id: z.string().min(1).max(64),
  slug: z.string().max(200).catch(""),
  name: z.string().max(300).catch("Item"),
  price: z.number().nonnegative().finite(),
  image: z.string().max(2000).nullable().catch(null),
  options: z.record(z.string(), z.string().max(100)).catch({}),
  quantity: z.number().catch(1),
  madeToOrder: z.boolean().optional().catch(undefined),
  productionDays: z.number().optional().catch(undefined),
});

/** Reads whatever is in storage; drops anything malformed instead of crashing the page. */
export function sanitizarCarrinho(bruto: unknown): LinhaCarrinho[] {
  if (!Array.isArray(bruto)) return [];
  let linhas: LinhaCarrinho[] = [];
  for (const item of bruto.slice(0, 100)) {
    const r = linhaSchema.safeParse(item);
    if (!r.success) continue;
    const { quantity, ...resto } = r.data;
    linhas = adicionarLinha(linhas, resto, quantity);
  }
  return linhas;
}

/** "Color: Red · Size: Large" */
export const textoOpcoes = (o: OpcoesLinha) =>
  Object.entries(o)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
