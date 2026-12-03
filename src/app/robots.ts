import type { MetadataRoute } from "next";
import { urlDoSite } from "@/lib/loja/consultas";

export const revalidate = 3600;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await urlDoSite();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/login", "/api/", "/cart", "/checkout"] },
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
