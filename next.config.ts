import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The catalog is read from the repo at build time; keep it in the server bundle trace.
  outputFileTracingIncludes: { "/**": ["./catalogo/**/*.json"] },
  // The AI product creator sends a picture (≤ ~1 MB as JPEG) plus the current model.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
