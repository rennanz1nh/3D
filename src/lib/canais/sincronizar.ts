import "server-only";
/* Entry points used by the crons and the "Sincronizar agora" button. Every function is a no-op
   (returns { pulado }) while a channel is disconnected or its env vars are missing, so the crons
   start working the moment an account is connected, with no code changes. */
import type { Db } from "@/lib/db/cliente";
import { dbServico } from "@/lib/db/servidor";
import { atualizarConexao, enviarPush, ErroCanal, lerConexao, lerTokens, nomeCanal, type Conector } from "./base";
import { amazon } from "./conectores/amazon";
import { ebay } from "./conectores/ebay";
import { etsy } from "./conectores/etsy";
import { tiktok } from "./conectores/tiktok";
import { walmart, walmartEnvDefinido } from "./conectores/walmart";
import { gravarPedidos } from "./gravar";
import { janelaSync } from "./regras-sync";
import { CANAIS_VENDA, type CanalVenda, type ResultadoSync } from "./tipos";

export const CONECTORES: Record<CanalVenda, Conector> = { amazon, ebay, etsy, walmart, tiktok };

/** Missing env vars of a channel (Walmart: only when no keys were pasted in the admin either). */
export async function faltandoParaConectar(canal: CanalVenda, db?: Db | null): Promise<string[]> {
  if (canal === "walmart") {
    if (walmartEnvDefinido()) return [];
    const t = db ? await lerTokens(db, "walmart").catch(() => null) : null;
    return t?.client_id ? [] : ["WALMART_CLIENT_ID", "WALMART_CLIENT_SECRET"];
  }
  return CONECTORES[canal].envFaltando();
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Sync recent orders of one channel. */
export async function sincronizarPedidos(canal: CanalVenda, dbOpcional?: Db | null): Promise<ResultadoSync> {
  const db = dbOpcional ?? dbServico();
  if (!db) return { pulado: "sem-servico", detalhe: "SUPABASE_SERVICE_ROLE_KEY não está definida" };
  const conexao = await lerConexao(db, canal);
  if (!conexao || conexao.status === "disconnected") return { pulado: "desconectado" };
  if (conexao.settings?.importar_pedidos === false) return { pulado: "desligado", detalhe: "importação de pedidos desligada nas configurações do canal" };
  const faltando = await faltandoParaConectar(canal, db);
  if (faltando.length) return { pulado: "sem-env", detalhe: `faltam ${faltando.join(", ")}` };

  const inicio = new Date().toISOString();
  try {
    const desde = janelaSync(conexao.last_sync_at, Date.now(), canal === "walmart" ? 72 : 0);
    const pedidos = await CONECTORES[canal].buscarPedidos(db, desde);
    const r = await gravarPedidos(db, canal, pedidos);
    await atualizarConexao(db, canal, { last_sync_at: inicio, last_error: null, ...(conexao.status === "error" ? { status: "connected" } : {}) });
    return { ok: true, vistos: pedidos.length, ...r };
  } catch (e) {
    const erro = msg(e);
    const reconectar = e instanceof ErroCanal && e.reconectar;
    await atualizarConexao(db, canal, { last_error: erro, ...(reconectar ? { status: "error" } : {}) }).catch(() => {});
    // Push only on the first failure in a row (the cron runs every 15 minutes).
    if (!conexao.last_error) {
      if (canal === "ebay" && reconectar) await enviarPush(db, "ebay_reconnect_needed", { error: erro }, "/admin/canais/ebay");
      else await enviarPush(db, "channel_sync_error", { canal: nomeCanal(canal), job: "pedidos-canais", error: erro }, `/admin/canais/${canal}`);
    }
    return { ok: false, erro };
  }
}

/** Every connected channel, one after the other. */
export async function sincronizarTodos(db: Db) {
  const saida: Partial<Record<CanalVenda, ResultadoSync>> = {};
  for (const c of CANAIS_VENDA) saida[c] = await sincronizarPedidos(c, db);
  return saida;
}

export type ResultadoToken = { pulado: string } | { ok: true; expira: string | null } | { ok: false; erro: string };

/** Daily: forces a token refresh on every connected channel and warns on the phone when one fails. */
export async function renovarTokens(db: Db) {
  const saida: Partial<Record<CanalVenda, ResultadoToken>> = {};
  for (const canal of CANAIS_VENDA) {
    const conexao = await lerConexao(db, canal);
    if (!conexao || conexao.status === "disconnected") {
      saida[canal] = { pulado: "desconectado" };
      continue;
    }
    const faltando = await faltandoParaConectar(canal, db);
    if (faltando.length) {
      saida[canal] = { pulado: `faltam ${faltando.join(", ")}` };
      continue;
    }
    try {
      const { dados } = await CONECTORES[canal].acesso(db, true);
      if (conexao.status === "error") await atualizarConexao(db, canal, { status: "connected", last_error: null });
      saida[canal] = { ok: true, expira: (dados.refresh_expires_at as string | null | undefined) ?? dados.access_expires_at ?? null };
    } catch (e) {
      const erro = msg(e);
      await atualizarConexao(db, canal, { status: "error", last_error: erro }).catch(() => {});
      if (canal === "ebay") await enviarPush(db, "ebay_reconnect_needed", { error: erro }, "/admin/canais/ebay");
      else await enviarPush(db, "channel_sync_error", { canal: nomeCanal(canal), job: "tokens", error: erro }, `/admin/canais/${canal}`);
      saida[canal] = { ok: false, erro };
    }
  }
  return saida;
}
