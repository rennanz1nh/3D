/* The 7 listing arts made from one product photo, and the layout maths the canvas templates use
   (fit, dimension lines, text wrapping, price). Pure: the drawing itself is in
   src/components/admin/create/desenhar-artes.ts. */

import { mmParaPol } from "./campos";

export const AMARELO = "#FFC400";
export const PRETO = "#0A0A0A";

export type Formato = { id: "listing" | "ig" | "story"; w: number; h: number; rotulo: string };
export const FORMATOS: Record<Formato["id"], Formato> = {
  listing: { id: "listing", w: 2000, h: 2000, rotulo: "Etsy/eBay 2000×2000" },
  ig: { id: "ig", w: 1080, h: 1080, rotulo: "Instagram 1080×1080" },
  story: { id: "story", w: 1080, h: 1920, rotulo: "Story/Reel 1080×1920" },
};

export type TipoArte = "capa" | "medidas" | "cores" | "presente" | "oferta" | "instagram" | "story";

export const ARTES: { tipo: TipoArte; titulo: string; formato: Formato["id"]; descricao: string }[] = [
  { tipo: "capa", titulo: "Capa", formato: "listing", descricao: "Produto em destaque no fundo preto e amarelo da marca." },
  { tipo: "medidas", titulo: "Medidas", formato: "listing", descricao: "Linhas de cota com mm e polegadas." },
  { tipo: "cores", titulo: "Feito sob encomenda", formato: "listing", descricao: "Cores disponíveis e prazo de produção." },
  { tipo: "presente", titulo: "Ideia de presente", formato: "listing", descricao: "Frase de presente sobre o amarelo da marca." },
  { tipo: "oferta", titulo: "Preço / oferta", formato: "listing", descricao: "Preço, preço riscado e selo de desconto." },
  { tipo: "instagram", titulo: "Post Instagram", formato: "ig", descricao: "Post quadrado 1080×1080 com chamada." },
  { tipo: "story", titulo: "Story / capa de Reel", formato: "story", descricao: "Vertical 1080×1920." },
];

export const TITULO_ARTE: Record<string, string> = Object.fromEntries(ARTES.map((a) => [a.tipo, a.titulo]));

export type Retangulo = { x: number; y: number; w: number; h: number };

/** Fits a w×h image inside a box (contain) or covering it (cover), centred. */
export function encaixar(w: number, h: number, caixa: Retangulo, modo: "contain" | "cover" = "contain"): Retangulo {
  if (w <= 0 || h <= 0) return { ...caixa, w: 0, h: 0 };
  const f = modo === "contain" ? Math.min(caixa.w / w, caixa.h / h) : Math.max(caixa.w / w, caixa.h / h);
  const rw = w * f;
  const rh = h * f;
  return { x: caixa.x + (caixa.w - rw) / 2, y: caixa.y + (caixa.h - rh) / 2, w: rw, h: rh };
}

/** Box inset by a margin on every side. */
export const recuar = (r: Retangulo, m: number): Retangulo => ({ x: r.x + m, y: r.y + m, w: Math.max(0, r.w - 2 * m), h: Math.max(0, r.h - 2 * m) });

/** "120 mm · 4.7 in" */
export function textoCota(mm: number | null | undefined) {
  if (mm == null || !Number.isFinite(mm) || mm <= 0) return "";
  return `${Math.round(mm * 10) / 10} mm · ${mmParaPol(mm)} in`;
}

export type Cota = { x1: number; y1: number; x2: number; y2: number; texto: string; tx: number; ty: number; vertical: boolean };

/**
 * Dimension lines around the product's drawn box: width below it, height on its right side.
 * `folga` is the gap between the product and the line.
 */
export function cotas(produto: Retangulo, medidas: { larguraMm: number | null; alturaMm: number | null }, folga: number): Cota[] {
  const r: Cota[] = [];
  const largura = textoCota(medidas.larguraMm);
  if (largura) {
    const y = produto.y + produto.h + folga;
    r.push({ x1: produto.x, y1: y, x2: produto.x + produto.w, y2: y, texto: largura, tx: produto.x + produto.w / 2, ty: y + folga * 0.9, vertical: false });
  }
  const altura = textoCota(medidas.alturaMm);
  if (altura) {
    const x = produto.x + produto.w + folga;
    r.push({ x1: x, y1: produto.y, x2: x, y2: produto.y + produto.h, texto: altura, tx: x + folga * 0.9, ty: produto.y + produto.h / 2, vertical: true });
  }
  return r;
}

