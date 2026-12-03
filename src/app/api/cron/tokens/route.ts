import type { NextRequest } from "next/server";
import { rodarCron } from "@/lib/canais/cron";
import { renovarTokens } from "@/lib/canais/sincronizar";

/** Daily: refreshes the tokens of every connected channel; on failure marks the channel "error" and
    pushes ebay_reconnect_needed (eBay) or channel_sync_error (the others). */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  return rodarCron(req, "tokens", async (db) => {
    const resultado = await renovarTokens(db);
    const valores = Object.values(resultado);
    const status = valores.some((r) => r && "ok" in r && r.ok === false) ? "erro" : valores.every((r) => r && "pulado" in r) ? "pulado" : "ok";
    return { status, resultado };
  });
}
