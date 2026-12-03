"use server";

import { normalizarUrl, type DadosFonte } from "@/lib/create/campos";
import { buscarFonte } from "@/lib/create/buscar";
import { camposLidos, type Parcial } from "@/lib/create/fonte";
import { medidasDoTexto } from "@/lib/create/campos";
import { copySchema, extracaoParaDados, extracaoSchema, normalizarCopy, promptCopy, promptExtracao, SYSTEM_COPY, SYSTEM_EXTRACAO, type CopyProjeto } from "@/lib/create/copy";
import { gerarImagemGemini, imagemIAConfigurada } from "@/lib/create/imagem-ia";
import { promptCena, type TipoCena } from "@/lib/create/produto";
import { BUCKET, URL_SUPABASE } from "@/lib/arquivos";
import { dbSessao, usuarioAtual } from "@/lib/db/servidor";
import { gerarObjeto } from "@/lib/ia";

/* Server actions of /admin/create (Esteira 3D). Every action checks that the caller is a studio
   admin. API keys stay on the server. */

async function exigirAdmin() {
  const { admin } = await usuarioAtual();
  if (!admin) throw new Error("Sem acesso");
}

export type RespostaLink =
  | { ok: true; dados: Parcial; lidos: (keyof DadosFonte)[]; origens: string[]; bloqueado: boolean; aviso?: string; modelo?: string }
  | { ok: false; erro: string; bloqueado: boolean };

const vazio = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length);
const CAMPOS_IA: (keyof DadosFonte)[] = ["nome", "autor", "licenca", "larguraMm", "profundidadeMm", "alturaMm", "material", "tempoMin", "filamentoG"];

/** Step 1: reads the model page (API/HTML) and, when facts are missing, asks the AI to read the page text. */
export async function lerLink(bruto: string): Promise<RespostaLink> {
  await exigirAdmin();
  const url = normalizarUrl(bruto);
  if (!url) return { ok: false, erro: "Link inválido.", bloqueado: false };
  const r = await buscarFonte(url);
  if (!r.origens.length) {
    return {
      ok: false,
      bloqueado: r.bloqueado,
      erro: r.bloqueado
        ? "O site bloqueou a leitura automática (proteção anti-robô). Copie o texto da página (Ctrl+A, Ctrl+C) e cole abaixo, ou envie prints da página."
        : (r.erro ?? "Não foi possível ler a página."),
    };
  }
  let dados = r.dados;
  let modelo: string | undefined;
  let aviso: string | undefined;
  const faltando = CAMPOS_IA.filter((k) => vazio(dados[k]));
  if (faltando.length && r.texto.length > 80) {
    const ia = await gerarObjeto(extracaoSchema, { system: SYSTEM_EXTRACAO, prompt: promptExtracao(r.texto, url), maxOutputTokens: 1500, rotulo: "create-ler-link" });
    if (ia.ok) {
      modelo = ia.modelo;
      const extra = extracaoParaDados(ia.output);
      const d = { ...dados } as Record<string, unknown>;
      for (const [k, v] of Object.entries(extra)) if (vazio(d[k])) d[k] = v;
      dados = d as Parcial;
    } else aviso = `A IA não completou os campos: ${ia.erro}`;
  }
  return { ok: true, dados, lidos: camposLidos(dados), origens: r.origens, bloqueado: false, aviso, modelo };
}

/** Step 1 fallback: the owner pasted the page text and/or a screenshot (JPEG data URL). */
export async function extrairDoTexto({ url, texto, imagem }: { url: string; texto: string; imagem?: string }): Promise<RespostaLink> {
  await exigirAdmin();
  const t = texto.trim().slice(0, 14000);
  if (!t && !imagem) return { ok: false, erro: "Cole o texto da página ou envie um print.", bloqueado: false };
  if (imagem && (!/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > 2_500_000)) return { ok: false, erro: "Imagem inválida ou grande demais.", bloqueado: false };
  const ia = await gerarObjeto(extracaoSchema, {
    system: SYSTEM_EXTRACAO,
    prompt: promptExtracao(t || "(see the screenshot)", url),
    imagem,
    maxOutputTokens: 1500,
    rotulo: "create-extrair",
  });
  const dados: Parcial = {};
  const m = medidasDoTexto(t);
  if (m.larguraMm != null) dados.larguraMm = m.larguraMm;
  if (m.profundidadeMm != null) dados.profundidadeMm = m.profundidadeMm;
  if (m.alturaMm != null) dados.alturaMm = m.alturaMm;
  if (!ia.ok) {
    if (camposLidos(dados).length) return { ok: true, dados, lidos: camposLidos(dados), origens: ["texto colado"], bloqueado: false, aviso: `Só as medidas foram lidas: ${ia.erro}` };
    return { ok: false, erro: ia.erro, bloqueado: false };
  }
  const extra = extracaoParaDados(ia.output);
  const final = { ...dados, ...extra };
  return { ok: true, dados: final, lidos: camposLidos(final), origens: [imagem ? "print da página" : "texto colado"], bloqueado: false, modelo: ia.modelo };
}

