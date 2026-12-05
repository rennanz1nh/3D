import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { OAuthClientMetadata, OAuthClientProvider } from "@modelcontextprotocol/client";

/**
 * O login do estúdio no Magnific (OAuth do MCP), guardado numa linha só do banco.
 * Portado do Cosmetic Marketplace (src/lib/create/magnific-oauth.ts) e adaptado ao schema
 * prophecy_3d. O site se registra sozinho no Magnific (dynamic client registration): não precisa
 * criar app nenhum no painel deles, só clicar em Conectar e autorizar.
 */

export const MAGNIFIC_MCP_URL = "https://mcp.magnific.com";
// offline_access mantém o refresh token vivo: sem ele o site pediria login de novo a cada poucas horas.
export const MAGNIFIC_ESCOPO = "openid profile email mcp:custom-audience offline_access";
/** O projeto do Magnific onde tudo que sai daqui é salvo, separado do resto da conta. */
export const MAGNIFIC_PASTA = "Prophecy Studios 3D";

const ESTADO_TTL_MS = 10 * 60 * 1000;

export type LinhaConexao = {
  client_information: unknown | null;
  redirect_url: string | null;
  tokens: unknown | null;
  code_verifier: string | null;
  pending_state: string | null;
  pending_state_expires_at: string | null;
  pending_user_id: string | null;
  folder_reference: string | null;
  connected_by: string | null;
  connected_at: string | null;
};

export interface LojaConexao {
  carregar(): Promise<LinhaConexao>;
  salvar(mudanca: Partial<LinhaConexao>): Promise<void>;
}

const mesmoSegredo = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Guarda a sessão OAuth do Magnific (registro do cliente, verificador PKCE e tokens) numa linha
 * compartilhada: a conexão feita por um admin vale para todos e sobrevive ao restart da Vercel.
 */
export class ProvedorMagnific implements OAuthClientProvider {
  /** Preenchido quando o SDK manda levar o navegador ao Magnific para autorizar. */
  authorizationUrl: URL | null = null;

  /**
   * `interativo` só é true enquanto o admin clica em "Conectar". Nas outras chamadas uma renovação
   * de token que falhe não pode começar um login novo (isso apagaria o PKCE e o state pendentes).
   */
  constructor(
    private readonly loja: LojaConexao,
    private readonly opcoes: { redirectUrl: string; userId?: string; interativo?: boolean }
  ) {}

  get redirectUrl() {
    return this.opcoes.redirectUrl;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Prophecy Studios",
      redirect_uris: [this.opcoes.redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  async state() {
    const estado = randomBytes(24).toString("hex");
    if (!this.opcoes.interativo) return estado;
    await this.loja.salvar({
      pending_state: estado,
      pending_state_expires_at: new Date(Date.now() + ESTADO_TTL_MS).toISOString(),
      pending_user_id: this.opcoes.userId ?? null,
    });
    return estado;
  }

  /** Confere (e queima) o `state` que voltou no retorno. Devolve quem começou a conexão. */
  async consumirEstado(estado: string | null): Promise<{ userId: string | null } | null> {
    const linha = await this.loja.carregar();
    const esperado = linha.pending_state;
    const expira = linha.pending_state_expires_at ? Date.parse(linha.pending_state_expires_at) : 0;
    await this.loja.salvar({ pending_state: null, pending_state_expires_at: null, pending_user_id: null });
    if (!estado || !esperado || Date.now() > expira || !mesmoSegredo(estado, esperado)) return null;
    return { userId: linha.pending_user_id };
  }

  async clientInformation() {
    const linha = await this.loja.carregar();
    return (linha.client_information as Awaited<ReturnType<OAuthClientProvider["clientInformation"]>>) ?? undefined;
  }

  async saveClientInformation(info: unknown) {
    await this.loja.salvar({ client_information: info, redirect_url: this.opcoes.redirectUrl });
  }

  async tokens() {
    const linha = await this.loja.carregar();
    return (linha.tokens as Awaited<ReturnType<OAuthClientProvider["tokens"]>>) ?? undefined;
  }

  async saveTokens(tokens: unknown) {
    await this.loja.salvar({ tokens });
  }

  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url;
  }

  async saveCodeVerifier(verificador: string) {
    if (this.opcoes.interativo) await this.loja.salvar({ code_verifier: verificador });
  }

  async codeVerifier() {
    const linha = await this.loja.carregar();
    if (!linha.code_verifier) throw new Error("O login do Magnific expirou. Clique em Conectar de novo.");
    return linha.code_verifier;
  }

  async temTokens() {
    return !!(await this.loja.carregar()).tokens;
  }

  /** O cliente foi registrado para outro endereço do site: esquece para o Magnific registrar este. */
  async limparSeMudouEndereco() {
    const linha = await this.loja.carregar();
    if (linha.redirect_url && linha.redirect_url !== this.opcoes.redirectUrl) {
      await this.loja.salvar({ client_information: null, redirect_url: null, tokens: null, code_verifier: null });
    }
  }

  async marcarConectado(userId: string | null) {
    await this.loja.salvar({ connected_by: userId, connected_at: new Date().toISOString(), code_verifier: null });
  }

  async conectadoEm() {
    return (await this.loja.carregar()).connected_at;
  }

  async desconectar() {
    await this.loja.salvar({
      tokens: null,
      code_verifier: null,
      pending_state: null,
      pending_state_expires_at: null,
      pending_user_id: null,
      connected_by: null,
      connected_at: null,
    });
  }
}
