"use server";

import { revalidatePath } from "next/cache";
import { atualizarConexao, ErroCanal, salvarTokens } from "@/lib/canais/base";
import { tokenWalmart } from "@/lib/canais/conectores/walmart";
import { sincronizarPedidos } from "@/lib/canais/sincronizar";
import { ehCanalVenda } from "@/lib/canais/tipos";
import { dbServico, dbSessao, usuarioAtual } from "@/lib/db/servidor";

async function exigirAdmin() {
  const { admin } = await usuarioAtual();
  if (!admin) throw new Error("Só admins.");
}

/** "Sincronizar agora": same code as the 15-minute cron, for one channel. */
export async function sincronizarAgora(canal: string): Promise<{ ok: boolean; mensagem: string }> {
  await exigirAdmin();
  if (!ehCanalVenda(canal)) return { ok: false, mensagem: "Canal desconhecido." };
  const r = await sincronizarPedidos(canal);
  revalidatePath(`/admin/canais`, "layout");
  if ("pulado" in r) {
    const motivo = { desconectado: "o canal está desconectado", "sem-servico": "falta SUPABASE_SERVICE_ROLE_KEY na Vercel", "sem-env": r.detalhe ?? "faltam variáveis", desligado: "a importação está desligada nas Configurações" }[r.pulado];
    return { ok: false, mensagem: `Nada feito: ${motivo}.` };
  }
  if (!r.ok) return { ok: false, mensagem: `Erro: ${r.erro}` };
  return { ok: true, mensagem: `${r.vistos} pedido(s) lidos · ${r.novos} novo(s) · ${r.atualizados} atualizado(s)${r.ignorados ? ` · ${r.ignorados} ainda não pagos/cancelados` : ""}.` };
}

export type EstadoForm = { ok?: boolean; mensagem?: string } | null;

/** Walmart keys pasted in the admin: tested against Walmart, then saved in channel_tokens (service_role).
    They are never sent back to the browser. */
export async function salvarChavesWalmart(_antes: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirAdmin();
  const id = String(form.get("client_id") ?? "").trim();
  const segredo = String(form.get("client_secret") ?? "").trim();
  if (!id || !segredo) return { ok: false, mensagem: "Preencha Client ID e Client Secret." };
  const db = dbServico();
  if (!db) return { ok: false, mensagem: "Falta SUPABASE_SERVICE_ROLE_KEY na Vercel: sem ela as chaves não podem ser guardadas." };
  try {
    const t = await tokenWalmart(id, segredo);
    await salvarTokens(db, "walmart", { client_id: id, client_secret: segredo, ...t });
    await atualizarConexao(db, "walmart", { status: "connected", connected_at: new Date().toISOString(), last_error: null, account_name: String(form.get("nome") ?? "").trim() || "Walmart Marketplace" });
  } catch (e) {
    return { ok: false, mensagem: e instanceof ErroCanal ? `O Walmart recusou as chaves: ${e.message}` : "Não consegui falar com o Walmart." };
  }
  revalidatePath(`/admin/canais`, "layout");
  return { ok: true, mensagem: "Chaves conferidas e salvas. Walmart conectado." };
}

/** Channel preferences (channel_connections.settings, admin session). */
export async function salvarConfigCanal(canal: string, settings: Record<string, unknown>): Promise<{ ok: boolean; mensagem: string }> {
  await exigirAdmin();
  if (!ehCanalVenda(canal)) return { ok: false, mensagem: "Canal desconhecido." };
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("settings").eq("channel", canal).maybeSingle();
  const { error } = await db.from("channel_connections").update({ settings: { ...((data?.settings as object) ?? {}), ...settings } }).eq("channel", canal);
  if (error) return { ok: false, mensagem: error.message };
  revalidatePath(`/admin/canais`, "layout");
  return { ok: true, mensagem: "Salvo." };
}

/** Links (or unlinks, with "") a store product to its listing id on a channel (store_products.channel_ids). */
export async function vincularAnuncio(produtoId: string, canal: string, anuncioId: string): Promise<{ ok: boolean; mensagem: string }> {
  await exigirAdmin();
  if (!ehCanalVenda(canal)) return { ok: false, mensagem: "Canal desconhecido." };
  const db = await dbSessao();
  const { data, error: e1 } = await db.from("store_products").select("channel_ids").eq("id", produtoId).maybeSingle();
  if (e1 || !data) return { ok: false, mensagem: "Produto não encontrado." };
  const ids = { ...((data.channel_ids as Record<string, string>) ?? {}) };
  const limpo = anuncioId.trim();
  if (limpo) ids[canal] = limpo;
  else delete ids[canal];
  const { error } = await db.from("store_products").update({ channel_ids: ids }).eq("id", produtoId);
  if (error) return { ok: false, mensagem: error.message };
  revalidatePath(`/admin/canais/${canal}`, "layout");
  return { ok: true, mensagem: limpo ? "Anúncio vinculado." : "Vínculo removido." };
}
