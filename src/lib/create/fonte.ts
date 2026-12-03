/* Reads what a model page (MakerWorld, Printables, Thingiverse…) says about a model: Open Graph
   tags, JSON-LD, Next.js __NEXT_DATA__ and API JSON. Pure: takes HTML/JSON text, returns fields.
   Pages often block servers (Cloudflare 403); then the owner pastes the text instead. */

import { detectarSite, lerNumero, medidasDoTexto, type DadosFonte } from "./campos";

export type Parcial = Partial<DadosFonte>;

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", hellip: "…", mdash: "—", ndash: "–", times: "×" };

export function decodificar(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** HTML → readable plain text (scripts and styles removed, blocks become line breaks). */
export function textoDoHtml(html: string, max = 12000) {
  const t = decodificar(
    html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t\f\v\r]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t.slice(0, max);
}

/** Cloudflare / bot wall instead of the real page. */
export function paginaBloqueada(status: number, html: string) {
  if (status === 403 || status === 429 || status === 503) return true;
  return /<title>\s*(just a moment|attention required|access denied|please wait)/i.test(html) || /cf-chl-|challenge-platform|cf_chl_opt/i.test(html);
}

/** <meta property|name="..." content="..."> → { "og:title": "...", description: "..." } */
export function metaTags(html: string): Record<string, string> {
  const r: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const tag = m[0];
    const chave = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const valor = /content\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? /content\s*=\s*'([^']*)'/i.exec(tag)?.[1];
    if (chave && valor != null && !(chave in r)) r[chave] = decodificar(valor).trim();
  }
  const titulo = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  if (titulo && !r.title) r.title = decodificar(titulo).trim();
  return r;
}

