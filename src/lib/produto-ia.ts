import { z } from "zod";
import type { ProdutoInput } from "./schema";

/* "Criar produto com IA" (Produtos page): the AI writes the model in OpenSCAD, the browser
   compiles it (src/lib/openscad.worker.ts) and this module turns the result into a product.
   Pure functions, used on the server (AI answer) and in the browser (estimates, saving). */

// No regex/min/max in this schema: some models' structured output rejects them. normalizarResposta checks instead.
const slugIA = z.string().describe("id curto do produto, minúsculas e hífen, ex.: porta-copos-hexagonal");

/** What the AI must answer. */
export const respostaCriarSchema = z.object({
  resposta: z.string().describe("Explicação curta em português do Brasil do que foi feito ou mudado (2 a 4 frases)."),
  produto: z.object({
    nome: z.string().describe("Nome do produto em português, ex.: Porta-copos hexagonal"),
    slug: slugIA,
    categoria: z.string().describe("Ex.: Casa, Personalizados, Chaveiros, Organização, Decoração, Negócios"),
    resumo: z.string().describe("Uma frase para o catálogo"),
    tags: z.array(z.string()).describe("3 a 6 palavras-chave em português"),
    orientacao: z.string().describe("Como fica na mesa, ex.: Deitado, texto para cima"),
    personalizacao: z.array(z.object({ campo: z.string(), descricao: z.string(), exemplo: z.string() })).describe("O que o cliente pode pedir (nome, texto, cor…); vazio se nada"),
    notas: z.string().describe("Dicas de impressão e venda, curtas"),
  }),
  partes: z
    .array(
      z.object({
        id: z.string().describe("valor de `parte` no código: minúsculas, ex.: base, texto"),
        nome: z.string().describe("Nome da parte, ex.: Base, Nome"),
        filamento: z.string().describe("id de um dos filamentos disponíveis"),
      })
    )
    .describe("Uma parte por cor (de 1 a 4: AMS 2 Pro)"),
  scad: z.string().describe("Código OpenSCAD completo"),
  unidadesPorMesa: z.number().describe("Quantas cabem numa mesa para vender em lote, de 1 a 100 (1 se for grande)"),
  maoDeObraMin: z.number().describe("Minutos de trabalho por unidade depois de imprimir (tirar, limpar, embalar), de 0 a 60"),
});
export type RespostaCriar = z.infer<typeof respostaCriarSchema>;

export const paraSlug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "produto";

/**
 * Fixes what the model may get wrong: slug and part ids, unknown filaments, part count, numbers
 * out of range, and code the browser must not read. Returns null when there is nothing usable.
 */
export function normalizarResposta(r: RespostaCriar, filamentos: string[]): RespostaCriar | null {
  if (!r.scad?.trim() || !r.partes?.length) return null;
  const vistos = new Set<string>();
  const partes = r.partes.slice(0, 4).map((p, i) => {
    let id = p.id.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || `parte${i + 1}`;
    while (vistos.has(id)) id += "_2";
    vistos.add(id);
    return { id, nome: p.nome || id, filamento: filamentos.includes(p.filamento) ? p.filamento : filamentos[i % Math.max(1, filamentos.length)] ?? p.filamento };
  });
  const lim = (n: number, a: number, b: number, padrao: number) => (Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : padrao);
  return {
    ...r,
    produto: { ...r.produto, slug: paraSlug(r.produto.slug || r.produto.nome), tags: r.produto.tags ?? [], personalizacao: r.produto.personalizacao ?? [] },
    partes,
    scad: limparScad(r.scad),
    unidadesPorMesa: Math.round(lim(r.unidadesPorMesa, 1, 100, 1)),
    maoDeObraMin: lim(r.maoDeObraMin, 0, 60, 3),
  };
}

