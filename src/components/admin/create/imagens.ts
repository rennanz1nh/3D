"use client";

import { BUCKET } from "@/lib/arquivos";
import { dbNavegador } from "@/lib/db/cliente";
import { caixaVisivel, fracaoRemovida, mascaraFundo } from "@/lib/create/fundo";

/* Browser helpers for Create: load/resize images, simple background removal, upload to the
   prophecy-3d bucket (folders create/, social/, loja/ are open to logged-in admins), downloads. */

export type Desenhavel = HTMLImageElement | HTMLCanvasElement | ImageBitmap;
export const largura = (d: Desenhavel) => ("naturalWidth" in d ? d.naturalWidth : d.width);
export const altura = (d: Desenhavel) => ("naturalHeight" in d ? d.naturalHeight : d.height);

export function novoCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Loads an image from a URL (CORS-enabled: Supabase public URLs allow it) or a Blob. */
export function carregarImagem(src: string | Blob): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const img = new Image();
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    if (typeof src === "string" && /^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error("Não foi possível abrir a imagem."));
    img.src = url;
  });
}

/** Draws an image scaled so its longest side is ≤ max, on white when `fundo` is given. */
export function reduzir(img: Desenhavel, max: number, fundo?: string) {
  const f = Math.min(1, max / Math.max(largura(img), altura(img)));
  const c = novoCanvas(largura(img) * f, altura(img) * f);
  const ctx = c.getContext("2d")!;
  if (fundo) {
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export const paraBlob = (c: HTMLCanvasElement, tipo = "image/jpeg", qualidade = 0.9) =>
  new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao gerar a imagem."))), tipo, qualidade));

/** A picture as a small JPEG data URL (for the AI to look at). */
export async function jpegDataUrl(fonte: File | Blob | Desenhavel, max = 1024, qualidade = 0.85) {
  const img = fonte instanceof Blob ? await carregarImagem(fonte) : fonte;
  return reduzir(img, max, "#fff").toDataURL("image/jpeg", qualidade);
}

/**
 * Product cut-out: background flood-filled away from the borders, cropped to the product, with a
 * transparent background. Returns null when it removed almost nothing or almost everything.
 */
export function recortarFundo(img: Desenhavel, tolerancia = 40): { canvas: HTMLCanvasElement; removido: number } | null {
  const trabalho = reduzir(img, 900);
  const ctx = trabalho.getContext("2d", { willReadFrequently: true })!;
  const dados = ctx.getImageData(0, 0, trabalho.width, trabalho.height);
  const alfa = mascaraFundo(dados.data, trabalho.width, trabalho.height, tolerancia);
  const removido = fracaoRemovida(alfa);
  if (removido < 0.03 || removido > 0.97) return null;
  // Apply the mask at full resolution (scaled up) so the product keeps its detail.
  const grande = reduzir(img, 2000);
  const mascara = novoCanvas(trabalho.width, trabalho.height);
  const mctx = mascara.getContext("2d")!;
  const md = mctx.createImageData(trabalho.width, trabalho.height);
  for (let i = 0; i < alfa.length; i++) md.data[i * 4 + 3] = alfa[i];
  mctx.putImageData(md, 0, 0);
  const g = grande.getContext("2d")!;
  g.globalCompositeOperation = "destination-in";
  g.imageSmoothingEnabled = true;
  g.drawImage(mascara, 0, 0, grande.width, grande.height);
  g.globalCompositeOperation = "source-over";
  const cx = caixaVisivel(alfa, trabalho.width, trabalho.height);
  if (!cx) return null;
  const f = grande.width / trabalho.width;
  const m = 4;
  const x = Math.max(0, (cx.x - m) * f), y = Math.max(0, (cx.y - m) * f);
  const w = Math.min(grande.width - x, (cx.w + 2 * m) * f), h = Math.min(grande.height - y, (cx.h + 2 * m) * f);
  const saida = novoCanvas(w, h);
  saida.getContext("2d")!.drawImage(grande, x, y, w, h, 0, 0, w, h);
  return { canvas: saida, removido };
}

/** Uploads to the prophecy-3d bucket and returns the public URL. */
export async function enviarArquivo(caminho: string, blob: Blob) {
  const db = dbNavegador();
  const { error } = await db.storage.from(BUCKET).upload(caminho, blob, { upsert: true, contentType: blob.type || undefined, cacheControl: "31536000" });
  if (error) throw new Error(`Falha no envio: ${error.message}`);
  return db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
}

/** Saves a Blob on the computer. */
export function baixarBlob(blob: Blob, nome: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

/** Downloads a public URL as a file (works across origins when CORS allows the fetch). */
export async function baixarUrl(url: string, nome: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Falha no download.");
  baixarBlob(await r.blob(), nome);
}

export const extensao = (url: string) => (/\.(png|jpe?g|webp|gif|mp4|mov|webm)(\?|#|$)/i.exec(url)?.[1]?.toLowerCase().replace("jpeg", "jpg") ?? "jpg");
