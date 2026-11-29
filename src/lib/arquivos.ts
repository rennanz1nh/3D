/* Product files live in the Supabase Storage bucket "prophecy-3d" (project prophecy-cosmetic),
   under produtos/<slug>/<caminho>, where <caminho> is "arquivos/..." or "fotos/...".
   - list (public): public.p3d_listar_arquivos()
   - write (studio password): edge function "p3d-arquivos" (supabase/functions/p3d-arquivos)
   This module is pure and safe for the browser. */

// Public by design (any browser gets them); writes are protected by the studio password.
export const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://wtsvvdyomltsmtxvafru.supabase.co";
export const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_LAqlmazOjjHv3vYukBd8hw_ecHFjnok";
export const BUCKET = "prophecy-3d";

export type TipoArquivo = "3mf" | "stl" | "step" | "scad" | "svg" | "outro";

/** One object of the bucket, as returned by p3d_listar_arquivos. */
export type ArquivoNuvem = { produto: string; caminho: string; bytes: number; atualizadoEm?: string };

/** A file as the product page shows it. */
export type ArquivoProduto = {
  caminho: string;
  url: string;
  bytes: number;
  existe: boolean;
  tipo: TipoArquivo;
  descricao?: string;
  slot?: number;
  /** In the bucket but not listed in produto.json (sent from the site). */
  extra?: boolean;
};

const IMG = /\.(png|jpe?g|webp|gif|avif)$/i;
export const ehImagem = (nome: string) => IMG.test(nome);

export function urlArquivo(produto: string, caminho: string) {
  return `${URL_SUPABASE}/storage/v1/object/public/${BUCKET}/produtos/${produto}/${caminho.split("/").map(encodeURIComponent).join("/")}`;
}

export function tipoPorExtensao(nome: string): TipoArquivo {
  const ext = nome.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "stp") return "step";
  return (["3mf", "stl", "step", "scad", "svg"] as const).find((t) => t === ext) ?? "outro";
}

/** Bucket-safe file name: no accents, only letters, digits, dot, dash, underscore and space. */
export function nomeSeguro(nome: string) {
  const limpo = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._ -]+/g, "-")
    .replace(/[- ]*-[- ]*/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(0, 120);
  return limpo || "arquivo";
}

/** Where an uploaded file goes: pictures to fotos/, everything else to arquivos/. */
export function caminhoParaEnvio(nome: string) {
  const n = nomeSeguro(nome);
  return `${ehImagem(n) ? "fotos" : "arquivos"}/${n}`;
}

/**
 * Builds the photo and file lists of a product from the bucket listing. produto.json still
 * says which files belong to the product (type, AMS slot, description); files in the bucket
 * that it does not list are shown after them as extras.
 */
export function mesclarArquivos(
  slug: string,
  listados: { caminho: string; tipo: TipoArquivo; descricao?: string; slot?: number }[],
  nuvem: ArquivoNuvem[]
): { fotos: string[]; arquivos: ArquivoProduto[] } {
  const doProduto = nuvem.filter((a) => a.produto === slug);
  const porCaminho = new Map(doProduto.map((a) => [a.caminho, a]));
  const fotos = doProduto
    .filter((a) => a.caminho.startsWith("fotos/") && ehImagem(a.caminho))
    .map((a) => a.caminho)
    .sort()
    .map((c) => urlArquivo(slug, c));
  const conhecidos = new Set(listados.map((a) => a.caminho));
  const arquivos: ArquivoProduto[] = [
    ...listados.map((a) => {
      const n = porCaminho.get(a.caminho);
      return { ...a, existe: !!n, bytes: n?.bytes ?? 0, url: urlArquivo(slug, a.caminho) };
    }),
    ...doProduto
      .filter((a) => a.caminho.startsWith("arquivos/") && !conhecidos.has(a.caminho))
      .sort((a, b) => a.caminho.localeCompare(b.caminho))
      .map((a) => ({ caminho: a.caminho, tipo: tipoPorExtensao(a.caminho), existe: true, bytes: a.bytes, url: urlArquivo(slug, a.caminho), extra: true })),
  ];
  return { fotos, arquivos };
}
