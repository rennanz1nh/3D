/* Fields of the Create "Esteira 3D" source form: what we know about a ready-made model
   (MakerWorld, Printables…) before turning it into a listing. Pure helpers, no I/O. */

export const SITES = ["makerworld", "printables", "thingiverse", "cults3d", "thangs", "outro"] as const;
export type SiteFonte = (typeof SITES)[number];

export const NOME_SITE: Record<SiteFonte, string> = {
  makerworld: "MakerWorld",
  printables: "Printables",
  thingiverse: "Thingiverse",
  cults3d: "Cults3D",
  thangs: "Thangs",
  outro: "Outro site",
};

/** Everything the owner can edit in step 1. Numbers are null when unknown. */
export type DadosFonte = {
  url: string;
  site: SiteFonte;
  nome: string;
  autor: string;
  licenca: string;
  larguraMm: number | null;
  profundidadeMm: number | null;
  alturaMm: number | null;
  pesoG: number | null;
  material: string;
  cores: string[];
  tempoMin: number | null;
  filamentoG: number | null;
  placas: number | null;
  /** "Small" | "Medium" | "Large" or free text. */
  tamanho: string;
  preco: number | null;
  precoPromo: number | null;
  /** Plain-text description / summary read from the source page (reference only). */
  descricaoFonte: string;
  /** Cover image of the source page (reference only: not used in listings). */
  imagemFonte: string | null;
  tagsFonte: string[];
  /** Days to print and ship (made to order). */
  diasProducao: number;
};

export const dadosVazios = (url = ""): DadosFonte => ({
  url,
  site: detectarSite(url),
  nome: "",
  autor: "",
  licenca: "",
  larguraMm: null,
  profundidadeMm: null,
  alturaMm: null,
  pesoG: null,
  material: "PLA",
  cores: [],
  tempoMin: null,
  filamentoG: null,
  placas: null,
  tamanho: "",
  preco: null,
  precoPromo: null,
  descricaoFonte: "",
  imagemFonte: null,
  tagsFonte: [],
  diasProducao: 3,
});

export function detectarSite(url: string): SiteFonte {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "outro";
  }
  if (host.endsWith("makerworld.com") || host.endsWith("makerworld.com.cn")) return "makerworld";
  if (host.endsWith("printables.com")) return "printables";
  if (host.endsWith("thingiverse.com")) return "thingiverse";
  if (host.endsWith("cults3d.com")) return "cults3d";
  if (host.endsWith("thangs.com")) return "thangs";
  return "outro";
}

/** MakerWorld model id from ".../models/1234567-some-name#profileId-..." */
export function idMakerWorld(url: string): string | null {
  const m = /makerworld\.com(?:\.cn)?\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?models\/(\d+)/i.exec(url);
  return m ? m[1] : null;
}

/** Printables model id from ".../model/123456-some-name" */
export function idPrintables(url: string): string | null {
  const m = /printables\.com\/(?:[a-z]{2}\/)?model\/(\d+)/i.exec(url);
  return m ? m[1] : null;
}

/** Normalises a pasted link: trims, adds https://, drops tracking params. Null when it is not a web link. */
export function normalizarUrl(bruto: string): string | null {
  let s = bruto.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|from$)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return null;
  }
}

export const mmParaPol = (mm: number) => Math.round((mm / 25.4) * 10) / 10;

const arred = (n: number, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas;

/** Reads a number written by people or pages: "1,234.5", "12,5", "  42 ". */
export function lerNumero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.trim().replace(/[^\d.,-]/g, "");
  if (!s) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const UNIDADE_MM: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4, inch: 25.4, inches: 25.4, '"': 25.4, "″": 25.4 };

/**
 * Finds dimensions in free text: "120 x 80 x 45 mm", "12 × 8 cm", "Height: 15 cm", "4.7 in tall".
 * Returns mm (width, depth, height); null where not found.
 */
