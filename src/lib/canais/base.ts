import "server-only";
/* Server plumbing shared by the channel connectors: env checks, tokens in prophecy_3d.channel_tokens
   (service_role only — they never reach the browser), channel_connections updates, HTTP and push. */
import type { Db } from "@/lib/db/cliente";
import type { ConexaoCanal } from "@/lib/loja/tipos";
import { INFO_CANAIS } from "./info";
import type { CanalVenda, PedidoCanal } from "./tipos";

/** Whatever each provider gives us; stored as channel_tokens.data. */
export type Tokens = {
  access_token?: string;
  refresh_token?: string;
  /** ISO time the access token stops working. */
  access_expires_at?: string | null;
  refresh_expires_at?: string | null;
  [extra: string]: unknown;
};

export type Conta = { account_name: string | null; shop_id: string | null; settings?: Record<string, unknown> };

export type Conector = {
  canal: CanalVenda;
  /** Required env vars that are not set (Walmart may also use keys saved in the admin). */
  envFaltando(): string[];
  /** OAuth: consent URL. */
  urlAutorizacao?(p: { redirect: string; state: string; desafio: string }): string;
  /** OAuth callback: code → tokens + account name. */
  trocarCodigo?(p: { params: URLSearchParams; redirect: string; verificador?: string }): Promise<{ tokens: Tokens; conta: Conta }>;
  /** Valid access token (refreshes and saves when close to expiring). */
  acesso(db: Db, forcar?: boolean): Promise<{ token: string; dados: Tokens }>;
  /** Orders changed since `desde`, already mapped. */
  buscarPedidos(db: Db, desde: Date): Promise<PedidoCanal[]>;
};

export const envFaltando = (nomes: string[]) => nomes.filter((n) => !process.env[n]?.trim());
export const env = (nome: string) => process.env[nome]?.trim() ?? "";

/** Secret that signs the OAuth state cookie. */
export const segredoEstado = () => env("OAUTH_STATE_SECRET") || env("SUPABASE_SERVICE_ROLE_KEY") || null;

export class ErroCanal extends Error {
  constructor(
    message: string,
    /** true when only a new OAuth consent can fix it (revoked/expired refresh token). */
    public reconectar = false
  ) {
    super(message);
  }
}

/** fetch + JSON with a timeout. Errors carry the HTTP status and a short, token-free slice of the body. */
export async function pedirJson<T>(rotulo: string, url: string, init: RequestInit = {}, timeoutMs = 25_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (e) {
    throw new ErroCanal(`${rotulo}: falha de rede (${e instanceof Error ? e.message : String(e)})`);
  }
  const texto = await res.text();
  if (!res.ok) throw new ErroCanal(`${rotulo}: HTTP ${res.status} ${limparTexto(texto)}`, res.status === 400 || res.status === 401);
  try {
    return (texto ? JSON.parse(texto) : {}) as T;
  } catch {
    throw new ErroCanal(`${rotulo}: resposta inválida`);
  }
}

/** Short error text without anything that looks like a token. */
export function limparTexto(s: string, max = 240) {
  return s
    .replace(/("?(access_token|refresh_token|client_secret|token|code)"?\s*[:=]\s*"?)[^"&,\s}]+/gi, "$1***")
    .replace(/\s+/g, " ")
    .slice(0, max);
}

export const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const expiraEm = (segundos: number | undefined, padrao: number) => new Date(Date.now() + (segundos ?? padrao) * 1000).toISOString();

/** Access token still good for at least 2 minutes? */
export const tokenVivo = (t: Tokens) => !!t.access_token && !!t.access_expires_at && new Date(t.access_expires_at).getTime() > Date.now() + 120_000;

export async function lerTokens(db: Db, canal: CanalVenda): Promise<Tokens | null> {
  const { data, error } = await db.from("channel_tokens").select("data").eq("channel", canal).maybeSingle();
  if (error) throw new ErroCanal(`Não consegui ler os tokens: ${error.message}`);
  const d = (data?.data ?? null) as Tokens | null;
  return d && Object.keys(d).length ? d : null;
}

export async function salvarTokens(db: Db, canal: CanalVenda, dados: Tokens) {
  const { error } = await db
    .from("channel_tokens")
    .upsert({ channel: canal, data: dados, expires_at: dados.access_expires_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "channel" });
  if (error) throw new ErroCanal(`Não consegui salvar os tokens: ${error.message}`);
}

export async function apagarTokens(db: Db, canal: CanalVenda) {
  await db.from("channel_tokens").delete().eq("channel", canal);
}

export async function lerConexao(db: Db, canal: string): Promise<ConexaoCanal | null> {
  const { data } = await db.from("channel_connections").select("*").eq("channel", canal).maybeSingle();
  return (data as ConexaoCanal | null) ?? null;
}

export async function atualizarConexao(db: Db, canal: string, patch: Partial<Omit<ConexaoCanal, "channel">>) {
  const { error } = await db.from("channel_connections").update({ ...patch, updated_at: new Date().toISOString() }).eq("channel", canal);
  if (error) throw new ErroCanal(`Não consegui atualizar a conexão: ${error.message}`);
}

/** Push from a template of prophecy_3d.push_notifications (sent by the database through pg_net). Never throws. */
export async function enviarPush(db: Db, gatilho: string, vars: Record<string, string | number>, clique = "/admin") {
  try {
    await db.rpc("enviar_push", { p_trigger: gatilho, p_vars: Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, String(v)])), p_click: clique });
  } catch {
    // A failed notification must not fail the run.
  }
}

export const nomeCanal = (c: CanalVenda) => INFO_CANAIS[c].nome;
