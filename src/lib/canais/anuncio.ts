/* "Site → canal": turns a store product into the fields each marketplace asks for, within each
   channel's limits (pure, tested). Publishing through the APIs is a later step; for now the admin
   copies the fields into the channel's listing form and links the listing id back. */
import { precoFinal, type ProdutoLoja } from "@/lib/loja/tipos";
import type { CanalVenda } from "./tipos";

export type ProdutoAnuncio = Pick<
  ProdutoLoja,
  "id" | "name" | "subtitle" | "description" | "highlights" | "price" | "sale_price" | "sku" | "tags" | "material" | "colors" | "width_mm" | "depth_mm" | "height_mm" | "weight_g" | "images" | "made_to_order" | "production_days" | "channel_ids" | "status" | "slug"
>;

export const LIMITES: Record<CanalVenda, { titulo: number; tags: number; tamanhoTag: number; bullets: number }> = {
  etsy: { titulo: 140, tags: 13, tamanhoTag: 20, bullets: 0 },
  ebay: { titulo: 80, tags: 0, tamanhoTag: 0, bullets: 0 },
  amazon: { titulo: 200, tags: 0, tamanhoTag: 0, bullets: 5 },
  walmart: { titulo: 150, tags: 0, tamanhoTag: 0, bullets: 10 },
  tiktok: { titulo: 255, tags: 0, tamanhoTag: 0, bullets: 0 },
};

export const CRIAR_ANUNCIO: Record<CanalVenda, string> = {
  etsy: "https://www.etsy.com/your/shops/me/listing-editor/create",
  ebay: "https://www.ebay.com/sl/prelist/suggest",
  amazon: "https://sellercentral.amazon.com/product-search",
  walmart: "https://seller.walmart.com/items-and-inventory/add-items",
  tiktok: "https://seller-us.tiktok.com/product/create",
};

/** Cuts at a word boundary, never above the limit. */
export function cortar(s: string, max: number) {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max + 1);
  const espaco = corte.lastIndexOf(" ");
  return (espaco >= max * 0.5 ? corte.slice(0, espaco) : t.slice(0, max)).replace(/[\s,;:–-]+$/, "");
}

/** Price with the channel's markup (%), rounded up to end in .99 (studio rule). */
export function precoCanal(preco: number, acrescimoPct = 0) {
  if (!(preco > 0)) return 0;
  const bruto = preco * (1 + (acrescimoPct || 0) / 100);
  const inteiro = Math.floor(bruto);
  const alvo = inteiro + 0.99;
  return Math.round((alvo >= bruto - 1e-9 ? alvo : inteiro + 1.99) * 100) / 100;
}

const mmParaPol = (mm: number) => (mm / 25.4).toLocaleString("en-US", { maximumFractionDigits: 1 });

export function pacoteAnuncio(canal: CanalVenda, p: ProdutoAnuncio, acrescimoPct = 0) {
  const lim = LIMITES[canal];
  const base = [p.name, p.subtitle].filter(Boolean).join(" – ");
  const titulo = cortar(base || p.name, lim.titulo);
  const medidas = [p.width_mm, p.depth_mm, p.height_mm].every((x) => x != null)
    ? `${mmParaPol(p.width_mm!)} × ${mmParaPol(p.depth_mm!)} × ${mmParaPol(p.height_mm!)} in (${p.width_mm} × ${p.depth_mm} × ${p.height_mm} mm)`
    : null;
  const detalhes = [
    p.material ? `Material: ${p.material}` : null,
    p.colors?.length ? `Colors: ${p.colors.join(", ")}` : null,
    medidas ? `Size: ${medidas}` : null,
    p.made_to_order ? `Made to order: ships in ${p.production_days} business day${p.production_days === 1 ? "" : "s"}` : null,
  ].filter(Boolean) as string[];
  const destaques = (p.highlights ?? []).filter(Boolean);
  const descricao = [p.description?.trim(), destaques.length ? destaques.map((h) => `• ${h}`).join("\n") : null, detalhes.length ? detalhes.join("\n") : null, "3D printed in Florida by Prophecy Studio."]
    .filter(Boolean)
    .join("\n\n");
  const tags = lim.tags
    ? [...new Set((p.tags ?? []).map((t) => t.trim().toLowerCase()).filter((t) => t && t.length <= lim.tamanhoTag))].slice(0, lim.tags)
    : [];
  const bullets = lim.bullets ? [...destaques, ...detalhes].slice(0, lim.bullets).map((b) => cortar(b, 250)) : [];
  return {
    titulo,
    tituloCortado: titulo.length < (base || p.name).length,
    descricao,
    tags,
    bullets,
    preco: precoCanal(precoFinal(p), acrescimoPct),
    sku: p.sku ?? p.slug,
    imagens: p.images ?? [],
    anuncioId: p.channel_ids?.[canal] ?? null,
  };
}
