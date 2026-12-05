/* Store product form (store_products): draft state ↔ row, validation, and "Importar de um Modelo 3D".
   Pure functions (produto.test.ts). */
import { custoDoProduto, precoSugerido } from "@/lib/calculo";
import type { Canal, Config, Filamento, Produto } from "@/lib/schema";
import type { ProdutoLoja, StatusProduto } from "@/lib/loja/tipos";
import type { ProdutoSpecs } from "@/lib/loja/specs";
import { avisosTags, lerHashtags, lerLista, lerNumero, numParaTexto, slugify } from "./texto";

export const TAMANHOS = ["Small", "Medium", "Large"] as const;
export const MATERIAIS_LOJA = ["PLA", "PLA Silk", "PLA Matte", "PLA+", "PETG", "TPU", "ABS", "ASA", "PLA-CF", "Resina"] as const;
export const ACABAMENTOS = ["Matte", "Silk / brilho", "Fosco texturizado", "Lixado", "Pintado à mão", "Multicolor (AMS)"] as const;
export const SITES_ORIGEM = ["MakerWorld", "Printables", "Thingiverse", "Cults3D", "Própria (Prophecy)", "Outro"] as const;
export const LICENCAS = [
  "Própria",
  "Licença comercial comprada",
  "CC BY",
  "CC BY-SA",
  "CC0 / domínio público",
  "Standard Digital File License (MakerWorld)",
  "CC BY-NC (não comercial)",
  "Verificar",
] as const;

export const STATUS_PRODUTO_LABEL: Record<StatusProduto, string> = { draft: "Rascunho", active: "Ativo", archived: "Arquivado" };

/** Licences that don't allow selling prints. */
export const licencaNaoComercial = (l: string | null | undefined) => !!l && /\bNC\b|não comercial|non-?commercial/i.test(l);

export type Opcao = { name: string; values: string[] };

/** Form state: numbers as typed text, lists as arrays. */
export type RascunhoProduto = {
  id: string | null;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  highlights: string;
  price: string;
  sale_price: string;
  cost: string;
  stock: string;
  made_to_order: boolean;
  production_days: string;
  sku: string;
  category: string;
  collections: string[];
  tags: string[];
  hashtags: string[];
  images: string[];
  video_url: string;
  model_url: string;
  store_visible: boolean;
  featured: boolean;
  status: StatusProduto;
  size_label: string;
  width_mm: string;
  depth_mm: string;
  height_mm: string;
  weight_g: string;
  material: string;
  colors: string[];
  finish: string;
  print_time_min: string;
  filament_g: string;
  source_url: string;
  source_site: string;
  source_author: string;
  source_license: string;
  studio_slug: string;
  options: Opcao[];
  seo_title: string;
  seo_description: string;
  channel_ids: Record<string, string>;
  /** Marketplace title, when it differs from the store name (tab "Especificações"). */
  commercial_name: string;
  /** Tab "Especificações": values of src/lib/loja/specs.ts. */
  marketplace_specs: Record<string, unknown>;
  /** Tab "HTML": the generated rich description. */
  html_description: string;
  /** Look of the generated HTML (title, subtitle, palette, includeCover, photos). */
  html_settings: Record<string, unknown>;
};

export function rascunhoVazio(): RascunhoProduto {
  return {
    id: null,
    slug: "",
    name: "",
    subtitle: "",
    description: "",
    highlights: "",
    price: "",
    sale_price: "",
    cost: "",
    stock: "0",
    made_to_order: true,
    production_days: "3",
    sku: "",
    category: "",
    collections: [],
    tags: [],
    hashtags: [],
    images: [],
    video_url: "",
    model_url: "",
    store_visible: false,
    featured: false,
    status: "draft",
    size_label: "",
    width_mm: "",
    depth_mm: "",
    height_mm: "",
    weight_g: "",
    material: "PLA",
    colors: [],
    finish: "",
    print_time_min: "",
    filament_g: "",
    source_url: "",
    source_site: "",
    source_author: "",
    source_license: "",
    studio_slug: "",
    options: [],
    seo_title: "",
    seo_description: "",
    channel_ids: {},
    commercial_name: "",
    marketplace_specs: {},
    html_description: "",
    html_settings: {},
  };
}

