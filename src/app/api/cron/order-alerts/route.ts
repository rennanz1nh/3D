import type { NextRequest } from "next/server";
import { reenviarNtfy, rodarCron } from "@/lib/canais/cron";

/** Every 10 min: marks the "Nova venda" pushes the database sent (order_alerts + pg_net responses) as
    sent/failed and resends the failed ones from here, up to 4 attempts in 2 days (same as Cosmetic). */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Pendente = { order_id: string; payload: Record<string, unknown>; attempts: number; last_error: string | null };

export async function GET(req: NextRequest) {
  return rodarCron(req, "order-alerts", async (db) => {
    const { data, error } = await db.rpc("retry_order_alerts", { p_max_attempts: 4 });
    if (error) throw new Error(`retry_order_alerts: ${error.message}`);
    const lista = (data ?? []) as Pendente[];
    let enviados = 0;
    const falhas: string[] = [];
    for (const a of lista) {
      const r = await reenviarNtfy(a.payload as Parameters<typeof reenviarNtfy>[0]);
      const agora = new Date().toISOString();
      await db
        .from("order_alerts")
        .update(r.ok ? { status: "sent", sent_at: agora, attempts: a.attempts + 1, last_error: null, updated_at: agora } : { status: "failed", attempts: a.attempts + 1, last_error: r.erro, updated_at: agora })
        .eq("order_id", a.order_id);
      if (r.ok) enviados++;
      else falhas.push(r.erro);
    }
    return { status: lista.length ? (falhas.length ? "erro" : "ok") : "pulado", resultado: { pendentes: lista.length, reenviados: enviados, falhas } };
  });
}
