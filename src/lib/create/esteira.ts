/**
 * The 7-image pipeline of a listing ("esteira de 7 artes"), ported from the Cosmetic Marketplace
 * (src/lib/create/carousel.ts) and adapted to 3D prints.
 *
 * As 7 artes são o carrossel do MARKETPLACE (Etsy, eBay, Amazon, Walmart, TikTok Shop), não um
 * cartaz da nossa marca. A ordem segue o que faz o comprador decidir:
 *   1 principal (só a peça, fundo limpo, sem texto e sem logo — regra da Amazon)
 *   2 em uso      3 casos de uso      4 medidas      5 detalhes      6 cores      7 o que recebe
 * Da 2 em diante a marca entra só como o símbolo pequeno no canto inferior direito.
 * Preço, post e story ficam em SLOTS_EXTRA: são da nossa loja e das redes, e marketplace nenhum
 * aceita preço nem selo de desconto escrito na imagem.
 *
 * Cada slot sai de dois motores:
 *   • "template": desenhado no navegador a partir da foto (src/components/admin/create/desenhar-artes.ts);
 *   • "ia": um modelo de imagem (Gemini) refaz a cena com a mesma foto.
 * Os prompts são em inglês (modelo de imagem entende melhor) e saem do tipo da peça: um
 * porta-controles de videogame pede controles encaixados, uma mesa, um nicho de TV; um vaso pede
 * planta e janela. As notas para a equipe são em português. Puro: nada de I/O aqui.
 */

import type { TipoArte } from "./artes";

/** Quem desenha a arte: o canvas do navegador, o Gemini direto, ou o Magnific (MCP, Nano Banana). */
export type Motor = "template" | "ia" | "magnific";

/** Os motores de imagem por IA, na ordem de preferência quando os dois estão ligados. */
export const MOTORES_IA: Motor[] = ["magnific", "ia"];

export type SlotEsteira = {
  n: number;
  tipo: TipoArte;
  titulo: string;
  foco: string;
  /** Canvas format of the art (see FORMATOS in ./artes). */
  formato: "listing" | "ig" | "story";
  /** Engines that can make this slot; the first is the default. */
  motores: Motor[];
};

/** As 7 imagens do anúncio, na ordem do carrossel. */
export const SLOTS: SlotEsteira[] = [
  { n: 1, tipo: "capa", titulo: "Principal · fundo limpo", foco: "Só a peça, fundo transparente/branco, sem texto e sem logo (regra da Amazon).", formato: "listing", motores: ["template", ...MOTORES_IA] },
  { n: 2, tipo: "uso", titulo: "Em uso", foco: "A peça fazendo o que ela faz, com a frase de uso e o tamanho real.", formato: "listing", motores: ["template", ...MOTORES_IA] },
  { n: 3, tipo: "casos", titulo: "Casos de uso", foco: "As formas de usar: onde encaixa, o que segura, onde fica.", formato: "listing", motores: ["template", ...MOTORES_IA] },
  { n: 4, tipo: "medidas", titulo: "Medidas e escala", foco: "Cotas em cm e polegadas e o resumo L × P × A (as medidas você preenche).", formato: "listing", motores: ["template"] },
  { n: 5, tipo: "detalhes", titulo: "Detalhes e benefícios", foco: "Chamadas numeradas com os destaques da peça.", formato: "listing", motores: ["template", ...MOTORES_IA] },
  { n: 6, tipo: "cores", titulo: "Cores e material", foco: "As cores de filamento disponíveis, o material e o prazo.", formato: "listing", motores: ["template", ...MOTORES_IA] },
  { n: 7, tipo: "presente", titulo: "O que você recebe", foco: "O que vem na caixa, os selos e a frase de presente.", formato: "listing", motores: ["template", ...MOTORES_IA] },
];

/** Fora do carrossel do marketplace: preço e redes sociais (nossa loja, Instagram, story). */
export const SLOTS_EXTRA: SlotEsteira[] = [
  { n: 8, tipo: "oferta", titulo: "Preço / oferta", foco: "Preço, preço riscado e selo de desconto — só na nossa loja e nas redes.", formato: "listing", motores: ["template"] },
  { n: 9, tipo: "instagram", titulo: "Post do Instagram", foco: "Quadrado 1080×1080 com a chamada e o @ da loja.", formato: "ig", motores: ["template", ...MOTORES_IA] },
  { n: 10, tipo: "story", titulo: "Story / capa de Reel", foco: "Vertical 1080×1920 para story e Reels.", formato: "story", motores: ["template", ...MOTORES_IA] },
];

