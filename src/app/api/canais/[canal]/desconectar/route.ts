import { NextResponse, type NextRequest } from "next/server";
import { apagarTokens, atualizarConexao } from "@/lib/canais/base";
import { mesmaOrigem, validarAdmin, voltar } from "@/lib/canais/rotas";
import { dbServico } from "@/lib/db/servidor";

/** Admin "Desconectar" (form POST): deletes the tokens and marks the channel disconnected. */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ canal: string }> }) {
  if (!mesmaOrigem(req)) return NextResponse.json({ erro: "Origem inválida" }, { status: 403 });
  const v = await validarAdmin(req, (await params).canal);
  if ("resposta" in v) return v.resposta;
  const { canal } = v;
  const db = dbServico();
  if (!db) return voltar(req, canal, { erro: "Falta a variável SUPABASE_SERVICE_ROLE_KEY na Vercel: sem ela os tokens não podem ser apagados." });
  try {
    await apagarTokens(db, canal);
    await atualizarConexao(db, canal, { status: "disconnected", account_name: null, shop_id: null, connected_at: null, last_error: null });
  } catch (e) {
    return voltar(req, canal, { erro: e instanceof Error ? e.message : "Não consegui desconectar." });
  }
  return voltar(req, canal, { desconectado: "1" });
}
