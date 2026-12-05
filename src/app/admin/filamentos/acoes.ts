"use server";

import { revalidatePath, updateTag } from "next/cache";
import { carregarFilamentos } from "@/lib/catalogo";
import { filamentoSchema } from "@/lib/schema";
import { ErroSupabase, rpc, supabaseConfigurado } from "@/lib/supabase";

export type ResultadoSalvar = { ok: true } | { ok: false; erro: string };

const erroDeGravacao = (e: unknown): ResultadoSalvar =>
  e instanceof ErroSupabase && e.codigo === "28P01" ? { ok: false, erro: "Senha incorreta." } : { ok: false, erro: "Não consegui salvar agora. Tente de novo em instantes." };

/** Saves one filament in Supabase (prophecy_3d.filamentos) and refreshes every page that uses it. */
export async function salvarFilamento(senha: string, dados: unknown): Promise<ResultadoSalvar> {
  if (!supabaseConfigurado()) return { ok: false, erro: "O banco de dados não está configurado neste ambiente." };
  if (!senha?.trim()) return { ok: false, erro: "Digite a senha do estúdio." };
  const r = filamentoSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: "Confira os campos: " + r.error.issues.map((i) => `${i.path.join(".")} (${i.message})`).join(", ") };
  try {
    await rpc("p3d_salvar_filamento", { senha: senha.trim(), filamento: r.data });
  } catch (e) {
    return erroDeGravacao(e);
  }
  // Prices and colours feed the dashboard, products, calculator and the sidebar printer.
  updateTag("filamentos");
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Changes only how much is left on one roll — what the stock view edits. The other fields come
 * from the roll already in the database, so a quick stock fix can't touch price or temperatures.
 */
export async function salvarEstoqueFilamento(senha: string, id: string, estoqueG: number): Promise<ResultadoSalvar> {
  if (!supabaseConfigurado()) return { ok: false, erro: "O banco de dados não está configurado neste ambiente." };
  if (!senha?.trim()) return { ok: false, erro: "Digite a senha do estúdio." };
  if (!Number.isFinite(estoqueG) || estoqueG < 0) return { ok: false, erro: "Quantidade inválida." };
  const atual = (await carregarFilamentos()).find((f) => f.id === id);
  if (!atual) return { ok: false, erro: "Não encontrei esse rolo." };
  const r = filamentoSchema.safeParse({ ...atual, estoqueG: Math.round(estoqueG) });
  if (!r.success) return { ok: false, erro: "Quantidade inválida." };
  try {
    await rpc("p3d_salvar_filamento", { senha: senha.trim(), filamento: r.data });
  } catch (e) {
    return erroDeGravacao(e);
  }
  updateTag("filamentos");
  revalidatePath("/", "layout");
  return { ok: true };
}
