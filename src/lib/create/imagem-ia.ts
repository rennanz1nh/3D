import "server-only";

/* Optional AI scenes for the Esteira (lifestyle photos made from the product photo), with Google's
   Gemini image model ("Nano Banana", the same family the Cosmetic Marketplace Esteira uses through
   Magnific). Enabled by GEMINI_API_KEY (or GOOGLE_GEMINI_API_KEY) on Vercel; GEMINI_MODELO_IMAGEM
   picks the model. Without a key the canvas templates still make the 7 arts. */

const MODELO_PADRAO = "gemini-2.5-flash-image";

const chave = () => process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_GEMINI_API_KEY?.trim() || "";
export const imagemIAConfigurada = () => !!chave();
export const modeloImagemIA = () => process.env.GEMINI_MODELO_IMAGEM?.trim() || MODELO_PADRAO;

export type ImagemGerada = { ok: true; bytes: Uint8Array; tipo: string } | { ok: false; erro: string };

/** Sends the prompt + the product photo; returns the first image of the answer. */
export async function gerarImagemGemini(prompt: string, foto: { bytes: Uint8Array; tipo: string }, proporcao = "1:1"): Promise<ImagemGerada> {
  const k = chave();
  if (!k) return { ok: false, erro: "Configure GEMINI_API_KEY na Vercel para gerar cenas com IA." };
  const body = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: foto.tipo, data: Buffer.from(foto.bytes).toString("base64") } }] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: proporcao } },
  };
  let r: Response;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modeloImagemIA())}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": k },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
  } catch (e) {
    return { ok: false, erro: `O Gemini não respondeu (${(e as Error).name}).` };
  }
  const data = (await r.json().catch(() => null)) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string }; text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  } | null;
  if (!r.ok) return { ok: false, erro: `Gemini: ${data?.error?.message?.slice(0, 200) ?? `status ${r.status}`}` };
  if (data?.promptFeedback?.blockReason) return { ok: false, erro: `O Gemini recusou o pedido (${data.promptFeedback.blockReason}).` };
  for (const c of data?.candidates ?? [])
    for (const p of c.content?.parts ?? []) {
      const img = p.inlineData?.data ? { data: p.inlineData.data, tipo: p.inlineData.mimeType ?? "image/png" } : p.inline_data?.data ? { data: p.inline_data.data, tipo: p.inline_data.mime_type ?? "image/png" } : null;
      if (img) return { ok: true, bytes: new Uint8Array(Buffer.from(img.data, "base64")), tipo: img.tipo };
    }
  const motivo = data?.candidates?.[0]?.finishReason;
  return { ok: false, erro: `O Gemini não devolveu imagem${motivo ? ` (${motivo})` : ""}. Tente outro texto.` };
}
