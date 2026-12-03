"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OPCOES_DB, SUPABASE_CHAVE, SUPABASE_URL } from "./config";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, "prophecy_3d", "prophecy_3d">;

let unico: Db | null = null;

/** Browser client (admin pages): carries the logged-in session from the cookies. */
export function dbNavegador(): Db {
  if (!unico) unico = createBrowserClient(SUPABASE_URL, SUPABASE_CHAVE, OPCOES_DB) as unknown as Db;
  return unico;
}