/** Splits text into lines no wider than `max` (measured by `medir`). Long words are kept whole. */
export function quebrarTexto(texto: string, max: number, medir: (s: string) => number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\n/)) {
    const palavras = paragrafo.split(/\s+/).filter(Boolean);
    let atual = "";
    for (const p of palavras) {
      const prox = atual ? `${atual} ${p}` : p;
      if (atual && medir(prox) > max) {
        linhas.push(atual);
        atual = p;
      } else atual = prox;
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}

/**
 * Biggest font size (step 2 px, from `inicial` down to `minimo`) whose wrapped text fits in
 * `maxLinhas` lines of width `max`. `medir(s, tamanho)` measures at a given size.
 */
export function ajustarTexto(texto: string, max: number, maxLinhas: number, inicial: number, minimo: number, medir: (s: string, tamanho: number) => number) {
  for (let t = inicial; t >= minimo; t -= 2) {
    const linhas = quebrarTexto(texto, max, (s) => medir(s, t));
    if (linhas.length <= maxLinhas && linhas.every((l) => medir(l, t) <= max)) return { tamanho: t, linhas };
  }
  const linhas = quebrarTexto(texto, max, (s) => medir(s, minimo));
  return { tamanho: minimo, linhas: linhas.slice(0, maxLinhas) };
}

/** Price block for the sale art. */
export function textoPreco(preco: number | null | undefined, promo: number | null | undefined) {
  const p = preco != null && preco > 0 ? preco : null;
  const s = promo != null && promo > 0 && (p == null || promo < p) ? promo : null;
  const fmt = (n: number) => `$${n.toFixed(2)}`;
  if (p == null && s == null) return { principal: "", riscado: "", desconto: "" };
  if (s != null && p != null) return { principal: fmt(s), riscado: fmt(p), desconto: `${Math.round((1 - s / p) * 100)}% OFF` };
  return { principal: fmt((s ?? p)!), riscado: "", desconto: "" };
}

/** CSS colour from a stored colour value ("#FFC400", "red", "Silk Gold" → fallback grey). */
export function corCss(c: string) {
  const s = c.trim();
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(s)) return s;
  const nomes: Record<string, string> = {
    black: "#111111", white: "#F5F5F5", red: "#D7263D", blue: "#1E5AA8", green: "#2E8B57", yellow: AMARELO, orange: "#F28C28", purple: "#7B3FA0", pink: "#F48FB1",
    grey: "#8A8A8A", gray: "#8A8A8A", silver: "#C0C0C0", gold: "#D4AF37", brown: "#7B4B2A", beige: "#E8D8B0", teal: "#14857A", navy: "#1F2A44",
    preto: "#111111", branco: "#F5F5F5", vermelho: "#D7263D", azul: "#1E5AA8", verde: "#2E8B57", amarelo: AMARELO, laranja: "#F28C28", roxo: "#7B3FA0", rosa: "#F48FB1", cinza: "#8A8A8A", prata: "#C0C0C0", dourado: "#D4AF37", marrom: "#7B4B2A",
  };
  const chave = s.toLowerCase().split(/\s+/).reverse().find((p) => p in nomes);
  return chave ? nomes[chave] : "#9A958B";
}

/** Text colour (black or white) that reads on a background colour. */
export function contraste(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex);
  if (!m) return "#FFFFFF";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? PRETO : "#FFFFFF";
}

/** Stored art (create_projects.arts item) with the extra keys this page keeps. */
export type ArteProjeto = { id: string; tipo: string; titulo: string; url: string; prompt?: string; usar?: boolean; formato?: string };

/** Moves an item up (-1) or down (+1) in a list. */
export function mover<T>(lista: T[], i: number, delta: number): T[] {
  const j = i + delta;
  if (i < 0 || i >= lista.length || j < 0 || j >= lista.length) return lista;
  const r = [...lista];
  [r[i], r[j]] = [r[j], r[i]];
  return r;
}

/** Arts chosen for the listing, in order (all when none is unticked). */
export const artesEscolhidas = (artes: ArteProjeto[]) => artes.filter((a) => a.usar !== false && a.url);

/** Listing images: square arts first-class; the story (vertical) is left out of store/Etsy images. */
export const imagensParaLoja = (artes: ArteProjeto[]) => artesEscolhidas(artes).filter((a) => a.formato !== "story").map((a) => a.url);