export const TODOS_SLOTS = [...SLOTS, ...SLOTS_EXTRA];
export const SLOT_POR_TIPO = new Map(TODOS_SLOTS.map((s) => [s.tipo, s]));
/** Quantas artes a esteira do anúncio tem (7). */
export const TOTAL_SLOTS = SLOTS.length;

/** What the AI prompts need to know about the product. Everything optional: the plan degrades. */
export type BriefEsteira = {
  nome: string;
  tipoPeca: string;
  material: string;
  acabamento: string;
  cores: string[];
  tamanho: string;
  larguraMm: number | null;
  alturaMm: number | null;
  destaques: string[];
  selos: string[];
  diferenciais: string[];
  /** Formas de uso em inglês ("Holds two controllers", "Mounts on the desk edge"). */
  usos: string[];
  /**
   * Mostrar uma pessoa usando a peça nas artes de IA: null = a esteira decide pelo tipo (mão
   * encaixando o controle, mão segurando o chaveiro…), true/false = o dono mandou.
   */
  comPessoa: boolean | null;
  perfeitoPara: string[];
  ambientes: string[];
  tema: string;
  estilo: string;
  slogan: string;
  presente: string;
  preco: number | null;
  precoPromo: number | null;
  diasProducao: number;
  handle: string;
  loja: string;
};

export function briefVazio(): BriefEsteira {
  return {
    nome: "", tipoPeca: "", material: "PLA", acabamento: "", cores: [], tamanho: "", larguraMm: null, alturaMm: null,
    destaques: [], selos: [], diferenciais: [], usos: [], comPessoa: null, perfeitoPara: [], ambientes: [], tema: "", estilo: "",
    slogan: "", presente: "", preco: null, precoPromo: null, diasProducao: 3, handle: "", loja: "Prophecy Studios",
  };
}

/* ---- O brief guardado no projeto do Create -------------------------------------------------
   Um projeto que nasceu na página de um produto guarda o brief em create_projects.source_data._brief.
   A esteira do Create tem os campos dela (DadosFonte/CopyProjeto); as funções abaixo passam o que
   está no brief para esses campos quando eles ainda estão vazios, para o projeto abrir no Create
   com o nome, o preço, as medidas e as frases do produto — e "Gerar de novo" redesenhar igual. */

/** O brief dentro de source_data (`_brief`), ou null quando o projeto não veio de um produto. */
export function briefDoJson(json: unknown): BriefEsteira | null {
  if (!json || typeof json !== "object") return null;
  const bruto = (json as Record<string, unknown>)._brief;
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  return { ...briefVazio(), ...(bruto as Partial<BriefEsteira>) };
}

/** Preenche com o brief só o que a esteira ainda não tem. */
export function dadosComBrief<T extends DadosDaEsteira>(dados: T, b: BriefEsteira | null): T {
  if (!b) return dados;
  return {
    ...dados,
    nome: dados.nome || b.nome,
    material: dados.material || b.material,
    cores: dados.cores.length ? dados.cores : b.cores,
    tamanho: dados.tamanho || b.tamanho,
    larguraMm: dados.larguraMm ?? b.larguraMm,
    alturaMm: dados.alturaMm ?? b.alturaMm,
    preco: dados.preco ?? b.preco,
    precoPromo: dados.precoPromo ?? b.precoPromo,
    diasProducao: dados.diasProducao || b.diasProducao,
  };
}

/** O mesmo para os textos (título, slogan, frase de presente e destaques). */
export function copyComBrief<T extends CopyDaEsteira>(copy: T, b: BriefEsteira | null): T {
  if (!b) return copy;
  return {
    ...copy,
    titulo: copy.titulo || b.nome,
    slogan: copy.slogan || b.slogan,
    presente: copy.presente || b.presente,
    bullets: copy.bullets.length ? copy.bullets : b.destaques,
  };
}

/** Só os campos que o brief alimenta (DadosFonte de ./campos e CopyProjeto de ./copy). */
type DadosDaEsteira = {
  nome: string; material: string; cores: string[]; tamanho: string;
  larguraMm: number | null; alturaMm: number | null; preco: number | null; precoPromo: number | null; diasProducao: number;
};
type CopyDaEsteira = { titulo: string; slogan: string; presente: string; bullets: string[] };

