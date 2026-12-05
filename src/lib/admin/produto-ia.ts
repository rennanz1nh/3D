/**
 * "Completar com IA": the AI looks at the product photos and writes everything a listing needs —
 * name, subtitle, description, highlights, category, tags, hashtags, SEO and the marketplace
 * specs (type of piece, theme, style, audience, occasions, rooms, care…). It never invents
 * measurements: width, depth, height and weight stay manual (the photo cannot measure them).
 *
 * Pure: the schema, the prompt and the merge. The call itself is in src/app/admin/produtos/acoes.ts.
 */

import { z } from "zod";
import { AMBIENTES, CAMPO_POR_KEY, ESTILOS, gravarCampo, OCASIOES, preenchido, PUBLICOS, SELOS, TIPOS_PECA, type ValoresSpecs } from "@/lib/loja/specs";
import { MATERIAIS_LOJA, produtoSpecsDoRascunho, type RascunhoProduto } from "./produto";
import { LIMITE_HASHTAGS_INSTAGRAM, LIMITE_TAGS_ETSY, lerHashtags, slugify } from "./texto";

export const analiseSchema = z.object({
  oQueE: z.string().describe("Em português do Brasil: o que é a peça na foto, em uma frase (para o dono conferir)."),
  nome: z.string().describe("Product name in English, title case, up to 70 characters. No brand name, no price."),
  subtitulo: z.string().describe("One short line in English that completes the name (up to 80 characters)."),
  descricao: z.string().describe("Listing description in English: 2 to 4 short paragraphs separated by a blank line. Say what it is, how it is printed (FDM, layer lines, made to order) and who it is for. No medical or safety claims, no delivery promises, no prices."),
  destaques: z.array(z.string()).describe("3 to 5 bullets in English, each 'Label: short benefit' (up to 90 characters)."),
  categoria: z.string().describe("Store category in English, e.g. Figures, Busts, Keychains, Home Decor, Planters & Vases, Desk Accessories, Toys & Fidgets, Signs."),
  colecoes: z.array(z.string()).describe("0 to 3 store collections in English (New Arrivals, Gifts, Fantasy, Holiday…)."),
  tags: z.array(z.string()).describe("Up to 13 Etsy tags in English, lowercase, each up to 20 characters, no repeats, no brand names."),
  hashtags: z.array(z.string()).describe("Up to 15 Instagram hashtags in English, each starting with #."),
  palavrasChave: z.string().describe("Search keywords in English, separated by spaces, under 240 characters. No brand names."),
  cores: z.array(z.string()).describe("Filament colours you can actually see in the photo, in English (Black, Silk Gold, Matte White…)."),
  material: z.string().describe("Most likely filament, exactly one of: " + MATERIAIS_LOJA.join(", ")),
  acabamento: z.string().describe("Finish you can see in English (Matte, Silk, Textured, Sanded, Hand-painted, Multicolor)."),
  tipoPeca: z.enum(TIPOS_PECA as [string, ...string[]]).describe("Type of piece."),
  tema: z.string().describe("Theme in English (Dragons, Space, Botanical, Halloween…)."),
  estilo: z.enum(ESTILOS as [string, ...string[]]).describe("Visual style."),
  publico: z.enum(PUBLICOS as [string, ...string[]]).describe("Audience."),
  ocasioes: z.array(z.enum(OCASIOES as [string, ...string[]])).describe("Occasions it suits (0 to 4)."),
  ambientes: z.array(z.enum(AMBIENTES as [string, ...string[]])).describe("Rooms where it is used (0 to 3)."),
  perfeitoPara: z.array(z.string()).describe("3 to 5 short English lines for 'Perfect For' (Desk decor, Gift for gamers…)."),
  selos: z.array(z.enum(SELOS as [string, ...string[]])).describe("Badges that are certainly true for a print made to order in the USA."),
  diferenciais: z.array(z.string()).describe("3 to 5 short true differences in English (Printed in the USA, Custom colours, Reinforced walls…). No competitor names."),
  slogan: z.string().describe("Headline for the cover art in English, up to 50 characters."),
  presente: z.string().describe("Gift line in English, up to 65 characters."),
  legenda: z.string().describe("Instagram caption in English, 2 to 4 lines, no hashtags (they go in the hashtags field)."),
  seoTitulo: z.string().describe("SEO title in English, up to 60 characters."),
  seoDescricao: z.string().describe("SEO description in English, up to 155 characters."),
  cuidados: z.string().describe("Care instructions in English, one per line, 2 to 4 lines (PLA softens with heat, no dishwasher…)."),
  articulado: z.boolean().describe("True when the piece clearly has moving/articulated parts."),
  precisaMontar: z.boolean().describe("True when it clearly comes in parts that the buyer must assemble."),
  observacoes: z.string().describe("Em português do Brasil: o que você não conseguiu determinar pela foto e o que o dono deve conferir (medidas, licença, cores reais)."),
  confianca: z.enum(["alta", "media", "baixa"]).describe("How sure you are about what the piece is."),
});

