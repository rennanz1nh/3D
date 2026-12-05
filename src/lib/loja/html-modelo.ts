/** Reads a product description (as typed in the form, in English) into labelled parts, so the HTML
 *  builder can lay each part out properly. Ported from the Cosmetic Marketplace
 *  (src/lib/product-html-model.ts) and adapted to 3D prints: no INCI, "Care" instead of directions. */

export type Beneficio = { label: string; texto: string };
export type GrupoPassos = { titulo: string; passos: string[]; dica: string; comoParagrafo: boolean };
export type LinhaSpec = { label: string; valor: string };
export type Dimensoes = { peso: string; altura: string; largura: string; comprimento: string };

export type ModeloProduto = {
  tagline: string;
  intro: string[];
  beneficios: Beneficio[];
  perfeitoPara: string[];
  passos: GrupoPassos[];
  materiais: string[];
  specs: LinhaSpec[];
  dims: Dimensoes;
  fecho: string;
};

type Secao = "intro" | "beneficios" | "perfeito" | "specs" | "passos" | "materiais" | "dims";

const CABECALHOS: [RegExp, Secao][] = [
  [/^(?:description|overview|about(?: this (?:product|item))?|the piece)$/i, "intro"],
  [/^(?:key |main )?(?:benefits|features|highlights)$/i, "beneficios"],
  [/^(?:perfect for|great for|ideal for|indications?|recommended for)$/i, "perfeito"],
  [/^(?:technical )?(?:specifications?|specs|details|print details)$/i, "specs"],
  [/^(?:how to use|care|care instructions|cleaning|assembly|instructions|usage tips?)$/i, "passos"],
  [/^(?:materials?|what'?s included|included|in the box)$/i, "materiais"],
  [/^(?:size|dimensions|weight\s*(?:and|&|&amp;)\s*dimensions)$/i, "dims"],
];

const EMOJI = /[\p{Extended_Pictographic}‍️]/gu;
const EMOJI_INICIO = /^[\p{Extended_Pictographic}]/u;
const EMOJI_FIM = /[\p{Extended_Pictographic}️]$/u;
const semEmoji = (s: string) => s.replace(EMOJI, "").replace(/\s+/g, " ").trim();
const MARCADOR = /^[\s]*(?:[·•\-✔✓☑▪●]|\*(?=\s))+[\s]*/;
const limpar = (s: string) => s.replace(MARCADOR, "").replace(/\s+/g, " ").trim();

export const itensDeLinhas = (texto: string) =>
  texto
    .split(/\r?\n/)
    .map((l) => l.replace(MARCADOR, "").replace(/^\d+[.)]\s*/, "").trim())
    .filter(Boolean);

/** Sections that may start inline ("Care: wipe with a cloth"). "Material: PLA" is a spec row, not a header. */
const INLINE: Secao[] = ["intro", "beneficios", "perfeito", "passos"];

function acharCabecalho(linha: string): { secao: Secao; resto: string } | null {
  const nu = linha.replace(/[:\s]+$/, "");
  for (const [re, secao] of CABECALHOS) if (re.test(nu)) return { secao, resto: "" };
  const m = linha.match(/^([A-Za-z][A-Za-z &']{2,32}?)\s*:\s*(.*)$/);
  if (m) for (const [re, secao] of CABECALHOS) if (INLINE.includes(secao) && re.test(m[1].trim())) return { secao, resto: m[2].trim() };
  return null;
}

/** "Label: text" with a short label; the label is shown in bold. */
export function separarLabel(linha: string): Beneficio {
  const m = linha.match(/^([^:.!?]{2,48}?)\s*:\s*(.+)$/);
  return m ? { label: m[1].trim(), texto: m[2].trim() } : { label: "", texto: linha };
}

const frases = (texto: string) =>
  texto
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);

const IMPERATIVO = /^(wipe|clean|wash|rinse|dry|keep|avoid|do not|don't|place|hang|screw|press|push|pull|insert|remove|slide|fold|unfold|snap|peel|apply|use|store|display|handle|hand[- ]wash|mount|attach|glue|sand|paint)\b/i;
const DICA = /^(tip|note|important|we recommend|recommended|attention|please)\b\s*:?\s*/i;

function montarGrupo(titulo: string, texto: string): GrupoPassos {
  const sents = frases(texto);
  const dicas: string[] = [];
  const passos: string[] = [];
  for (const s of sents) {
    if (DICA.test(s)) dicas.push(s.replace(/^(tip|note|important)\s*:\s*/i, "").trim());
    else passos.push(s);
  }
  const imperativos = passos.filter((s) => IMPERATIVO.test(s)).length;
  const comoParagrafo = !(titulo || imperativos >= 2) || passos.length < 2;
  return { titulo, passos, dica: dicas.join(" "), comoParagrafo };
}

function lerDims(texto: string, dims: Dimensoes) {
  for (const m of texto.matchAll(/\b(weight|height|width|length|depth|tall|wide)\s*:?\s*([\d]+(?:[.,]\d+)?\s*(?:mm|cm|m|in|inch(?:es)?|"|g|kg|oz|lb))/gi)) {
    const chave = m[1].toLowerCase();
    const valor = m[2].replace(/grams?/i, "g").replace(/\s+/g, " ").trim();
    if (chave === "weight") dims.peso ||= valor;
    else if (chave === "height" || chave === "tall") dims.altura ||= valor;
    else if (chave === "width" || chave === "wide") dims.largura ||= valor;
    else dims.comprimento ||= valor;
  }
}

export function modeloVazio(): ModeloProduto {
  return { tagline: "", intro: [], beneficios: [], perfeitoPara: [], passos: [], materiais: [], specs: [], dims: { peso: "", altura: "", largura: "", comprimento: "" }, fecho: "" };
}

/** Description (free text, possibly with headers) → model. */
export function lerDescricao(descricao: string, ctx: { nome?: string } = {}): ModeloProduto {
  const linhas = (descricao ?? "").split(/\r?\n/).map((l) => l.trim());
  const baldes: Record<Secao, string[]> = { intro: [], beneficios: [], perfeito: [], specs: [], passos: [], materiais: [], dims: [] };
  const modelo = modeloVazio();

  let atual: Secao = "intro";
  const tokensNome = new Set((ctx.nome ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2));
  let primeiro = true;

  for (const linha of linhas) {
    if (!linha) continue;
    const cab = acharCabecalho(linha);
    if (cab) {
      atual = cab.secao;
      if (cab.resto) {
        if (atual === "dims") lerDims(cab.resto, modelo.dims);
        else baldes[atual].push(cab.resto);
      }
      primeiro = false;
      continue;
    }

    if (atual === "intro") {
      const puro = semEmoji(linha);
      if (primeiro) {
        primeiro = false;
        // A first line that just repeats the product name is a title, not a paragraph.
        const tokens = puro.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
        const comuns = tokens.filter((t) => tokensNome.has(t)).length;
        if (puro.length <= 140 && !/[.!?]$/.test(puro) && comuns >= 2) continue;
      }
      if (EMOJI_INICIO.test(linha) && EMOJI_FIM.test(linha) && puro.length <= 100 && !/[.!?]$/.test(puro)) {
        modelo.tagline ||= puro;
        continue;
      }
      if (EMOJI_INICIO.test(linha) && !EMOJI_FIM.test(linha)) {
        baldes.beneficios.push(limpar(puro));
        continue;
      }
      baldes.intro.push(puro);
      continue;
    }
    primeiro = false;
    if (atual === "dims") {
      if (/^(weight|height|width|length|depth)\b/i.test(linha)) lerDims(linha, modelo.dims);
      else modelo.fecho = modelo.fecho ? `${modelo.fecho} ${linha}` : linha;
      continue;
    }
    baldes[atual].push(linha);
  }

  modelo.intro = baldes.intro.map(limpar).filter(Boolean);
  modelo.beneficios = baldes.beneficios.map(limpar).filter(Boolean).map(separarLabel);
  modelo.perfeitoPara = baldes.perfeito.map(limpar).filter(Boolean);
  modelo.materiais = baldes.materiais.map(limpar).filter(Boolean);

  const linhasPasso = baldes.passos.map((l) => l.replace(/^\d+[.)]\s*/, "").trim()).filter(Boolean);
  const numerados = baldes.passos.filter((l) => /^\d+[.)]\s/.test(l)).length >= 2;
  if (numerados) {
    modelo.passos = [{ titulo: "", passos: linhasPasso, dica: "", comoParagrafo: false }];
  } else {
    for (const l of linhasPasso) {
      const m = l.match(/^([A-Z][A-Za-z ]{2,28}):\s*(.+)$/);
      if (m && !DICA.test(m[1])) modelo.passos.push(montarGrupo(m[1].trim(), m[2]));
      else if (modelo.passos.length > 0 && DICA.test(l)) modelo.passos[modelo.passos.length - 1].dica ||= l.replace(DICA, "").trim();
      else modelo.passos.push(montarGrupo("", l));
    }
    if (modelo.passos.length > 1 && modelo.passos.every((g) => !g.titulo)) {
      modelo.passos = [montarGrupo("", modelo.passos.map((g) => g.passos.join(" ")).join(" "))];
    }
  }

  for (const l of baldes.specs.map(limpar).filter(Boolean)) {
    const { label, texto } = separarLabel(l);
    if (/^(weight|height|width|length|depth)$/i.test(label)) {
      lerDims(`${label}: ${texto}`, modelo.dims);
      continue;
    }
    modelo.specs.push({ label, valor: texto });
  }
  if (!modelo.dims.peso) lerDims(baldes.specs.join(" "), modelo.dims);
  return modelo;
}
