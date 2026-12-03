/* Storefront helpers (pure): slugs, collections, filters, sorting, labels. Used by server pages and
   the client product browser alike. */
import { precoFinal, type ProdutoLoja } from "./tipos";

/** Columns the storefront reads (never cost, filament, sources or channel ids). */
export const CAMPOS_VITRINE =
  "id, slug, name, subtitle, description, highlights, price, sale_price, stock, made_to_order, production_days, sku, category, collections, tags, hashtags, images, video_url, model_url, featured, size_label, width_mm, depth_mm, height_mm, weight_g, material, colors, finish, print_time_min, options, seo_title, seo_description, created_at" as const;

export type ProdutoVitrine = Pick<
  ProdutoLoja,
  | "id"
  | "slug"
  | "name"
  | "subtitle"
  | "description"
  | "highlights"
  | "price"
  | "sale_price"
  | "stock"
  | "made_to_order"
  | "production_days"
  | "sku"
  | "category"
  | "collections"
  | "tags"
  | "hashtags"
  | "images"
  | "video_url"
  | "model_url"
  | "featured"
  | "size_label"
  | "width_mm"
  | "depth_mm"
  | "height_mm"
  | "weight_g"
  | "material"
  | "colors"
  | "finish"
  | "print_time_min"
  | "options"
  | "seo_title"
  | "seo_description"
  | "created_at"
>;

/** Small bag of review numbers for cards. */
export type NotaProduto = { media: number; total: number };

export const ORDENS = [
  { valor: "featured", rotulo: "Featured" },
  { valor: "newest", rotulo: "Newest" },
  { valor: "price-asc", rotulo: "Price: Low to High" },
  { valor: "price-desc", rotulo: "Price: High to Low" },
  { valor: "name", rotulo: "Name A–Z" },
] as const;
export type Ordem = (typeof ORDENS)[number]["valor"];

export const ehOrdem = (v: unknown): v is Ordem => ORDENS.some((o) => o.valor === v);