export type RespostaCopy = { ok: true; copy: CopyProjeto; modelo: string } | { ok: false; erro: string };

/** Step 4: English listing copy + Instagram caption and hashtags. */
export async function gerarCopyIA({ dados, preco, notas, imagem }: { dados: DadosFonte; preco: number | null; notas?: string; imagem?: string }): Promise<RespostaCopy> {
  await exigirAdmin();
  if (imagem && (!/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > 2_500_000)) imagem = undefined;
  const ia = await gerarObjeto(copySchema, {
    system: SYSTEM_COPY,
    prompt: `${promptCopy(dados, preco, notas)}${imagem ? "\n\nThe attached image is our own photo of the printed product: describe what you see (colours, finish) without inventing details." : ""}`,
    imagem,
    maxOutputTokens: 3000,
    rotulo: "create-copy",
  });
  if (!ia.ok) return { ok: false, erro: ia.erro };
  return { ok: true, copy: normalizarCopy(ia.output), modelo: ia.modelo };
}

export type RespostaCena = { ok: true; url: string; prompt: string } | { ok: false; erro: string };

const PREFIXO_PUBLICO = `${URL_SUPABASE}/storage/v1/object/public/${BUCKET}/`;

/** Step 3 bonus: AI lifestyle scene from the product photo (Gemini image model, needs GEMINI_API_KEY). */
export async function gerarCenaIA({ projetoId, fotoUrl, tipo, extra }: { projetoId: string; fotoUrl: string; tipo: TipoCena; extra?: string }): Promise<RespostaCena> {
  await exigirAdmin();
  if (!imagemIAConfigurada()) return { ok: false, erro: "Cenas com IA precisam de GEMINI_API_KEY nas variáveis da Vercel." };
  if (!/^[0-9a-f-]{36}$/i.test(projetoId)) return { ok: false, erro: "Projeto inválido." };
  if (!fotoUrl.startsWith(PREFIXO_PUBLICO)) return { ok: false, erro: "A foto precisa estar no bucket do estúdio." };
  const foto = await fetch(fotoUrl, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!foto.ok) return { ok: false, erro: "Não foi possível baixar a foto do produto." };
  const bytes = new Uint8Array(await foto.arrayBuffer());
  const tipoFoto = foto.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const db = await dbSessao();
  const { data: proj } = await db.from("create_projects").select("source_data").eq("id", projetoId).maybeSingle();
  const d = (proj?.source_data ?? {}) as Partial<DadosFonte>;
  const prompt = promptCena(tipo, { nome: d.nome ?? "", larguraMm: d.larguraMm ?? null, alturaMm: d.alturaMm ?? null, material: d.material ?? "PLA" }, extra?.slice(0, 500) ?? "");
  const r = await gerarImagemGemini(prompt, { bytes, tipo: tipoFoto });
  if (!r.ok) return r;
  const ext = r.tipo.includes("jpeg") ? "jpg" : r.tipo.includes("webp") ? "webp" : "png";
  const caminho = `create/${projetoId}/ia-${tipo}-${Date.now().toString(36)}.${ext}`;
  const up = await db.storage.from(BUCKET).upload(caminho, r.bytes, { contentType: r.tipo, upsert: true });
  if (up.error) return { ok: false, erro: `Não foi possível salvar a imagem: ${up.error.message}` };
  return { ok: true, url: db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl, prompt };
}