/** Rules for the model, sent with every request. */
export function regrasScad(filamentos: { id: string; nome: string; hex: string }[]) {
  return `Você é o designer de produtos 3D da Prophecy Studios, um estúdio de impressão 3D nos EUA.
Você cria produtos para vender (Etsy, TikTok Shop, eBay…) escrevendo o modelo em OpenSCAD.

IMPRESSORA: Bambu Lab P2S Combo, AMS 2 Pro (até 4 cores), bico 0,4 mm, mesa 256 × 256 mm (use no máximo 240 mm), PLA fosco.

FILAMENTOS DISPONÍVEIS (use só estes ids nas partes):
${filamentos.map((f) => `- ${f.id}: ${f.nome} (${f.hex})`).join("\n")}

CÓDIGO (obrigatório):
- OpenSCAD 2021, em milímetros, Z para cima. A peça fica apoiada em z = 0 com a maior face plana embaixo.
- Comece com os parâmetros editáveis no topo, com comentário (ex.: nome = "Luna"; // texto do chaveiro).
- Declare \`parte = "tudo";\` e desenhe cada cor só dentro de \`if (parte == "<id>" || parte == "tudo")\`. Cada id de "partes" precisa ter o seu bloco. As partes não podem se sobrepor: uma cor encaixa ou fica em cima da outra (ex.: texto em relevo começa no topo da base).
- Proibido: include, use, import, surface, arquivos externos.
- Texto: só font = "Liberation Sans:style=Bold" ou "Liberation Sans". Letras com pelo menos 6 mm de altura.
- $fn entre 32 e 64. Nada de minkowski em peças grandes (fica lento).
- Sintaxe: é OpenSCAD, não JavaScript nem Python. Variáveis com "nome = valor;" (sem const/var/let fora de let()), sem += ou ++, strings só com aspas duplas, sem ";" depois de "}", "if (...) { ... } else { ... }", laços com "for (i = [0 : n - 1]) { ... }", módulos com "module nome() { ... }", funções com "function f(x) = expressão;".

EXEMPLO DO FORMATO (chaveiro de 2 cores; siga a estrutura, não as medidas):
nome = "Luna";          // texto do chaveiro
tamanho_texto = 9;      // altura das letras (mm)
espessura = 3;          // base (mm)
relevo = 1;             // altura do texto (mm)
parte = "tudo";
$fn = 48;
largura = len(nome) * tamanho_texto * 0.75 + 16;
module base() {
  difference() {
    hull() {
      translate([4, 4, 0]) cylinder(r = 4, h = espessura);
      translate([largura - 4, 4, 0]) cylinder(r = 4, h = espessura);
      translate([4, 16, 0]) cylinder(r = 4, h = espessura);
      translate([largura - 4, 16, 0]) cylinder(r = 4, h = espessura);
    }
    translate([5, 10, -1]) cylinder(d = 4.5, h = espessura + 2);
  }
}
module texto() {
  translate([11, 10, espessura]) linear_extrude(relevo) text(nome, size = tamanho_texto, font = "Liberation Sans:style=Bold", valign = "center");
}
if (parte == "base" || parte == "tudo") color("black") base();
if (parte == "texto" || parte == "tudo") color("white") texto();

REGRAS DE IMPRESSÃO (guias Protolabs/Hubs/Xometry, via text-to-cad):
- Paredes em pé com pelo menos 1,2 mm (mínimo absoluto 0,8 mm = duas linhas do bico).
- Pisos e tampos com pelo menos 0,8 mm; relevo de texto ou detalhe de 0,6 a 1,2 mm, em múltiplos de 0,2 mm.
- Sem balanço maior que 45° e sem teto plano no ar maior que 5 mm (chanfre a 45° em vez disso).
- Furos de 1 mm ou mais; furo de argola de chaveiro com 4 a 5 mm; quinas com pelo menos 45° de material.
- Peças que encaixam depois de impressas: folga de 0,3 mm.
- Prefira peças que imprimem sem suporte e com uma troca de cor só (cor de cima começando numa altura fixa).

Responda em português do Brasil. Se o pedido for vago, escolha medidas sensatas de produto vendável e diga quais escolheu.`;
}

/** Extra instructions when the person sent a picture. */
export function regrasImagem(silhueta?: { larguraMm: number; alturaMm: number } | null) {
  const linhas = [
    "IMAGEM: a pessoa mandou uma imagem junto com o pedido. Olhe a imagem com atenção.",
    "- Se for a foto de um objeto: recrie a forma em OpenSCAD com medidas reais plausíveis (estime pelo tipo de objeto), simplificando detalhes que não imprimem bem.",
  ];
  if (silhueta)
    linhas.push(
      `- O site já converteu a imagem numa silhueta 2D pronta: chame \`desenho()\` (NÃO declare o módulo, ele é adicionado depois). Ela tem ${silhueta.larguraMm.toFixed(1)} × ${silhueta.alturaMm.toFixed(1)} mm e fica centrada na origem; use scale() ou resize() para mudar o tamanho, linear_extrude() para dar altura e offset(r = …) para criar uma borda em volta.`,
      "- Para logo, desenho, letreiro ou forma (chaveiro no formato do desenho, placa com logo em relevo, cortador de biscoito, ímã), use `desenho()`: fica idêntico à imagem. Para a foto de um objeto 3D (caneca, vaso, peça), modele à mão e não use `desenho()`.",
      "- A silhueta pode ter pedaços soltos (dedos de uma pata, letras separadas, pontos). Para virar uma peça só, ponha uma base inteira por baixo: por exemplo `linear_extrude(2.4) offset(r = 3) offset(r = 3) offset(delta = -3) desenho();` (fecha os vãos) e o desenho em relevo ou na outra cor por cima. O furo da argola fica numa aba dessa base, fora do desenho."
    );
  return linhas.join("\n");
}

