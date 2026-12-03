/* Listing copy for US buyers (English): title, description, bullets, Etsy tags, Instagram caption
   and hashtags. AI schemas, prompts and the cleaning rules (limits of Etsy/Instagram). Pure. */

import { z } from "zod";
import { limparHashtags } from "@/lib/social/hashtags";
import { mmParaPol, NOME_SITE, type DadosFonte } from "./campos";
import { avaliarLicenca, linhaCredito } from "./licenca";

export const LIMITE_TITULO = 140;
export const LIMITE_TAG = 20;
export const QTD_TAGS = 13;
export const QTD_BULLETS = 5;
export const MIN_HASHTAGS = 20;
export const MAX_HASHTAGS = 30;

/** What step 4 edits; stored in create_projects.copy (titulo, descricao, bullets, tags, hashtags, legenda + extras). */
export type CopyProjeto = {
  titulo: string;
  descricao: string;
  bullets: string[];
  tags: string[];
  hashtags: string[];
  legenda: string;
  /** Short headline for the arts (≤ 40 chars). */
  slogan: string;
  /** "Perfect gift for…" line for the gift art. */
  presente: string;
};

export const copyVazio = (): CopyProjeto => ({ titulo: "", descricao: "", bullets: [], tags: [], hashtags: [], legenda: "", slogan: "", presente: "" });

export const copySchema = z.object({
  titulo: z.string().describe(`Etsy/eBay listing title in English, at most ${LIMITE_TITULO} characters, keywords first`),
  descricao: z.string().describe("Listing description in English: 3–5 short paragraphs (what it is, size in mm and inches, material, made to order, care). Plain text"),
  bullets: z.array(z.string()).describe(`Exactly ${QTD_BULLETS} short benefit bullets in English, no emoji at the start`),
  tags: z.array(z.string()).describe(`Exactly ${QTD_TAGS} Etsy tags in English, each at most ${LIMITE_TAG} characters, lowercase, multi-word phrases buyers search`),
  hashtags: z.array(z.string()).describe(`${MIN_HASHTAGS} to ${MAX_HASHTAGS} Instagram hashtags without #, mixing broad (3dprinting) and niche ones`),
  legenda: z.string().describe("Instagram caption in English: hook line, 2–4 short lines with emoji, call to action (link in bio / DM to order). No hashtags inside"),
  slogan: z.string().describe("Punchy headline for the product images, at most 40 characters, English"),
  presente: z.string().describe("One short line for a gift-idea image, e.g. 'The perfect gift for dragon lovers', at most 60 characters"),
});

export const extracaoSchema = z.object({
  nome: z.string().nullable().describe("Model name as on the page"),
  autor: z.string().nullable().describe("Designer / author name or handle"),
  licenca: z.string().nullable().describe("License exactly as written (e.g. 'Standard Digital File License', 'CC BY-NC 4.0')"),
  larguraMm: z.number().nullable().describe("Width in millimetres (convert cm/inches)"),
  profundidadeMm: z.number().nullable().describe("Depth/length in millimetres"),
  alturaMm: z.number().nullable().describe("Height in millimetres"),
  pesoG: z.number().nullable().describe("Weight of the printed piece in grams"),
  material: z.string().nullable().describe("Filament type(s), e.g. PLA, PETG, 'PLA + TPU'"),
  cores: z.array(z.string()).describe("Colours used, as #RRGGBB hex when given, else English colour names"),
  tempoMin: z.number().nullable().describe("Total print time in minutes"),
  filamentoG: z.number().nullable().describe("Total filament in grams"),
  placas: z.number().nullable().describe("Number of build plates"),
  descricaoFonte: z.string().nullable().describe("Short neutral summary of the model page, max 600 characters"),
});
export type Extracao = z.infer<typeof extracaoSchema>;

export const SYSTEM_EXTRACAO =
  "You read 3D model pages (MakerWorld, Printables, Thingiverse, Cults3D) and extract facts. Only report what the text or screenshot states; use null when unknown. Never guess the licence. Convert sizes to millimetres and times to minutes.";

