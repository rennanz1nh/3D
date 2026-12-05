import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { generateText, Output } from "ai";
import type { z } from "zod";
import { gerarObjetoGemini, geminiConfigurado, modeloTextoGemini } from "./ia-gemini";

/* AI calls.
   1. Claude, straight from the Anthropic API, when the Vercel project has ANTHROPIC_API_KEY
      (a key from console.anthropic.com; billed there). CLAUDE_MODELO picks the model.
   2. Gemini, straight from Google's API, when GEMINI_API_KEY is set (the free key from
      aistudio.google.com/apikey — the same one that draws the AI scenes). It reads photos too.
   3. Otherwise, or if both fail, the Vercel AI Gateway (auth by OIDC on Vercel). Its free
      tier blocks some models ("Free tier users do not have access to this model"), so each
      call tries a list of models and moves on when one is blocked or returns a broken answer. */

/** Claude model used when ANTHROPIC_API_KEY is set. Override with the CLAUDE_MODELO env var
 *  (e.g. claude-sonnet-5-5 or claude-haiku-5-5 to spend less). */
export const MODELO_CLAUDE = process.env.CLAUDE_MODELO?.trim() || "claude-opus-5-5";
export const claudeConfigurado = () => !!process.env.ANTHROPIC_API_KEY?.trim();

/** Any AI available (Claude key, Gemini key or the Gateway on Vercel). */
export const iaConfigurada = () => claudeConfigurado() || geminiConfigurado();
export { geminiConfigurado, modeloTextoGemini };

/** Short answers (editor bar). */
export const MODELOS_IA = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "google/gemini-2.5-flash-lite", "google/gemini-2.5-flash"];
/** Writing OpenSCAD code: the stronger cheap models first. */
export const MODELOS_CODIGO = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "google/gemini-2.5-flash", "google/gemini-2.5-flash-lite"];

const SEM_ACESSO = /free tier|do(es)? not have access|not available|not found|model.*(unsupported|not supported)/i;
const RESPOSTA_QUEBRADA = /NoObjectGenerated|TypeValidation|JSONParse|NoOutput/i;

type MidiaImagem = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

/** One structured call to Claude with the official SDK (JSON output validated by the zod schema). */
async function gerarComClaude<S extends z.ZodType>(schema: S, { system, prompt, imagem }: { system: string; prompt: string; imagem?: string }): Promise<z.infer<S>> {
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  const img = imagem ? /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/i.exec(imagem) : null;
  if (imagem && !img) throw new Error("Imagem inválida");
  // Haiku has no server-side refusal fallback; Opus/Sonnet 5.5 re-run a declined request on another model.
  const comFallback = !/haiku/.test(MODELO_CLAUDE);
  const r = await client.beta.messages.parse({
    model: MODELO_CLAUDE,
    max_tokens: 16000,
    system,
    messages: [
      {
        role: "user",
        content: [...(img ? [{ type: "image" as const, source: { type: "base64" as const, media_type: img[1].toLowerCase() as MidiaImagem, data: img[2] } }] : []), { type: "text" as const, text: prompt }],
      },
    ],
    output_config: { format: betaZodOutputFormat(schema) },
    ...(comFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  if (r.stop_reason === "refusal") throw new Error(`Claude recusou o pedido (${r.stop_details?.category ?? "sem categoria"})`);
  if (r.stop_reason === "max_tokens") throw new Error("Claude parou no limite de tokens");
  if (r.parsed_output == null) throw new Error("Claude respondeu fora do formato");
  return r.parsed_output as z.infer<S>;
}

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
  if (claudeConfigurado()) {
    try {
      const output = await gerarComClaude(schema, { system, prompt, imagem });
      return { ok: true, output, modelo: MODELO_CLAUDE };
    } catch (e) {
      ultimo = e as Error;
      console.error(`${rotulo} (Claude ${MODELO_CLAUDE}) falhou, tentando o AI Gateway:`, ultimo.name, ultimo.message?.slice(0, 300));
    }
  }
  if (geminiConfigurado()) {
    const r = await gerarObjetoGemini(schema, { system, prompt, imagem, maxOutputTokens });
    if (r.ok) return r;
    ultimo = new Error(r.erro);
    console.error(`${rotulo} (Gemini ${modeloTextoGemini()}) falhou, tentando o AI Gateway:`, r.erro.slice(0, 300));
  }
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
  const semChave = !claudeConfigurado() && !geminiConfigurado();
  if (semChave) return { ok: false, erro: "Nenhuma IA configurada: adicione GEMINI_API_KEY (grátis, em aistudio.google.com/apikey) nas variáveis da Vercel." };
  if (/free tier|credits/i.test(msg)) return { ok: false, erro: "O plano grátis do AI Gateway da Vercel não liberou nenhum modelo de IA. Adicione GEMINI_API_KEY (grátis) ou créditos no AI Gateway." };
  if (/auth|oidc|api key|401|403/i.test(msg)) return { ok: false, erro: "A IA não está liberada neste ambiente (AI Gateway da Vercel). No site publicado ela funciona." };
  return { ok: false, erro: `A IA não respondeu agora (${ultimo?.name}: ${msg.slice(0, 140)}). Tente de novo.` };
}
