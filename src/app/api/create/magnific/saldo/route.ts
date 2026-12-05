import { NextResponse, type NextRequest } from "next/server";
import { comMagnific } from "@/lib/create/magnific/mcp";
import { rotaAdmin } from "@/lib/create/magnific/rotas";
import { saldoMagnific } from "@/lib/create/magnific/servico";

/** Saldo de créditos da conta conectada (e desde quando ela está conectada). */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET(req: NextRequest) {
  return rotaAdmin(req, async ({ provedor }) => {
    const conectadoEm = await provedor.conectadoEm();
    if (!(await provedor.temTokens())) return NextResponse.json({ conectado: false });
    const saldo = await comMagnific(provedor, saldoMagnific);
    return NextResponse.json({ conectado: true, conectadoEm, saldo });
  });
}