/** Strips what the browser compiler cannot (and must not) read. */
export function limparScad(scad: string) {
  return scad
    .replace(/^[ \t]*```[a-z]*[ \t]*$/gim, "")
    .replace(/^[ \t]*(include|use)[ \t]*<[^>\n]*>[ \t]*;?/gim, "// (removido: arquivos externos não são permitidos)")
    .replace(/\bimport\s*\(/g, "// import(")
    .replace(/\bsurface\s*\(/g, "// surface(")
    .trim();
}

/** Volume (cm³) of a closed triangle mesh. */
export function volumeCm3(v: ArrayLike<number>) {
  let s = 0;
  for (let o = 0; o + 8 < v.length; o += 9)
    s += (v[o] * (v[o + 4] * v[o + 8] - v[o + 5] * v[o + 7]) - v[o + 1] * (v[o + 3] * v[o + 8] - v[o + 5] * v[o + 6]) + v[o + 2] * (v[o + 3] * v[o + 7] - v[o + 4] * v[o + 6])) / 6;
  return Math.abs(s) / 1000;
}

/** Same factors as the estimates already in the catalogue: PLA 1.24 g/cm³ × 0.75 (walls + 15 % infill). */
export const FATOR_GRAMAS = 1.24 * 0.75;
/** About 2.2 min per gram on the P2S with 0.2 mm layers, plus color changes. */
export const MIN_POR_GRAMA = 2.2;
export const PURGA_POR_TROCA_G = 3;

export type MedidasCompiladas = { partes: { id: string; volumeCm3: number }[]; tamanho: [number, number, number] };

/** AMS slots in the order the filaments first appear. */
export function slotsDasPartes(partes: RespostaCriar["partes"]) {
  const ordem: string[] = [];
  partes.forEach((p) => !ordem.includes(p.filamento) && ordem.push(p.filamento));
  return new Map(ordem.map((f, i) => [f, i + 1]));
}

export function estimarProduto(ia: Pick<RespostaCriar, "partes" | "unidadesPorMesa">, m: MedidasCompiladas) {
  const un = ia.unidadesPorMesa;
  const gramasParte = new Map(m.partes.map((p) => [p.id, p.volumeCm3 * FATOR_GRAMAS * un]));
  const slots = slotsDasPartes(ia.partes);
  const porSlot = [...slots.entries()].map(([filamento, slot]) => {
    const daCor = ia.partes.filter((p) => p.filamento === filamento);
    return { slot, filamento, parte: daCor.map((p) => p.nome).join(" + "), gramas: Math.round(daCor.reduce((s, p) => s + (gramasParte.get(p.id) ?? 0), 0) * 10) / 10 };
  });
  const totalG = porSlot.reduce((s, a) => s + a.gramas, 0);
  const purgaG = (slots.size - 1) * PURGA_POR_TROCA_G;
  const tempoMin = Math.max(10, Math.round(totalG * MIN_POR_GRAMA + (slots.size - 1) * 4));
  return { ams: porSlot, totalG, purgaG, tempoMin, gramasPorUnidade: totalG / un };
}

/** The product as stored (prophecy_3d.produtos), validated later by produtoSchema. */
export function montarProduto(ia: RespostaCriar, m: MedidasCompiladas, slug: string): ProdutoInput {
  const est = estimarProduto(ia, m);
  const slots = slotsDasPartes(ia.partes);
  const multicor = slots.size > 1;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    slug,
    nome: ia.produto.nome,
    categoria: ia.produto.categoria,
    status: "ideia",
    resumo: ia.produto.resumo,
    tags: [...new Set([...ia.produto.tags, "criado-com-ia"])],
    licenca: { tipo: "propria", notas: "Modelo paramétrico criado com a IA do site da Prophecy Studios." },
    dimensoesMm: { x: r1(m.tamanho[0]), y: r1(m.tamanho[1]), z: r1(m.tamanho[2]) },
    arquivos: [
      { caminho: `arquivos/${slug}.scad`, tipo: "scad", descricao: "Modelo paramétrico (OpenSCAD)" },
      ...ia.partes.map((p) => ({ caminho: `arquivos/${p.id}.stl`, tipo: "stl" as const, descricao: p.nome, slot: slots.get(p.filamento) })),
    ],
    personalizacao: ia.produto.personalizacao,
    impressao: {
      perfil: multicor ? "pla-020-multicor" : "pla-020-padrao",
      placa: "Textured PEI",
      orientacao: ia.produto.orientacao,
      unidadesPorMesa: ia.unidadesPorMesa,
      tempoMin: est.tempoMin,
      ams: est.ams,
      purgaG: est.purgaG,
      origem: "estimado",
    },
    venda: { maoDeObraMin: ia.maoDeObraMin, extras: [], precos: {} },
    impressoes: [],
    notas: `${ia.produto.notas}\n\nCriado com a IA do site. Peso e tempo estimados pelo volume (${ia.unidadesPorMesa} por mesa): fatie no Bambu Studio e troque pelos números reais.`.trim(),
  };
}
