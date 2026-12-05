/* O catálogo das artes feitas a partir de uma foto do produto e a conta de layout que os templates
   do canvas usam (encaixe, cotas, quebra de texto, preço, grade de painéis). Puro: o desenho em si
   fica em src/components/admin/create/desenhar-artes.ts.

   São dois grupos:
   • "esteira": as 7 imagens do anúncio no marketplace (capa limpa, uso, casos de uso, medidas,
     detalhes, cores, o que você recebe). Vendem a peça, não a nossa marca: a capa não leva logo
     nem texto e as outras levam só a marca pequena no canto.
   • "extra": preço/oferta, post e story — para a nossa loja e as redes, NÃO para o marketplace
     (Amazon e Walmart proíbem preço e selo promocional na imagem). */

import { mmParaPol } from "./campos";

export const AMARELO = "#FFC400";
export const PRETO = "#0A0A0A";

export type Formato = { id: "listing" | "ig" | "story"; w: number; h: number; rotulo: string };
export const FORMATOS: Record<Formato["id"], Formato> = {
  listing: { id: "listing", w: 2000, h: 2000, rotulo: "Etsy/eBay 2000×2000" },
  ig: { id: "ig", w: 1080, h: 1080, rotulo: "Instagram 1080×1080" },
  story: { id: "story", w: 1080, h: 1920, rotulo: "Story/Reel 1080×1920" },
};

export type TipoArte = "capa" | "uso" | "casos" | "medidas" | "detalhes" | "cores" | "presente" | "oferta" | "instagram" | "story";

export type GrupoArte = "esteira" | "extra";

export const ARTES: { tipo: TipoArte; titulo: string; formato: Formato["id"]; grupo: GrupoArte; descricao: string }[] = [
  { tipo: "capa", titulo: "Principal (fundo limpo)", formato: "listing", grupo: "esteira", descricao: "Só a peça, fundo transparente/branco, sem texto e sem logo — como o marketplace exige." },
  { tipo: "uso", titulo: "Em uso", formato: "listing", grupo: "esteira", descricao: "A peça fazendo o que ela faz, com a frase de uso e o tamanho real." },
  { tipo: "casos", titulo: "Casos de uso", formato: "listing", grupo: "esteira", descricao: "Grade com as formas de usar a peça (onde encaixa, o que segura)." },
  { tipo: "medidas", titulo: "Medidas e escala", formato: "listing", grupo: "esteira", descricao: "Linhas de cota em cm e polegadas, com o resumo L × P × A." },
  { tipo: "detalhes", titulo: "Detalhes e benefícios", formato: "listing", grupo: "esteira", descricao: "Chamadas numeradas com os destaques da peça." },
  { tipo: "cores", titulo: "Cores e material", formato: "listing", grupo: "esteira", descricao: "Cores de filamento, material e prazo de produção." },
  { tipo: "presente", titulo: "O que você recebe", formato: "listing", grupo: "esteira", descricao: "Lista do que vem na caixa, selos e a frase de presente." },
  { tipo: "oferta", titulo: "Preço / oferta", formato: "listing", grupo: "extra", descricao: "Preço, preço riscado e selo de desconto (só loja e redes)." },
  { tipo: "instagram", titulo: "Post Instagram", formato: "ig", grupo: "extra", descricao: "Post quadrado 1080×1080 com chamada." },
  { tipo: "story", titulo: "Story / capa de Reel", formato: "story", grupo: "extra", descricao: "Vertical 1080×1920." },
];

/** As 7 do anúncio, na ordem do carrossel. */
export const ARTES_ESTEIRA = ARTES.filter((a) => a.grupo === "esteira");

export const TITULO_ARTE: Record<string, string> = Object.fromEntries(ARTES.map((a) => [a.tipo, a.titulo]));

/**
 * Formato do arquivo de cada arte: a capa sai em PNG (guarda o fundo transparente do recorte e não
 * deixa artefato de JPEG na borda da peça); as outras em JPEG, que é bem menor.
 */
