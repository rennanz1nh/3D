"use server";

/* Server actions of /admin/produtos: "Completar com IA" (reads the product photo and writes the
   listing fields) and the AI engine of the 7-art pipeline. Every action checks that the caller is a
   studio admin; the API keys never leave the server. */

import { BUCKET, URL_SUPABASE } from "@/lib/arquivos";
import { dbSessao, usuarioAtual } from "@/lib/db/servidor";
import { gerarObjeto } from "@/lib/ia";
import { gerarImagemGemini, imagemIAConfigurada } from "@/lib/create/imagem-ia";
import { briefVazio, planoDoSlot, SLOT_POR_TIPO, type BriefEsteira, type Motor } from "@/lib/create/esteira";
import type { TipoArte } from "@/lib/create/artes";
import { MODELO_MAGNIFIC_PADRAO, modeloMagnific } from "@/lib/create/magnific/catalogo";
import { lojaConexao } from "@/lib/create/magnific/loja";
import { comMagnific, MagnificDesconectado } from "@/lib/create/magnific/mcp";
import { magnificConectado, provedorAtual } from "@/lib/create/magnific/rotas";
import { ErroMagnific } from "@/lib/create/magnific/resultado";
import { gerarImagemMagnific, SemCreditos } from "@/lib/create/magnific/servico";
import { analiseSchema, normalizarAnalise, promptAnalise, SYSTEM_ANALISE, type AnaliseProduto, type ContextoAnalise } from "@/lib/admin/produto-ia";

async function exigirAdmin() {
  const { admin } = await usuarioAtual();
  if (!admin) throw new Error("Sem acesso");
}

const PREFIXO_PUBLICO = `${URL_SUPABASE}/storage/v1/object/public/${BUCKET}/`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const imagemValida = (d: string) => /^data:image\/(jpeg|png|webp);base64,/.test(d) && d.length <= 2_500_000;

const txt = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const lista = (v: unknown, max = 8, tam = 120) => (Array.isArray(v) ? v : []).map((x) => txt(x, tam)).filter(Boolean).slice(0, max);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

// ── "Completar com IA": the photo becomes the listing ──────────────────────────────────────

export type RespostaAnalise = { ok: true; analise: AnaliseProduto; modelo: string } | { ok: false; erro: string };

/**
 * Looks at the product photo (vision) and writes everything a listing needs: name, description,
 * highlights, tags, hashtags, specs, SEO. It never guesses measurements, weight or price — those
 * stay manual (the prompt says so and `aplicarAnalise` ignores them anyway).
 */
export async function analisarProdutoIA({ imagem, contexto }: { imagem?: string; contexto?: ContextoAnalise }): Promise<RespostaAnalise> {
  await exigirAdmin();
  const foto = imagem && imagemValida(imagem) ? imagem : undefined;
  const c: ContextoAnalise = {
    nome: txt(contexto?.nome, 160),
    categoria: txt(contexto?.categoria, 80),
    material: txt(contexto?.material, 60),
    acabamento: txt(contexto?.acabamento, 60),
    tamanho: txt(contexto?.tamanho, 60),
    larguraMm: txt(contexto?.larguraMm, 20),
    profundidadeMm: txt(contexto?.profundidadeMm, 20),
    alturaMm: txt(contexto?.alturaMm, 20),
    pesoG: txt(contexto?.pesoG, 20),
    cores: lista(contexto?.cores, 8, 40),
    preco: txt(contexto?.preco, 20),
    diasProducao: txt(contexto?.diasProducao, 10),
    licenca: txt(contexto?.licenca, 80),
    descricao: txt(contexto?.descricao, 1200),
    observacoes: txt(contexto?.observacoes, 600),
  };
  if (!foto && !c.nome && !c.descricao) return { ok: false, erro: "Envie uma foto ou escreva o nome do produto para a IA ter de onde partir." };
  const ia = await gerarObjeto(analiseSchema, { system: SYSTEM_ANALISE, prompt: promptAnalise(c), imagem: foto, maxOutputTokens: 4000, rotulo: "produto-analise" });
  if (!ia.ok) return { ok: false, erro: ia.erro };
  return { ok: true, analise: normalizarAnalise(ia.output), modelo: ia.modelo };
}

// ── The 7 arts: the AI engine of one slot ──────────────────────────────────────────────────

export type RespostaArte = { ok: true; url: string; prompt: string; creditos?: number } | { ok: false; erro: string };

/** Everything the prompts need, cleaned up: the client sends the product's own fields. */
function limparBrief(b: Partial<BriefEsteira> | undefined): BriefEsteira {
  const v = briefVazio();
  return {
    ...v,
    nome: txt(b?.nome, 160),
    tipoPeca: txt(b?.tipoPeca, 60),
    material: txt(b?.material, 60) || v.material,
    acabamento: txt(b?.acabamento, 60),
    cores: lista(b?.cores, 8, 40),
    tamanho: txt(b?.tamanho, 60),
    larguraMm: num(b?.larguraMm),
    alturaMm: num(b?.alturaMm),
    destaques: lista(b?.destaques, 6, 160),
    selos: lista(b?.selos, 8, 60),
    diferenciais: lista(b?.diferenciais, 6, 80),
    usos: lista(b?.usos, 6, 120),
    comPessoa: typeof b?.comPessoa === "boolean" ? b.comPessoa : null,
    perfeitoPara: lista(b?.perfeitoPara, 6, 80),
    ambientes: lista(b?.ambientes, 4, 60),
    tema: txt(b?.tema, 60),
    estilo: txt(b?.estilo, 60),
    slogan: txt(b?.slogan, 120),
    presente: txt(b?.presente, 160),
    preco: num(b?.preco),
    precoPromo: num(b?.precoPromo),
    diasProducao: num(b?.diasProducao) ?? v.diasProducao,
    handle: txt(b?.handle, 60),
    loja: txt(b?.loja, 60) || v.loja,
  };
}

