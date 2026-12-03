/* Small text helpers of the admin (slugs, SKUs, tag lists, CSV). Pure functions, tested in texto.test.ts. */

/** "Dragão Articulado 3D!" → "dragao-articulado-3d" */
export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Slug not in `existentes`: "vaso", "vaso-2", "vaso-3"… */
export function slugUnico(base: string, existentes: Iterable<string>) {
  const usados = new Set(existentes);
  const raiz = slugify(base) || "produto";
  if (!usados.has(raiz)) return raiz;
  for (let i = 2; ; i++) {
    const s = `${raiz}-${i}`;
    if (!usados.has(s)) return s;
  }
}

const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "e", "com", "para", "the", "of", "and", "for", "with", "a", "an", "3d", "printed"]);

/**
 * SKU from the product name: "PS-" + up to 3 words (4 letters each) + size initial, unique among `existentes`.
 * "Articulated Dragon Keychain", "Large" → "PS-ARTI-DRAG-KEYC-L"
 */
export function gerarSku(nome: string, tamanho: string | null | undefined, existentes: Iterable<string>) {
  const palavras = slugify(nome)
    .split("-")
    .filter((p) => p && !PALAVRAS_VAZIAS.has(p))
    .slice(0, 3)
    .map((p) => p.slice(0, 4).toUpperCase());
  const TAMANHOS: Record<string, string> = { small: "S", medium: "M", large: "L", "x-large": "XL", xlarge: "XL", "extra large": "XL", xs: "XS", s: "S", m: "M", l: "L", xl: "XL" };
  const sufixo = TAMANHOS[(tamanho ?? "").trim().toLowerCase()] ?? "";
  const base = ["PS", ...(palavras.length ? palavras : ["ITEM"]), sufixo].filter(Boolean).join("-");
  const usados = new Set([...existentes].map((s) => s.toUpperCase()));
  if (!usados.has(base)) return base;
  for (let i = 2; ; i++) {
    const s = `${base}-${i}`;
    if (!usados.has(s)) return s;
  }
}

/** "a, b\nc, a" → ["a", "b", "c"] (trimmed, no duplicates ignoring case). */
export function lerLista(texto: string | string[]): string[] {
  const partes = Array.isArray(texto) ? texto : texto.split(/[,\n;]/);
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of partes) {
    const v = p.trim().replace(/\s+/g, " ");
    if (!v || vistos.has(v.toLowerCase())) continue;
    vistos.add(v.toLowerCase());
    out.push(v);
  }
  return out;
}

/** Instagram hashtags: "#3D printing, dragon" → ["#3dprinting", "#dragon"]. Accepts spaces too. */
export function lerHashtags(texto: string | string[]): string[] {
  const partes = Array.isArray(texto) ? texto : texto.split(/[,\n;]|\s+(?=#)/);
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of partes) {
    const limpo = p
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\p{L}\p{N}_]/gu, "");
    if (!limpo) continue;
    const tag = `#${limpo}`;
    if (vistos.has(tag.toLowerCase())) continue;
    vistos.add(tag.toLowerCase());
    out.push(tag);
  }
  return out;
}

export const LIMITE_TAGS_ETSY = 13;
export const LIMITE_CARACTERES_TAG_ETSY = 20;
export const LIMITE_HASHTAGS_INSTAGRAM = 30;

/** Warnings for marketplace tags (Etsy: up to 13 tags, 20 characters each). */
export function avisosTags(tags: string[]) {
  const avisos: string[] = [];
  if (tags.length > LIMITE_TAGS_ETSY) avisos.push(`A Etsy aceita ${LIMITE_TAGS_ETSY} tags; você tem ${tags.length}.`);
  const longas = tags.filter((t) => t.length > LIMITE_CARACTERES_TAG_ETSY);
  if (longas.length) avisos.push(`Na Etsy cada tag tem até ${LIMITE_CARACTERES_TAG_ETSY} caracteres: ${longas.join(", ")}.`);
  return avisos;
}

/** "12,5" or "12.5" → 12.5; empty or invalid → null. */
export function lerNumero(s: string | number | null | undefined): number | null {
  if (s == null) return null;
  if (typeof s === "number") return Number.isFinite(s) ? s : null;
  const t = s.trim().replace(/\$/g, "");
  if (!t) return null;
  // "1,234.50" (US) or "12,5" (decimal comma)
  const normal = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  const v = Number(normal);
  return Number.isFinite(v) ? v : null;
}

/** Number → input text ("" for null). */
export const numParaTexto = (v: number | null | undefined) => (v == null || !Number.isFinite(Number(v)) ? "" : String(Number(v)));

/** mm → inches with 1 decimal ("4.7"). */
export const mmParaPol = (mm: number) => Math.round((mm / 25.4) * 10) / 10;

/** grams → ounces with 1 decimal. */
export const gParaOz = (g: number) => Math.round((g / 28.3495) * 10) / 10;

/** "Maria da Silva" → "MS" */
export function iniciais(nome: string | null | undefined) {
  const p = (nome ?? "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return ((p[0][0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

/** CSV with quotes where needed (Excel/Sheets friendly). */
export function paraCsv(linhas: (string | number | boolean | null | undefined)[][]) {
  return linhas
    .map((l) =>
      l
        .map((v) => {
          const s = v == null ? "" : String(v);
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\r\n");
}

/** Plain-text search: does any field contain every word of `busca` (ignoring accents and case)? */
export function casaBusca(busca: string, campos: (string | number | null | undefined)[]) {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const palavras = norm(busca).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const alvo = norm(campos.filter((c) => c != null && c !== "").join(" "));
  return palavras.every((p) => alvo.includes(p));
}
