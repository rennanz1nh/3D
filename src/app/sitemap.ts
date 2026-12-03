import type { MetadataRoute } from "next";
import { listarProdutos, urlDoSite } from "@/lib/loja/consultas";
import { colecoesDe } from "@/lib/loja/vitrine";

export const revalidate = 3600;

const PAGINAS = [
  { caminho: "", prioridade: 1, freq: "daily" },
  { caminho: "/products", prioridade: 0.9, freq: "daily" },
  { caminho: "/collections", prioridade: 0.7, freq: "weekly" },
  { caminho: "/sale", prioridade: 0.7, freq: "daily" },
  { caminho: "/custom-orders", prioridade: 0.7, freq: "monthly" },
  { caminho: "/contact-us", prioridade: 0.4, freq: "yearly" },
  { caminho: "/shipping-policy", prioridade: 0.3, freq: "yearly" },
  { caminho: "/refund-policy", prioridade: 0.3, freq: "yearly" },
  { caminho: "/privacy-policy", prioridade: 0.2, freq: "yearly" },
  { caminho: "/terms", prioridade: 0.2, freq: "yearly" },
  { caminho: "/accessibility", prioridade: 0.2, freq: "yearly" },
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, produtos] = await Promise.all([urlDoSite(), listarProdutos()]);
  const agora = new Date();
  return [
    ...PAGINAS.map((p) => ({ url: `${site}${p.caminho}`, lastModified: agora, changeFrequency: p.freq, priority: p.prioridade })),
    ...colecoesDe(produtos).map((c) => ({ url: `${site}/collections/${c.slug}`, lastModified: agora, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...produtos.map((p) => ({
      url: `${site}/products/${p.slug}`,
      lastModified: new Date(p.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      ...(p.images.length ? { images: p.images.slice(0, 3) } : {}),
    })),
  ];
}
