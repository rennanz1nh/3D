/* Turns a Create project (source fields + copy + arts) into a store_products row, and the AI
   scene prompts for the optional image generator. Pure. */

import type { ProdutoLoja } from "@/lib/loja/tipos";
import { NOME_SITE, slugify, type DadosFonte } from "./campos";
import { descricaoCompleta, type CopyProjeto } from "./copy";

export type LinhaProduto = Pick<
  ProdutoLoja,
  | "slug" | "name" | "subtitle" | "description" | "highlights" | "price" | "sale_price" | "made_to_order" | "production_days" | "tags" | "hashtags" | "images"
  | "size_label" | "width_mm" | "depth_mm" | "height_mm" | "weight_g" | "material" | "colors" | "print_time_min" | "filament_g"
  | "source_url" | "source_site" | "source_author" | "source_license" | "seo_title" | "seo_description" | "status" | "store_visible"
>;

const arred = (n: number | null, casas = 1) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** casas) / 10 ** casas);

/** Short product name for the store (the long SEO title stays in seo_title). */
export function nomeCurto(d: DadosFonte, c: CopyProjeto) {
  const base = d.nome.trim() || c.titulo.split(/[|,–—-]/)[0].trim() || "New product";
  return base.length > 80 ? base.slice(0, 80).replace(/\s+\S*$/, "") : base;
}

export function linhaDoProjeto(d: DadosFonte, c: CopyProjeto, imagens: string[], slug?: string): LinhaProduto {
  const nome = nomeCurto(d, c);
  const promo = d.precoPromo != null && d.preco != null && d.precoPromo < d.preco ? d.precoPromo : null;
  const desc = descricaoCompleta(c);
  return {
    slug: slug || slugify(nome) || `produto-${Date.now().toString(36)}`,
    name: nome,
    subtitle: c.slogan || null,
    description: desc || d.descricaoFonte || null,
    highlights: c.bullets,
    price: d.preco,
    sale_price: promo,
    made_to_order: true,
    production_days: Math.max(1, Math.round(d.diasProducao || 3)),
    tags: c.tags,
    hashtags: c.hashtags,
    images: imagens,
    size_label: d.tamanho || null,
    width_mm: arred(d.larguraMm),
    depth_mm: arred(d.profundidadeMm),
    height_mm: arred(d.alturaMm),
    weight_g: arred(d.pesoG),
    material: d.material || null,
    colors: d.cores,
    print_time_min: d.tempoMin != null ? Math.round(d.tempoMin) : null,
    filament_g: arred(d.filamentoG),
    source_url: d.url || null,
    source_site: d.url ? NOME_SITE[d.site] : null,
    source_author: d.autor || null,
    source_license: d.licenca || null,
    seo_title: c.titulo || null,
    seo_description: c.descricao ? c.descricao.replace(/\s+/g, " ").slice(0, 160) : null,
    status: "draft",
    store_visible: false,
  };
}

/** Next free slug: "dragon-egg", "dragon-egg-2", … */
export function slugLivre(base: string, ocupados: Iterable<string>) {
  const set = new Set(ocupados);
  if (!set.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!set.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${Date.now().toString(36)}`;
}

/* ---- AI scenes (Gemini image model, optional) ---- */

export type TipoCena = "mesa" | "estante" | "presente" | "mao" | "livre";
export const CENAS: { tipo: TipoCena; titulo: string }[] = [
  { tipo: "mesa", titulo: "Mesa de trabalho" },
  { tipo: "estante", titulo: "Estante decorada" },
  { tipo: "presente", titulo: "Cena de presente" },
  { tipo: "mao", titulo: "Na mão (escala)" },
  { tipo: "livre", titulo: "Livre (seu texto)" },
];

export function promptCena(tipo: TipoCena, d: Pick<DadosFonte, "nome" | "larguraMm" | "alturaMm" | "material">, extra = "") {
  const tamanho = d.alturaMm || d.larguraMm ? ` It is about ${Math.round(Math.max(d.alturaMm ?? 0, d.larguraMm ?? 0) / 10)} cm (${Math.round((Math.max(d.alturaMm ?? 0, d.larguraMm ?? 0) / 25.4) * 10) / 10} in) at its largest, keep that real-world scale.` : "";
  const base = `Use the attached photo of a 3D printed ${d.material || "PLA"} product${d.nome ? ` ("${d.nome}")` : ""}. Keep the product exactly as it is: same shape, colours, proportions and details; do not redesign, add text or logos.${tamanho}`;
  const cenas: Record<TipoCena, string> = {
    mesa: "Place it on a clean modern wooden desk next to a laptop and a coffee mug, soft natural window light, shallow depth of field, lifestyle product photography.",
    estante: "Place it on a styled bookshelf with books and a small plant, warm cozy home interior, soft light, lifestyle product photography.",
    presente: "Show it as a gift: next to an open kraft gift box with tissue paper and a ribbon, festive but minimal, soft studio light.",
    mao: "Show it held in an adult hand to show its real size, neutral background, natural light, close-up product photography.",
    livre: "",
  };
  return [base, cenas[tipo], extra.trim(), "Square 1:1 photo, high resolution, realistic, no text, no watermark."].filter(Boolean).join(" ");
}
