/**
 * Os modelos de imagem do Magnific que a esteira usa (mesmo catálogo do Cosmetic Marketplace,
 * reduzido ao que faz sentido para peça impressa: imagem com fotos de referência).
 *
 * O Magnific é falado por MCP (mcp.magnific.com): o `id` é o slug do modelo, copiado do catálogo
 * deles. Puro, sem I/O: dá para testar.
 */

export type ModeloMagnific = {
  /** Slug do modelo no Magnific (vai no argumento `mode` do images_generate). */
  id: string;
  rotulo: string;
  /** Proporções que o modelo aceita. */
  proporcoes: string[];
  /** Qualidades, quando o modelo tem ("1k" | "2k" | "4k"). */
  resolucoes?: string[];
  nota: string;
};

const PROPORCOES = ["1:1", "21:9", "16:9", "9:16", "4:3", "4:5", "5:4", "3:4", "3:2", "2:3"];

export const MODELOS_MAGNIFIC: ModeloMagnific[] = [
  {
    id: "imagen-nano-banana-2",
    rotulo: "Nano Banana Pro",
    proporcoes: PROPORCOES,
    resolucoes: ["1k", "2k", "4k"],
    nota: "Máxima fidelidade à peça. Use na arte final do anúncio.",
  },
  {
    id: "imagen-nano-banana-2-flash",
    rotulo: "Nano Banana 2",
    proporcoes: PROPORCOES,
    resolucoes: ["1k", "2k", "4k"],
    nota: "Equilíbrio entre qualidade e custo, até 4K.",
  },
  {
    id: "imagen-nano-banana",
    rotulo: "Nano Banana",
    proporcoes: PROPORCOES,
    nota: "O modelo original do Google, com fotos de referência.",
  },
  {
    id: "imagen-nano-banana-2-lite",
    rotulo: "Nano Banana 2 Lite",
    proporcoes: ["1:1", "2:3", "3:2", "4:3", "3:4", "5:4", "4:5", "16:9", "9:16", "21:9"],
    nota: "Rápido e barato. Bom para rascunho e teste.",
  },
];

export const MODELO_MAGNIFIC_PADRAO = MODELOS_MAGNIFIC[1].id;

export const modeloMagnific = (id: string | undefined) =>
  MODELOS_MAGNIFIC.find((m) => m.id === id) ?? MODELOS_MAGNIFIC.find((m) => m.id === MODELO_MAGNIFIC_PADRAO)!;

/** A melhor qualidade que o modelo aceita (as artes do anúncio vão para marketplace: queremos 2K). */
export function resolucaoDe(modelo: ModeloMagnific, desejada = "2k") {
  if (!modelo.resolucoes) return undefined;
  return modelo.resolucoes.includes(desejada) ? desejada : modelo.resolucoes[0];
}

/** A proporção do slot (quadrada no anúncio, vertical no story), limitada ao que o modelo aceita. */
export function proporcaoDe(modelo: ModeloMagnific, formato: "listing" | "ig" | "story") {
  const querida = formato === "story" ? "9:16" : "1:1";
  return modelo.proporcoes.includes(querida) ? querida : modelo.proporcoes[0];
}

export const MAX_PROMPT = 2500;
export const MAX_REFERENCIAS = 4;
