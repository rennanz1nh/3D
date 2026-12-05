/* Row types of the store tables in schema prophecy_3d (see supabase/migrations/*loja*). */

export type StatusProduto = "draft" | "active" | "archived";

export type ProdutoLoja = {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  description: string | null;
  highlights: string[];
  price: number | null;
  sale_price: number | null;
  cost: number | null;
  stock: number;
  made_to_order: boolean;
  production_days: number;
  sku: string | null;
  category: string | null;
  collections: string[];
  tags: string[];
  hashtags: string[];
  images: string[];
  video_url: string | null;
  model_url: string | null;
  store_visible: boolean;
  featured: boolean;
  status: StatusProduto;
  /** "Small" | "Medium" | "Large" | free text. */
  size_label: string | null;
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  weight_g: number | null;
  material: string | null;
  colors: string[];
  finish: string | null;
  print_time_min: number | null;
  filament_g: number | null;
  source_url: string | null;
  source_site: string | null;
  source_author: string | null;
  source_license: string | null;
  /** Slug of the studio 3D model (/admin/modelos/<slug>). */
  studio_slug: string | null;
  /** Variants, e.g. [{ name: "Color", values: ["Red", "Blue"] }]. */
  options: { name: string; values: string[] }[];
  seo_title: string | null;
  seo_description: string | null;
  /** Listing ids per channel, e.g. { etsy: "123", ebay: "456" }. */
  channel_ids: Record<string, string>;
  /** Marketplace title, when it differs from the store name (tab "Especificações"). */
  commercial_name: string | null;
  /** Tab "Especificações": { nomes, valores } — see src/lib/loja/specs.ts. */
  marketplace_specs: Record<string, unknown>;
  /** Tab "HTML": rich description (inline tables, eBay-safe). */
  html_description: string | null;
  /** Look of the generated HTML: { title, subtitle, palette, includeCover, photos }. */
  html_settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export const CANAIS_PEDIDO = ["Site", "Etsy", "eBay", "Amazon", "Walmart", "TikTok Shop", "Instagram", "Manual"] as const;
export type CanalPedido = (typeof CANAIS_PEDIDO)[number];

export const STATUS_PEDIDO = ["novo", "imprimindo", "pronto", "enviado", "entregue", "cancelado", "reembolsado"] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];

export type Pedido = {
  id: string;
  order_number: number;
  channel: CanalPedido;
  channel_order_id: string | null;
  status: StatusPedido;
  payment_status: "pendente" | "pago" | "reembolsado" | "falhou";
  client_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  shipping_address: { line1?: string; line2?: string; city?: string; state?: string; zip?: string; country?: string } | null;
  country: string | null;
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  fees: number;
  total: number;
  currency: string;
  carrier: string | null;
  tracking_number: string | null;
  notes: string | null;
  placed_at: string;
  shipped_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ItemPedido = {
  id: string;
  order_id: string;
  product_id: string | null;
  name: string;
  sku: string | null;
  options: Record<string, string> | null;
  quantity: number;
  unit_price: number;
};

export type Cliente = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  instagram: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;
  source: string | null;
  tags: string[];
  notes: string | null;
  created_at: string;
};

export type Avaliacao = {
  id: string;
  product_id: string;
  author_name: string;
  rating: number;
  title: string | null;
  body: string | null;
  approved: boolean;
  created_at: string;
};

export type Banner = {
  id: string;
  placement: "hero" | "mid" | "popup";
  title: string | null;
  subtitle: string | null;
  cta: string | null;
  link_url: string | null;
  image_url: string | null;
  active: boolean;
  sort_order: number;
};

export type ConfigLoja = {
  id: 1;
  site_name: string;
  site_url: string | null;
  tagline: string | null;
  announcement: string[];
  contact_email: string | null;
  instagram: string | null;
  tiktok: string | null;
  facebook: string | null;
  free_shipping_over: number | null;
  flat_shipping: number;
};

export const CANAIS = ["amazon", "ebay", "etsy", "walmart", "tiktok", "instagram", "stripe"] as const;
export type Canal = (typeof CANAIS)[number];

export type ConexaoCanal = {
  channel: Canal;
  status: "disconnected" | "connected" | "error";
  account_name: string | null;
  shop_id: string | null;
  connected_at: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  settings: Record<string, unknown>;
};

export type Campanha = {
  id: string;
  name: string;
  channel: string;
  status: string;
  daily_budget: number | null;
  spend: number;
  sales: number;
  orders: number;
  product_ids: string[];
  starts_at: string | null;
  ends_at: string | null;
  notes: string | null;
  created_at: string;
};

export type ArteCreate = { id: string; tipo: string; titulo: string; url: string; prompt?: string };

export type ProjetoCreate = {
  id: string;
  product_id: string | null;
  title: string;
  source_url: string | null;
  source_data: Record<string, unknown>;
  base_image: string | null;
  arts: ArteCreate[];
  copy: { titulo?: string; descricao?: string; bullets?: string[]; tags?: string[]; hashtags?: string[]; legenda?: string };
  status: string;
  created_at: string;
  updated_at: string;
};

export type PostSocial = {
  id: string;
  product_id: string | null;
  platform: string;
  kind: "post" | "reel" | "story" | "carousel";
  caption: string | null;
  hashtags: string[];
  media: string[];
  status: "rascunho" | "agendado" | "publicado" | "falhou";
  scheduled_at: string | null;
  published_at: string | null;
  external_id: string | null;
  error: string | null;
  created_at: string;
};

/** Price the customer pays (sale price when lower). */
export const precoFinal = (p: Pick<ProdutoLoja, "price" | "sale_price">) =>
  p.sale_price != null && p.price != null && p.sale_price > 0 && p.sale_price < p.price ? p.sale_price : (p.price ?? 0);

/** "120 × 80 × 45 mm" (W × D × H) or null. */
export function medidasTexto(p: Pick<ProdutoLoja, "width_mm" | "depth_mm" | "height_mm">) {
  const v = [p.width_mm, p.depth_mm, p.height_mm];
  if (v.every((x) => x == null)) return null;
  return `${v.map((x) => (x == null ? "?" : Number(x).toLocaleString("en-US", { maximumFractionDigits: 1 }))).join(" × ")} mm`;
}

/** Same measurements in inches for US buyers: "4.7 × 3.1 × 1.8 in". */
export function medidasPolegadas(p: Pick<ProdutoLoja, "width_mm" | "depth_mm" | "height_mm">) {
  const v = [p.width_mm, p.depth_mm, p.height_mm];
  if (v.every((x) => x == null)) return null;
  return `${v.map((x) => (x == null ? "?" : (Number(x) / 25.4).toLocaleString("en-US", { maximumFractionDigits: 1 }))).join(" × ")} in`;
}
