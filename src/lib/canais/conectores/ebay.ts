import "server-only";
/* eBay (Sell Fulfillment API). Consent at auth.ebay.com with the RuName as redirect_uri; the RuName's
   "auth accepted URL" on the eBay developer site points to our /retorno. Access tokens last 2 hours,
   refresh tokens 18 months (the daily cron refreshes and warns when eBay refuses). */
import type { Db } from "@/lib/db/cliente";
import { ErroCanal, env, envFaltando, expiraEm, lerTokens, pedirJson, salvarTokens, tokenVivo, type Conector, type Tokens } from "../base";
import { mapearPedidoEbay, type PedidoEbay } from "../mapas/ebay";

const ENV = ["EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET", "EBAY_RU_NAME"];
export const ESCOPOS_EBAY = [
  "https://api.ebay.com/oauth/api_scope",
  "https://api.ebay.com/oauth/api_scope/sell.fulfillment",
  "https://api.ebay.com/oauth/api_scope/sell.inventory",
  "https://api.ebay.com/oauth/api_scope/sell.account.readonly",
  "https://api.ebay.com/oauth/api_scope/sell.finances",
  "https://api.ebay.com/oauth/api_scope/sell.marketing",
  "https://api.ebay.com/oauth/api_scope/commerce.identity.readonly",
];

const basico = () => `Basic ${Buffer.from(`${env("EBAY_CLIENT_ID")}:${env("EBAY_CLIENT_SECRET")}`).toString("base64")}`;

async function token(params: Record<string, string>) {
  return pedirJson<{ access_token: string; refresh_token?: string; expires_in?: number; refresh_token_expires_in?: number }>(
    "eBay OAuth",
    "https://api.ebay.com/identity/v1/oauth2/token",
    { method: "POST", headers: { Authorization: basico(), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) }
  );
}

export const ebay: Conector = {
  canal: "ebay",
  envFaltando: () => envFaltando(ENV),

  urlAutorizacao({ state }) {
    const p = new URLSearchParams({ client_id: env("EBAY_CLIENT_ID"), response_type: "code", redirect_uri: env("EBAY_RU_NAME"), scope: ESCOPOS_EBAY.join(" "), state });
    return `https://auth.ebay.com/oauth2/authorize?${p}`;
  },

  async trocarCodigo({ params }) {
    const code = params.get("code");
    if (!code) throw new ErroCanal("O eBay não mandou o código de autorização.");
    const t = await token({ grant_type: "authorization_code", code, redirect_uri: env("EBAY_RU_NAME") });
    if (!t.refresh_token) throw new ErroCanal("O eBay não devolveu o refresh token.");
    const tokens: Tokens = {
      access_token: t.access_token,
      refresh_token: t.refresh_token,
      access_expires_at: expiraEm(t.expires_in, 7200),
      refresh_expires_at: expiraEm(t.refresh_token_expires_in, 47_304_000),
    };
    let usuario: { username?: string; userId?: string } = {};
    try {
      usuario = await pedirJson("eBay Identity", "https://apiz.ebay.com/commerce/identity/v1/user/", { headers: { Authorization: `Bearer ${t.access_token}` } });
    } catch {
      // Name is optional.
    }
    return { tokens, conta: { account_name: usuario.username ?? "Conta eBay", shop_id: usuario.userId ?? null } };
  },

  async acesso(db: Db, forcar = false) {
    const dados = await lerTokens(db, "ebay");
    if (!dados?.refresh_token) throw new ErroCanal("eBay não conectado.", true);
    if (!forcar && tokenVivo(dados)) return { token: dados.access_token!, dados };
    let t;
    try {
      t = await token({ grant_type: "refresh_token", refresh_token: dados.refresh_token, scope: ESCOPOS_EBAY.join(" ") });
    } catch (e) {
      throw new ErroCanal(`A renovação do token do eBay falhou (${e instanceof Error ? e.message : e}). Reconecte a conta.`, true);
    }
    const novo: Tokens = { ...dados, access_token: t.access_token, access_expires_at: expiraEm(t.expires_in, 7200) };
    await salvarTokens(db, "ebay", novo);
    return { token: t.access_token, dados: novo };
  },

  async buscarPedidos(db, desde) {
    const { token: acesso } = await this.acesso(db);
    const pedidos: PedidoEbay[] = [];
    const filtro = `lastmodifieddate:[${desde.toISOString()}..]`;
    let url: string | undefined = `https://api.ebay.com/sell/fulfillment/v1/order?filter=${encodeURIComponent(filtro)}&limit=100`;
    while (url && pedidos.length < 500) {
      const pag: { orders?: PedidoEbay[]; next?: string } = await pedirJson("eBay getOrders", url, { headers: { Authorization: `Bearer ${acesso}`, Accept: "application/json" } });
      pedidos.push(...(pag.orders ?? []));
      url = pag.next;
    }
    return pedidos.map(mapearPedidoEbay);
  },
};