export type PlanoArte = {
  slot: SlotEsteira;
  /** English prompt for the image model (the product photo goes with it). */
  prompt: string;
  /** What the model must not draw. */
  negativo: string;
  /** Text that belongs on the art (the template draws it; with AI, keep it clean and add later). */
  textos: string[];
  /** Notes for the team: what is missing, what each store requires. */
  notas: string[];
};

const NEGATIVO_BASE =
  "do not redesign the product, do not change its shape, colours or proportions, no extra parts, no watermark, no logos, no brand names, no price, no discount badge, no misspelled text, no blurry or low-resolution output";

const cm = (mm: number | null) => (mm && mm > 0 ? `${Math.round(mm / 10)} cm (${Math.round((mm / 25.4) * 10) / 10} in)` : "");

/* ---- O que a peça é e como se usa ------------------------------------------------------------
   O prompt precisa entender o tipo de peça: um "controller holder" pede controles de videogame
   encaixados, uma mesa de gamer e um nicho de TV; um vaso pede planta e janela. Quando o dono não
   escreveu as formas de uso, a tabela abaixo dá as do tipo — é ela que faz a esteira de um
   porta-controles mostrar controles diferentes em vez de uma cena genérica. */

type Familia = {
  chave: RegExp;
  /** O que a peça segura/faz, em inglês, para a cena da IA. */
  usos: string[];
  /** Onde a peça costuma ficar. */
  cena: string;
  /** Objetos que devem aparecer junto (a IA precisa saber o que encaixar). */
  companhia: string;
  /**
   * A pessoa que faz sentido nesta peça, em inglês ("a person's hands placing a game controller
   * into it"). Vazio quando pessoa nenhuma ajuda a vender — aí a esteira não gasta imagem com gente.
   */
  pessoa: string;
};

const FAMILIAS: Familia[] = [
  {
    chave: /controller|gamepad|joystick|joy-?con|headset|console|gaming|game accessory|xbox|playstation|nintendo|switch/i,
    usos: ["holding two game controllers side by side", "mounted on the edge of a gaming desk", "on a shelf under the TV with a gaming headset next to it", "holding different controller models (Xbox, PlayStation, Nintendo Switch Pro)"],
    cena: "a gaming desk with a monitor, keyboard and LED light, or a TV stand",
    companhia: "game controllers of the usual brands and a gaming headset",
    pessoa: "a person's hands placing a game controller into it at a gaming desk",
  },
  {
    chave: /phone|smartphone|tablet|ipad|watch|airpod|earbud|charger|cable|dock|laptop|monitor|desk|pen |pencil|office|organizer|organiser|caddy|tray|rack|stand|holder|mount|bracket|hook|hanger|wall/i,
    usos: ["holding the items it was made for", "on a desk next to a laptop and a monitor", "on a shelf, seen from the front", "fixed to the edge of a table or to a wall"],
    cena: "a clean modern desk with a laptop, a mug and a notebook",
    companhia: "a phone, a pen and the everyday items the piece organises",
    pessoa: "a person's hand reaching for one of the items it holds",
  },
  {
    chave: /planter|vase|pot|plant|succulent|flower|garden/i,
    usos: ["with a small succulent planted in it", "on a windowsill with daylight", "on a desk next to books", "in a group of three next to each other"],
    cena: "a windowsill or a shelf with daylight and a few books",
    companhia: "a small plant, soil and a few dry leaves",
    pessoa: "",
  },
  {
    chave: /keychain|key ?ring|keyring|chaveiro|tag|charm|pin|bookmark/i,
    usos: ["hanging from a set of car keys", "clipped to a backpack zipper", "held in a hand to show the real size", "next to a phone for scale"],
    cena: "a hand or a table with keys, a wallet and a backpack",
    companhia: "a keyring, keys and a backpack",
    pessoa: "a person's hand holding a set of keys with it attached",
  },
  {
    chave: /lamp|light|lantern|lithophane|night ?light|led/i,
    usos: ["switched on in a dim room", "on a bedside table at night", "on a shelf with the light glowing through the walls", "next to a bed with warm light"],
    cena: "a dim bedroom with a bedside table",
    companhia: "a warm light source and a book",
    pessoa: "",
  },
  {
    chave: /figur|statue|bust|miniature|model|dragon|sculpt|diorama|cosplay|prop/i,
    usos: ["displayed on a bookshelf between books", "on a desk next to a keyboard", "held in a hand to show the real size", "in a row with other pieces of the collection"],
    cena: "a bookshelf or a collector's desk with soft light",
    companhia: "books, dice or other collectible pieces",
    pessoa: "a person's hand holding it, to show the real size",
  },
  {
    chave: /box|case|container|bin|jar|canister|drawer|chest|holder for cards|deck/i,
    usos: ["open with its contents visible", "closed on a shelf", "being held open in two hands", "stacked with a second one on top"],
    cena: "a desk or a shelf with the things it stores around it",
    companhia: "the small items the box stores",
    pessoa: "a person's hands opening it",
  },
  {
    chave: /coaster|mat|tray|trivet|soap|bathroom|kitchen|cup|mug/i,
    usos: ["with a mug on top of it", "on a coffee table in a set of four", "on a kitchen counter", "being used, with a hand placing a cup on it"],
    cena: "a coffee table or a kitchen counter",
    companhia: "a mug, a glass and a kitchen cloth",
    pessoa: "a person's hand placing a mug on it",
  },
  {
    chave: /sign|plaque|placa|nameplate|topper|letter|number|frame|door/i,
    usos: ["hanging on a door", "standing on a desk", "on a wall next to a plant", "held in a hand to show the real size"],
    cena: "a door, a wall or a desk in a home office",
    companhia: "a wall, a nail or a small stand",
    pessoa: "a person's hand hanging it on the door",
  },
  {
    chave: /toy|fidget|puzzle|game|articulated|flexi|dice/i,
    usos: ["in a hand, being flexed or moved", "on a desk next to its parts", "in different poses side by side", "played with by two hands"],
    cena: "a desk or a table with soft daylight",
    companhia: "hands using the piece",
    pessoa: "a person's hands playing with it",
  },
];

