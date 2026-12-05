import "server-only";
import { dbServico } from "@/lib/db/servidor";
import type { LinhaConexao, LojaConexao } from "./oauth";

/** Linha única (id = 1) de prophecy_3d.magnific_connection: só o service_role encosta nela. */

const VAZIA: LinhaConexao = {
  client_information: null,
  redirect_url: null,
  tokens: null,
  code_verifier: null,
  pending_state: null,
  pending_state_expires_at: null,
  pending_user_id: null,
  folder_reference: null,
  connected_by: null,
  connected_at: null,
};

function servico() {
  const db = dbServico();
  if (!db) throw new Error("Falta a variável SUPABASE_SERVICE_ROLE_KEY na Vercel: sem ela o login do Magnific não pode ser guardado.");
  return db;
}

export const lojaConexao: LojaConexao = {
  async carregar() {
    const { data, error } = await servico()
      .from("magnific_connection")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error(`Não foi possível ler a conexão do Magnific: ${error.message}`);
    return { ...VAZIA, ...((data as Partial<LinhaConexao> | null) ?? {}) };
  },
  async salvar(mudanca) {
    const { error } = await servico()
      .from("magnific_connection")
      .upsert({ id: 1, ...mudanca, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) throw new Error(`Não foi possível salvar a conexão do Magnific: ${error.message}`);
  },
};