export function medidasDoTexto(texto: string): { larguraMm: number | null; profundidadeMm: number | null; alturaMm: number | null } {
  const vazio = { larguraMm: null, profundidadeMm: null, alturaMm: null };
  if (!texto) return vazio;
  const t = texto.replace(/ /g, " ");
  const num = String.raw`(\d+(?:[.,]\d+)?)`;
  const un = String.raw`(mm|cm|m|in(?:ch(?:es)?)?|"|″)`;
  const tres = new RegExp(`${num}\\s*(?:${un})?\\s*[x×*]\\s*${num}\\s*(?:${un})?\\s*[x×*]\\s*${num}\\s*${un}`, "i").exec(t);
  if (tres) {
    const f = UNIDADE_MM[tres[6].toLowerCase()] ?? 1;
    const v = [tres[1], tres[3], tres[5]].map((x) => arred((lerNumero(x) ?? 0) * f));
    if (v.every((x) => x > 0)) return { larguraMm: v[0], profundidadeMm: v[1], alturaMm: v[2] };
  }
  const dois = new RegExp(`${num}\\s*(?:${un})?\\s*[x×*]\\s*${num}\\s*${un}`, "i").exec(t);
  const r = { ...vazio } as { larguraMm: number | null; profundidadeMm: number | null; alturaMm: number | null };
  if (dois) {
    const f = UNIDADE_MM[dois[4].toLowerCase()] ?? 1;
    r.larguraMm = arred((lerNumero(dois[1]) ?? 0) * f) || null;
    r.alturaMm = arred((lerNumero(dois[3]) ?? 0) * f) || null;
  }
  const rotulo = (nomes: string) => {
    const m = new RegExp(`(?:${nomes})\\s*(?:[:=]|is|of)?\\s*(?:about|approx\\.?|~)?\\s*${num}\\s*${un}`, "i").exec(t);
    return m ? arred((lerNumero(m[1]) ?? 0) * (UNIDADE_MM[m[2].toLowerCase()] ?? 1)) || null : null;
  };
  const altura = rotulo("height|tall|altura|high") ?? (() => {
    const m = new RegExp(`${num}\\s*${un}\\s*(?:tall|high)`, "i").exec(t);
    return m ? arred((lerNumero(m[1]) ?? 0) * (UNIDADE_MM[m[2].toLowerCase()] ?? 1)) || null : null;
  })();
  const largura = rotulo("width|wide|largura");
  const prof = rotulo("depth|deep|length|profundidade|comprimento");
  return {
    larguraMm: largura ?? r.larguraMm,
    profundidadeMm: prof ?? r.profundidadeMm,
    alturaMm: altura ?? r.alturaMm,
  };
}

/** Size label for the listing from the largest dimension. */
export function rotuloTamanho(d: Pick<DadosFonte, "larguraMm" | "profundidadeMm" | "alturaMm">): string {
  const maior = Math.max(d.larguraMm ?? 0, d.profundidadeMm ?? 0, d.alturaMm ?? 0);
  if (!maior) return "";
  if (maior < 60) return "Small";
  if (maior < 150) return "Medium";
  if (maior < 250) return "Large";
  return "XL";
}

/** "120 mm (4.7 in)" */
export const textoMedida = (mm: number | null) => (mm == null ? "—" : `${arred(mm)} mm (${mmParaPol(mm)} in)`);

const vazioCampo = (v: unknown) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * Fills only the empty fields of `atual` with `novos` (so what the owner typed is never overwritten).
 * Returns the merged data and the keys that were filled.
 */
export function mesclarDados(atual: DadosFonte, novos: Partial<DadosFonte>): { dados: DadosFonte; preenchidos: (keyof DadosFonte)[] } {
  const dados = { ...atual };
  const preenchidos: (keyof DadosFonte)[] = [];
  for (const k of Object.keys(novos) as (keyof DadosFonte)[]) {
    const v = novos[k];
    if (vazioCampo(v)) continue;
    const padrao = dadosVazios()[k];
    const atualV = atual[k];
    // "PLA" and 3 days are defaults, not something the owner typed.
    const podeTrocar = vazioCampo(atualV) || (k === "material" && atualV === padrao) || (k === "site" && atualV === "outro");
    if (!podeTrocar || atualV === v) continue;
    (dados as Record<string, unknown>)[k] = v;
    preenchidos.push(k);
  }
  if (!dados.tamanho) {
    const t = rotuloTamanho(dados);
    if (t) dados.tamanho = t;
  }
  return { dados, preenchidos };
}

/** Accepts whatever came back from the DB (old projects, partial JSON) and returns a full DadosFonte. */
export function dadosDoJson(json: unknown, url = ""): DadosFonte {
  const base = dadosVazios(url);
  if (!json || typeof json !== "object") return base;
  const o = json as Record<string, unknown>;
  const num = (k: keyof DadosFonte) => (o[k] == null || o[k] === "" ? null : lerNumero(o[k]));
  const str = (k: keyof DadosFonte, d = "") => (typeof o[k] === "string" ? (o[k] as string) : d);
  const lista = (k: keyof DadosFonte) => (Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is string => typeof x === "string") : []);
  const u = str("url", url);
  return {
    url: u,
    site: SITES.includes(o.site as SiteFonte) ? (o.site as SiteFonte) : detectarSite(u),
    nome: str("nome"),
    autor: str("autor"),
    licenca: str("licenca"),
    larguraMm: num("larguraMm"),
    profundidadeMm: num("profundidadeMm"),
    alturaMm: num("alturaMm"),
    pesoG: num("pesoG"),
    material: str("material", "PLA"),
    cores: lista("cores"),
    tempoMin: num("tempoMin"),
    filamentoG: num("filamentoG"),
    placas: num("placas"),
    tamanho: str("tamanho"),
    preco: num("preco"),
    precoPromo: num("precoPromo"),
    descricaoFonte: str("descricaoFonte"),
    imagemFonte: typeof o.imagemFonte === "string" ? o.imagemFonte : null,
    tagsFonte: lista("tagsFonte"),
    diasProducao: num("diasProducao") ?? 3,
  };
}

/** URL-safe slug: "Cute Dragon Egg!" → "cute-dragon-egg". */
export function slugify(s: string, max = 60) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}
