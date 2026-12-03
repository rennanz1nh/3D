import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { OPCOES_DB, SUPABASE_CHAVE, SUPABASE_URL } from "./config";
import type { Db } from "./cliente";

/** Server client with the visitor's session (server components, actions, route handlers). */
export async function dbSessao(): Promise<Db> {
  const loja = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_CHAVE, {
    ...OPCOES_DB,
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) loja.set(name, value, options);
        } catch {
          // Called from a server component: the proxy refreshes the session instead.
        }
      },
    },
  }) as unknown as Db;
}

/** Anonymous client for the storefront (no cookies, so pages can be cached). */
export function dbPublico(): Db {
  return createClient(SUPABASE_URL, SUPABASE_CHAVE, { ...OPCOES_DB, auth: { persistSession: false } }) as unknown as Db;
}

/** service_role client: crons, webhooks, OAuth callbacks. Null when the key is not set on Vercel. */
export function dbServico(): Db | null {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) return null;
  return createClient(SUPABASE_URL, chave, { ...OPCOES_DB, auth: { persistSession: false } }) as unknown as Db;
}

export const servicoConfigurado = () => !!process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Logged-in user and whether they are a studio admin. */
export async function usuarioAtual() {
  const db = await dbSessao();
  const { data } = await db.auth.getUser();
  if (!data.user) return { usuario: null, admin: false };
  const { data: admin } = await db.rpc("is_admin");
  return { usuario: data.user, admin: admin === true };
}
