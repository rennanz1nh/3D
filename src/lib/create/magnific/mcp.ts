import "server-only";
import {
  Client,
  OAuthClientFlowError,
  OAuthError,
  RegistrationRejectedError,
  SdkError,
  StreamableHTTPClientTransport,
  UnauthorizedError,
} from "@modelcontextprotocol/client";
import { MAGNIFIC_MCP_URL, type ProvedorMagnific } from "./oauth";
import { lerPayload } from "./resultado";

export class MagnificDesconectado extends Error {
  constructor(mensagem = "O Magnific não está conectado. Conecte a conta na página Create › Magnific.") {
    super(mensagem);
  }
}

export type Chamar = (nome: string, args?: Record<string, unknown>) => Promise<unknown>;

// Um token que o SDK não conseguiu renovar termina num destes (ele tentou abrir um login novo).
const erroDeLogin = (e: unknown) =>
  e instanceof UnauthorizedError ||
  e instanceof OAuthError ||
  e instanceof OAuthClientFlowError ||
  e instanceof RegistrationRejectedError ||
  (e instanceof SdkError && /authenticat|unauthori[sz]ed|401/i.test(e.message));

/**
 * Abre uma sessão MCP com o Magnific (logado na conta conectada), roda `fn` com um chamador de
 * ferramentas que usa essa sessão e sempre fecha no fim. A renovação do token é do SDK.
 */
export async function comMagnific<T>(
  provedor: ProvedorMagnific,
  fn: (chamar: Chamar) => Promise<T>,
  servidor: string = MAGNIFIC_MCP_URL
): Promise<T> {
  if (!(await provedor.temTokens())) throw new MagnificDesconectado();
  const cliente = new Client({ name: "prophecy-studio", version: "1.0.0" });
  const transporte = new StreamableHTTPClientTransport(new URL(servidor), { authProvider: provedor });
  try {
    await cliente.connect(transporte);
    const chamar: Chamar = async (nome, args = {}) => lerPayload(await cliente.callTool({ name: nome, arguments: args }));
    return await fn(chamar);
  } catch (e) {
    if (erroDeLogin(e)) throw new MagnificDesconectado("O login do Magnific expirou. Conecte a conta de novo.");
    throw e;
  } finally {
    await cliente.close().catch(() => {});
  }
}
