"use server";

import { generateText, Output } from "ai";
import { z } from "zod";
import { edicaoSchema, type Edicao } from "@/lib/edicao";
import { ErroSupabase, rpc } from "@/lib/supabase";

export type VersaoSalva = { id: string; nome: string; dados: Edicao; criadoEm: string };

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export async function listarEdicoes(produto: string): Promise<VersaoSalva[]> {
  if (!slug.safeParse(produto).success) return [];
  try {
    const lista = await rpc<unknown[]>("p3d_listar_edicoes", { p_produto: produto });
    return (Array.isArray(lista) ? lista : []).flatMap((v) => {
      const r = z.object({ id: z.string(), nome: z.string(), dados: edicaoSchema, criadoEm: z.string() }).safeParse(v);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

export async function salvarEdicao(senha: string, produto: string, nome: string, dados: unknown): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  if (!senha?.trim()) return { ok: false, erro: "Digite a senha do estúdio." };
  if (!slug.safeParse(produto).success) return { ok: false, erro: "Produto inválido." };
  const r = edicaoSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: "Edição inválida." };
  try {
    const salvo = await rpc<{ id: string }>("p3d_salvar_edicao", { senha: senha.trim(), p_produto: produto, p_nome: nome.trim() || "Versão editada", p_dados: r.data });
    return { ok: true, id: salvo.id };
  } catch (e) {
    if (e instanceof ErroSupabase && e.codigo === "28P01") return { ok: false, erro: "Senha incorreta." };
    return { ok: false, erro: "Não consegui salvar agora. Tente de novo em instantes." };
  }
}

export async function apagarEdicao(senha: string, id: string): Promise<{ ok: boolean; erro?: string }> {
  try {
    await rpc("p3d_apagar_edicao", { senha: senha.trim(), p_id: id });
    return { ok: true };
  } catch (e) {
    if (e instanceof ErroSupabase && e.codigo === "28P01") return { ok: false, erro: "Senha incorreta." };
    return { ok: false, erro: "Não consegui apagar agora." };
  }
}

// ── AI assistant of the editor ─────────────────────────────────────────────────

/** What the editor sends: the current edit plus enough context to reason about it. */
export type ContextoIA = {
  produto: string;
  partes: { indice: number; nome: string; filamento: string }[];
  filamentos: { id: string; nome: string }[];
  edicao: Edicao;
  /** Size of one copy right now (mm, after scale/rotation). */
  tamanhoMm: [number, number, number];
  maxCopias: number;
};

const acoesSchema = z.object({
  resposta: z.string().describe("Resposta curta em português do Brasil explicando o que foi feito, ou a explicação pedida."),
  acoes: z.object({
    larguraMm: z.number().positive().nullable().describe("Nova largura (X) de uma cópia em mm, mantendo a proporção. null = não mudar."),
    profundidadeMm: z.number().positive().nullable().describe("Nova profundidade (Y) em mm, mantendo a proporção. null = não mudar."),
    alturaMm: z.number().positive().nullable().describe("Nova altura (Z) em mm. Se manterProporcao=false, só a altura muda. null = não mudar."),
    manterProporcao: z.boolean().describe("true para escalar tudo junto (padrão)."),
    escalaPct: z.number().positive().nullable().describe("Escala uniforme em % do tamanho ORIGINAL do produto (100 = original). null = não mudar."),
    girarZGraus: z.number().nullable().describe("Girar em volta do eixo vertical: 90, -90 ou 180. null = não girar."),
    girarXGraus: z.number().nullable().describe("Tombar em volta do eixo X: 90, -90 ou 180 (ex.: deixar de pé). null = não."),
    copias: z.number().int().min(1).max(100).nullable().describe("Quantidade de cópias na mesa. null = não mudar."),
    cores: z
      .array(z.object({ parte: z.number().int().describe("indice da parte"), filamento: z.string().describe("id do filamento") }))
      .describe("Trocas de cor por parte. Vazio = não mudar."),
  }),
});
export type RespostaIA = { ok: true; resposta: string; acoes: z.infer<typeof acoesSchema>["acoes"] } | { ok: false; erro: string };

const SISTEMA = `Você é o assistente de impressão 3D da Prophecy Studios, dentro do editor de produtos.
Impressora: Bambu Lab P2S Combo com AMS 2 Pro (4 slots), mesa de 256 × 256 × 256 mm (use no máximo 246 mm por causa da margem), bico 0,4 mm de aço endurecido, PLA Insignia Matte.
Você NÃO altera a forma do modelo (não adiciona texto, não muda o desenho). Você só pode: mudar o tamanho (escala), girar em múltiplos de 90°, mudar a quantidade de cópias na mesa e trocar a cor (filamento) de cada parte.
Se o pedido exigir mudar o desenho em si (ex.: trocar o texto, furo maior), explique que isso precisa ser feito no arquivo de origem (.scad) e diga como, sem inventar ações.
Responda sempre em português do Brasil, curto e prático. Respeite os limites da mesa; se o pedido não couber, ajuste para o máximo que cabe e diga isso.
Para "explicar", deixe as ações em null/vazio e responda com a explicação.`;

/**
 * Models tried in order. The Vercel AI Gateway free tier blocks some models
 * ("Free tier users do not have access to this model"), so on that error we
 * move to the next one instead of failing.
 */
const MODELOS_IA = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "google/gemini-2.5-flash-lite", "google/gemini-2.5-flash"];
const SEM_ACESSO = /free tier|do(es)? not have access|not available|not found|model.*(unsupported|not supported)/i;

export async function pedirIA(texto: string, ctx: ContextoIA): Promise<RespostaIA> {
  const pedido = texto.trim().slice(0, 600);
  if (!pedido) return { ok: false, erro: "Escreva o que você quer." };
  let ultimo: Error | null = null;
  for (const modelo of MODELOS_IA) {
    try {
      const { output } = await generateText({
        model: modelo,
        system: SISTEMA,
        prompt: `Estado atual do editor (JSON):\n${JSON.stringify(ctx)}\n\nPedido: ${pedido}`,
        output: Output.object({ schema: acoesSchema }),
        maxOutputTokens: 800,
      });
      return { ok: true, resposta: output.resposta, acoes: output.acoes };
    } catch (e) {
      ultimo = e as Error;
      const msg = ultimo.message ?? "";
      console.error(`pedirIA (${modelo}) falhou:`, ultimo.name, msg.slice(0, 300));
      if (!SEM_ACESSO.test(msg)) break;
    }
  }
  const msg = ultimo?.message ?? "";
  if (/free tier|credits/i.test(msg)) return { ok: false, erro: "O plano grátis do AI Gateway da Vercel não liberou nenhum modelo de IA. Adicione créditos no painel da Vercel (AI Gateway) para usar a barra." };
  if (/auth|oidc|api key|401|403/i.test(msg)) return { ok: false, erro: "A IA não está liberada neste ambiente (AI Gateway da Vercel). No site publicado ela funciona." };
  return { ok: false, erro: `A IA não respondeu agora (${ultimo?.name}: ${msg.slice(0, 140)}). Tente de novo.` };
}
