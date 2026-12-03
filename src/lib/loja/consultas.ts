import "server-only";
/* Storefront reads (anon client, RLS: only published products, active banners, approved reviews).
   Every query has a timeout and returns an empty/default value on failure, so the store renders
   even with no products or with Supabase down. */
import { cache } from "react";
import { dbPublico } from "@/lib/db/servidor";
import type { Avaliacao, Banner, ConfigLoja } from "./tipos";
import { CAMPOS_VITRINE, lista, type NotaProduto, type ProdutoVitrine } from "./vitrine";

const TEMPO_LIMITE = 6000;
const sinal = () => AbortSignal.timeout(TEMPO_LIMITE);

export const CONFIG_PADRAO: ConfigLoja = {
  id: 1,
  site_name: "Prophecy Studio",
  site_url: null,
  tagline: "Bold 3D printed collectibles & decor — printed to order in Florida.",
  announcement: ["Printed to order in Florida", "Free US shipping over $50", "Custom colors on request", "New drops every week"],
  contact_email: null,
  instagram: null,
  tiktok: null,
  facebook: null,
  free_shipping_over: 50,
  flat_shipping: 5.99,
};

function normalizarProduto(p: ProdutoVitrine): ProdutoVitrine {
  return {
    ...p,
    price: p.price == null ? null : Number(p.price),
    sale_price: p.sale_price == null ? null : Number(p.sale_price),
    stock: Number(p.stock ?? 0),
    production_days: Number(p.production_days ?? 3),
    highlights: lista(p.highlights),
    collections: lista(p.collections),
    tags: lista(p.tags),
    hashtags: lista(p.hashtags),
    images: lista(p.images).filter((u) => typeof u === "string" && u.length > 0),
    colors: lista(p.colors),
    options: lista(p.options),
  };
}

/** All published products (≤ 500). */
export const listarProdutos = cache(async (): Promise<ProdutoVitrine[]> => {
  try {
    const { data, error } = await dbPublico()
      .from("store_products")
      .select(CAMPOS_VITRINE)
      .eq("store_visible", true)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(500)
      .abortSignal(sinal());
    if (error || !data) return [];
    return (data as unknown as ProdutoVitrine[]).map(normalizarProduto);
  } catch {
    return [];
  }
});

export const produtoPorSlug = cache(async (slug: string): Promise<ProdutoVitrine | null> => {
  try {
    const { data, error } = await dbPublico()
      .from("store_products")
      .select(CAMPOS_VITRINE)
      .eq("slug", slug)
      .eq("store_visible", true)
      .eq("status", "active")
      .abortSignal(sinal())
      .maybeSingle();
    if (error || !data) return null;
    return normalizarProduto(data as unknown as ProdutoVitrine);
  } catch {
    return null;
  }
});

export const configLoja = cache(async (): Promise<ConfigLoja> => {
  try {
    const { data, error } = await dbPublico().from("site_settings").select("*").eq("id", 1).abortSignal(sinal()).maybeSingle();
    if (error || !data) return CONFIG_PADRAO;
    const c = data as ConfigLoja;
    return {
      ...CONFIG_PADRAO,
      ...c,
      announcement: lista(c.announcement).filter(Boolean).length ? lista(c.announcement).filter(Boolean) : CONFIG_PADRAO.announcement,
      free_shipping_over: c.free_shipping_over == null ? null : Number(c.free_shipping_over),
      flat_shipping: Number(c.flat_shipping ?? CONFIG_PADRAO.flat_shipping),
    };
  } catch {
    return CONFIG_PADRAO;
  }
});

export const listarBanners = cache(async (placement: Banner["placement"]): Promise<Banner[]> => {
  try {
    const { data, error } = await dbPublico()
      .from("banners")
      .select("id, placement, title, subtitle, cta, link_url, image_url, active, sort_order")
      .eq("placement", placement)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .abortSignal(sinal());
    if (error || !data) return [];
    return data as Banner[];
  } catch {
    return [];
  }
});

export const avaliacoesDe = cache(async (productId: string): Promise<Avaliacao[]> => {
  try {
    const { data, error } = await dbPublico()
      .from("reviews")
      .select("id, product_id, author_name, rating, title, body, approved, created_at")
      .eq("product_id", productId)
      .eq("approved", true)
      .order("created_at", { ascending: false })
      .limit(50)
      .abortSignal(sinal());
    if (error || !data) return [];
    return data as Avaliacao[];
  } catch {
    return [];
  }
});

/** Average rating per product, for the stars on cards. */
export const notasPorProduto = cache(async (): Promise<Record<string, NotaProduto>> => {
  try {
    const { data, error } = await dbPublico().from("reviews").select("product_id, rating").eq("approved", true).limit(5000).abortSignal(sinal());
    if (error || !data) return {};
    const soma: Record<string, { s: number; n: number }> = {};
    for (const r of data as { product_id: string; rating: number }[]) {
      const x = (soma[r.product_id] ??= { s: 0, n: 0 });
      x.s += Number(r.rating) || 0;
      x.n += 1;
    }
    return Object.fromEntries(Object.entries(soma).map(([id, { s, n }]) => [id, { media: s / n, total: n }]));
  } catch {
    return {};
  }
});

export function resumoNotas(avaliacoes: Pick<Avaliacao, "rating">[]): NotaProduto | null {
  if (!avaliacoes.length) return null;
  return { media: avaliacoes.reduce((s, a) => s + a.rating, 0) / avaliacoes.length, total: avaliacoes.length };
}

/** Canonical site URL (no trailing slash). */
export async function urlDoSite() {
  const c = await configLoja();
  return (process.env.NEXT_PUBLIC_SITE_URL || c.site_url || "https://prophecy-studio-sigma.vercel.app").replace(/\/+$/, "");
}
