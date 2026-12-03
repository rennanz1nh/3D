import "server-only";
/* Walmart Marketplace (client credentials). The keys come from WALMART_CLIENT_ID/WALMART_CLIENT_SECRET
   or from the admin form (saved in channel_tokens by a server action, never sent back to the browser).
   Access tokens last 15 minutes. */
import type { Db } from "@/lib/db/cliente";
import { ErroCanal, env, expiraEm, lerTokens, pedirJson, salvarTokens, tokenVivo, type Conector, type Tokens } from "../base";
import { mapearPedidoWalmart, type PedidoWalmart } from "../mapas/walmart";

const BASE = "https://marketplace.walmartapis.com";
const SERVICO = "Walmart Marketplace";

export const walmartEnvDefinido = () => !!env("WALMART_CLIENT_ID") && !!env("WALMART_CLIENT_SECRET");

const cabecalhos = () => ({ "WM_SVC.NAME": SERVICO, "WM_QOS.CORRELATION_ID": crypto.randomUUID(), Accept: "application/json" });

/** Asks Walmart for a token: also how keys are tested before saving. */
export async function tokenWalmart(clientId: string, clientSecret: string) {
  const r = await pedirJson<{ access_token: string; expires_in?: number }>("Walmart token", `${BASE}/v3/token`, {
    method: "POST",
    headers: { ...cabecalhos(), Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });
  return { access_token: r.access_token, access_expires_at: expiraEm(r.expires_in, 900) };
}

async function chaves(db: Db): Promise<{ id: string; segredo: string; dados: Tokens }> {
  const dados = (await lerTokens(db, "walmart")) ?? {};
  const id = typeof dados.client_id === "string" ? dados.client_id : env("WALMART_CLIENT_ID");
  const segredo = typeof dados.client_secret === "string" ? dados.client_secret : env("WALMART_CLIENT_SECRET");
  if (!id || !segredo) throw new ErroCanal("Walmart sem Client ID/Secret. Cole as chaves em Configurações ou defina as variáveis.", true);
  return { id, segredo, dados };
}

export const walmart: Conector = {
  canal: "walmart",
  // Keys may live in channel_tokens instead of env vars, so nothing is strictly required here.
  envFaltando: () => [],

  async acesso(db: Db, forcar = false) {
    const { id, segredo, dados } = await chaves(db);
    if (!forcar && tokenVivo(dados)) return { token: dados.access_token!, dados };
    let t;
    try {
      t = await tokenWalmart(id, segredo);
    } catch (e) {
      throw new ErroCanal(`O Walmart recusou as chaves (${e instanceof Error ? e.message : e}).`, true);
    }
    const novo: Tokens = { ...dados, ...t };
    await salvarTokens(db, "walmart", novo);
    return { token: t.access_token, dados: novo };
  },

  async buscarPedidos(db, desde) {
    const { token } = await this.acesso(db);
    const pedidos: PedidoWalmart[] = [];
    let consulta: string | undefined = `?createdStartDate=${encodeURIComponent(desde.toISOString())}&limit=100&productInfo=false`;
    while (consulta && pedidos.length < 500) {
      const r: { list?: { meta?: { nextCursor?: string | null }; elements?: { order?: PedidoWalmart[] } } } = await pedirJson("Walmart orders", `${BASE}/v3/orders${consulta}`, {
        headers: { ...cabecalhos(), "WM_SEC.ACCESS_TOKEN": token },
      });
      pedidos.push(...(r.list?.elements?.order ?? []));
      consulta = r.list?.meta?.nextCursor || undefined;
    }
    return pedidos.map(mapearPedidoWalmart);
  },
};