/** Salva os bytes de uma arte no bucket do estúdio e devolve o link público. */
async function salvarArte(projetoId: string, nome: string, bytes: Uint8Array, tipoMime: string): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  const ext = tipoMime.includes("jpeg") ? "jpg" : tipoMime.includes("webp") ? "webp" : "png";
  const caminho = `create/${projetoId}/${nome}-${Date.now().toString(36)}.${ext}`;
  const db = await dbSessao();
  const up = await db.storage.from(BUCKET).upload(caminho, bytes, { contentType: tipoMime, upsert: true });
  if (up.error) return { ok: false, erro: `Não foi possível salvar a imagem: ${up.error.message}` };
  return { ok: true, url: db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl };
}

/** True quando a conta do Magnific está conectada (o painel usa para ligar o motor). */
export async function magnificPronto(): Promise<boolean> {
  await exigirAdmin();
  return magnificConectado();
}

/** O Magnific desenha a arte a partir da foto do produto (referência) e do nosso prompt. */
async function arteComMagnific(pedido: { projetoId: string; fotoUrl: string; tipo: TipoArte; prompt: string; formato: "listing" | "ig" | "story"; modeloId?: string }): Promise<RespostaArte> {
  const modelo = modeloMagnific(pedido.modeloId || MODELO_MAGNIFIC_PADRAO);
  try {
    const provedor = await provedorAtual();
    const feita = await comMagnific(provedor, (chamar) =>
      gerarImagemMagnific(chamar, lojaConexao, { modeloId: modelo.id, prompt: pedido.prompt, formato: pedido.formato, fotos: [pedido.fotoUrl] })
    );
    const baixada = await fetch(feita.url, { cache: "no-store", signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (!baixada?.ok) return { ok: false, erro: "O Magnific fez a arte, mas não foi possível baixá-la. Veja em Create › Magnific." };
    const bytes = new Uint8Array(await baixada.arrayBuffer());
    const salva = await salvarArte(pedido.projetoId, `mag-${pedido.tipo}`, bytes, baixada.headers.get("content-type")?.split(";")[0] || "image/png");
    if (!salva.ok) return salva;
    return { ok: true, url: salva.url, prompt: pedido.prompt, creditos: feita.creditos };
  } catch (e) {
    if (e instanceof MagnificDesconectado || e instanceof SemCreditos || e instanceof ErroMagnific) return { ok: false, erro: e.message };
    console.error("[artes/magnific]", e);
    return { ok: false, erro: "Não foi possível falar com o Magnific agora. Tente de novo em instantes." };
  }
}

/**
 * One slot of the pipeline drawn by an image model from the product photo. The prompt comes from
 * our own lib (src/lib/create/esteira.ts); `extra` is a note the owner adds in the panel. `motor`
 * picks who draws: "magnific" (Nano Banana, créditos da conta) or "ia" (Gemini direto).
 * The image lands in the bucket under create/<projeto>/ and the panel saves the project row.
 */
export async function gerarArteIA({ projetoId, fotoUrl, tipo, brief, extra, motor = "ia", modeloId }: { projetoId: string; fotoUrl: string; tipo: TipoArte; brief?: Partial<BriefEsteira>; extra?: string; motor?: Motor; modeloId?: string }): Promise<RespostaArte> {
  await exigirAdmin();
  if (!UUID.test(projetoId)) return { ok: false, erro: "Projeto inválido." };
  const slot = SLOT_POR_TIPO.get(tipo);
  if (!slot) return { ok: false, erro: "Arte desconhecida." };
  if (motor === "template") return { ok: false, erro: "O template é desenhado no navegador." };
  if (!slot.motores.includes(motor)) return { ok: false, erro: `“${slot.titulo}” é desenhada pelo template (a IA erra números e cotas).` };
  if (!fotoUrl.startsWith(PREFIXO_PUBLICO)) return { ok: false, erro: "A foto precisa estar no bucket do estúdio (envie a foto do produto primeiro)." };

  const plano = planoDoSlot(tipo, limparBrief(brief));
  const nota = txt(extra, 500);
  const prompt = `${plano.prompt}${nota ? ` ${nota}` : ""}

Avoid: ${plano.negativo}`;

  if (motor === "magnific") return arteComMagnific({ projetoId, fotoUrl, tipo, prompt, formato: slot.formato, modeloId });

  if (!imagemIAConfigurada()) return { ok: false, erro: "As artes com IA precisam de GEMINI_API_KEY nas variáveis da Vercel." };
  const foto = await fetch(fotoUrl, { cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!foto?.ok) return { ok: false, erro: "Não foi possível baixar a foto do produto." };
  const bytes = new Uint8Array(await foto.arrayBuffer());
  const tipoFoto = foto.headers.get("content-type")?.split(";")[0] || "image/jpeg";

  const r = await gerarImagemGemini(prompt, { bytes, tipo: tipoFoto }, slot.formato === "story" ? "9:16" : "1:1");
  if (!r.ok) return r;
  const salva = await salvarArte(projetoId, `ia-${tipo}`, r.bytes, r.tipo);
  if (!salva.ok) return salva;
  return { ok: true, url: salva.url, prompt };
}
