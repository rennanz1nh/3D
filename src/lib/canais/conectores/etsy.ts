import "server-only";
/* Etsy Open API v3 (OAuth2 + PKCE). Access tokens last 1 hour; the refresh token (90 days) rotates on
   every refresh, so parallel refreshes in one instance share the request in flight. Every call sends
   x-api-key = "<keystring>:<shared secret>". */
import type { Db } from "@/lib/db/cliente";
import { ErroCanal, env, envFaltando, expiraEm, lerTokens, pedirJson, salvarTokens, tokenVivo, type Conector, type Tokens } from "../base";
import { mapearReciboEtsy, type ReciboEtsy } from "../mapas/etsy";

const ENV = ["ETSY_API_KEY", "ETSY_SHARED_SECRET"];
const API = "https://openapi.etsy.com/v3/application";
export const ESCOPOS_ETSY = ["transactions_r", "transactions_w", "listings_r", "listings_w", "shops_r", "shops_w", "profile_r", "email_r", "address_r"];

const chaveApi = () => `${env("ETSY_API_KEY")}:${env("ETSY_SHARED_SECRET")}`;

async function tokenEtsy(params: Record<string, string>) {
  return pedirJson<{ access_token: string; refresh_token: string; expires_in?: number }>("Etsy OAuth", "https://api.etsy.com/v3/public/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: env("ETSY_API_KEY") }),
  });
}

const etsyGet = <T>(acesso: string, caminho: string) =>
  pedirJson<T>(`Etsy ${caminho.split("?")[0]}`, `${API}${caminho}`, { headers: { "x-api-key": chaveApi(), Authorization: `Bearer ${acesso}`, Accept: "application/json" } });

let renovando: Promise<{ token: string; dados: Tokens }> | null = null;

async function renovar(db: Db, dados: Tokens) {
  let t;
  try {
    t = await tokenEtsy({ grant_type: "refresh_token", refresh_token: String(dados.refresh_token) });
  } catch (e) {
    // Another instance may have just rotated the token: use its result.
    const atual = await lerTokens(db, "etsy");
    if (atual && tokenVivo(atual)) return { token: atual.access_token!, dados: atual };
    throw new ErroCanal(`A renovação do token da Etsy falhou (${e instanceof Error ? e.message : e}). Reconecte a loja.`, true);
  }
  const novo: Tokens = { ...dados, access_token: t.access_token, refresh_token: t.refresh_token, access_expires_at: expiraEm(t.expires_in, 3600), refresh_expires_at: expiraEm(undefined, 90 * 86400) };
  await salvarTokens(db, "etsy", novo);
  return { token: t.access_token, dados: novo };
}

export const etsy: Conector = {
  canal: "etsy",
  envFaltando: () => envFaltando(ENV),

  urlAutorizacao({ redirect, state, desafio }) {
    const p = new URLSearchParams({
      response_type: "code",
      client_id: env("ETSY_API_KEY"),
      redirect_uri: redirect,
      scope: ESCOPOS_ETSY.join(" "),
      state,
      code_challenge: desafio,
      code_challenge_method: "S256",
    });
    return `https://www.etsy.com/oauth/connect?${p}`;
  },

  async trocarCodigo({ params, redirect, verificador }) {
    const code = params.get("code");
    if (!code || !verificador) throw new ErroCanal("A Etsy não mandou o código de autorização.");
    const t = await tokenEtsy({ grant_type: "authorization_code", redirect_uri: redirect, code, code_verifier: verificador });
    const userId = t.access_token.split(".")[0];
    const tokens: Tokens = { access_token: t.access_token, refresh_token: t.refresh_token, access_expires_at: expiraEm(t.expires_in, 3600), refresh_expires_at: expiraEm(undefined, 90 * 86400), user_id: userId };
    // GET /users/{id}/shops returns the shop (older responses wrap it in results[]).
    const r = await etsyGet<{ shop_id?: number; shop_name?: string; results?: { shop_id: number; shop_name: string }[] }>(t.access_token, `/users/${userId}/shops`);
    const loja = r.shop_id ? r : r.results?.[0];
    if (!loja?.shop_id) throw new ErroCanal("Essa conta Etsy não tem loja aberta.");
    tokens.shop_id = String(loja.shop_id);
    return { tokens, conta: { account_name: loja.shop_name ?? "Loja Etsy", shop_id: String(loja.shop_id) } };
  },

  async acesso(db: Db, forcar = false) {
    const dados = await lerTokens(db, "etsy");
    if (!dados?.refresh_token) throw new ErroCanal("Etsy não conectada.", true);
    if (!forcar && tokenVivo(dados)) return { token: dados.access_token!, dados };
    if (!renovando) renovando = renovar(db, dados).finally(() => (renovando = null));
    return renovando;
  },

  async buscarPedidos(db, desde) {
    const { token, dados } = await this.acesso(db);
    const loja = dados.shop_id;
    if (!loja) throw new ErroCanal("Loja Etsy não identificada. Reconecte a conta.", true);
    const recibos: ReciboEtsy[] = [];
    const min = Math.floor(desde.getTime() / 1000);
    for (let offset = 0; offset < 500; offset += 100) {
      const pag = await etsyGet<{ count?: number; results?: ReciboEtsy[] }>(token, `/shops/${loja}/receipts?min_last_modified=${min}&limit=100&offset=${offset}`);
      recibos.push(...(pag.results ?? []));
      if ((pag.results ?? []).length < 100) break;
    }
    return recibos.map(mapearReciboEtsy);
  },
};
