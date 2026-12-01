import "server-only";
import { generateText, Output } from "ai";
import type { z } from "zod";

/* AI calls through the Vercel AI Gateway (auth by OIDC on Vercel).
   The free tier blocks some models ("Free tier users do not have access to this model"), so
   each call tries a list of models and moves on when one is blocked or returns a broken answer. */

/** Short answers (editor bar). */
export const MODELOS_IA = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "google/gemini-2.5-flash-lite", "google/gemini-2.5-flash"];
/** Writing OpenSCAD code: the stronger cheap models first. */
export const MODELOS_CODIGO = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "google/gemini-2.5-flash", "google/gemini-2.5-flash-lite"];

const SEM_ACESSO = /free tier|do(es)? not have access|not available|not found|model.*(unsupported|not supported)/i;
const RESPOSTA_QUEBRADA = /NoObjectGenerated|TypeValidation|JSONParse|NoOutput/i;

/** data:image/...;base64,... → image part for the AI SDK. */
function parteImagem(dataUrl: string) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) throw new Error("Imagem inválida");
  return { type: "image" as const, image: m[2], mediaType: m[1] };
}

export type RespostaObjeto<T> = { ok: true; output: T; modelo: string } | { ok: false; erro: string };

export async function gerarObjeto<S extends z.ZodType>(
  schema: S,
  {
    system,
    prompt,
    imagem,
    maxOutputTokens,
    modelos = MODELOS_IA,
    rotulo = "ia",
  }: { system: string; prompt: string; /** JPEG/PNG as a data URL, sent with the prompt (vision). */ imagem?: string; maxOutputTokens: number; modelos?: string[]; rotulo?: string }
): Promise<RespostaObjeto<z.infer<S>>> {
  let ultimo: Error | null = null;
  for (const modelo of modelos) {
    try {
      const conteudo = imagem ? { messages: [{ role: "user" as const, content: [{ type: "text" as const, text: prompt }, parteImagem(imagem)] }] } : { prompt };
      const { output } = await generateText({ model: modelo, system, ...conteudo, output: Output.object({ schema }), maxOutputTokens });
      return { ok: true, output: output as z.infer<S>, modelo };
    } catch (e) {
      ultimo = e as Error;
      const msg = ultimo.message ?? "";
      console.error(`${rotulo} (${modelo}) falhou:`, ultimo.name, msg.slice(0, 300));
      if (!SEM_ACESSO.test(msg) && !RESPOSTA_QUEBRADA.test(`${ultimo.name} ${msg}`)) break;
    }
  }
  const msg = ultimo?.message ?? "";
  if (/free tier|credits/i.test(msg)) return { ok: false, erro: "O plano grátis do AI Gateway da Vercel não liberou nenhum modelo de IA. Adicione créditos no painel da Vercel (AI Gateway) para usar a IA." };
  if (/auth|oidc|api key|401|403/i.test(msg)) return { ok: false, erro: "A IA não está liberada neste ambiente (AI Gateway da Vercel). No site publicado ela funciona." };
  return { ok: false, erro: `A IA não respondeu agora (${ultimo?.name}: ${msg.slice(0, 140)}). Tente de novo.` };
}