export function paraRascunho(p: ProdutoLoja): RascunhoProduto {
  const t = (v: string | null | undefined) => v ?? "";
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    subtitle: t(p.subtitle),
    description: t(p.description),
    highlights: (p.highlights ?? []).join("\n"),
    price: numParaTexto(p.price),
    sale_price: numParaTexto(p.sale_price),
    cost: numParaTexto(p.cost),
    stock: numParaTexto(p.stock) || "0",
    made_to_order: !!p.made_to_order,
    production_days: numParaTexto(p.production_days),
    sku: t(p.sku),
    category: t(p.category),
    collections: p.collections ?? [],
    tags: p.tags ?? [],
    hashtags: p.hashtags ?? [],
    images: p.images ?? [],
    video_url: t(p.video_url),
    model_url: t(p.model_url),
    store_visible: !!p.store_visible,
    featured: !!p.featured,
    status: p.status,
    size_label: t(p.size_label),
    width_mm: numParaTexto(p.width_mm),
    depth_mm: numParaTexto(p.depth_mm),
    height_mm: numParaTexto(p.height_mm),
    weight_g: numParaTexto(p.weight_g),
    material: t(p.material),
    colors: p.colors ?? [],
    finish: t(p.finish),
    print_time_min: numParaTexto(p.print_time_min),
    filament_g: numParaTexto(p.filament_g),
    source_url: t(p.source_url),
    source_site: t(p.source_site),
    source_author: t(p.source_author),
    source_license: t(p.source_license),
    studio_slug: t(p.studio_slug),
    options: Array.isArray(p.options) ? p.options.map((o) => ({ name: o.name ?? "", values: o.values ?? [] })) : [],
    seo_title: t(p.seo_title),
    seo_description: t(p.seo_description),
    channel_ids: p.channel_ids ?? {},
    commercial_name: t(p.commercial_name),
    marketplace_specs: p.marketplace_specs ?? {},
    html_description: t(p.html_description),
    html_settings: p.html_settings ?? {},
  };
}

export type LinhaProduto = Omit<ProdutoLoja, "id" | "created_at" | "updated_at">;

/** Draft → row for insert/update. */
export function doRascunho(r: RascunhoProduto): LinhaProduto {
  const txt = (v: string) => (v.trim() ? v.trim() : null);
  const num = (v: string) => lerNumero(v);
  const int = (v: string) => {
    const x = lerNumero(v);
    return x == null ? null : Math.round(x);
  };
  return {
    slug: slugify(r.slug || r.name),
    name: r.name.trim(),
    subtitle: txt(r.subtitle),
    description: txt(r.description),
    highlights: r.highlights
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    price: num(r.price),
    sale_price: num(r.sale_price),
    cost: num(r.cost),
    stock: Math.max(0, int(r.stock) ?? 0),
    made_to_order: r.made_to_order,
    production_days: Math.max(0, int(r.production_days) ?? 0),
    sku: txt(r.sku)?.toUpperCase() ?? null,
    category: txt(r.category),
    collections: lerLista(r.collections),
    tags: lerLista(r.tags),
    hashtags: lerHashtags(r.hashtags),
    images: r.images.filter(Boolean),
    video_url: txt(r.video_url),
    model_url: txt(r.model_url),
    store_visible: r.store_visible,
    featured: r.featured,
    status: r.status,
    size_label: txt(r.size_label),
    width_mm: num(r.width_mm),
    depth_mm: num(r.depth_mm),
    height_mm: num(r.height_mm),
    weight_g: num(r.weight_g),
    material: txt(r.material),
    colors: lerLista(r.colors),
    finish: txt(r.finish),
    print_time_min: int(r.print_time_min),
    filament_g: num(r.filament_g),
    source_url: txt(r.source_url),
    source_site: txt(r.source_site),
    source_author: txt(r.source_author),
    source_license: txt(r.source_license),
    studio_slug: txt(r.studio_slug),
    options: r.options.map((o) => ({ name: o.name.trim(), values: lerLista(o.values) })).filter((o) => o.name && o.values.length),
    seo_title: txt(r.seo_title),
    seo_description: txt(r.seo_description),
    channel_ids: Object.fromEntries(Object.entries(r.channel_ids).filter(([, v]) => v && v.trim())),
    commercial_name: txt(r.commercial_name),
    marketplace_specs: r.marketplace_specs ?? {},
    html_description: txt(r.html_description),
    html_settings: r.html_settings ?? {},
  };
}

