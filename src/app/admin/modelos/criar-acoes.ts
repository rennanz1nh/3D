"use server";

import { revalidatePath } from "next/cache";
import { carregarFilamentos, carregarProdutos, getPerfis, getProdutos } from "@/lib/catalogo";
import { gerarObjeto, MODELOS_CODIGO } from "@/lib/ia";
import { normalizarResposta, paraSlug, regrasImagem, regrasScad, respostaCriarSchema, type RespostaCriar } from "@/lib/produto-ia";
import { semDesenho } from "@/lib/silhueta";
import { produtoSchema } from "@/lib/schema";
import { ErroSupabase, rpc } from "@/lib/supabase";

/* "Criar produto com IA" on the Produtos page. The AI only writes OpenSCAD and the product
   description; the browser compiles and measures it, and saving needs the studio password. */

export type PedidoCriar = {
  pedido: string;
  /** The current version, when asking for a change. */
  anterior?: RespostaCriar;
  /** Compile error of the previous answer, so the AI can fix its own code. */
  erroCompilacao?: string;
  /** Picture sent by the person (JPEG data URL, ≤ ~1 MB), seen by the AI. */
  imagem?: string;
  /** Size of the silhouette the browser made from the picture (module desenho()), when in use. */
  silhueta?: { larguraMm: number; alturaMm: number } | null;
};
export type RespostaCriarIA = { ok: true; dados: RespostaCriar; modelo: string } | { ok: false; erro: string };

export async function criarProdutoIA({ pedido, anterior, erroCompilacao, imagem, silhueta }: PedidoCriar): Promise<RespostaCriarIA> {
  const texto = pedido.trim().slice(0, 1500);
  if (!texto && !erroCompilacao && !imagem) return { ok: false, erro: "Descreva o produto que você quer." };
  if (imagem && (!/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > 2_500_000)) return { ok: false, erro: "Imagem inválida ou grande demais." };
  const filamentos = (await carregarFilamentos()).map((f) => ({ id: f.id, nome: `${f.linha ?? f.material} ${f.cor}`, hex: f.hex }));
  const ocupados = (await carregarProdutos()).map((p) => p.slug).filter((s) => s !== anterior?.produto.slug);

  const partes: string[] = [];
  if (anterior) {
    const atual = { ...anterior, scad: semDesenho(anterior.scad) };
    partes.push(`VERSÃO ATUAL (JSON, mantenha o que não for pedido para mudar e o mesmo slug):\n${JSON.stringify(atual)}`);
    if (erroCompilacao) partes.push(`O OpenSCAD deu erro ao compilar a versão atual. Corrija o código:\n${erroCompilacao.slice(0, 1500)}`);
    if (texto) partes.push(`PEDIDO DE AJUSTE: ${texto}`);
  } else {
    partes.push(`PEDIDO: ${texto || "Crie um produto vendável a partir da imagem."}`);
    partes.push(`Slugs já usados (escolha outro): ${ocupados.join(", ") || "nenhum"}`);
  }

  const r = await gerarObjeto(respostaCriarSchema, {
    system: imagem || silhueta ? `${regrasScad(filamentos)}\n\n${regrasImagem(silhueta)}` : regrasScad(filamentos),
    prompt: partes.join("\n\n"),
    imagem,
    maxOutputTokens: 6000,
    modelos: MODELOS_CODIGO,
    rotulo: "criarProdutoIA",
  });
  if (!r.ok) return r;
  const dados = normalizarResposta(r.output, filamentos.map((f) => f.id));
  if (!dados) return { ok: false, erro: "A IA respondeu sem código. Tente descrever de novo." };
  // Never take a slug that already belongs to another product.
  let slug = anterior?.produto.slug ?? dados.produto.slug;
  for (let n = 2; ocupados.includes(slug); n++) slug = `${dados.produto.slug}-${n}`;
  return { ok: true, dados: { ...dados, produto: { ...dados.produto, slug } }, modelo: r.modelo };
}

/** Checks the password and the product before the files are sent (so a wrong password fails early). */
export async function conferirProdutoCriado(senha: string, produto: unknown): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!senha?.trim()) return { ok: false, erro: "Digite a senha do estúdio." };
  const r = produtoSchema.safeParse(produto);
  if (!r.success) return { ok: false, erro: `Produto inválido: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}` };
  if (getProdutos().some((p) => p.slug === r.data.slug)) return { ok: false, erro: `Já existe um produto “${r.data.slug}” no catálogo. Mude o id.` };
  if (!getPerfis().some((p) => p.id === r.data.impressao.perfil)) return { ok: false, erro: "Perfil de impressão desconhecido." };
  const fil = new Set((await carregarFilamentos()).map((f) => f.id));
  const falta = r.data.impressao.ams.find((a) => !fil.has(a.filamento));
  if (falta) return { ok: false, erro: `Filamento desconhecido: ${falta.filamento}.` };
  return { ok: true };
}

export async function salvarProdutoCriado(senha: string, produto: unknown): Promise<{ ok: true; slug: string } | { ok: false; erro: string }> {
  const conferido = await conferirProdutoCriado(senha, produto);
  if (!conferido.ok) return conferido;
  const dados = produtoSchema.parse(produto);
  try {
    const slug = await rpc<string>("p3d_salvar_produto", { senha: senha.trim(), produto: dados });
    revalidatePath("/", "layout");
    return { ok: true, slug };
  } catch (e) {
    if (e instanceof ErroSupabase && e.codigo === "28P01") return { ok: false, erro: "Senha incorreta." };
    return { ok: false, erro: "Não consegui salvar o produto agora. Tente de novo." };
  }
}

export async function apagarProdutoCriado(senha: string, slug: string): Promise<{ ok: boolean; erro?: string }> {
  try {
    await rpc("p3d_apagar_produto", { senha: senha.trim(), p_slug: paraSlug(slug) });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErroSupabase && e.codigo === "28P01") return { ok: false, erro: "Senha incorreta." };
    return { ok: false, erro: "Não consegui apagar agora." };
  }
}
