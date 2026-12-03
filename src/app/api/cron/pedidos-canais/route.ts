import type { NextRequest } from "next/server";
import { rodarCron } from "@/lib/canais/cron";
import { sincronizarTodos } from "@/lib/canais/sincronizar";

/** Every 15 min (vercel.json): new/changed orders of every connected channel → prophecy_3d.orders.
    Disconnected channels are skipped, so this starts working as soon as an account is connected. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  return rodarCron(req, "pedidos-canais", async (db) => {
    const resultado = await sincronizarTodos(db);
    const valores = Object.values(resultado);
    const status = valores.some((r) => r && "ok" in r && r.ok === false) ? "erro" : valores.every((r) => r && "pulado" in r) ? "pulado" : "ok";
    return { status, resultado };
  });
}
