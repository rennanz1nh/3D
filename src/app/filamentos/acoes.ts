"use server";

import { revalidatePath } from "next/cache";
import { filamentoSchema } from "@/lib/schema";
import { ErroSupabase, rpc, supabaseConfigurado } from "@/lib/supabase";

export type ResultadoSalvar = { ok: true } | { ok: false; erro: string };

/** Saves one filament in Supabase (prophecy_3d.filamentos) and refreshes every page that uses it. */
export async function salvarFilamento(senha: string, dados: unknown): Promise<ResultadoSalvar> {
  if (!supabaseConfigurado()) return { ok: false, erro: "O banco de dados não está configurado neste ambiente." };
  if (!senha?.trim()) return { ok: false, erro: "Digite a senha do estúdio." };
  const r = filamentoSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: "Confira os campos: " + r.error.issues.map((i) => `${i.path.join(".")} (${i.message})`).join(", ") };
  try {
    await rpc("p3d_salvar_filamento", { senha: senha.trim(), filamento: r.data });
  } catch (e) {
    if (e instanceof ErroSupabase && e.codigo === "28P01") return { ok: false, erro: "Senha incorreta." };
    return { ok: false, erro: "Não consegui salvar agora. Tente de novo em instantes." };
  }
  // Prices and colours feed the dashboard, products, calculator and the sidebar printer.
  revalidatePath("/", "layout");
  return { ok: true };
}