export function promptExtracao(texto: string, url: string) {
  return `Model page: ${url || "(no link)"}\n\nPage text (may be partial or copied by hand):\n"""\n${texto.slice(0, 12000)}\n"""`;
}

/** AI extraction → fields for the form (nulls and blanks dropped). */
export function extracaoParaDados(e: Extracao): Partial<DadosFonte> {
  const r: Partial<DadosFonte> = {};
  const s = (v: string | null) => (v && v.trim() ? v.trim() : undefined);
  const n = (v: number | null) => (v != null && Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : undefined);
  const set = <K extends keyof DadosFonte>(k: K, v: DadosFonte[K] | undefined) => {
    if (v !== undefined) r[k] = v;
  };
  set("nome", s(e.nome));
  set("autor", s(e.autor));
  set("licenca", s(e.licenca));
  set("larguraMm", n(e.larguraMm));
  set("profundidadeMm", n(e.profundidadeMm));
  set("alturaMm", n(e.alturaMm));
  set("pesoG", n(e.pesoG));
  set("material", s(e.material)?.toUpperCase());
  set("tempoMin", n(e.tempoMin) != null ? Math.round(e.tempoMin!) : undefined);
  set("filamentoG", n(e.filamentoG));
  set("placas", n(e.placas) != null ? Math.round(e.placas!) : undefined);
  set("descricaoFonte", s(e.descricaoFonte));
  const cores = (e.cores ?? []).map((c) => c.trim()).filter(Boolean).slice(0, 12);
  if (cores.length) r.cores = cores;
  return r;
}

export const SYSTEM_COPY = `You write e-commerce listings and Instagram posts for Prophecy Studio, a small US shop (Florida) that 3D prints decor, figures, desk toys and gifts to order on a Bambu Lab printer.
Write in natural American English for US buyers. Be concrete (size in inches AND mm, material, made to order), never invent features, licences, certifications or reviews.
Never mention MakerWorld, Printables, STL files or that the design is someone else's, except the credit line when one is given. Do not promise shipping times other than the ones given.
Etsy tags: lowercase phrases, at most 20 characters each, no repeats, no '#'. Hashtags: no '#', no spaces.`;

