import "server-only";
import type { PayloadZernio } from "./posts";

/* Zernio (zernio.com): one API for Instagram publishing, with Zernio's own approved Meta app, so the
   studio skips Meta App Review. Same client shape as the Cosmetic Marketplace
   (src/lib/social-media/zernio-client.ts there). The key never leaves the server.
   Env: ZERNIO_API_KEY (required), ZERNIO_PROFILE_ID (optional: narrows the account list). */

const BASE = "https://zernio.com/api/v1";

export const zernioConfigurado = () => !!process.env.ZERNIO_API_KEY?.trim();

async function zernio(path: string, init?: RequestInit) {
  const chave = process.env.ZERNIO_API_KEY?.trim();
  if (!chave) throw new Error("ZERNIO_API_KEY não configurada");
  const r = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  // Log status only: bodies can echo account data.
  if (!r.ok) console.error(`[zernio] ${init?.method ?? "GET"} ${path.split("?")[0]} -> ${r.status}`);
  return { ok: r.ok, status: r.status, data };
}

const msgErro = (d: Record<string, unknown> | null, status: number, acao: string) =>
  (typeof d?.message === "string" && d.message) || (typeof d?.error === "string" && d.error) || `Zernio recusou ${acao} (status ${status})`;

export type ContaZernio = { id: string; usuario: string; nome: string | null; foto: string | null };

/** Instagram accounts connected in Zernio (GET /v1/accounts?platform=instagram). */
export async function contasInstagram(): Promise<{ ok: true; contas: ContaZernio[] } | { ok: false; erro: string }> {
  const q = new URLSearchParams({ platform: "instagram", status: "connected", limit: "100", page: "1" });
  const perfil = process.env.ZERNIO_PROFILE_ID?.trim();
  if (perfil) q.set("profileId", perfil);
  const r = await zernio(`/accounts?${q}`);
  if (!r.ok) return { ok: false, erro: msgErro(r.data, r.status, "listar as contas") };
  const lista = Array.isArray(r.data?.accounts) ? (r.data!.accounts as Record<string, unknown>[]) : [];
  return {
    ok: true,
    contas: lista
      .filter((a) => a.platform === "instagram" && a.isActive !== false)
      .map((a) => ({
        id: String(a._id ?? ""),
        usuario: typeof a.username === "string" ? a.username : "",
        nome: typeof a.displayName === "string" ? a.displayName : null,
        foto: typeof a.profilePictureUrl === "string" ? a.profilePictureUrl : null,
      }))
      .filter((a) => a.id),
  };
}

export type ResultadoZernio = { ok: true; id: string | null; url: string | null; status: string | null } | { ok: false; erro: string };

/** POST /v1/posts (publish now or schedule). */
export async function criarPostZernio(body: PayloadZernio, chaveIdempotencia?: string): Promise<ResultadoZernio> {
  const r = await zernio("/posts", { method: "POST", body: JSON.stringify(body), headers: chaveIdempotencia ? { "Idempotency-Key": chaveIdempotencia } : undefined });
  if (!r.ok) return { ok: false, erro: msgErro(r.data, r.status, "publicar") };
  const post = (r.data?.post ?? r.data) as Record<string, unknown> | null;
  const id = post?._id ?? post?.id ?? r.data?.postId;
  const plat = Array.isArray(post?.platforms) ? (post!.platforms as Record<string, unknown>[])[0] : null;
  return {
    ok: true,
    id: id ? String(id) : null,
    url: typeof plat?.platformPostUrl === "string" ? plat.platformPostUrl : null,
    status: typeof post?.status === "string" ? post.status : null,
  };
}

/** GET /v1/posts/{id}: status ("scheduled", "published", "failed"…) and the Instagram link. */
export async function consultarPostZernio(id: string): Promise<ResultadoZernio & { erroPlataforma?: string | null }> {
  const r = await zernio(`/posts/${encodeURIComponent(id)}`);
  if (!r.ok) return { ok: false, erro: msgErro(r.data, r.status, "consultar o post") };
  const post = (r.data?.post ?? r.data) as Record<string, unknown> | null;
  const plat = Array.isArray(post?.platforms) ? (post!.platforms as Record<string, unknown>[])[0] : null;
  return {
    ok: true,
    id,
    url: typeof plat?.platformPostUrl === "string" ? plat.platformPostUrl : null,
    status: (typeof plat?.status === "string" && plat.status) || (typeof post?.status === "string" ? post.status : null),
    erroPlataforma: typeof plat?.errorMessage === "string" ? plat.errorMessage : typeof plat?.error === "string" ? plat.error : null,
  };
}

/** DELETE /v1/posts/{id}: cancels a scheduled post (404 = already gone). */
export async function apagarPostZernio(id: string): Promise<{ ok: boolean; erro?: string }> {
  const r = await zernio(`/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (r.ok || r.status === 404) return { ok: true };
  return { ok: false, erro: msgErro(r.data, r.status, "cancelar o post") };
}
