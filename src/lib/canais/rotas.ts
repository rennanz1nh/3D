import "server-only";
/* Helpers of the /api/canais/[canal]/* route handlers. */
import { NextResponse, type NextRequest } from "next/server";
import { usuarioAtual } from "@/lib/db/servidor";
import { ehCanalVenda, type CanalVenda } from "./tipos";

export const cookieEstado = (canal: CanalVenda) => `p3d_oauth_${canal}`;

/** Callback URL registered on each provider: https://<site>/api/canais/<canal>/retorno. */
export const urlRetorno = (req: NextRequest, canal: CanalVenda) => `${req.nextUrl.origin}/api/canais/${canal}/retorno`;

/** Back to the channel page with a message (?erro=… or ?ok=…). */
export function voltar(req: NextRequest, canal: string, params: Record<string, string>, aba = "") {
  const url = new URL(`/admin/canais/${ehCanalVenda(canal) ? canal : ""}${aba}`, req.nextUrl.origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v.slice(0, 400));
  return NextResponse.redirect(url, 303);
}

/** Channel from the URL + admin check. Returns either the channel or the response to send. */
export async function validarAdmin(req: NextRequest, bruto: string): Promise<{ canal: CanalVenda } | { resposta: NextResponse }> {
  if (!ehCanalVenda(bruto)) return { resposta: NextResponse.json({ erro: "Canal desconhecido" }, { status: 404 }) };
  const { usuario, admin } = await usuarioAtual();
  if (!usuario) {
    const login = new URL("/login", req.nextUrl.origin);
    login.searchParams.set("next", `/admin/canais/${bruto}`);
    return { resposta: NextResponse.redirect(login, 303) };
  }
  if (!admin) return { resposta: NextResponse.json({ erro: "Só admins podem conectar canais." }, { status: 403 }) };
  return { canal: bruto };
}

/** Same-origin check for POSTs (forms of our admin only). */
export function mesmaOrigem(req: NextRequest) {
  const origem = req.headers.get("origin");
  return !origem || origem === req.nextUrl.origin;
}