/** Blocking errors (can't save) and warnings (can save). */
export function validarRascunho(r: RascunhoProduto) {
  const erros: string[] = [];
  const avisos: string[] = [];
  const linha = doRascunho(r);
  if (!linha.name) erros.push("Dê um nome ao produto.");
  if (!linha.slug) erros.push("O endereço (slug) não pode ficar vazio.");
  for (const [rotulo, v] of [
    ["Preço", r.price],
    ["Preço promocional", r.sale_price],
    ["Custo", r.cost],
    ["Largura", r.width_mm],
    ["Profundidade", r.depth_mm],
    ["Altura", r.height_mm],
    ["Peso", r.weight_g],
    ["Filamento", r.filament_g],
    ["Tempo de impressão", r.print_time_min],
    ["Estoque", r.stock],
    ["Dias de produção", r.production_days],
  ] as const) {
    if (v.trim() && lerNumero(v) == null) erros.push(`${rotulo}: "${v}" não é um número.`);
    else if ((lerNumero(v) ?? 0) < 0) erros.push(`${rotulo} não pode ser negativo.`);
  }
  if (linha.sale_price != null && linha.price != null && linha.sale_price >= linha.price) avisos.push("O preço promocional só aparece quando é menor que o preço.");
  const publicar = r.store_visible && r.status === "active";
  if (publicar && !(linha.price && linha.price > 0)) erros.push("Para enviar para a loja, preencha o preço.");
  if (publicar && !linha.images.length) avisos.push("Produto na loja sem foto.");
  if (linha.price != null && linha.cost != null && linha.price > 0 && linha.cost >= linha.price) avisos.push("O custo é maior ou igual ao preço: vende no prejuízo.");
  if (licencaNaoComercial(linha.source_license)) avisos.push("A licença do modelo é não comercial: não dá para vender a impressão.");
  avisos.push(...avisosTags(linha.tags));
  if (linha.seo_title && linha.seo_title.length > 60) avisos.push("Título SEO com mais de 60 caracteres (o Google corta).");
  if (linha.seo_description && linha.seo_description.length > 160) avisos.push("Descrição SEO com mais de 160 caracteres (o Google corta).");
  return { erros, avisos };
}

/** Margin of a price over the cost (0.4 = 40%), null when unknown. */
export function margemDe(preco: number | null, custo: number | null) {
  if (preco == null || custo == null || !(preco > 0)) return null;
  return (preco - custo) / preco;
}

// ── Importar de um Modelo 3D (studio catalog → store product) ────────────────

/** What the product form needs from a studio model (computed on the server from carregarProdutos()). */
export type ModeloImportavel = {
  slug: string;
  nome: string;
  categoria: string;
  resumo: string;
  tags: string[];
  fotos: string[];
  /** Filament per unit (g). */
  gramas: number;
  /** Print time per unit (min). */
  minutos: number;
  dimensoes: { x: number; y: number; z: number } | null;
  cores: string[];
  material: string | null;
  fonte: string | null;
  licenca: string | null;
  /** Cost per unit from src/lib/calculo.ts. */
  custo: number | null;
  /** Suggested direct price (x.99) for the target margin. */
  precoSugerido: number | null;
};

const LICENCA_TIPO: Record<Produto["licenca"]["tipo"], string> = {
  propria: "Própria",
  comercial: "Licença comercial comprada",
  "nao-comercial": "CC BY-NC (não comercial)",
  verificar: "Verificar",
};

export function siteDaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host.includes("makerworld")) return "MakerWorld";
  if (host.includes("printables")) return "Printables";
  if (host.includes("thingiverse")) return "Thingiverse";
  if (host.includes("cults3d")) return "Cults3D";
  return "Outro";
}

