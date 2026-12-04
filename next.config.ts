import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The catalog is read from the repo at build time; keep it in the server bundle trace.
  outputFileTracingIncludes: { "/**": ["./catalogo/**/*.json"] },
  // The AI product creator sends a picture (≤ ~1 MB as JPEG) plus the current model.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // The studio pages moved under /admin when the store took the root (old links keep working).
  async redirects() {
    return [
      { source: "/produtos", destination: "/admin/modelos", permanent: false },
      { source: "/produtos/:slug*", destination: "/admin/modelos/:slug*", permanent: false },
      { source: "/filamentos", destination: "/admin/filamentos", permanent: false },
      { source: "/perfis", destination: "/admin/perfis", permanent: false },
      { source: "/calculadora", destination: "/admin/calculadora", permanent: false },
    ];
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "wlynwymobvcwxjpozkqi.supabase.co" }] },
};

export default nextConfig;
