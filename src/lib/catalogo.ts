import "server-only";
import fs from "node:fs";
import path from "node:path";
import { mesclarArquivos, type ArquivoNuvem, type ArquivoProduto } from "./arquivos";
import { rpc, supabaseConfigurado } from "./supabase";
import { canaisSchema, configSchema, filamentoSchema, perfilSchema, produtoSchema, type Canal, type Config, type Filamento, type Perfil, type Produto } from "./schema";

/* Reads the catalog straight from the repo (catalogo/). Everything is static: editing a
   JSON file and pushing is how the site gets updated. */

export const RAIZ = path.join(process.cwd(), "catalogo");

function lerJson(arquivo: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(arquivo, "utf8"));
  } catch (e) {
    throw new Error(`JSON inválido em ${path.relative(process.cwd(), arquivo)}: ${(e as Error).message}`);
  }
}

function validar<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, valor: unknown, arquivo: string): T {
  const r = schema.safeParse(valor);
  if (!r.success) {
    const erros = r.error.issues.map((i) => `  • ${i.path.join(".") || "(raiz)"}: ${i.message}`).join("\n");
    throw new Error(`Erro em ${path.relative(process.cwd(), arquivo)}:\n${erros}`);
  }
  return r.data;
}

function jsonsDaPasta(pasta: string) {
  if (!fs.existsSync(pasta)) return [];
  return fs
    .readdirSync(pasta)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(pasta, f));
}

export function getConfig(): Config {
  const f = path.join(RAIZ, "config.json");
  return validar(configSchema, lerJson(f), f);
}

export function getCanais(): Canal[] {
  const f = path.join(RAIZ, "canais.json");
  return validar(canaisSchema, lerJson(f), f);
}

export function getFilamentos(): Filamento[] {
  return jsonsDaPasta(path.join(RAIZ, "filamentos")).map((f) => {
    const v = validar(filamentoSchema, lerJson(f), f);
    if (`${v.id}.json` !== path.basename(f)) throw new Error(`${f}: o id "${v.id}" deve ser igual ao nome do arquivo`);
    return v;
  });
}

/**
 * The filaments we actually have. Source of truth: Supabase (prophecy_3d.filamentos, edited
 * with the Salvar button). catalogo/filamentos/*.json is the seed and the fallback when the
 * database is not configured or unreachable (local builds, tests).
 */
export async function carregarFilamentos(): Promise<Filamento[]> {
  if (!supabaseConfigurado()) return getFilamentos();
  try {
    // Saving from the site refreshes the pages right away (revalidatePath); changes made straight
    // in the database show up within 5 minutes.
    const linhas = await rpc<unknown[]>("p3d_listar_filamentos", {}, { revalidate: 300, tags: ["filamentos"] });
    const lista = (Array.isArray(linhas) ? linhas : []).flatMap((l) => {
      const r = filamentoSchema.safeParse(l);
      return r.success ? [r.data] : [];
    });
    return lista.length ? lista : getFilamentos();
  } catch (e) {
    console.error("Filamentos do Supabase indisponíveis, usando catalogo/filamentos:", (e as Error).message);
    return getFilamentos();
  }
}

export function getPerfis(): Perfil[] {
  return jsonsDaPasta(path.join(RAIZ, "perfis")).map((f) => {
    const v = validar(perfilSchema, lerJson(f), f);
    if (`${v.id}.json` !== path.basename(f)) throw new Error(`${f}: o id "${v.id}" deve ser igual ao nome do arquivo`);
    return v;
  });
}

export type ProdutoCompleto = Produto & {
  /** Photos of the product, as public URLs (Supabase bucket; local copy as fallback). */
  fotos: string[];
  /** Files of the product with their public URL and size (Supabase bucket; local copy as fallback). */
  arquivosDisco: ArquivoProduto[];
  /** Created on the site ("Criar produto com IA"), stored in prophecy_3d.produtos, not in catalogo/. */
  doBanco?: boolean;
};

const IMG = /\.(png|jpe?g|webp|gif|avif)$/i;

