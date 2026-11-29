import "server-only";
import fs from "node:fs";
import path from "node:path";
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
  /** Photos found in catalogo/produtos/<slug>/fotos, as public URLs. */
  fotos: string[];
  /** Files that actually exist on disk, with their public URL and size. */
  arquivosDisco: { caminho: string; url: string; bytes: number; existe: boolean; tipo: Produto["arquivos"][number]["tipo"]; descricao?: string; slot?: number }[];
  /** Zip with the whole arquivos/ folder, built by scripts/publicar-arquivos.mjs (null when there are no files). */
  zipUrl: string | null;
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
      const temArquivos = fs.existsSync(path.join(dir, "arquivos")) && fs.readdirSync(path.join(dir, "arquivos")).length > 0;
      return { ...p, fotos, arquivosDisco, zipUrl: temArquivos ? `/catalogo/${p.slug}/${p.slug}-arquivos.zip` : null };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function getProduto(slug: string) {
  return getProdutos().find((p) => p.slug === slug) ?? null;
}
