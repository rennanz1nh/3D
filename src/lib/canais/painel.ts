import "server-only";
/* Data of the admin channel pages (admin session; tokens are never read here). */
import { headers } from "next/headers";
import { dbSessao, servicoConfigurado } from "@/lib/db/servidor";
import type { ConexaoCanal } from "@/lib/loja/tipos";

export async function carregarConexoes(): Promise<Record<string, ConexaoCanal>> {
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("*");
  return Object.fromEntries(((data ?? []) as ConexaoCanal[]).map((c) => [c.channel, c]));
}

export async function carregarConexao(canal: string): Promise<ConexaoCanal | null> {
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("*").eq("channel", canal).maybeSingle();
  return (data as ConexaoCanal | null) ?? null;
}

/** Which env vars are set (true/false only — values never leave the server). */
export const envDefinidas = (nomes: string[]) => Object.fromEntries(nomes.map((n) => [n, !!process.env[n]?.trim()])) as Record<string, boolean>;

export { servicoConfigurado };

/** https://<host> of the current request (what the providers must have as redirect URL). */
export async function origemSite() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