export function getProdutos(): ProdutoCompleto[] {
  const pasta = path.join(RAIZ, "produtos");
  if (!fs.existsSync(pasta)) return [];
  const perfis = new Set(getPerfis().map((p) => p.id));
  const canais = new Set(getCanais().map((c) => c.id));

  return fs
    .readdirSync(pasta, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const dir = path.join(pasta, d.name);
      const arq = path.join(dir, "produto.json");
      const p = validar(produtoSchema, lerJson(arq), arq);
      if (p.slug !== d.name) throw new Error(`${arq}: o slug "${p.slug}" deve ser igual ao nome da pasta "${d.name}"`);
      if (!perfis.has(p.impressao.perfil)) throw new Error(`${arq}: perfil "${p.impressao.perfil}" não existe em catalogo/perfis`);
      for (const c of Object.keys(p.venda.precos)) {
        if (!canais.has(c)) throw new Error(`${arq}: canal "${c}" não existe em catalogo/canais.json`);
      }
      const fotosDir = path.join(dir, "fotos");
      const fotos = fs.existsSync(fotosDir)
        ? fs.readdirSync(fotosDir).filter((f) => IMG.test(f)).sort().map((f) => `/catalogo/${p.slug}/fotos/${encodeURIComponent(f)}`)
        : [];
      const arquivosDisco = p.arquivos.map((a) => {
        const abs = path.join(dir, a.caminho);
        const existe = fs.existsSync(abs);
        return {
          ...a,
          existe,
          bytes: existe ? fs.statSync(abs).size : 0,
          url: `/catalogo/${p.slug}/${a.caminho.split("/").map(encodeURIComponent).join("/")}`,
        };
      });
      return { ...p, fotos, arquivosDisco };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function getProduto(slug: string) {
  return getProdutos().find((p) => p.slug === slug) ?? null;
}

/** Everything in the prophecy-3d bucket (produtos/<slug>/...), or null if Supabase is unreachable. */
export async function carregarArquivosNuvem(): Promise<ArquivoNuvem[] | null> {
  if (!supabaseConfigurado()) return null;
  try {
    const lista = await rpc<ArquivoNuvem[]>("p3d_listar_arquivos", {}, { revalidate: 300, tags: ["arquivos"] });
    return Array.isArray(lista) ? lista : null;
  } catch (e) {
    console.warn("Arquivos: usando a cópia local (Supabase indisponível):", (e as Error).message);
    return null;
  }
}

/**
 * Products with photos and files served from Supabase Storage (bucket prophecy-3d). Falls back to
 * the local copy in public/catalogo (scripts/publicar-arquivos.mjs) when the bucket can't be read.
 */
/** Products created on the site (prophecy_3d.produtos), validated like the ones in catalogo/. */
export async function carregarProdutosBanco(): Promise<Produto[]> {
  if (!supabaseConfigurado()) return [];
  try {
    const lista = await rpc<unknown[]>("p3d_listar_produtos", {}, { revalidate: 300, tags: ["produtos"] });
    const perfis = new Set(getPerfis().map((p) => p.id));
    return (Array.isArray(lista) ? lista : []).flatMap((bruto) => {
      const r = produtoSchema.safeParse(bruto);
      if (!r.success || !perfis.has(r.data.impressao.perfil)) {
        console.warn("Produto do banco ignorado (inválido):", (bruto as { slug?: string })?.slug);
        return [];
      }
      return [r.data];
    });
  } catch (e) {
    console.warn("Produtos do banco indisponíveis:", (e as Error).message);
    return [];
  }
}

/**
 * Products of catalogo/ plus the ones created on the site, with photos and files served from
 * Supabase Storage (bucket prophecy-3d). Repo products fall back to the local copy in
 * public/catalogo (scripts/publicar-arquivos.mjs) when the bucket can't be read.
 */
/** Slugs deleted on the site ("Apagar produto"): hidden even when they are in catalogo/. */
export async function carregarRemovidos(): Promise<Set<string>> {
  if (!supabaseConfigurado()) return new Set();
  try {
    const lista = await rpc<string[]>("p3d_listar_removidos", {}, { revalidate: 300, tags: ["produtos"] });
    return new Set(Array.isArray(lista) ? lista : []);
  } catch {
    return new Set();
  }
}

export async function carregarProdutos(): Promise<ProdutoCompleto[]> {
  const [nuvem, banco, removidos] = await Promise.all([carregarArquivosNuvem(), carregarProdutosBanco(), carregarRemovidos()]);
  const locais = getProdutos().filter((p) => !removidos.has(p.slug));
  const daNuvem = (p: Produto) => {
    const { fotos, arquivos } = mesclarArquivos(p.slug, p.arquivos, nuvem ?? []);
    // Without the listing, trust produto.json for site products (their files only live in the bucket).
    return nuvem ? { fotos, arquivosDisco: arquivos } : { fotos, arquivosDisco: arquivos.map((a) => ({ ...a, existe: true })) };
  };
  const slugsLocais = new Set(locais.map((p) => p.slug));
  const doSite: ProdutoCompleto[] = banco.filter((p) => !slugsLocais.has(p.slug)).map((p) => ({ ...p, ...daNuvem(p), doBanco: true }));
  const doRepo = nuvem ? locais.map((p) => ({ ...p, ...daNuvem(p) })) : locais;
  return [...doRepo, ...doSite].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function carregarProduto(slug: string) {
  return (await carregarProdutos()).find((p) => p.slug === slug) ?? null;
}
