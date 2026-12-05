/**
 * The 7-image pipeline of a listing ("esteira de 7 artes"), ported from the Cosmetic Marketplace
 * (src/lib/create/carousel.ts) and adapted to 3D prints: every product gets the same 7 slots, and
 * each slot can be made two ways —
 *   • "template": drawn in the browser from the product photo (src/components/admin/create/desenhar-artes.ts);
 *   • "ia": an image model (Gemini) redraws the scene from the same photo.
 * The prompts are English (image models work best in English); the notes for the team are Portuguese.
 * Pure: no I/O here.
 */

import type { TipoArte } from "./artes";

export type Motor = "template" | "ia";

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

export const SLOTS: SlotEsteira[] = [
  { n: 1, tipo: "capa", titulo: "Capa / produto em destaque", foco: "A peça impressa em foto de estúdio, fundo limpo da marca.", formato: "listing", motores: ["template", "ia"] },
  { n: 2, tipo: "medidas", titulo: "Medidas e escala", foco: "Linhas de cota com mm e polegadas (as medidas você preenche).", formato: "listing", motores: ["template"] },
  { n: 3, tipo: "cores", titulo: "Cores e material", foco: "As cores de filamento disponíveis e o prazo de produção.", formato: "listing", motores: ["template", "ia"] },
  { n: 4, tipo: "presente", titulo: "Benefícios e presente", foco: "Frase de presente, destaques e selos (Made in USA, feito sob encomenda).", formato: "listing", motores: ["template", "ia"] },
  { n: 5, tipo: "oferta", titulo: "Preço / oferta", foco: "Preço, preço riscado e selo de desconto.", formato: "listing", motores: ["template"] },
  { n: 6, tipo: "instagram", titulo: "Post do Instagram", foco: "Quadrado 1080×1080 com a chamada e o @ da loja.", formato: "ig", motores: ["template", "ia"] },
  { n: 7, tipo: "story", titulo: "Story / capa de Reel", foco: "Vertical 1080×1920 para story e Reels.", formato: "story", motores: ["template", "ia"] },
];

export const SLOT_POR_TIPO = new Map(SLOTS.map((s) => [s.tipo, s]));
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
    destaques: [], selos: [], diferenciais: [], perfeitoPara: [], ambientes: [], tema: "", estilo: "",
    slogan: "", presente: "", preco: null, precoPromo: null, diasProducao: 3, handle: "", loja: "Prophecy Studios",
  };
}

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
  "do not redesign the product, do not change its shape, colours or proportions, no extra parts, no watermark, no logos, no brand names, no misspelled text, no blurry or low-resolution output, no human hands touching the product unless asked";

const cm = (mm: number | null) => (mm && mm > 0 ? `${Math.round(mm / 10)} cm (${Math.round((mm / 25.4) * 10) / 10} in)` : "");

/** "a 3D printed PLA Silk dragon figurine" */
function peca(b: BriefEsteira) {
  const partes = ["a 3D printed", b.material || "PLA", b.tipoPeca ? b.tipoPeca.toLowerCase() : "piece"];
  const nome = b.nome.trim();
  return `${partes.join(" ")}${nome ? ` ("${nome}")` : ""}`;
}

function escala(b: BriefEsteira) {
  const maior = cm(Math.max(b.alturaMm ?? 0, b.larguraMm ?? 0) || null);
  return maior ? ` It is about ${maior} at its largest: keep that real-world scale.` : "";
}

const falta = (ok: boolean, msg: string) => (ok ? [] : [msg]);

