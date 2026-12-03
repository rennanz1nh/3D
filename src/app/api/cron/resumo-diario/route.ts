import type { NextRequest } from "next/server";
import { enviarPush } from "@/lib/canais/base";
import { rodarCron } from "@/lib/canais/cron";
import { diasResumo, horaNY, varsResumo } from "@/lib/canais/resumo";

/** Daily at 8 pm New York: daily_report push with today's and yesterday's revenue and orders.
    Vercel crons run in UTC, so vercel.json calls this at 00:00 and 01:00 UTC and only the run that
    lands on 8 pm New York (EDT or EST) sends; ?forcar=1 sends at any hour. */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  return rodarCron(req, "resumo-diario", async (db) => {
    const agora = new Date();
    if (horaNY(agora) !== 20 && req.nextUrl.searchParams.get("forcar") !== "1") return { status: "pulado", resultado: `agora são ${horaNY(agora)}h em Nova York` };
    const { ontem } = diasResumo(agora);
    const { data, error } = await db.from("orders").select("total, status, placed_at").gte("placed_at", ontem.de.toISOString()).limit(5000);
    if (error) throw new Error(`orders: ${error.message}`);
    const vars = varsResumo(data ?? [], agora);
    await enviarPush(db, "daily_report", vars, "/admin/pedidos");
    return { resultado: vars };
  });
}