export const arquivoDaArte = (tipo: TipoArte) =>
  tipo === "capa" ? { mime: "image/png", ext: "png", qualidade: 1 } : { mime: "image/jpeg", ext: "jpg", qualidade: 0.9 };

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

/**
 * Grade de `n` painéis iguais dentro de uma caixa, com `folga` entre eles (a arte de casos de uso):
 * 1 painel ocupa tudo, 2 ficam lado a lado, 3 ou 4 viram 2×2, 5 a 9 viram 3 colunas.
 */
export function grade(caixa: Retangulo, n: number, folga: number): Retangulo[] {
  const total = Math.max(1, Math.floor(n));
  const colunas = total === 1 ? 1 : total === 2 ? 2 : total <= 4 ? 2 : 3;
  const linhas = Math.ceil(total / colunas);
  const w = (caixa.w - folga * (colunas - 1)) / colunas;
  const h = (caixa.h - folga * (linhas - 1)) / linhas;
  return Array.from({ length: total }, (_, i) => ({
    x: caixa.x + (i % colunas) * (w + folga),
    y: caixa.y + Math.floor(i / colunas) * (h + folga),
    w,
    h,
  }));
}

/**
 * Cota como o comprador lê: a partir de 10 cm em centímetros ("12 cm · 4.7 in"), abaixo disso em
 * milímetros ("45 mm · 1.8 in"). As polegadas vêm junto porque o comprador é americano.
 */
export function textoCota(mm: number | null | undefined) {
  if (mm == null || !Number.isFinite(mm) || mm <= 0) return "";
  const pol = `${mmParaPol(mm)} in`;
  if (mm >= 100) return `${Math.round(mm / 10 * 10) / 10} cm · ${pol}`;
  return `${Math.round(mm * 10) / 10} mm · ${pol}`;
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
    // Nomes comuns de filamento (Silk Gold, Deep Violet, Matte Charcoal…).
    violet: "#7B3FA0", lilac: "#C8A2D8", lavender: "#B79CE0", magenta: "#C2185B", cyan: "#00A5B5", turquoise: "#1AAFA0", mint: "#8FD4B0",
    bronze: "#8C6A3F", copper: "#B46E3C", cream: "#F2E6CE", ivory: "#F4EFE2", charcoal: "#36393D", olive: "#6B7A3A",
    maroon: "#7B2233", coral: "#F07A5A", peach: "#F6C3A0", tan: "#D2A679", transparent: "#DCE6EA", clear: "#DCE6EA", natural: "#E6DFD2",
    preto: "#111111", branco: "#F5F5F5", vermelho: "#D7263D", azul: "#1E5AA8", verde: "#2E8B57", amarelo: AMARELO, laranja: "#F28C28", roxo: "#7B3FA0", rosa: "#F48FB1", cinza: "#8A8A8A", prata: "#C0C0C0", dourado: "#D4AF37", marrom: "#7B4B2A",
    violeta: "#7B3FA0", lilas: "#C8A2D8", "lilás": "#C8A2D8", turquesa: "#1AAFA0", ciano: "#00A5B5", cobre: "#B46E3C", creme: "#F2E6CE", marfim: "#F4EFE2", menta: "#8FD4B0", bege: "#E8D8B0", vinho: "#7B2233", oliva: "#6B7A3A", transparente: "#DCE6EA",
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

const SO_NOSSAS = new Set<string>(ARTES.filter((a) => a.grupo === "extra").map((a) => a.tipo));

/**
 * As imagens que vão para o anúncio: só as 7 da esteira. A vertical (story), o post e a arte de
 * preço ficam de fora — preço escrito na imagem é proibido na Amazon e no Walmart.
 */
export const imagensParaLoja = (artes: ArteProjeto[]) =>
  artesEscolhidas(artes)
    .filter((a) => a.formato !== "story" && !SO_NOSSAS.has(a.tipo))
    .map((a) => a.url);
