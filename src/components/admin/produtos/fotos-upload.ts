"use client";

/* Store photos: resized in the browser (≤ 2000 px, WebP or JPEG) and sent to the public bucket
   prophecy-3d under loja/<slug>/ with the admin session (storage policy p3d_admin_envia_loja). */

import { dbNavegador } from "@/lib/db/cliente";

export const BUCKET = "prophecy-3d";
const MAX_LADO = 2000;

async function paraBlob(c: HTMLCanvasElement, tipo: string, q: number) {
  return new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, q));
}

/** Resizes to ≤ 2000 px. WebP when the browser can encode it, JPEG otherwise. GIFs go as they are. */
export async function redimensionar(arquivo: File): Promise<{ blob: Blob; ext: string }> {
  if (arquivo.type === "image/gif") return { blob: arquivo, ext: "gif" };
  const bmp = await createImageBitmap(arquivo);
  const f = Math.min(1, MAX_LADO / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * f));
  c.height = Math.max(1, Math.round(bmp.height * f));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const webp = await paraBlob(c, "image/webp", 0.86);
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  // JPEG has no transparency: paint white behind PNG cut-outs.
  const j = document.createElement("canvas");
  j.width = c.width;
  j.height = c.height;
  const jc = j.getContext("2d")!;
  jc.fillStyle = "#fff";
  jc.fillRect(0, 0, j.width, j.height);
  jc.drawImage(c, 0, 0);
  const jpg = await paraBlob(j, "image/jpeg", 0.88);
  if (!jpg) throw new Error("Não deu para converter a imagem.");
  return { blob: jpg, ext: "jpg" };
}

const pastaDo = (slug: string) => `loja/${slug || "sem-slug"}`;

/** Uploads one photo and returns its public URL. */
export async function enviarFoto(slug: string, arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error(`${arquivo.name}: não é uma imagem.`);
  const { blob, ext } = await redimensionar(arquivo);
  const nome = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const caminho = `${pastaDo(slug)}/${nome}`;
  const db = dbNavegador();
  const { error } = await db.storage.from(BUCKET).upload(caminho, blob, { upsert: true, contentType: blob.type || `image/${ext}`, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
}

/** Path inside the bucket of a URL we uploaded (loja/...), or null for any other URL. */
export function caminhoNoBucket(url: string) {
  const m = url.match(/\/storage\/v1\/object\/public\/prophecy-3d\/(loja\/[^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Deletes uploaded photos from the bucket (other URLs are ignored). Best effort. */
export async function apagarFotos(urls: string[]) {
  const caminhos = urls.map(caminhoNoBucket).filter((c): c is string => !!c);
  if (!caminhos.length) return;
  try {
    await dbNavegador().storage.from(BUCKET).remove(caminhos);
  } catch {
    // The row no longer points to it; an orphan file is harmless.
  }
}
