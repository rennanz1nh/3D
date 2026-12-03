/* Signed OAuth "state" cookie (pure, Node crypto). The cookie keeps the nonce sent to the provider
   (and Etsy's PKCE verifier); the callback only accepts a code when the nonce matches and the
   HMAC is valid, so nobody can plant someone else's account in our channel. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type EstadoOAuth = { canal: string; nonce: string; criadoEm: number; verificador?: string };

const b64url = (b: Buffer) => b.toString("base64url");

export const nonceAleatorio = (bytes = 24) => b64url(randomBytes(bytes));

/** PKCE (RFC 7636): verifier 43–128 chars, challenge = base64url(sha256(verifier)). */
export function pkce() {
  const verificador = b64url(randomBytes(48));
  const desafio = b64url(createHash("sha256").update(verificador).digest());
  return { verificador, desafio };
}

export function assinarEstado(e: EstadoOAuth, segredo: string): string {
  const corpo = b64url(Buffer.from(JSON.stringify(e)));
  const assinatura = b64url(createHmac("sha256", segredo).update(corpo).digest());
  return `${corpo}.${assinatura}`;
}

/** Valid, unexpired cookie for this channel and nonce → its content; anything else → null. */
export function lerEstado(valor: string | undefined, segredo: string, esperado: { canal: string; nonce: string | null }, agora = Date.now(), validadeMs = 15 * 60_000): EstadoOAuth | null {
  if (!valor || !esperado.nonce) return null;
  const [corpo, assinatura] = valor.split(".");
  if (!corpo || !assinatura) return null;
  const certa = createHmac("sha256", segredo).update(corpo).digest();
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== certa.length || !timingSafeEqual(recebida, certa)) return null;
  let e: EstadoOAuth;
  try {
    e = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (e.canal !== esperado.canal) return null;
  const a = Buffer.from(e.nonce ?? "");
  const b = Buffer.from(esperado.nonce);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (!(agora - e.criadoEm >= 0 && agora - e.criadoEm <= validadeMs)) return null;
  return e;
}
