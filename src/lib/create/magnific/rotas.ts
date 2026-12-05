import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { usuarioAtual } from "@/lib/db/servidor";
import { lojaConexao } from "./loja";
import { MagnificDesconectado } from "./mcp";
import { ProvedorMagnific } from "./oauth";
import { ErroMagnific } from "./resultado";
import { SemCreditos } from "./servico";

/** Guarda das rotas do Magnific: só admin do estúdio, e erro em português para a tela. */

export const CAMINHO_RETORNO = "/api/create/magnific/retorno";
export const PAGINA_MAGNIFIC = "/admin/create/magnific";

export const urlRetorno = (req: NextRequest) => new URL(CAMINHO_RETORNO, req.nextUrl.origin).toString();

export function respostaDeErro(e: unknown): NextResponse {
  if (e instanceof MagnificDesconectado) return NextResponse.json({ erro: e.message, codigo: "desconectado" }, { status: 409 });
  if (e instanceof SemCreditos) return NextResponse.json({ erro: e.message, codigo: "sem_creditos" }, { status: 402 });
  if (e instanceof ErroMagnific) return NextResponse.json({ erro: e.message, codigo: "magnific" }, { status: 502 });
  console.error("[create/magnific]", e);
  const detalhe = e instanceof Error && /SUPABASE_SERVICE_ROLE_KEY/.test(e.message) ? e.message : "Não foi possível falar com o Magnific agora. Tente de novo em instantes.";
  return NextResponse.json({ erro: detalhe }, { status: 502 });
}

type Contexto = { userId: string; provedor: ProvedorMagnific };

/** Roda `fn` como admin logado, com o provedor OAuth pronto. */
export async function rotaAdmin(
  req: NextRequest,
  fn: (ctx: Contexto) => Promise<NextResponse>,
  { interativo = false }: { interativo?: boolean } = {}
): Promise<NextResponse> {
  const { usuario, admin } = await usuarioAtual();
  if (!usuario || !admin) return NextResponse.json({ erro: "Sem acesso" }, { status: 403 });
  const provedor = new ProvedorMagnific(lojaConexao, { redirectUrl: urlRetorno(req), userId: usuario.id, interativo });
  try {
    return await fn({ userId: usuario.id, provedor });
  } catch (e) {
    return respostaDeErro(e);
  }
}

/**
 * O provedor fora de uma rota (server action): monta o mesmo endereço de retorno a partir dos
 * cabeçalhos. Serve só para usar os tokens já salvos — quem conecta é a rota /conectar.
 */
export async function provedorAtual(): Promise<ProvedorMagnific> {
  const { headers } = await import("next/headers");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return new ProvedorMagnific(lojaConexao, { redirectUrl: `${protocolo}://${host}${CAMINHO_RETORNO}` });
}

/** True quando a conta do Magnific já está conectada (a tela usa para ligar o motor). */
export async function magnificConectado(): Promise<boolean> {
  try {
    return !!(await lojaConexao.carregar()).tokens;
  } catch {
    return false;
  }
}
