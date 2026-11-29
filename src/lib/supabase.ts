import "server-only";
import { CHAVE_PUBLICA as CHAVE_PADRAO, URL_SUPABASE as URL_PADRAO } from "./arquivos";

/* Prophecy Studios data lives in the "prophecy_3d" area of the Supabase project
   prophecy-cosmetic. Tables are private; the site only talks to two functions:
   p3d_listar_filamentos (read) and p3d_salvar_filamento (write, needs the studio password). */

// Both values are public by design (the publishable key is what any browser gets); writes are
// protected by the studio password checked inside the database. Env vars override them.
const URL_SUPABASE = process.env.SUPABASE_URL ?? URL_PADRAO;
const CHAVE = process.env.SUPABASE_PUBLISHABLE_KEY ?? CHAVE_PADRAO;

export const supabaseConfigurado = () => !!(URL_SUPABASE && CHAVE);

export class ErroSupabase extends Error {
  constructor(
    message: string,
    public codigo?: string
  ) {
    super(message);
  }
}

export async function rpc<T>(funcao: string, corpo: Record<string, unknown>, init: { cache?: RequestCache; tags?: string[]; revalidate?: number } = {}): Promise<T> {
  if (!URL_SUPABASE || !CHAVE) throw new ErroSupabase("Supabase não configurado (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY)");
  const res = await fetch(`${URL_SUPABASE}/rest/v1/rpc/${funcao}`, {
    method: "POST",
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
    ...(init.revalidate != null ? { next: { revalidate: init.revalidate, tags: init.tags } } : { cache: init.cache ?? "no-store", next: init.tags ? { tags: init.tags } : undefined }),
  });
  const dados = await res.json().catch(() => null);
  if (!res.ok) throw new ErroSupabase(dados?.message ?? `Erro ${res.status} no Supabase`, dados?.code);
  return dados as T;
}