const GENERICA: Familia = {
  chave: /./,
  usos: ["in the place where it is used every day", "on a desk, seen from the front", "on a shelf next to everyday objects", "held in a hand to show the real size"],
  cena: "a clean modern home or desk setting",
  companhia: "the everyday objects that go with it",
  pessoa: "",
};

/** A família da peça: pelo tipo escrito nas Especificações e, na falta, pelo nome do produto. */
export function familiaDoBrief(b: BriefEsteira): Familia {
  const texto = `${b.tipoPeca} ${b.nome} ${b.tema}`.trim();
  return FAMILIAS.find((f) => f.chave.test(texto)) ?? GENERICA;
}

/** As formas de uso que as artes mostram: as que o dono escreveu ou as do tipo da peça. */
export function usosDoBrief(b: BriefEsteira, max = 4): string[] {
  const escritos = b.usos.map((u) => u.trim()).filter(Boolean);
  if (escritos.length) return escritos.slice(0, max);
  return familiaDoBrief(b).usos.slice(0, max);
}

/**
 * A pessoa que entra nas artes de IA: a do tipo da peça, ou nenhuma. Só aparece gente quando ajuda
 * a vender (mão encaixando o controle, mão segurando o chaveiro, mãos abrindo a caixa) — numa peça
 * em que pessoa nenhuma faz sentido, como um vaso, a esteira não queima uma imagem com gente.
 * O dono manda em cima disso pelo `comPessoa` do brief.
 */
export function pessoaDoBrief(b: BriefEsteira): string {
  if (b.comPessoa === false) return "";
  const padrao = familiaDoBrief(b).pessoa;
  if (b.comPessoa === true) return padrao || "a person using the piece the way it is meant to be used";
  return padrao;
}

/** "a 3D printed PLA controller holder ("Dragon Guardian")" */
function peca(b: BriefEsteira) {
  const partes = ["a 3D printed", b.material || "PLA", b.tipoPeca ? b.tipoPeca.toLowerCase() : "piece"];
  const nome = b.nome.trim();
  return `${partes.join(" ")}${nome ? ` ("${nome}")` : ""}`;
}

function escala(b: BriefEsteira) {
  const maior = cm(Math.max(b.alturaMm ?? 0, b.larguraMm ?? 0) || null);
  return maior ? ` It is about ${maior} at its largest: keep that real-world scale against the objects around it.` : "";
}

const falta = (ok: boolean, msg: string) => (ok ? [] : [msg]);

