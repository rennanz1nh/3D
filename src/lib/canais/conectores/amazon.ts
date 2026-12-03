import "server-only";
/* Amazon Selling Partner API (US store) with Login with Amazon. Seller consent:
   sellercentral.amazon.com/apps/authorize/consent → our /retorno gets spapi_oauth_code + selling_partner_id.
   The refresh token does not expire (until the seller revokes it); access tokens last 1 hour. */
import type { Db } from "@/lib/db/cliente";
import { ErroCanal, env, envFaltando, espera, expiraEm, lerTokens, pedirJson, salvarTokens, tokenVivo, type Conector, type Tokens } from "../base";
import { amazonImportavel, mapearPedidoAmazon, type ItemAmazon, type PedidoAmazon } from "../mapas/amazon";
import type { PedidoCanal } from "../tipos";

const HOST = "https://sellingpartnerapi-na.amazon.com";
/** Amazon.com (US). Prophecy sells in the US only. */
export const MARKETPLACE_EUA = "ATVPDKIKX0DER";
const ENV = ["AMAZON_LWA_CLIENT_ID", "AMAZON_LWA_CLIENT_SECRET", "AMAZON_APP_ID"];

async function lwa(params: Record<string, string>) {
  const r = await pedirJson<{ access_token: string; refresh_token?: string; expires_in?: number }>("Login with Amazon", "https://api.amazon.com/auth/o2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: env("AMAZON_LWA_CLIENT_ID"), client_secret: env("AMAZON_LWA_CLIENT_SECRET") }),
  });
  return r;
}

async function spGet<T>(token: string, caminho: string): Promise<T> {
  for (let tentativa = 0; ; tentativa++) {
    try {
      return await pedirJson<T>(`SP-API ${caminho.split("?")[0]}`, `${HOST}${caminho}`, { headers: { "x-amz-access-token": token, Accept: "application/json" } });
    } catch (e) {
      if (tentativa < 3 && e instanceof Error && e.message.includes("HTTP 429")) {
        await espera(2000 * (tentativa + 1));
        continue;
      }
      throw e;
    }
  }
}

export const amazon: Conector = {
  canal: "amazon",
  envFaltando: () => envFaltando(ENV),

  urlAutorizacao({ redirect, state }) {
    const p = new URLSearchParams({ application_id: env("AMAZON_APP_ID"), state, redirect_uri: redirect });
    if (env("AMAZON_APP_BETA") === "true") p.set("version", "beta");
    return `https://sellercentral.amazon.com/apps/authorize/consent?${p}`;
  },

  async trocarCodigo({ params }) {
    const code = params.get("spapi_oauth_code");
    if (!code) throw new ErroCanal("A Amazon não mandou o código de autorização (spapi_oauth_code).");
    const t = await lwa({ grant_type: "authorization_code", code });
    if (!t.refresh_token) throw new ErroCanal("A Amazon não devolveu o refresh token.");
    const vendedor = params.get("selling_partner_id");
    const tokens: Tokens = { access_token: t.access_token, refresh_token: t.refresh_token, access_expires_at: expiraEm(t.expires_in, 3600), selling_partner_id: vendedor };
    let nome: string | null = null;
    try {
      const part = await spGet<{ payload?: { marketplace?: { id?: string }; storeName?: string }[] }>(t.access_token, "/sellers/v1/marketplaceParticipations");
      nome = part.payload?.find((p) => p.marketplace?.id === MARKETPLACE_EUA)?.storeName ?? part.payload?.[0]?.storeName ?? null;
    } catch {
      // The store name is a nicety; the connection works without it.
    }
    return { tokens, conta: { account_name: nome ?? (vendedor ? `Vendedor ${vendedor}` : "Amazon"), shop_id: vendedor, settings: { marketplace_id: MARKETPLACE_EUA } } };
  },

  async acesso(db: Db, forcar = false) {
    const dados = await lerTokens(db, "amazon");
    if (!dados?.refresh_token) throw new ErroCanal("Amazon não conectada.", true);
    if (!forcar && tokenVivo(dados)) return { token: dados.access_token!, dados };
    const t = await lwa({ grant_type: "refresh_token", refresh_token: dados.refresh_token });
    const novo: Tokens = { ...dados, access_token: t.access_token, access_expires_at: expiraEm(t.expires_in, 3600), ...(t.refresh_token ? { refresh_token: t.refresh_token } : {}) };
    await salvarTokens(db, "amazon", novo);
    return { token: t.access_token, dados: novo };
  },

  async buscarPedidos(db, desde) {
    const { token } = await this.acesso(db);
    const pedidos: PedidoAmazon[] = [];
    let proximo: string | undefined;
    do {
      const caminho = proximo
        ? `/orders/v0/orders?MarketplaceIds=${MARKETPLACE_EUA}&NextToken=${encodeURIComponent(proximo)}`
        : `/orders/v0/orders?MarketplaceIds=${MARKETPLACE_EUA}&LastUpdatedAfter=${encodeURIComponent(desde.toISOString())}&MaxResultsPerPage=100`;
      const pag = await spGet<{ payload?: { Orders?: PedidoAmazon[]; NextToken?: string } }>(token, caminho);
      pedidos.push(...(pag.payload?.Orders ?? []));
      proximo = pag.payload?.NextToken;
    } while (proximo && pedidos.length < 500);

    // Items are only needed for new orders that can be imported (getOrderItems: 0.5 req/s);
    // orders we already have only get status updates.
    const conhecidos = new Set<string>();
    const ids = pedidos.map((o) => o.AmazonOrderId);
    for (let i = 0; i < ids.length; i += 100) {
      const { data } = await db.from("orders").select("channel_order_id").eq("channel", "Amazon").in("channel_order_id", ids.slice(i, i + 100));
      for (const r of data ?? []) conhecidos.add(r.channel_order_id as string);
    }
    const saida: PedidoCanal[] = [];
    for (const o of pedidos) {
      if (conhecidos.has(o.AmazonOrderId) || !amazonImportavel(o)) {
        saida.push(mapearPedidoAmazon(o, []));
        continue;
      }
      const itens = await spGet<{ payload?: { OrderItems?: ItemAmazon[] } }>(token, `/orders/v0/orders/${encodeURIComponent(o.AmazonOrderId)}/orderItems`);
      saida.push(mapearPedidoAmazon(o, itens.payload?.OrderItems ?? []));
      await espera(2100);
    }
    return saida;
  },
};
