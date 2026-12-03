import { NextResponse, type NextRequest } from "next/server";
import { atualizarConexao, ErroCanal, salvarTokens, segredoEstado } from "@/lib/canais/base";
import { assinarEstado, nonceAleatorio, pkce } from "@/lib/canais/estado";
import { cookieEstado, urlRetorno, validarAdmin, voltar } from "@/lib/canais/rotas";
import { CONECTORES, faltandoParaConectar } from "@/lib/canais/sincronizar";
import { dbServico } from "@/lib/db/servidor";

/** Admin clicks "Conectar": sends them to the provider's consent page with a signed state cookie.
    Walmart has no consent page: the keys are tested and the channel is marked connected. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ canal: string }> }) {
  const v = await validarAdmin(req, (await params).canal);
  if ("resposta" in v) return v.resposta;
  const { canal } = v;

  const db = dbServico();
  const segredo = segredoEstado();
  if (!db || !segredo) return voltar(req, canal, { erro: "Falta a variável SUPABASE_SERVICE_ROLE_KEY na Vercel: sem ela os tokens não podem ser guardados." });

  const faltando = await faltandoParaConectar(canal, db);
  if (faltando.length) {
    const texto = canal === "walmart"
      ? "Cole o Client ID e o Client Secret do Walmart abaixo (ou defina WALMART_CLIENT_ID e WALMART_CLIENT_SECRET na Vercel)."
      : `Falta${faltando.length > 1 ? "m" : ""} na Vercel: ${faltando.join(", ")}. Crie o app da Prophecy no portal do canal e salve essas variáveis.`;
    return voltar(req, canal, { erro: texto }, canal === "walmart" ? "/configuracoes" : "");
  }

  const conector = CONECTORES[canal];
  if (!conector.urlAutorizacao) {
    // Walmart: client credentials.
    try {
      const { dados } = await conector.acesso(db, true);
      await salvarTokens(db, canal, dados);
      await atualizarConexao(db, canal, { status: "connected", connected_at: new Date().toISOString(), last_error: null, account_name: "Walmart Marketplace" });
      return voltar(req, canal, { conectado: "1" });
    } catch (e) {
      return voltar(req, canal, { erro: e instanceof ErroCanal ? e.message : "Não consegui falar com o Walmart." }, "/configuracoes");
    }
  }

  const nonce = nonceAleatorio();
  const { verificador, desafio } = pkce();
  const destino = conector.urlAutorizacao({ redirect: urlRetorno(req, canal), state: nonce, desafio });
  const resposta = NextResponse.redirect(destino, 302);
  resposta.cookies.set(cookieEstado(canal), assinarEstado({ canal, nonce, criadoEm: Date.now(), verificador }, segredo), {
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: `/api/canais/${canal}`,
    maxAge: 15 * 60,
  });
  return resposta;
}
