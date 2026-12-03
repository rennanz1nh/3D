/* Orders of the 3D store: workflow, totals, tracking links and fee estimate. Pure functions (pedidos.test.ts). */
import { faixaDoPreco } from "@/lib/calculo";
import type { Canal } from "@/lib/schema";
import type { CanalPedido, Pedido, StatusPedido } from "@/lib/loja/tipos";

export const STATUS_LABEL: Record<StatusPedido, string> = {
  novo: "Novo",
  imprimindo: "Imprimindo",
  pronto: "Pronto p/ envio",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado",
};

export const STATUS_VARIANT: Record<StatusPedido, "default" | "outline" | "good" | "warn" | "bad" | "muted"> = {
  novo: "warn",
  imprimindo: "default",
  pronto: "default",
  enviado: "good",
  entregue: "good",
  cancelado: "muted",
  reembolsado: "bad",
};

/** Next step of the 3D workflow: new → printing → ready → shipped → delivered. */
export const PROXIMO: Partial<Record<StatusPedido, { status: StatusPedido; acao: string }>> = {
  novo: { status: "imprimindo", acao: "Começar a imprimir" },
  imprimindo: { status: "pronto", acao: "Marcar pronto" },
  pronto: { status: "enviado", acao: "Marcar enviado" },
  enviado: { status: "entregue", acao: "Marcar entregue" },
};

export const PAGAMENTO_LABEL: Record<Pedido["payment_status"], string> = {
  pendente: "Pendente",
  pago: "Pago",
  reembolsado: "Reembolsado",
  falhou: "Falhou",
};

/** Orders that don't count as sales. */
export const STATUS_FORA = new Set<StatusPedido>(["cancelado", "reembolsado"]);
export const contaComoVenda = (s: StatusPedido) => !STATUS_FORA.has(s);

export type ItemCalculo = { quantity: number; unit_price: number };

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const centavos = (v: number) => Math.round(v * 100) / 100;

/** Subtotal of the items and the order total (subtotal + shipping + sales tax − discount). Fees are the platform's, not the customer's. */
export function calcularTotais(itens: ItemCalculo[], extras: { shipping?: number | null; tax?: number | null; discount?: number | null }) {
  const subtotal = centavos(itens.reduce((s, i) => s + Math.max(0, n(i.quantity)) * Math.max(0, n(i.unit_price)), 0));
  const total = centavos(Math.max(0, subtotal + n(extras.shipping) + n(extras.tax) - n(extras.discount)));
  return { subtotal, total, unidades: itens.reduce((s, i) => s + Math.max(0, n(i.quantity)), 0) };
}

export const TRANSPORTADORAS = ["USPS", "UPS", "FedEx", "DHL", "Outra"] as const;

/** Carrier guessed from the tracking number format (US carriers). */
export function adivinharTransportadora(tracking: string): string | null {
  const t = tracking.replace(/\s+/g, "").toUpperCase();
  if (!t) return null;
  if (/^1Z[0-9A-Z]{16}$/.test(t)) return "UPS";
  if (/^(94|93|92|95|82)\d{18,20}$/.test(t) || /^[A-Z]{2}\d{9}US$/.test(t)) return "USPS";
  if (/^\d{12}$/.test(t) || /^\d{15}$/.test(t)) return "FedEx";
  if (/^\d{10}$/.test(t)) return "DHL";
  return null;
}

/** Public tracking page for the carrier (null when unknown). */
export function linkRastreio(carrier: string | null | undefined, tracking: string | null | undefined): string | null {
  const t = (tracking ?? "").replace(/\s+/g, "");
  if (!t) return null;
  const c = (carrier || adivinharTransportadora(t) || "").toLowerCase();
  const q = encodeURIComponent(t);
  if (c.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${q}`;
  if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${q}`;
  if (c.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${q}`;
  if (c.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${q}`;
  return null;
}

/** Fee table (catalogo/canais.json) used to estimate the platform fee of an order channel. */
export const CANAL_TAXA: Record<CanalPedido, string | null> = {
  Site: "cartao",
  Etsy: "etsy",
  eBay: "ebay",
  Amazon: "amazon-handmade",
  Walmart: null,
  "TikTok Shop": "tiktok-shop",
  Instagram: "venda-direta",
  Manual: "venda-direta",
};

/** Platform fee for an order of `valor` on `canal` (null when there is no table for it). */
export function taxaEstimada(canal: CanalPedido, valor: number, canais: Canal[]): number | null {
  const id = CANAL_TAXA[canal];
  const c = id ? canais.find((x) => x.id === id) : null;
  if (!c || !(valor > 0)) return id ? 0 : null;
  const f = faixaDoPreco(c, valor);
  return centavos(valor * f.pct + f.fixo);
}

export type Endereco = NonNullable<Pedido["shipping_address"]>;

/** Address in label order: "line1, line2\ncity, ST zip\ncountry". */
export function enderecoTexto(e: Endereco | null | undefined) {
  if (!e) return "";
  const l1 = [e.line1, e.line2].filter(Boolean).join(", ");
  const l2 = [e.city, [e.state, e.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const pais = e.country && e.country.toUpperCase() !== "US" ? e.country : "";
  return [l1, l2, pais].filter(Boolean).join("\n");
}

export const enderecoVazio = (e: Endereco | null | undefined) => !e || ![e.line1, e.line2, e.city, e.state, e.zip].some((v) => v && String(v).trim());

/** "#1001" */
export const numeroPedido = (n: number | null | undefined) => (n ? `#${n}` : "#—");