export type AnaliseProduto = z.infer<typeof analiseSchema>;

export const SYSTEM_ANALISE =
  "You write listings for Prophecy Studios, a small 3D printing studio in Kissimmee, Florida that sells FDM prints in the United States (Etsy, eBay, Amazon Handmade, TikTok Shop and its own store). " +
  "You look at photos of a printed piece and fill in everything a listing needs. Rules: all buyer-facing text in natural American English; never invent measurements, weight, print time or price; " +
  "never claim certifications, food safety, medical or safety properties; never name other brands or copyrighted characters; say 'made to order' instead of promising a delivery date. " +
  "Describe only what the photo shows. Keep every field within its length limit. Answer with the JSON object only.";

export type ContextoAnalise = {
  nome?: string;
  categoria?: string;
  material?: string;
  acabamento?: string;
  tamanho?: string;
  /** What the owner already wrote in the form (the AI keeps the facts and improves the wording). */
  descricao?: string;
  cores?: string[];
  larguraMm?: string;
  profundidadeMm?: string;
  alturaMm?: string;
  pesoG?: string;
  preco?: string;
  diasProducao?: string;
  licenca?: string;
  observacoes?: string;
};

/** The prompt that goes with the photos. What the owner already filled in is given as context, not to be changed. */
export function promptAnalise(c: ContextoAnalise = {}): string {
  const medidas = [c.larguraMm && `width ${c.larguraMm} mm`, c.profundidadeMm && `depth ${c.profundidadeMm} mm`, c.alturaMm && `height ${c.alturaMm} mm`, c.pesoG && `weight ${c.pesoG} g`]
    .filter(Boolean)
    .join(", ");
  const linhas = [
    "Look at the attached photo(s) of a 3D printed product we sell and fill in the listing fields.",
    c.nome ? `We call it: "${c.nome}" (keep this name unless it is clearly wrong).` : "",
    c.categoria ? `Our category: ${c.categoria}.` : "",
    c.material ? `Filament we used: ${c.material}.` : "",
    c.acabamento ? `Finish: ${c.acabamento}.` : "",
    c.tamanho ? `Size we call it: ${c.tamanho}.` : "",
    c.cores?.length ? `Colours we have: ${c.cores.join(", ")}.` : "",
    c.descricao ? `Description we already wrote (keep every fact, you may improve the wording):\n${c.descricao}` : "",
    medidas ? `Real measurements (already measured by us, use them for scale, never change them): ${medidas}.` : "We have not measured it yet: do not guess any measurement.",
    c.preco ? `Price: $${c.preco}.` : "",
    c.diasProducao ? `Production time: ${c.diasProducao} business days, made to order.` : "",
    c.licenca ? `Model licence: ${c.licenca}.` : "",
    c.observacoes ? `Notes from the owner: ${c.observacoes}` : "",
  ].filter(Boolean);
  return linhas.join("\n");
}

const vazio = (v: unknown) => !preenchido(v);
const limitar = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max).replace(/\s+\S*$/, ""));
const lista = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);

/** Tidies what the AI answered (limits, lowercase tags, "#" on hashtags). */
export function normalizarAnalise(a: AnaliseProduto): AnaliseProduto {
  const tags = [...new Set(lista(a.tags).map((t) => t.toLowerCase()).filter((t) => t.length <= 20))].slice(0, LIMITE_TAGS_ETSY);
  return {
    ...a,
    nome: limitar(a.nome.trim(), 80),
    subtitulo: limitar(a.subtitulo.trim(), 90),
    descricao: a.descricao.trim(),
    destaques: lista(a.destaques).slice(0, 5).map((h) => limitar(h, 110)),
    tags,
    hashtags: lerHashtags(lista(a.hashtags)).slice(0, LIMITE_HASHTAGS_INSTAGRAM),
    cores: lista(a.cores).slice(0, 8),
    perfeitoPara: lista(a.perfeitoPara).slice(0, 6),
    diferenciais: lista(a.diferenciais).slice(0, 6),
    selos: lista(a.selos).filter((s) => (SELOS as readonly string[]).includes(s)) as AnaliseProduto["selos"],
    ocasioes: lista(a.ocasioes).filter((s) => (OCASIOES as readonly string[]).includes(s)) as AnaliseProduto["ocasioes"],
    ambientes: lista(a.ambientes).filter((s) => (AMBIENTES as readonly string[]).includes(s)) as AnaliseProduto["ambientes"],
    slogan: limitar(a.slogan.trim(), 60),
    presente: limitar(a.presente.trim(), 70),
    seoTitulo: limitar(a.seoTitulo.trim(), 60),
    seoDescricao: limitar(a.seoDescricao.replace(/\s+/g, " ").trim(), 160),
    material: (MATERIAIS_LOJA as readonly string[]).includes(a.material.trim()) ? a.material.trim() : "PLA",
  };
}

