import "server-only";
/* TikTok Shop Partner API (US). Consent link uses the app's service_id; the redirect URL is fixed in the
   Partner Center and points to our /retorno. Access tokens last ~7 days, refresh tokens ~1 year.
   Every API call is signed (HMAC-SHA256, see assinarTikTok) and needs the shop_cipher. */
import type { Db } from "@/lib/db/cliente";
import { ErroCanal, env, envFaltando, lerTokens, salvarTokens, tokenVivo, limparTexto, type Conector, type Tokens } from "../base";
import { mapearPedidoTikTok, type PedidoTikTok } from "../mapas/tiktok";
import { assinarTikTok } from "../tiktok-assinatura";

const ENV = ["TIKTOK_APP_KEY", "TIKTOK_APP_SECRET", "TIKTOK_SERVICE_ID"];
const API = "https://open-api.tiktokglobalshop.com";
const AUTH = "https://auth.tiktok-shops.com";

type RespostaTikTok<T> = { code: number; message?: string; data?: T };
type TokenTikTok = { access_token: string; access_token_expire_in: number; refresh_token: string; refresh_token_expire_in: number; seller_name?: string; open_id?: string };

async function pedirTikTok<T>(rotulo: string, url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(25_000), cache: "no-store" });
  } catch (e) {
    throw new ErroCanal(`${rotulo}: falha de rede (${e instanceof Error ? e.message : e})`);
  }
  const corpo = (await res.json().catch(() => null)) as RespostaTikTok<T> | null;
  if (!res.ok || !corpo || corpo.code !== 0) throw new ErroCanal(`${rotulo}: ${limparTexto(corpo?.message ?? `HTTP ${res.status}`)}`, res.status === 401);
  return corpo.data as T;
}

const segundosParaIso = (s: number) => new Date(s > 1e9 ? s * 1000 : Date.now() + s * 1000).toISOString();

function deToken(t: TokenTikTok, antes: Tokens = {}): Tokens {
  // TikTok returns *_expire_in as a unix timestamp (seconds).
  return { ...antes, access_token: t.access_token, refresh_token: t.refresh_token, access_expires_at: segundosParaIso(t.access_token_expire_in), refresh_expires_at: segundosParaIso(t.refresh_token_expire_in) };
}

async function chamar<T>(acesso: string, caminho: string, opcoes: { metodo?: "GET" | "POST"; consulta?: Record<string, string>; corpo?: unknown; cipher?: string } = {}): Promise<T> {
  const corpo = opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined;
  const consulta: Record<string, string> = {
    app_key: env("TIKTOK_APP_KEY"),
    timestamp: String(Math.floor(Date.now() / 1000)),
    ...(opcoes.cipher ? { shop_cipher: opcoes.cipher } : {}),
    ...(opcoes.consulta ?? {}),
  };
  const sign = assinarTikTok({ caminho, consulta, corpo, segredo: env("TIKTOK_APP_SECRET") });
  return pedirTikTok<T>(`TikTok ${caminho}`, `${API}${caminho}?${new URLSearchParams({ ...consulta, sign })}`, {
    method: opcoes.metodo ?? "GET",
    headers: { "Content-Type": "application/json", "x-tts-access-token": acesso },
    body: corpo,
  });
}

export const tiktok: Conector = {
  canal: "tiktok",
  envFaltando: () => envFaltando(ENV),

  urlAutorizacao({ state }) {
    const base = env("TIKTOK_AUTH_URL") || "https://services.tiktokshops.us/open/authorize";
    return `${base}${base.includes("?") ? "&" : "?"}${new URLSearchParams({ service_id: env("TIKTOK_SERVICE_ID"), state })}`;
  },

  async trocarCodigo({ params }) {
    const code = params.get("code");
    if (!code) throw new ErroCanal("O TikTok Shop não mandou o código de autorização.");
    const q = new URLSearchParams({ app_key: env("TIKTOK_APP_KEY"), app_secret: env("TIKTOK_APP_SECRET"), auth_code: code, grant_type: "authorized_code" });
    const t = await pedirTikTok<TokenTikTok>("TikTok token", `${AUTH}/api/v2/token/get?${q}`);
    const tokens = deToken(t, { open_id: t.open_id ?? null });
    const lojas = await chamar<{ shops?: { id: string; cipher: string; name: string; region?: string }[] }>(t.access_token, "/authorization/202309/shops");
    const loja = lojas.shops?.find((s) => s.region === "US") ?? lojas.shops?.[0];
    if (!loja?.cipher) throw new ErroCanal("Autorizado, mas nenhuma loja veio na autorização do TikTok Shop.");
    tokens.shop_id = loja.id;
    tokens.shop_cipher = loja.cipher;
    return { tokens, conta: { account_name: loja.name ?? t.seller_name ?? "TikTok Shop", shop_id: loja.id } };
  },

  async acesso(db: Db, forcar = false) {
    const dados = await lerTokens(db, "tiktok");
    if (!dados?.refresh_token) throw new ErroCanal("TikTok Shop não conectado.", true);
    if (!forcar && tokenVivo(dados)) return { token: dados.access_token!, dados };
    const q = new URLSearchParams({ app_key: env("TIKTOK_APP_KEY"), app_secret: env("TIKTOK_APP_SECRET"), refresh_token: String(dados.refresh_token), grant_type: "refresh_token" });
    let t: TokenTikTok;
    try {
      t = await pedirTikTok<TokenTikTok>("TikTok refresh", `${AUTH}/api/v2/token/refresh?${q}`);
    } catch (e) {
      throw new ErroCanal(`A renovação do token do TikTok Shop falhou (${e instanceof Error ? e.message : e}). Reconecte a loja.`, true);
    }
    const novo = deToken(t, dados);
    await salvarTokens(db, "tiktok", novo);
    return { token: t.access_token, dados: novo };
  },

  async buscarPedidos(db, desde) {
    const { token, dados } = await this.acesso(db);
    const cipher = typeof dados.shop_cipher === "string" ? dados.shop_cipher : "";
    if (!cipher) throw new ErroCanal("Loja do TikTok Shop não identificada. Reconecte.", true);
    const pedidos: PedidoTikTok[] = [];
    let pagina: string | undefined;
    do {
      const r: { orders?: PedidoTikTok[]; next_page_token?: string } = await chamar(token, "/order/202309/orders/search", {
        metodo: "POST",
        cipher,
        consulta: { page_size: "50", ...(pagina ? { page_token: pagina } : {}) },
        corpo: { update_time_ge: Math.floor(desde.getTime() / 1000) },
      });
      pedidos.push(...(r.orders ?? []));
      pagina = r.next_page_token || undefined;
    } while (pagina && pedidos.length < 500);
    return pedidos.map(mapearPedidoTikTok);
  },
};