export function promptCopy(d: DadosFonte, preco: number | null, extra = "") {
  const medidas = [d.larguraMm, d.profundidadeMm, d.alturaMm].some((x) => x != null)
    ? `${[d.larguraMm, d.profundidadeMm, d.alturaMm].map((x) => (x == null ? "?" : `${x} mm`)).join(" × ")} (W × D × H) = ${[d.larguraMm, d.profundidadeMm, d.alturaMm].map((x) => (x == null ? "?" : `${mmParaPol(x)} in`)).join(" × ")}`
    : "unknown (do not state a size)";
  const lic = avaliarLicenca(d.licenca);
  const credito = lic.exigeCredito ? linhaCredito(d.autor, NOME_SITE[d.site] ?? "", d.licenca) : "";
  return [
    `Product: ${d.nome || "(unnamed model)"}`,
    `Size: ${medidas}${d.tamanho ? ` · size label ${d.tamanho}` : ""}`,
    d.pesoG ? `Weight: about ${d.pesoG} g (${Math.round((d.pesoG / 28.35) * 10) / 10} oz)` : "",
    `Material: ${d.material || "PLA"}`,
    d.cores.length ? `Colours available / shown: ${d.cores.join(", ")}` : "Colours: buyer can choose (made to order)",
    `Made to order: ships in ${d.diasProducao || 3} business days`,
    preco ? `Price: $${preco.toFixed(2)}${d.precoPromo ? ` (sale $${d.precoPromo.toFixed(2)})` : ""}` : "",
    d.tagsFonte.length ? `Keywords from the source page: ${d.tagsFonte.join(", ")}` : "",
    d.descricaoFonte ? `What the designer says (facts only, rewrite in your words):\n${d.descricaoFonte.slice(0, 2500)}` : "",
    credito ? `Add this credit line at the end of the description: ${credito}` : "",
    extra ? `Owner's notes: ${extra.slice(0, 800)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Collapses spaces and cuts at a word boundary without dangling separators. */
export function cortarTitulo(t: string, max = LIMITE_TITULO) {
  const s = t.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const corte = s.slice(0, max + 1);
  const i = corte.lastIndexOf(" ");
  return (i > max * 0.6 ? corte.slice(0, i) : s.slice(0, max)).replace(/[\s,|/–—:;-]+$/, "");
}

/** One Etsy tag: lowercase, allowed chars only, ≤ 20 chars (cut at a word when possible). Empty when nothing fits. */
export function limparTag(t: string, max = LIMITE_TAG) {
  const s = t
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[^a-z0-9 '\-&™©®]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length <= max) return s;
  const palavras = s.split(" ");
  let r = "";
  for (const p of palavras) {
    const prox = r ? `${r} ${p}` : p;
    if (prox.length > max) break;
    r = prox;
  }
  return r;
}

/** Etsy tags: cleaned, unique, at most 13. */
export function limparTags(tags: string[], max = QTD_TAGS) {
  const vistos = new Set<string>();
  const r: string[] = [];
  for (const t of tags) {
    const c = limparTag(t);
    if (!c || vistos.has(c)) continue;
    vistos.add(c);
    r.push(c);
    if (r.length >= max) break;
  }
  return r;
}

export function limparBullets(b: string[], max = QTD_BULLETS) {
  return b
    .map((x) => x.replace(/^[\s•\-*–✓✔]+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, max);
}

/** Applies every limit to what the AI (or the owner) wrote. */
export function normalizarCopy(c: Partial<CopyProjeto>): CopyProjeto {
  return {
    titulo: cortarTitulo(c.titulo ?? ""),
    descricao: (c.descricao ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim(),
    bullets: limparBullets(c.bullets ?? []),
    tags: limparTags(c.tags ?? []),
    hashtags: limparHashtags(c.hashtags ?? [], MAX_HASHTAGS),
    legenda: (c.legenda ?? "").replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]+\n/g, "\n").trim(),
    slogan: cortarTitulo(c.slogan ?? "", 40),
    presente: cortarTitulo(c.presente ?? "", 60),
  };
}

/** Stored JSON → full copy object (old projects may miss keys). */
export function copyDoJson(j: unknown): CopyProjeto {
  const o = j && typeof j === "object" ? (j as Record<string, unknown>) : {};
  const s = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : "");
  const l = (k: string) => (Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is string => typeof x === "string") : []);
  return { titulo: s("titulo"), descricao: s("descricao"), bullets: l("bullets"), tags: l("tags"), hashtags: l("hashtags"), legenda: s("legenda"), slogan: s("slogan"), presente: s("presente") };
}

/** Problems to show next to the copy (limits of each channel). */
export function avisosCopy(c: CopyProjeto): string[] {
  const r: string[] = [];
  if (!c.titulo) r.push("Falta o título.");
  if (c.titulo.length > LIMITE_TITULO) r.push(`Título com ${c.titulo.length} caracteres (máx. ${LIMITE_TITULO}).`);
  if (c.tags.length < QTD_TAGS) r.push(`${c.tags.length} de ${QTD_TAGS} tags do Etsy.`);
  if (c.tags.some((t) => t.length > LIMITE_TAG)) r.push(`Há tag com mais de ${LIMITE_TAG} caracteres.`);
  if (c.bullets.length < QTD_BULLETS) r.push(`${c.bullets.length} de ${QTD_BULLETS} bullets.`);
  if (c.hashtags.length < MIN_HASHTAGS) r.push(`${c.hashtags.length} hashtags (o ideal é ${MIN_HASHTAGS}–${MAX_HASHTAGS}).`);
  if (c.hashtags.length > MAX_HASHTAGS) r.push(`O Instagram aceita no máximo ${MAX_HASHTAGS} hashtags.`);
  return r;
}

/** Description for the store/Etsy: text + bullets. */
export function descricaoCompleta(c: CopyProjeto) {
  const bullets = c.bullets.length ? `\n\n${c.bullets.map((b) => `• ${b}`).join("\n")}` : "";
  return `${c.descricao}${bullets}`.trim();
}