/** Which fields of the draft the analysis can fill, and how. */
const DO_PRODUTO: { chave: keyof RascunhoProduto; rotulo: string; valor: (a: AnaliseProduto) => unknown }[] = [
  { chave: "name", rotulo: "nome", valor: (a) => a.nome },
  { chave: "subtitle", rotulo: "subtítulo", valor: (a) => a.subtitulo },
  { chave: "description", rotulo: "descrição", valor: (a) => a.descricao },
  { chave: "highlights", rotulo: "destaques", valor: (a) => a.destaques.join("\n") },
  { chave: "category", rotulo: "categoria", valor: (a) => a.categoria },
  { chave: "collections", rotulo: "coleções", valor: (a) => lista(a.colecoes).slice(0, 3) },
  { chave: "tags", rotulo: "tags", valor: (a) => a.tags },
  { chave: "hashtags", rotulo: "hashtags", valor: (a) => a.hashtags },
  { chave: "colors", rotulo: "cores", valor: (a) => a.cores },
  { chave: "material", rotulo: "material", valor: (a) => a.material },
  { chave: "finish", rotulo: "acabamento", valor: (a) => a.acabamento },
  { chave: "seo_title", rotulo: "título SEO", valor: (a) => a.seoTitulo },
  { chave: "seo_description", rotulo: "descrição SEO", valor: (a) => a.seoDescricao },
];

/** Which spec fields it can fill. */
const DOS_SPECS: { key: string; rotulo: string; valor: (a: AnaliseProduto) => unknown }[] = [
  { key: "item_type", rotulo: "tipo de peça", valor: (a) => a.tipoPeca },
  { key: "theme", rotulo: "tema", valor: (a) => a.tema },
  { key: "style", rotulo: "estilo", valor: (a) => a.estilo },
  { key: "audience", rotulo: "público", valor: (a) => a.publico },
  { key: "occasion", rotulo: "ocasião", valor: (a) => a.ocasioes },
  { key: "room", rotulo: "ambiente", valor: (a) => a.ambientes },
  { key: "keywords", rotulo: "palavras-chave", valor: (a) => a.palavrasChave },
  { key: "perfect_for", rotulo: "perfeito para", valor: (a) => a.perfeitoPara },
  { key: "differentials", rotulo: "diferenciais", valor: (a) => a.diferenciais },
  { key: "seals", rotulo: "selos", valor: (a) => a.selos },
  { key: "care", rotulo: "cuidados", valor: (a) => a.cuidados },
  { key: "slogan", rotulo: "frase principal", valor: (a) => a.slogan },
  { key: "gift_line", rotulo: "frase de presente", valor: (a) => a.presente },
  { key: "articulated", rotulo: "articulado", valor: (a) => (a.articulado ? "Yes" : "No") },
  { key: "assembly", rotulo: "precisa montar", valor: (a) => (a.precisaMontar ? "Yes" : "No") },
];

export type ResultadoMerge = { rascunho: RascunhoProduto; preenchidos: string[] };

/**
 * Fills only the empty fields of the draft (what the owner typed is never overwritten) and the
 * empty spec values. Measurements, price, stock and licence are never touched.
 */
export function aplicarAnalise(r: RascunhoProduto, bruta: AnaliseProduto, opcoes: { forcar?: boolean } = {}): ResultadoMerge {
  const a = normalizarAnalise(bruta);
  const preenchidos: string[] = [];
  const rascunho: RascunhoProduto = { ...r };

  for (const campo of DO_PRODUTO) {
    const atual = rascunho[campo.chave];
    const novo = campo.valor(a);
    if (!preenchido(novo)) continue;
    const podeTrocar = opcoes.forcar || vazio(atual) || (campo.chave === "material" && atual === "PLA" && novo !== "PLA" && vazio(r.material));
    if (!podeTrocar) continue;
    (rascunho as Record<string, unknown>)[campo.chave] = novo;
    preenchidos.push(campo.rotulo);
  }
  if (!rascunho.slug.trim() && rascunho.name.trim()) {
    rascunho.slug = slugify(rascunho.name);
    preenchidos.push("endereço (slug)");
  }

  const specs = (rascunho.marketplace_specs ?? {}) as { nomes?: unknown; valores?: ValoresSpecs };
  let valores: ValoresSpecs = { ...(specs.valores ?? {}) };
  const alvoProduto = produtoSpecsDoRascunho(rascunho);
  for (const campo of DOS_SPECS) {
    const f = CAMPO_POR_KEY.get(campo.key);
    if (!f || f.campo) continue; // fields that live in a product column are handled above
    if (!opcoes.forcar && preenchido(valores[campo.key])) continue;
    const novo = campo.valor(a);
    if (!preenchido(novo)) continue;
    const patch = gravarCampo({ produto: alvoProduto, valores }, f, novo);
    if (patch.valores) valores = patch.valores;
    if (!preenchidos.includes(campo.rotulo)) preenchidos.push(campo.rotulo);
  }
  rascunho.marketplace_specs = { ...specs, valores };
  return { rascunho, preenchidos };
}
