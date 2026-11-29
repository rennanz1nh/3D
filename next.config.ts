import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The catalog is read from the repo at build time; keep it in the server bundle trace.
  outputFileTracingIncludes: { "/**": ["./catalogo/**/*.json"] },
};

export default nextConfig;
