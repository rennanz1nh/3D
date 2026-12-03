import type { NextRequest } from "next/server";
import { atualizarConexao, lerConexao, limparTexto, salvarTokens, segredoEstado } from "@/lib/canais/base";
import { lerEstado } from "@/lib/canais/estado";
import { cookieEstado, urlRetorno, validarAdmin, voltar } from "@/lib/canais/rotas";
import { CONECTORES } from "@/lib/canais/sincronizar";
import { dbServico } from "@/lib/db/servidor";

/** OAuth callback (the URL registered on each provider): checks the signed state, exchanges the code,
    saves the tokens (service_role only) and marks the channel connected. */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest, { params }: { params: Promise<{ canal: string }> }) {
  const v = await validarAdmin(req, (await params).canal);
  if ("resposta" in v) return v.resposta;
  const { canal } = v;
  const q = req.nextUrl.searchParams;

  const sair = (p: Record<string, string>) => {
    const r = voltar(req, canal, p);
    r.cookies.delete({ name: cookieEstado(canal), path: `/api/canais/${canal}` });
    return r;
  };

  const erroProvedor = q.get("error_description") ?? q.get("error");
  if (erroProvedor || q.has("recusado")) return sair({ erro: `Autorização recusada no ${canal}: ${limparTexto(erroProvedor ?? "o vendedor não aprovou")}` });

  const db = dbServico();
  const segredo = segredoEstado();
  if (!db || !segredo) return sair({ erro: "Falta a variável SUPABASE_SERVICE_ROLE_KEY na Vercel." });

  const estado = lerEstado(req.cookies.get(cookieEstado(canal))?.value, segredo, { canal, nonce: q.get("state") });
  if (!estado) return sair({ erro: "A autorização expirou ou não começou neste navegador. Clique em Conectar de novo." });

  const conector = CONECTORES[canal];
  if (!conector.trocarCodigo) return sair({ erro: "Este canal não usa autorização por OAuth." });
  try {
    const { tokens, conta } = await conector.trocarCodigo({ params: q, redirect: urlRetorno(req, canal), verificador: estado.verificador });
    await salvarTokens(db, canal, tokens);
    const atual = await lerConexao(db, canal);
    await atualizarConexao(db, canal, {
      status: "connected",
      account_name: conta.account_name,
      shop_id: conta.shop_id,
      connected_at: new Date().toISOString(),
      last_error: null,
      settings: { ...(atual?.settings ?? {}), ...(conta.settings ?? {}) },
    });
    return sair({ conectado: "1" });
  } catch (e) {
    return sair({ erro: `Não consegui concluir a conexão: ${limparTexto(e instanceof Error ? e.message : String(e), 300)}` });
  }
}