/** JSON blocks embedded in the page: JSON-LD and Next.js __NEXT_DATA__ / Nuxt state. */
export function jsonsDaPagina(html: string): unknown[] {
  const r: unknown[] = [];
  for (const m of html.matchAll(/<script[^>]*(?:type=["']application\/(?:ld\+)?json["']|id=["']__NEXT_DATA__["'])[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      r.push(JSON.parse(m[1].trim()));
    } catch {
      // ignore broken JSON
    }
  }
  return r;
}

type Obj = Record<string, unknown>;
const ehObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Depth-first search for the first object that passes `teste` (bounded, so huge JSON stays fast). */
export function acharObjeto(raiz: unknown, teste: (o: Obj) => boolean, limite = 20000): Obj | null {
  const pilha: unknown[] = [raiz];
  let n = 0;
  while (pilha.length && n++ < limite) {
    const v = pilha.pop();
    if (Array.isArray(v)) {
      for (let i = v.length - 1; i >= 0; i--) pilha.push(v[i]);
    } else if (ehObj(v)) {
      if (teste(v)) return v;
      for (const k of Object.keys(v).reverse()) pilha.push(v[k]);
    }
  }
  return null;
}

/** Bambu/MakerWorld filament colour "#FFC400FF" → "#FFC400". */
const hex = (c: unknown) => {
  const m = /^#?([0-9a-f]{6})/i.exec(str(c));
  return m ? `#${m[1].toUpperCase()}` : "";
};

const unicos = (l: string[]) => [...new Set(l.filter(Boolean))];

/** MakerWorld design JSON (page __NEXT_DATA__ or /api/v1/design-service/design/<id>). */
export function dadosMakerWorld(json: unknown): Parcial | null {
  const d = acharObjeto(json, (o) => "designCreator" in o && ("title" in o || "instances" in o));
  if (!d || (!str(d.title) && !Array.isArray(d.instances))) return null;
  const r: Parcial = {};
  if (str(d.title)) r.nome = str(d.title);
  const criador = ehObj(d.designCreator) ? d.designCreator : null;
  if (criador && str(criador.name)) r.autor = str(criador.name);
  if (str(d.license)) r.licenca = str(d.license);
  if (str(d.summary)) r.descricaoFonte = textoDoHtml(str(d.summary), 4000);
  if (str(d.coverUrl)) r.imagemFonte = str(d.coverUrl);
  if (Array.isArray(d.tags)) r.tagsFonte = d.tags.map(str).filter(Boolean).slice(0, 20);
  const instancias = Array.isArray(d.instances) ? d.instances.filter(ehObj) : [];
  const padrao = instancias.find((i) => i.id === d.defaultInstanceId) ?? instancias[0];
  if (padrao) {
    const seg = lerNumero(padrao.prediction);
    if (seg && seg > 0) r.tempoMin = Math.round(seg / 60);
    const g = lerNumero(padrao.weight);
    if (g && g > 0) r.filamentoG = Math.round(g * 10) / 10;
    const fil = Array.isArray(padrao.instanceFilaments) ? padrao.instanceFilaments.filter(ehObj) : [];
    if (fil.length) {
      const tipos = unicos(fil.map((f) => str(f.type).toUpperCase()));
      if (tipos.length) r.material = tipos.join(" + ");
      const cores = unicos(fil.map((f) => hex(f.color)));
      if (cores.length) r.cores = cores;
    }
    const placas = Array.isArray(padrao.plates) ? padrao.plates.length : lerNumero(padrao.plateCount ?? padrao.platesCnt);
    if (placas) r.placas = placas;
  }
  return r;
}

/** Printables GraphQL "print" object ({ name, user { publicUsername }, license { name }, … }). */
export function dadosPrintables(json: unknown): Parcial | null {
  const p = acharObjeto(json, (o) => "name" in o && ("license" in o || "user" in o) && ("summary" in o || "description" in o || "printDuration" in o));
  if (!p || !str(p.name)) return null;
  const r: Parcial = { nome: str(p.name) };
  const u = ehObj(p.user) ? p.user : null;
  if (u) r.autor = str(u.publicUsername) || str(u.handle) || str(u.name);
  const l = ehObj(p.license) ? p.license : null;
  if (l) r.licenca = str(l.name) || str(l.abbreviation);
  const desc = [str(p.summary), textoDoHtml(str(p.description), 4000)].filter(Boolean).join("\n\n");
  if (desc) r.descricaoFonte = desc;
  const min = lerNumero(p.printDuration);
  if (min && min > 0) r.tempoMin = Math.round(min * 60); // Printables stores hours
  const g = lerNumero(p.weight);
  if (g && g > 0) r.filamentoG = g;
  const img = ehObj(p.image) ? str(p.image.filePath) : "";
  if (img) r.imagemFonte = img.startsWith("http") ? img : `https://media.printables.com/${img.replace(/^\//, "")}`;
  if (Array.isArray(p.tags)) r.tagsFonte = p.tags.map((t) => (ehObj(t) ? str(t.name) : str(t))).filter(Boolean).slice(0, 20);
  return r;
}

/** schema.org Product / 3DModel / CreativeWork in JSON-LD. */
export function dadosJsonLd(json: unknown): Parcial | null {
  const o = acharObjeto(json, (x) => typeof x["@type"] === "string" && /product|3dmodel|creativework|thing/i.test(x["@type"] as string) && !!str(x.name));
  if (!o) return null;
  const r: Parcial = { nome: str(o.name) };
  const autor = ehObj(o.author) ? str(o.author.name) : Array.isArray(o.author) && ehObj(o.author[0]) ? str(o.author[0].name) : str(o.author);
  if (autor) r.autor = autor;
  const lic = str(o.license);
  if (lic) r.licenca = lic;
  if (str(o.description)) r.descricaoFonte = textoDoHtml(str(o.description), 4000);
  const img = Array.isArray(o.image) ? str(o.image[0]) : ehObj(o.image) ? str(o.image.url) : str(o.image);
  if (img) r.imagemFonte = img;
  return r;
}

/** Strips " | MakerWorld", " - Printables.com" and similar from page titles. */
export function limparTitulo(t: string) {
  return t
    .replace(/\s*[|–—-]\s*(makerworld|printables(\.com)?|thingiverse|cults|thangs)[^|]*$/i, "")
    .replace(/\s+by\s+[^|]+$/i, (m) => (m.length < 40 ? "" : m))
    .replace(/^free\s+3d\s+print(ing)?\s+model\s+/i, "")
    .trim();
}

/** Everything we can read from a model page's HTML, without AI. */
export function lerPagina(html: string, url: string): { dados: Parcial; texto: string } {
  const meta = metaTags(html);
  const jsons = jsonsDaPagina(html);
  const dados: Parcial = { url, site: detectarSite(url) };
  for (const j of jsons) {
    const achado = dadosMakerWorld(j) ?? dadosPrintables(j) ?? dadosJsonLd(j);
    if (achado) for (const [k, v] of Object.entries(achado)) if ((dados as Obj)[k] == null && v != null && v !== "") (dados as Obj)[k] = v;
  }
  const titulo = meta["og:title"] || meta["twitter:title"] || meta.title;
  if (!dados.nome && titulo) dados.nome = limparTitulo(titulo);
  const desc = meta["og:description"] || meta.description || meta["twitter:description"];
  if (!dados.descricaoFonte && desc) dados.descricaoFonte = desc;
  const img = meta["og:image"] || meta["twitter:image"];
  if (!dados.imagemFonte && img) dados.imagemFonte = img;
  if (!dados.autor && meta.author) dados.autor = meta.author;
  const texto = textoDoHtml(html);
  const m = medidasDoTexto(`${dados.descricaoFonte ?? ""}\n${texto}`);
  if (m.larguraMm != null) dados.larguraMm = m.larguraMm;
  if (m.profundidadeMm != null) dados.profundidadeMm = m.profundidadeMm;
  if (m.alturaMm != null) dados.alturaMm = m.alturaMm;
  return { dados, texto };
}

/** Fields read from an API JSON (MakerWorld design API, Printables GraphQL). */
export function lerJsonApi(json: unknown, url: string): Parcial | null {
  const achado = dadosMakerWorld(json) ?? dadosPrintables(json);
  if (!achado) return null;
  const r: Parcial = { url, site: detectarSite(url), ...achado };
  const m = medidasDoTexto(achado.descricaoFonte ?? "");
  if (m.larguraMm != null) r.larguraMm = m.larguraMm;
  if (m.profundidadeMm != null) r.profundidadeMm = m.profundidadeMm;
  if (m.alturaMm != null) r.alturaMm = m.alturaMm;
  return r;
}

/** Keys of a partial that hold something (to tell the owner what was read). */
export const camposLidos = (p: Parcial) =>
  (Object.keys(p) as (keyof DadosFonte)[]).filter((k) => k !== "url" && k !== "site" && p[k] != null && p[k] !== "" && !(Array.isArray(p[k]) && !(p[k] as unknown[]).length));
