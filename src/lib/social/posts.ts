/* Instagram posts: labels, defaults from a store product, checks before publishing and the
   Zernio request body. Pure. */

import type { PostSocial, ProdutoLoja } from "@/lib/loja/tipos";
import { hashtagsNaLegenda, legendaCompleta, LIMITE_LEGENDA_IG, limparHashtags, MAX_HASHTAGS_IG } from "./hashtags";

export const STATUS_POST: PostSocial["status"][] = ["rascunho", "agendado", "publicado", "falhou"];
export const ROTULO_STATUS: Record<PostSocial["status"], string> = { rascunho: "Rascunho", agendado: "Agendado", publicado: "Publicado", falhou: "Falhou" };
export const VARIANTE_STATUS: Record<PostSocial["status"], "muted" | "warn" | "good" | "bad"> = { rascunho: "muted", agendado: "warn", publicado: "good", falhou: "bad" };

export const TIPOS_POST: PostSocial["kind"][] = ["post", "carousel", "reel", "story"];
export const ROTULO_TIPO: Record<PostSocial["kind"], string> = { post: "Post", carousel: "Carrossel", reel: "Reel", story: "Story" };

/** Time zone used to schedule on Zernio when none is saved (the studio is in Florida). */
export const FUSO_PADRAO = "America/New_York";

/** Instagram carousels take up to 10 items. */
export const MAX_CARROSSEL = 10;

export const ehVideo = (url: string) => /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(url);

/** Kind that matches the media: 1 video → reel, several → carousel, else post (story stays story). */
export function tipoPelaMidia(media: string[], atual: PostSocial["kind"] = "post"): PostSocial["kind"] {
  if (atual === "story") return "story";
  if (media.length > 1) return "carousel";
  if (media.length === 1 && ehVideo(media[0])) return "reel";
  return atual === "carousel" || atual === "reel" ? "post" : atual;
}

export type RascunhoPost = Pick<PostSocial, "product_id" | "kind" | "caption" | "hashtags" | "media" | "scheduled_at">;

/** Caption, hashtags and media of a new post made from a store product. */
export function postDoProduto(p: Pick<ProdutoLoja, "id" | "name" | "subtitle" | "description" | "highlights" | "hashtags" | "images" | "price" | "sale_price" | "made_to_order">, loja = "link in bio"): RascunhoPost {
  const linhas = [`✨ ${p.name}`];
  if (p.subtitle) linhas.push(p.subtitle);
  const destaques = (p.highlights ?? []).slice(0, 3).map((h) => `✔️ ${h}`);
  if (destaques.length) linhas.push("", ...destaques);
  const preco = p.sale_price != null && p.price != null && p.sale_price < p.price ? p.sale_price : p.price;
  if (preco) linhas.push("", `💲 $${Number(preco).toFixed(2)}${p.made_to_order ? " · made to order" : ""}`);
  linhas.push("", `🛒 Shop now: ${loja}`, "💬 DM us for custom colors!");
  const media = (p.images ?? []).slice(0, MAX_CARROSSEL);
  return {
    product_id: p.id,
    kind: media.length > 1 ? "carousel" : "post",
    caption: linhas.join("\n"),
    hashtags: limparHashtags(p.hashtags ?? []),
    media,
    scheduled_at: null,
  };
}

/** What blocks a post from being published (Portuguese, for the admin). */
export function problemasParaPublicar(p: Pick<PostSocial, "kind" | "caption" | "hashtags" | "media">): string[] {
  const r: string[] = [];
  if (!p.media.length) r.push("O Instagram precisa de pelo menos uma imagem ou vídeo.");
  if (p.kind === "carousel" && p.media.length > MAX_CARROSSEL) r.push(`Carrossel com ${p.media.length} itens (máx. ${MAX_CARROSSEL}).`);
  if (p.kind === "carousel" && p.media.length < 2) r.push("Carrossel precisa de 2 ou mais itens.");
  if (p.kind === "reel" && !(p.media.length === 1 && ehVideo(p.media[0]))) r.push("Reel precisa de exatamente um vídeo (.mp4/.mov).");
  if (p.kind === "story" && p.media.length !== 1) r.push("Story publica uma mídia só.");
  const total = legendaCompleta(p.caption ?? "", p.hashtags);
  if (total.length > LIMITE_LEGENDA_IG) r.push(`Legenda com ${total.length} caracteres (máx. ${LIMITE_LEGENDA_IG}).`);
  const nHashtags = limparHashtags(p.hashtags, 1000).length + hashtagsNaLegenda(p.caption ?? "");
  if (nHashtags > MAX_HASHTAGS_IG) r.push(`${nHashtags} hashtags (máx. ${MAX_HASHTAGS_IG}).`);
  return r;
}

export type PayloadZernio = {
  content: string;
  mediaItems: { type: "image" | "video"; url: string }[];
  platforms: { platform: "instagram"; accountId: string; platformSpecificData?: Record<string, unknown> }[];
  publishNow?: boolean;
  scheduledFor?: string;
  timezone?: string;
};

/**
 * Body of POST https://zernio.com/api/v1/posts (docs.zernio.com: create post; Instagram stories use
 * platformSpecificData.contentType = "story"; schedule with scheduledFor + timezone, else publishNow).
 */
export function payloadZernio(
  p: Pick<PostSocial, "kind" | "caption" | "hashtags" | "media">,
  accountId: string,
  agendar?: { quando: string; fuso: string } | null
): PayloadZernio {
  const midia = p.kind === "story" ? p.media.slice(0, 1) : p.media.slice(0, MAX_CARROSSEL);
  const body: PayloadZernio = {
    content: p.kind === "story" ? "" : legendaCompleta(p.caption ?? "", p.hashtags),
    mediaItems: midia.map((url) => ({ type: ehVideo(url) ? "video" : "image", url })),
    platforms: [{ platform: "instagram", accountId, ...(p.kind === "story" ? { platformSpecificData: { contentType: "story" } } : {}) }],
  };
  if (agendar) {
    body.scheduledFor = agendar.quando;
    body.timezone = agendar.fuso;
  } else body.publishNow = true;
  return body;
}

/** "2026-12-03T18:30:00Z" → "2026-12-03T14:30:00" in the given IANA zone (Zernio wants local time + timezone). */
export function horaLocalNoFuso(iso: string, fuso: string) {
  const d = new Date(iso);
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  );
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}`;
}