/** "Nativity Sets & Gifts!" → "nativity-sets-gifts" */
export function slugify(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export const emPromocao = (p: Pick<ProdutoVitrine, "price" | "sale_price">) =>
  p.sale_price != null && p.price != null && p.sale_price > 0 && p.sale_price < p.price;

/** Whole percent off, e.g. 25. */
export const descontoPct = (p: Pick<ProdutoVitrine, "price" | "sale_price">) =>
  emPromocao(p) ? Math.round((1 - (p.sale_price as number) / (p.price as number)) * 100) : 0;

/** Can be bought right now: has a price and is in stock or printed to order. */
export const disponivel = (p: Pick<ProdutoVitrine, "price" | "sale_price" | "stock" | "made_to_order">) =>
  precoFinal(p) > 0 && (p.made_to_order || p.stock > 0);

/** Products that make sense in the store (priced). Products without a price still show as "coming soon". */
export const lista = <T,>(v: T[] | null | undefined) => (Array.isArray(v) ? v : []);

export type Grupo = { slug: string; nome: string; total: number; imagem: string | null };

function agrupar(produtos: ProdutoVitrine[], valores: (p: ProdutoVitrine) => string[]): Grupo[] {
  const mapa = new Map<string, Grupo>();
  for (const p of produtos) {
    for (const bruto of valores(p)) {
      const nome = bruto?.trim();
      if (!nome) continue;
      const slug = slugify(nome);
      if (!slug) continue;
      const g = mapa.get(slug);
      if (g) {
        g.total += 1;
        if (!g.imagem) g.imagem = lista(p.images)[0] ?? null;
      } else mapa.set(slug, { slug, nome, total: 1, imagem: lista(p.images)[0] ?? null });
    }
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

export const colecoesDe = (produtos: ProdutoVitrine[]) => agrupar(produtos, (p) => lista(p.collections));
export const categoriasDe = (produtos: ProdutoVitrine[]) => agrupar(produtos, (p) => (p.category ? [p.category] : []));

export type Filtro = { q?: string; categoria?: string; colecao?: string; ordem?: Ordem; soPromocao?: boolean };

export function combinaBusca(p: ProdutoVitrine, q: string) {
  const termos = normalizar(q).split(/\s+/).filter(Boolean);
  if (!termos.length) return true;
  const texto = normalizar(
    [p.name, p.subtitle, p.category, p.material, ...lista(p.collections), ...lista(p.tags), ...lista(p.colors), p.sku].filter(Boolean).join(" "),
  );
  return termos.every((t) => texto.includes(t));
}

export function ordenarProdutos<T extends ProdutoVitrine>(produtos: T[], ordem: Ordem = "featured"): T[] {
  const novo = (p: T) => Date.parse(p.created_at) || 0;
  const copia = [...produtos];
  switch (ordem) {
    case "price-asc":
      return copia.sort((a, b) => precoFinal(a) - precoFinal(b));
    case "price-desc":
      return copia.sort((a, b) => precoFinal(b) - precoFinal(a));
    case "name":
      return copia.sort((a, b) => a.name.localeCompare(b.name));
    case "newest":
      return copia.sort((a, b) => novo(b) - novo(a));
    default:
      // Featured first, then purchasable, then newest.
      return copia.sort(
        (a, b) => Number(b.featured) - Number(a.featured) || Number(disponivel(b)) - Number(disponivel(a)) || novo(b) - novo(a),
      );
  }
}

export function filtrarProdutos<T extends ProdutoVitrine>(produtos: T[], f: Filtro): T[] {
  const lista_ = produtos.filter((p) => {
    if (f.soPromocao && !emPromocao(p)) return false;
    if (f.categoria && slugify(p.category ?? "") !== f.categoria) return false;
    if (f.colecao && !lista(p.collections).some((c) => slugify(c) === f.colecao)) return false;
    if (f.q && !combinaBusca(p, f.q)) return false;
    return true;
  });
  return ordenarProdutos(lista_, f.ordem);
}

/** Same collection/category first, then the rest; never the product itself. */
export function relacionados<T extends ProdutoVitrine>(produto: T, todos: T[], n = 8): T[] {
  const cols = new Set(lista(produto.collections).map(slugify));
  const cat = slugify(produto.category ?? "");
  const pontos = (p: T) =>
    lista(p.collections).filter((c) => cols.has(slugify(c))).length * 2 + (cat && slugify(p.category ?? "") === cat ? 1 : 0);
  return ordenarProdutos(
    todos.filter((p) => p.id !== produto.id),
    "featured",
  )
    .map((p, i) => ({ p, i, s: pontos(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map((x) => x.p);
}

/** "Made to order · ships in 3–5 business days" or "In stock · ships in 1–2 business days". */
export function textoProducao(p: Pick<ProdutoVitrine, "made_to_order" | "production_days" | "stock">) {
  if (p.made_to_order) {
    const d = Math.max(1, Math.round(p.production_days || 3));
    return { titulo: "Made to order", detalhe: `Printed for you in ${d}–${d + 2} business days, then shipped.` };
  }
  if (p.stock > 0) return { titulo: "In stock", detalhe: "Ships in 1–2 business days." };
  return { titulo: "Sold out", detalhe: "Contact us for a custom print." };
}

/** 125 g → "125 g (4.4 oz)" */
export function pesoTexto(g: number | null | undefined) {
  if (g == null || !Number.isFinite(Number(g)) || Number(g) <= 0) return null;
  const oz = Number(g) / 28.3495;
  return `${Number(g).toLocaleString("en-US", { maximumFractionDigits: 0 })} g (${oz.toLocaleString("en-US", { maximumFractionDigits: 1 })} oz)`;
}

/** Valid option groups (name + at least one value). The `colors` list becomes a "Color" choice
    when the product has no colour option of its own. */
export function opcoesValidas(p: Pick<ProdutoVitrine, "options"> & { colors?: string[] | null }) {
  const grupos = lista(p.options)
    .filter((o) => o && typeof o.name === "string" && o.name.trim() && Array.isArray(o.values))
    .map((o) => ({ name: o.name.trim(), values: o.values.filter((v) => typeof v === "string" && v.trim()) }))
    .filter((o) => o.values.length > 0);
  const cores = lista(p.colors).filter((c) => typeof c === "string" && c.trim());
  if (cores.length > 1 && !grupos.some((g) => /^colou?rs?$/i.test(g.name))) grupos.push({ name: "Color", values: cores });
  return grupos;
}

/** Default categories shown before the shop has products of its own. */
export const CATEGORIAS_PADRAO = [
  { nome: "Figures", slug: "figures", texto: "Characters, creatures & desk heroes" },
  { nome: "Busts", slug: "busts", texto: "Statement pieces with crisp detail" },
  { nome: "Decor", slug: "decor", texto: "Vases, lamps & wall art" },
  { nome: "Gifts", slug: "gifts", texto: "Personalized & made for someone" },
  { nome: "Nativity Sets", slug: "nativity-sets", texto: "Heirloom pieces for the season" },
  { nome: "Keychains", slug: "keychains", texto: "Small, tough & fully custom" },
];

/** Products for the "On sale" rail, biggest discount first. */
export const ofertas = <T extends ProdutoVitrine>(produtos: T[]) =>
  produtos.filter(emPromocao).sort((a, b) => descontoPct(b) - descontoPct(a));

/** Turns a free-text description into paragraphs. */
export const paragrafos = (texto: string | null | undefined) =>
  (texto ?? "")
    .split(/\n\s*\n|\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean);
