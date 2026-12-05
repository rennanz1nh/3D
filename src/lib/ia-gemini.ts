import "server-only";
import { z } from "zod";

/* Structured answers straight from Google's Gemini API (GEMINI_API_KEY, the free key from
   aistudio.google.com/apikey). This is the path that works without ANTHROPIC_API_KEY and without
   credits on the Vercel AI Gateway: the same key that already draws the AI scenes
   (src/lib/create/imagem-ia.ts) also reads photos and writes the listing fields.

   GEMINI_MODELO_TEXTO picks the model (default gemini-2.5-flash, which sees images). */

const MODELO_PADRAO = "gemini-2.5-flash";

export const chaveGemini = () => process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_GEMINI_API_KEY?.trim() || "";
export const geminiConfigurado = () => !!chaveGemini();
export const modeloTextoGemini = () => process.env.GEMINI_MODELO_TEXTO?.trim() || MODELO_PADRAO;

/** Keys of a JSON Schema that Gemini's `responseSchema` understands. */
const PERMITIDAS = new Set(["type", "description", "enum", "items", "properties", "required", "nullable", "anyOf", "minItems", "maxItems", "propertyOrdering"]);

/**
 * JSON Schema (zod) → the subset Gemini accepts: drops `$schema`, `additionalProperties`, patterns,
 * lengths and defaults, turns `const` into an enum and `anyOf [X, null]` into a nullable X.
 */
export function limparSchema(no: unknown): unknown {
  if (Array.isArray(no)) return no.map(limparSchema);
  if (!no || typeof no !== "object") return no;
  const o = { ...(no as Record<string, unknown>) };

  // { const: "x" } → { enum: ["x"] }
  if ("const" in o && !("enum" in o)) {
    o.enum = [o.const];
    if (!o.type) o.type = typeof o.const === "number" ? "number" : typeof o.const === "boolean" ? "boolean" : "string";
  }
  // optional / nullable from zod: anyOf [ {...}, { type: "null" } ]
  if (Array.isArray(o.anyOf)) {
    const partes = (o.anyOf as Record<string, unknown>[]).filter((p) => p && p.type !== "null");
    const temNulo = (o.anyOf as Record<string, unknown>[]).length > partes.length;
    if (partes.length === 1) {
      const unico = { ...partes[0] } as Record<string, unknown>;
      if (temNulo) unico.nullable = true;
      if (typeof o.description === "string" && !unico.description) unico.description = o.description;
      return limparSchema(unico);
    }
    o.anyOf = partes;
    if (temNulo) o.nullable = true;
  }
  // type: ["string", "null"] → type: "string" + nullable
  if (Array.isArray(o.type)) {
    const tipos = (o.type as unknown[]).filter((t) => t !== "null");
    if (tipos.length < (o.type as unknown[]).length) o.nullable = true;
    o.type = tipos[0] ?? "string";
  }

  const limpo: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (!PERMITIDAS.has(k)) continue;
    if (k === "properties" && v && typeof v === "object") {
      limpo.properties = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([p, s]) => [p, limparSchema(s)]));
    } else if (k === "items" || k === "anyOf") {
      limpo[k] = limparSchema(v);
    } else limpo[k] = v;
  }
  // An object with no properties is refused by the API.
  if (limpo.type === "object" && (!limpo.properties || !Object.keys(limpo.properties as object).length)) delete limpo.type;
  return limpo;
}

/** zod schema → Gemini responseSchema. */
export function schemaGemini<S extends z.ZodType>(schema: S): unknown {
  const json = z.toJSONSchema(schema, { io: "output", unrepresentable: "any", target: "draft-7" }) as Record<string, unknown>;
  const { $defs: _defs, ...resto } = json;
  void _defs;
  return limparSchema(resto);
}

type Parte = { text: string } | { inline_data: { mime_type: string; data: string } };

/** data:image/jpeg;base64,… → inline_data part. */
function parteImagem(dataUrl: string): Parte {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) throw new Error("Imagem inválida");
  return { inline_data: { mime_type: m[1].toLowerCase(), data: m[2] } };
}

export type RespostaGemini<T> = { ok: true; output: T; modelo: string } | { ok: false; erro: string };

/** One structured call: the answer is JSON validated by the zod schema. `imagem`/`imagens`: data URLs (vision). */
/** Models with "thinking" on by default (2.5 and newer). */
export const pensa = (modelo: string) => /gemini-(2\.5|[3-9])/.test(modelo);

export async function gerarObjetoGemini<S extends z.ZodType>(
  schema: S,
  { system, prompt, imagem, imagens, maxOutputTokens = 4000 }: { system: string; prompt: string; imagem?: string; imagens?: string[]; maxOutputTokens?: number }
): Promise<RespostaGemini<z.infer<S>>> {
  const k = chaveGemini();
  if (!k) return { ok: false, erro: "Configure GEMINI_API_KEY nas variáveis da Vercel para usar a IA." };
  const modelo = modeloTextoGemini();
  const fotos = [...(imagem ? [imagem] : []), ...(imagens ?? [])].slice(0, 6);
  let partes: Parte[];
  try {
    partes = [{ text: prompt }, ...fotos.map(parteImagem)];
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: partes }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schemaGemini(schema),
      maxOutputTokens,
      temperature: 0.4,
      // Thinking tokens come out of maxOutputTokens: with it on, long answers (a whole listing)
      // end as MAX_TOKENS with no text. Only the models that have thinking accept this field.
      ...(pensa(modelo) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  };
  let r: Response;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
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
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  } | null;
  if (!r.ok) return { ok: false, erro: `Gemini: ${data?.error?.message?.slice(0, 200) ?? `status ${r.status}`}` };
  if (data?.promptFeedback?.blockReason) return { ok: false, erro: `O Gemini recusou o pedido (${data.promptFeedback.blockReason}).` };
  const texto = (data?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  if (!texto) {
    const motivo = data?.candidates?.[0]?.finishReason;
    return { ok: false, erro: `O Gemini não devolveu texto${motivo ? ` (${motivo})` : ""}.` };
  }
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    // Some answers come wrapped in ```json … ```
    const m = /\{[\s\S]*\}/.exec(texto);
    try {
      bruto = JSON.parse(m?.[0] ?? "");
    } catch {
      return { ok: false, erro: "O Gemini respondeu fora do formato JSON." };
    }
  }
  const lido = schema.safeParse(bruto);
  if (!lido.success) return { ok: false, erro: `O Gemini respondeu fora do formato (${lido.error.issues[0]?.path.join(".") || "raiz"}: ${lido.error.issues[0]?.message}).` };
  return { ok: true, output: lido.data as z.infer<S>, modelo };
}
