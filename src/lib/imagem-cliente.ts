"use client";

import { tracarSilhueta, type Pixels, type Silhueta } from "./silhueta";

/* Picture attached to the AI product creator: a small JPEG for the AI to look at, plus the
   silhouette (logo/drawing outline) the browser traces from it. */

export type ImagemPedido = {
  nome: string;
  /** JPEG ≤ 1024 px, data URL, sent to the AI. */
  dataUrl: string;
  /** Pixels ≤ 240 px, kept to trace again when "inverter" changes. */
  pixels: Pixels;
  silhueta: Silhueta | null;
  /** PNG preview of the silhouette (black on white). */
  previa: string | null;
  inverter: boolean;
  /** Use the silhouette as module desenho() in the model. */
  usar: boolean;
};

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function reduzir(bmp: ImageBitmap, max: number, fundoBranco: boolean) {
  const f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = canvas(Math.max(1, Math.round(bmp.width * f)), Math.max(1, Math.round(bmp.height * f)));
  const ctx = c.getContext("2d")!;
  if (fundoBranco) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export function desenharSilhueta(s: Silhueta) {
  const c = canvas(s.larguraPx, s.alturaPx);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#111";
  for (const [linha, x0, x1] of s.runs) ctx.fillRect(x0, s.alturaPx - 1 - linha, x1 - x0, 1);
  return c.toDataURL("image/png");
}

export function retracar(img: ImagemPedido, inverter: boolean): ImagemPedido {
  const silhueta = tracarSilhueta(img.pixels, { larguraMm: 50, inverter });
  return { ...img, inverter, silhueta, previa: silhueta ? desenharSilhueta(silhueta) : null, usar: img.usar && !!silhueta };
}

export async function lerImagem(arquivo: File): Promise<ImagemPedido> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha uma imagem (JPG, PNG ou WebP).");
  const bmp = await createImageBitmap(arquivo);
  const dataUrl = reduzir(bmp, 1024, true).toDataURL("image/jpeg", 0.82);
  const pequeno = reduzir(bmp, 240, false);
  const pixels = pequeno.getContext("2d")!.getImageData(0, 0, pequeno.width, pequeno.height);
  bmp.close();
  const silhueta = tracarSilhueta(pixels, { larguraMm: 50 });
  return { nome: arquivo.name, dataUrl, pixels, silhueta, previa: silhueta ? desenharSilhueta(silhueta) : null, inverter: false, usar: !!silhueta };
}
