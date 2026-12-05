import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@modelcontextprotocol/client";
import { MAGNIFIC_ESCOPO, MAGNIFIC_MCP_URL } from "@/lib/create/magnific/oauth";
import { rotaAdmin } from "@/lib/create/magnific/rotas";

/** Começa o login no Magnific: devolve a página do Magnific que o navegador precisa abrir. */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function POST(req: NextRequest) {
  return rotaAdmin(
    req,
    async ({ provedor }) => {
      await provedor.limparSeMudouEndereco();
      const r = await auth(provedor, { serverUrl: MAGNIFIC_MCP_URL, scope: MAGNIFIC_ESCOPO, forceReauthorization: true });
      if (r === "AUTHORIZED" || !provedor.authorizationUrl) return NextResponse.json({ conectado: true });
      return NextResponse.json({ urlAutorizacao: provedor.authorizationUrl.toString() });
    },
    { interativo: true },
  );
}

export function DELETE(req: NextRequest) {
  return rotaAdmin(req, async ({ provedor }) => {
    await provedor.desconectar();
    return NextResponse.json({ conectado: false });
  });
}
