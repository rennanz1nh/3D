import "server-only";
import { CHAVE_PUBLICA, SCHEMA_3D, URL_SUPABASE } from "./arquivos";

/* Prophecy Studios data lives in the "prophecy_3d" schema of the shared Supabase project
   (CRM - Cosmetic MKT). Tables are private; the site talks to the prophecy_3d.p3d_* functions
   (reads are public, writes need the studio password checked inside the database). */

const CHAVE = CHAVE_PUBLICA;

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
  if (!URL_SUPABASE || !CHAVE) throw new ErroSupabase("Supabase não configurado (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
  const res = await fetch(`${URL_SUPABASE}/rest/v1/rpc/${funcao}`, {
    method: "POST",
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, "Content-Type": "application/json", "Content-Profile": SCHEMA_3D },
    body: JSON.stringify(corpo),
    ...(init.revalidate != null ? { next: { revalidate: init.revalidate, tags: init.tags } } : { cache: init.cache ?? "no-store", next: init.tags ? { tags: init.tags } : undefined }),
  });
  const dados = await res.json().catch(() => null);
  if (!res.ok) throw new ErroSupabase(dados?.message ?? `Erro ${res.status} no Supabase`, dados?.code);
  return dados as T;
}
