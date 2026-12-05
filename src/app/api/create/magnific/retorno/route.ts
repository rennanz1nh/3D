import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@modelcontextprotocol/client";
import { lojaConexao } from "@/lib/create/magnific/loja";
import { comMagnific } from "@/lib/create/magnific/mcp";
import { MAGNIFIC_ESCOPO, MAGNIFIC_MCP_URL, ProvedorMagnific } from "@/lib/create/magnific/oauth";
import { PAGINA_MAGNIFIC, urlRetorno } from "@/lib/create/magnific/rotas";
import { garantirPasta } from "@/lib/create/magnific/servico";

/**
 * Onde o Magnific devolve o navegador depois do login. Não tem sessão de admin: quem protege é o
 * `state` de uso único, que só o clique em "Conectar" de um admin logado consegue criar.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const voltar = (p: Record<string, string>) =>
    NextResponse.redirect(new URL(`${PAGINA_MAGNIFIC}?${new URLSearchParams(p)}`, req.nextUrl.origin));

  let provedor: ProvedorMagnific;
  try {
    provedor = new ProvedorMagnific(lojaConexao, { redirectUrl: urlRetorno(req) });
  } catch (e) {
    return voltar({ erro: (e as Error).message });
  }

  const comecou = await provedor.consumirEstado(q.get("state")).catch(() => null);
  const recusado = q.get("error");
  if (recusado) return voltar({ erro: q.get("error_description") ?? "O Magnific não autorizou a conexão." });
  const codigo = q.get("code");
  if (!comecou || !codigo) return voltar({ erro: "O pedido de conexão expirou ou é inválido. Clique em Conectar de novo." });

  try {
    const r = await auth(provedor, {
      serverUrl: MAGNIFIC_MCP_URL,
      scope: MAGNIFIC_ESCOPO,
      authorizationCode: codigo,
      iss: q.get("iss") ?? undefined,
    });
    if (r !== "AUTHORIZED") return voltar({ erro: "Não foi possível concluir o login do Magnific." });
    await provedor.marcarConectado(comecou.userId);
  } catch (e) {
    console.error("[create/magnific] retorno falhou", e);
    return voltar({ erro: "Não foi possível concluir o login do Magnific. Tente de novo." });
  }

  // Criar a pasta é conveniência para os próximos passos: se falhar, a conexão continua valendo.
  try {
    await comMagnific(provedor, (chamar) => garantirPasta(chamar, lojaConexao, true));
  } catch (e) {
    console.error("[create/magnific] não consegui preparar a pasta", e);
  }
  return voltar({ conectado: "1" });
}