/** The plan of one slot: prompt, negative prompt, the texts of the art and the team notes. */
export function planoDoSlot(tipo: TipoArte, b: BriefEsteira): PlanoArte {
  const slot = SLOT_POR_TIPO.get(tipo) ?? SLOTS[0];
  const p = peca(b);
  const fam = familiaDoBrief(b);
  const usos = usosDoBrief(b);
  const base = `Use the attached photo of ${p}. Keep the product exactly as it is: same shape, colours, layer lines, proportions and details; do not redesign it and do not add text or logos.${escala(b)}`;
  const pessoa = pessoaDoBrief(b);
  // A gente só entra onde ajuda a vender, e sempre com a peça como protagonista.
  const comGente = pessoa
    ? ` IMPORTANT — include a person: ${pessoa}. Real person, natural skin and hands, believable grip and scale; the piece stays the hero, sharp, fully visible and never hidden by the hands. No face in close-up.`
    : " No people and no hands in the frame.";
  const semGente = " No people, no hands, no body parts in the frame.";
  const proporcao = slot.formato === "story" ? "Vertical 9:16 image" : "Square 1:1 image";
  const fim = `${proporcao}, high resolution, realistic photo, clean composition, no text, no watermark.`;
  const cores = b.cores.filter(Boolean);
  const ambiente = b.ambientes[0] ? b.ambientes[0].toLowerCase() : fam.cena;

  const comum = { slot, negativo: NEGATIVO_BASE };

  switch (tipo) {
    case "capa":
      return {
        ...comum,
        prompt: `${base} Marketplace main image: the piece alone, centred and sharp, on a pure white seamless background (RGB 255,255,255), even soft studio light, no props, no text, no logo, no shadow other than a very light contact shadow, product filling about 85% of the frame, 85mm lens.${semGente} ${fim}`,
        textos: [],
        notas: [
          "Esta é a imagem 1 do anúncio: só a peça, fundo branco/transparente, sem texto e sem logo — é o que Amazon e Walmart exigem.",
          "O template usa o recorte do fundo da foto: deixe “Recortar o fundo da foto” marcado e use foto com fundo liso.",
        ],
      };
    case "uso":
      return {
        ...comum,
        prompt: `${base} Real-use photo: the piece ${usos[0] ?? "in use"}, in ${ambiente}, together with ${fam.companhia}, natural window light, shallow depth of field, the product clearly the subject and in focus.${comGente} ${fim}`,
        textos: [usos[0] ?? "", b.slogan].filter(Boolean),
        notas: [
          "Imagem 2 é a que mais vende: mostre a peça em uso, do tamanho real, com os objetos de verdade ao lado.",
          pessoa
            ? "A IA vai colocar uma pessoa usando a peça nesta arte (mão/mãos). Desmarque “Pessoa usando a peça” se não quiser."
            : "Sem pessoa nesta peça: a IA desenha só o objeto. Marque “Pessoa usando a peça” se quiser gente na cena.",
          ...falta(b.usos.length > 0, `Sem formas de uso escritas (aba Especificações → “Formas de uso”): usando as do tipo “${b.tipoPeca || "peça"}”.`),
        ],
      };
    case "casos":
      return {
        ...comum,
        prompt:
          `${base} A single square image split into ${usos.length} equal panels with a thin white gap between them, the same piece in each panel but a different situation: ${usos.map((u, i) => `panel ${i + 1}: ${u}`).join("; ")}. ` +
          `Same product, same colours, consistent lighting, ${ambiente}.${pessoa ? ` In one panel only, ${pessoa}; the other panels show the piece alone.` : semGente} ${fim}`,
        textos: usos,
        notas: [
          "Mostre como a peça encaixa e com o que ela funciona (modelos diferentes, posições diferentes).",
          ...falta(b.usos.length > 1, "Escreva as formas de uso uma por linha nas Especificações: elas viram as legendas dos painéis."),
        ],
      };
    case "medidas":
      return {
        ...comum,
        prompt: `${base} Technical presentation: the piece on a light grid background with thin dimension lines and arrows around it, leaving empty space next to each line for the measurements. ${fim}`,
        textos: [cm(b.larguraMm), cm(b.alturaMm), b.tamanho].filter(Boolean),
        notas: [
          "As cotas certas são desenhadas pelo template (motor “Template”): a IA não mede a peça.",
          ...falta(!!(b.larguraMm && b.alturaMm), "Preencha largura e altura na aba Produto: sem elas a arte de medidas sai vazia."),
        ],
      };
    case "detalhes":
      return {
        ...comum,
        prompt: `${base} Macro detail photo: close-up of the best part of the piece at 45°, showing the surface finish${b.acabamento ? ` (${b.acabamento.toLowerCase()})` : ""} and the printed layers, soft directional light, dark neutral background, plenty of empty space on the right for callouts.${semGente} ${fim}`,
        textos: b.destaques.slice(0, 4),
        notas: [
          ...falta(b.destaques.length >= 3, "Poucos destaques: preencha os Destaques na aba Produto (um por linha) — eles são as chamadas numeradas."),
          "Só prometa o que a peça entrega: parede reforçada, encaixe firme, antiderrapante…",
        ],
      };
    case "cores":
      return {
        ...comum,
        prompt:
          `${base} Show the same piece repeated ${Math.max(cores.length, 3)} times side by side in a row, each one in a different filament colour` +
          (cores.length ? ` (${cores.join(", ")})` : "") +
          `, identical lighting and angle on a plain light studio background.${semGente} ${fim}`,
        textos: [...cores, b.material, `Made to order · ${b.diasProducao} business days`].filter(Boolean),
        notas: [
          ...falta(cores.length >= 2, "Cadastre as cores (aba Produto) para a arte de cores mostrar as opções reais."),
          "Só mostre cores de filamento que você tem em estoque.",
        ],
      };
    case "presente":
      return {
        ...comum,
        prompt: `${base} What-you-get photo: the piece next to an open kraft gift box with tissue paper, flat lay seen from above on a light surface, ${fam.companhia} around it, soft even light, room at the top for a short headline.${pessoa ? " A pair of hands may enter the frame holding the piece." : semGente} ${fim}`,
        textos: [b.presente || "The perfect gift", ...b.destaques.slice(0, 3), ...b.selos].filter(Boolean),
        notas: [
          "Diga o que vem na caixa: 1 peça impressa, a cor escolhida, prazo e selos.",
          ...falta(b.selos.length > 0, "Sem selos (aba Especificações): a arte sai sem selos. Use só o que é verdade."),
        ],
      };
    case "oferta":
      return {
        ...comum,
        prompt: `${base} Promotional composition: the piece on one side over a bold solid colour background, large empty area on the other side for the price. ${fim}`,
        textos: [b.preco != null ? `$${b.preco.toFixed(2)}` : "", b.precoPromo != null ? `$${b.precoPromo.toFixed(2)}` : ""].filter(Boolean),
        notas: [
          "Esta arte NÃO vai para o marketplace: Amazon e Walmart proíbem preço e selo de desconto na imagem. Use na nossa loja e nas redes.",
          ...falta(b.preco != null, "Sem preço: a arte de oferta sai sem valor."),
        ],
      };
    case "instagram":
      return {
        ...comum,
        prompt: `${base} Lifestyle photo for Instagram: the piece ${usos[0] ?? "in use"} in ${ambiente}, soft natural window light, shallow depth of field, cosy and modern.${comGente} ${fim}`,
        textos: [b.slogan, b.handle].filter(Boolean),
        notas: [...falta(!!b.handle, "Sem o @ da loja: preencha nas artes para a marca aparecer.")],
      };
    case "story":
      return {
        ...comum,
        prompt: `${base} Vertical lifestyle photo: the piece in ${ambiente} with ${fam.companhia}, warm light, plenty of empty space at the top and bottom for story text.${comGente} ${fim}`,
        textos: [b.slogan || b.nome, b.handle].filter(Boolean),
        notas: ["A vertical não entra nas imagens do anúncio: ela é para story e Reels."],
      };
    default:
      return { ...comum, prompt: `${base} ${fim}`, textos: [], notas: [] };
  }
}

export const planosDaEsteira = (b: BriefEsteira) => SLOTS.map((s) => planoDoSlot(s.tipo, b));

/** What the brief is still missing for the 7 arts to come out complete (Portuguese, shown in the panel). */
export function pendenciasDoBrief(b: BriefEsteira): string[] {
  const r: string[] = [];
  if (!b.nome.trim()) r.push("nome do produto");
  if (!b.tipoPeca.trim()) r.push("tipo de peça (Especificações)");
  if (!(b.larguraMm && b.alturaMm)) r.push("medidas (largura e altura)");
  if (!b.usos.length) r.push("formas de uso (Especificações)");
  if (!b.cores.length) r.push("cores");
  if (!b.destaques.length) r.push("destaques");
  if (!b.slogan.trim()) r.push("frase principal");
  if (!b.presente.trim()) r.push("frase de presente");
  return r;
}
