import "server-only";
import { MAX_PROMPT, MAX_REFERENCIAS, modeloMagnific, proporcaoDe, resolucaoDe } from "./catalogo";
import type { Chamar } from "./mcp";
import { MAGNIFIC_PASTA, type LojaConexao } from "./oauth";
import { ErroMagnific, lerCusto, lerEstado, lerIdentificadores, lerReferencia, lerSaldo, lerUrl, pastaPorNome, type Custo, type EstadoCriacao, type Saldo } from "./resultado";

/** As chamadas que a esteira faz no Magnific: saldo, custo, pasta, gerar a imagem e esperar ficar pronta. */

export class SemCreditos extends Error {}

export const saldoMagnific = async (chamar: Chamar): Promise<Saldo> => lerSaldo(await chamar("account_balance"));

/** O projeto do Magnific onde tudo que sai daqui é salvo (separado do resto da conta). */
export async function garantirPasta(chamar: Chamar, loja: LojaConexao, criar: boolean): Promise<string | null> {
  const salva = (await loja.carregar()).folder_reference;
  if (salva) return salva;
  const procurar = async () => pastaPorNome(await chamar("folders_list"), MAGNIFIC_PASTA);
  let referencia = await procurar();
  if (!referencia && criar) {
    const feita = await chamar("folders_create", { name: MAGNIFIC_PASTA });
    referencia = lerReferencia(feita) ?? (await procurar());
  }
  if (referencia) await loja.salvar({ folder_reference: referencia });
  return referencia ?? null;
}

export type PedidoImagem = {
  modeloId: string;
  prompt: string;
  formato: "listing" | "ig" | "story";
  /** Fotos do produto (links https do nosso bucket) que o modelo usa como referência. */
  fotos: string[];
};

function argumentos(pedido: PedidoImagem, identificadores: string[], pasta?: string) {
  const modelo = modeloMagnific(pedido.modeloId);
  const args: Record<string, unknown> = {
    prompt: pedido.prompt.trim().slice(0, MAX_PROMPT),
    aspectRatio: proporcaoDe(modelo, pedido.formato),
    mode: modelo.id,
    count: 1,
  };
  const resolucao = resolucaoDe(modelo);
  if (resolucao) args.resolution = resolucao;
  if (pasta) args.folderReference = pasta;
  if (identificadores.length) args.references = identificadores.map((identifier) => ({ type: "image", identifier }));
  return args;
}

/** Quanto custa, em créditos. Não cobra nada: o Magnific só simula. */
export async function custoDaImagem(chamar: Chamar, pedido: PedidoImagem): Promise<Custo> {
  return lerCusto(await chamar("simulate_cost", { tool: "images_generate", arguments: argumentos(pedido, []) }));
}

const nomeArquivo = (url: string) => {
  const ultimo = decodeURIComponent(new URL(url).pathname.split("/").pop() || "foto-produto");
  return /\.(jpe?g|png|webp)$/i.test(ultimo) ? ultimo : `${ultimo}.jpg`;
};

export type ResultadoImagem = { url: string; creditos: number; criacaoId: string };

/**
 * Gera uma imagem e espera ficar pronta. Confere o saldo antes (o Magnific cobra créditos), manda
 * as fotos do produto como referência e devolve a URL da criação no Magnific.
 */
export async function gerarImagemMagnific(
  chamar: Chamar,
  loja: LojaConexao,
  pedido: PedidoImagem,
  opcoes: { esperaMs?: number } = {}
): Promise<ResultadoImagem> {
  if (!pedido.prompt.trim()) throw new ErroMagnific("Prompt vazio.");
  if (pedido.fotos.some((u) => !/^https:\/\//i.test(u))) throw new ErroMagnific("As fotos precisam ser links https.");

  const custo = await custoDaImagem(chamar, pedido);
  const saldo = await saldoMagnific(chamar);
  if (custo.creditos > saldo.disponivel) {
    throw new SemCreditos(`Esta arte custa ${custo.creditos} créditos e o saldo do Magnific é ${saldo.disponivel}.`);
  }

  const pasta = (await garantirPasta(chamar, loja, true)) ?? undefined;

  // images_generate só aceita fotos que já estão dentro do Magnific: sobe as referências antes.
  const identificadores: string[] = [];
  for (const url of pedido.fotos.slice(0, MAX_REFERENCIAS)) {
    const subida = await chamar("creations_upload_image", { url, fileName: nomeArquivo(url), folderReference: pasta });
    const [id] = lerIdentificadores(subida);
    if (id) identificadores.push(id);
  }

  const criadas = lerIdentificadores(await chamar("images_generate", argumentos(pedido, identificadores, pasta)));
  const criacaoId = criadas[0];
  if (!criacaoId) throw new ErroMagnific("O Magnific não confirmou a criação. Veja a página do Magnific antes de tentar de novo.");

  const url = await esperarCriacao(chamar, criacaoId, opcoes.esperaMs ?? 210_000);
  return { url, creditos: custo.creditos, criacaoId };
}

export type StatusCriacao = { estado: EstadoCriacao; url?: string };

export async function statusDaCriacao(chamar: Chamar, id: string): Promise<StatusCriacao> {
  const bruto = await chamar("creation_status", { creationIdentifier: id });
  const rec = bruto && typeof bruto === "object" ? (bruto as Record<string, unknown>) : {};
  return { estado: lerEstado(rec.status), url: lerUrl(rec) };
}

const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Pergunta de 3 em 3 segundos até a imagem ficar pronta (ou estourar o tempo). */
export async function esperarCriacao(chamar: Chamar, id: string, esperaMs: number): Promise<string> {
  const fim = Date.now() + esperaMs;
  let intervalo = 2500;
  while (Date.now() < fim) {
    await dormir(intervalo);
    intervalo = Math.min(intervalo + 500, 6000);
    const s = await statusDaCriacao(chamar, id);
    if (s.estado === "falhou") throw new ErroMagnific("O Magnific não conseguiu gerar esta arte. Tente outro texto ou outro modelo.");
    if (s.estado === "pronta" && s.url) return s.url;
  }
  throw new ErroMagnific("O Magnific está demorando mais que o normal. A arte continua sendo feita: veja em Create › Magnific daqui a pouco.");
}