/** The plan of one slot: prompt, negative prompt, the texts of the art and the team notes. */
export function planoDoSlot(tipo: TipoArte, b: BriefEsteira): PlanoArte {
  const slot = SLOT_POR_TIPO.get(tipo) ?? SLOTS[0];
  const p = peca(b);
  const base = `Use the attached photo of ${p}. Keep the product exactly as it is: same shape, colours, layer lines, proportions and details; do not redesign it and do not add text or logos.${escala(b)}`;
  const proporcao = slot.formato === "story" ? "Vertical 9:16 image" : "Square 1:1 image";
  const fim = `${proporcao}, high resolution, realistic, clean composition, no text, no watermark.`;
  const cores = b.cores.filter(Boolean);
  const ambiente = b.ambientes[0] ?? "";

  const comum = { slot, negativo: NEGATIVO_BASE };

  switch (tipo) {
    case "capa":
      return {
        ...comum,
        prompt: `${base} Studio product photo: the piece centred and sharp on a clean seamless background with a soft contact shadow and a gentle rim light, premium e-commerce look, 85mm lens. ${fim}`,
        textos: [b.nome, b.slogan, b.loja].filter(Boolean),
        notas: [
          "Amazon: a imagem principal precisa de fundo branco puro e sem texto — use esta arte como 2ª imagem, na loja e nas redes.",
          ...falta(!!b.nome.trim(), "Produto sem nome: a arte sai sem título."),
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
    case "cores":
      return {
        ...comum,
        prompt:
          `${base} Show the same piece repeated ${Math.max(cores.length, 3)} times side by side in a row, each one in a different filament colour` +
          (cores.length ? ` (${cores.join(", ")})` : "") +
          `, identical lighting and angle on a soft studio background. ${fim}`,
        textos: [...cores, b.material, `Made to order · ${b.diasProducao} business days`].filter(Boolean),
        notas: [
          ...falta(cores.length >= 2, "Cadastre as cores (aba Produto) para a arte de cores mostrar as opções reais."),
          "Só mostre cores de filamento que você tem em estoque.",
        ],
      };
    case "presente":
      return {
        ...comum,
        prompt: `${base} Gift scene: the piece next to an open kraft gift box with tissue paper and a thin ribbon, warm and minimal, soft studio light, room at the top for a short headline. ${fim}`,
        textos: [b.presente || "The perfect gift", ...b.destaques.slice(0, 3), ...b.selos].filter(Boolean),
        notas: [
          ...falta(b.destaques.length >= 2, "Poucos destaques: preencha os Destaques na aba Produto."),
          ...falta(b.selos.length > 0, "Sem selos (aba Especificações): a arte sai sem selos. Use só o que é verdade."),
        ],
      };
    case "oferta":
      return {
        ...comum,
        prompt: `${base} Promotional composition: the piece on one side over a bold solid colour background, large empty area on the other side for the price. ${fim}`,
        textos: [b.preco != null ? `$${b.preco.toFixed(2)}` : "", b.precoPromo != null ? `$${b.precoPromo.toFixed(2)}` : ""].filter(Boolean),
        notas: [
          "O preço exato é escrito pelo template; a IA pode errar números.",
          ...falta(b.preco != null, "Sem preço: a arte de oferta sai sem valor."),
        ],
      };
    case "instagram":
      return {
        ...comum,
        prompt:
          `${base} Lifestyle photo for Instagram: the piece ${ambiente ? `in a ${ambiente.toLowerCase()}` : "on a clean modern desk next to a laptop and a mug"}, soft natural window light, shallow depth of field, cosy and modern. ${fim}`,
        textos: [b.slogan, b.handle].filter(Boolean),
        notas: [...falta(!!b.handle, "Sem o @ da loja: preencha nas artes para a marca aparecer.")],
      };
    case "story":
      return {
        ...comum,
        prompt: `${base} Vertical lifestyle photo: the piece ${ambiente ? `in a ${ambiente.toLowerCase()}` : "on a shelf with books and a small plant"}, warm light, plenty of empty space at the top and bottom for story text. ${fim}`,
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
  if (!(b.larguraMm && b.alturaMm)) r.push("medidas (largura e altura)");
  if (!b.cores.length) r.push("cores");
  if (!b.destaques.length) r.push("destaques");
  if (b.preco == null) r.push("preço");
  if (!b.slogan.trim()) r.push("frase principal");
  if (!b.presente.trim()) r.push("frase de presente");
  return r;
}
