/* Checkout building blocks (pure): validates what the browser sends and rebuilds every line from
   database rows, so prices, names and options never come from the client. */
import { z } from "zod";
import { precoFinal } from "./tipos";
import { arred, calcularFrete, QTD_MAXIMA, textoOpcoes, type OpcoesLinha, type RegraFrete } from "./carrinho";
import { opcoesValidas, type ProdutoVitrine } from "./vitrine";

export const pedidoCheckoutSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(QTD_MAXIMA),
        options: z.record(z.string().max(100), z.string().max(100)).optional(),
      }),
    )
    .min(1)
    .max(50),
});
export type PedidoCheckout = z.infer<typeof pedidoCheckoutSchema>;

export type ProdutoCheckout = Pick<
  ProdutoVitrine,
  "id" | "slug" | "name" | "price" | "sale_price" | "stock" | "made_to_order" | "production_days" | "sku" | "images" | "options" | "colors"
>;

export type ItemCheckout = {
  produto: ProdutoCheckout;
  quantidade: number;
  opcoes: OpcoesLinha;
  preco: number;
};

export type Montagem = { itens: ItemCheckout[]; subtotal: number; frete: number; total: number; diasProducao: number; problemas: string[] };

/** Keeps only option names/values that exist on the product; fills missing ones with the first value. */
export function opcoesConferidas(produto: Pick<ProdutoCheckout, "options" | "colors">, pedidas: OpcoesLinha = {}): OpcoesLinha {
  const saida: OpcoesLinha = {};
  for (const grupo of opcoesValidas(produto)) {
    const valor = pedidas[grupo.name];
    saida[grupo.name] = valor && grupo.values.includes(valor) ? valor : grupo.values[0];
  }
  return saida;
}

export function montarCheckout(pedido: PedidoCheckout, produtos: ProdutoCheckout[], regra: RegraFrete): Montagem {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  const itens: ItemCheckout[] = [];
  const problemas: string[] = [];
  for (const linha of pedido.lines) {
    const produto = porId.get(linha.id);
    if (!produto) {
      problemas.push("An item in your cart is no longer available and was removed.");
      continue;
    }
    const preco = precoFinal(produto);
    if (!(preco > 0)) {
      problemas.push(`${produto.name} is not for sale yet.`);
      continue;
    }
    let quantidade = linha.quantity;
    if (!produto.made_to_order) {
      if (produto.stock <= 0) {
        problemas.push(`${produto.name} is sold out.`);
        continue;
      }
      if (quantidade > produto.stock) {
        quantidade = produto.stock;
        problemas.push(`Only ${produto.stock} of ${produto.name} left — quantity adjusted.`);
      }
    }
    const opcoes = opcoesConferidas(produto, linha.options);
    const igual = itens.find((i) => i.produto.id === produto.id && textoOpcoes(i.opcoes) === textoOpcoes(opcoes));
    if (igual) igual.quantidade = Math.min(QTD_MAXIMA, igual.quantidade + quantidade);
    else itens.push({ produto, quantidade, opcoes, preco });
  }
  const subtotal = arred(itens.reduce((s, i) => s + i.preco * i.quantidade, 0));
  const frete = calcularFrete(subtotal, regra);
  const diasProducao = itens.reduce((m, i) => Math.max(m, i.produto.made_to_order ? Math.max(1, i.produto.production_days || 3) : 1), 0);
  return { itens, subtotal, frete, total: arred(subtotal + frete), diasProducao, problemas };
}

/** Cents for Stripe. */
export const centavos = (n: number) => Math.round(arred(n) * 100);

/** Splits a long string into ≤ 500-char chunks for Stripe metadata (max 10 keys). */
export function metadadosEmPartes(prefixo: string, texto: string, tamanho = 500, max = 10): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < max && i * tamanho < texto.length; i++) out[`${prefixo}_${i}`] = texto.slice(i * tamanho, (i + 1) * tamanho);
  return out;
}

/** Joins the chunks back (webhook side). */
export function juntarMetadados(prefixo: string, meta: Record<string, string> | null | undefined) {
  if (!meta) return "";
  let texto = "";
  for (let i = 0; meta[`${prefixo}_${i}`] != null; i++) texto += meta[`${prefixo}_${i}`];
  return texto;
}

/** "Orlando, FL" from Vercel geo headers (city is URI-encoded). */
export function localDoVisitante(cidade: string | null, regiao: string | null, pais: string | null) {
  let c = cidade ?? "";
  try {
    c = decodeURIComponent(c);
  } catch {
    // keep raw
  }
  const partes = [c, regiao].filter(Boolean);
  if (pais && pais !== "US") partes.push(pais);
  return partes.join(", ") || "unknown";
}