/** Studio model → importable summary (server side: needs the filaments, config and the direct-sale channel). */
export function modeloImportavel(p: Produto & { fotos: string[] }, filamentos: Filamento[], config: Config, canal: Canal | null): ModeloImportavel {
  const un = Math.max(1, p.impressao.unidadesPorMesa || 1);
  const byId = new Map(filamentos.map((f) => [f.id, f]));
  const fils = p.impressao.ams.map((a) => byId.get(a.filamento)).filter((f): f is Filamento => !!f);
  let custo: number | null = null;
  try {
    custo = Math.round(custoDoProduto(p, filamentos, config).total * 100) / 100;
  } catch {
    custo = null;
  }
  const fonte = p.licenca.fonte && /^https?:\/\//.test(p.licenca.fonte) ? p.licenca.fonte : null;
  return {
    slug: p.slug,
    nome: p.nome,
    categoria: p.categoria,
    resumo: p.resumo,
    tags: p.tags,
    fotos: p.fotos,
    gramas: Math.round((p.impressao.ams.reduce((s, a) => s + a.gramas, 0) / un) * 10) / 10,
    minutos: Math.round(p.impressao.tempoMin / un),
    dimensoes: p.dimensoesMm ?? null,
    cores: [...new Set(fils.map((f) => f.cor))],
    material: [...new Set(fils.map((f) => f.material))].join(" + ") || null,
    fonte,
    licenca: LICENCA_TIPO[p.licenca.tipo] ?? null,
    custo,
    precoSugerido: custo != null && canal ? precoSugerido(custo, canal, config.margemAlvoPct, config.impostoPct) : null,
  };
}

/** Fills a draft with a studio model (keeps what the admin already typed when the model has nothing). */
export function rascunhoDoModelo(m: ModeloImportavel, base: RascunhoProduto = rascunhoVazio()): RascunhoProduto {
  const ou = (novo: string | null | undefined, velho: string) => (novo != null && novo !== "" ? novo : velho);
  const numOu = (novo: number | null | undefined, velho: string) => (novo != null && Number.isFinite(novo) && novo > 0 ? String(novo) : velho);
  return {
    ...base,
    name: ou(m.nome, base.name),
    slug: base.slug || slugify(m.nome || m.slug),
    description: ou(m.resumo, base.description),
    category: ou(m.categoria, base.category),
    tags: base.tags.length ? base.tags : lerLista(m.tags),
    images: base.images.length ? base.images : m.fotos.filter((f) => /^https?:\/\//.test(f)),
    filament_g: numOu(m.gramas, base.filament_g),
    // The printed part weighs about the filament it uses (supports/purge aside).
    weight_g: base.weight_g || numOu(m.gramas, ""),
    print_time_min: numOu(m.minutos, base.print_time_min),
    width_mm: numOu(m.dimensoes?.x, base.width_mm),
    depth_mm: numOu(m.dimensoes?.y, base.depth_mm),
    height_mm: numOu(m.dimensoes?.z, base.height_mm),
    colors: base.colors.length ? base.colors : m.cores,
    material: ou(m.material, base.material),
    cost: numOu(m.custo, base.cost),
    price: base.price || (m.precoSugerido ? String(m.precoSugerido) : ""),
    source_url: ou(m.fonte, base.source_url),
    source_site: base.source_site || (m.fonte ? (siteDaUrl(m.fonte) ?? "") : "Própria (Prophecy)"),
    source_license: ou(m.licenca, base.source_license),
    studio_slug: m.slug,
  };
}

/** The slice of the draft that the "Especificações" and "HTML" tabs read and write. */
export function produtoSpecsDoRascunho(r: RascunhoProduto): ProdutoSpecs {
  return {
    name: r.name, sku: r.sku, category: r.category, description: r.description, highlights: r.highlights,
    tags: r.tags, hashtags: r.hashtags, colors: r.colors, material: r.material, finish: r.finish,
    size_label: r.size_label, width_mm: r.width_mm, depth_mm: r.depth_mm, height_mm: r.height_mm, weight_g: r.weight_g,
    production_days: r.production_days, made_to_order: r.made_to_order, price: r.price, sale_price: r.sale_price,
    seo_title: r.seo_title, seo_description: r.seo_description, source_license: r.source_license, source_url: r.source_url,
    source_author: r.source_author, commercial_name: r.commercial_name,
  };
}
