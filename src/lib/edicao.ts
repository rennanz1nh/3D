import { z } from "zod";
import { MESA_P2S } from "./analise-malha";

/* Edits made in the product editor: size, rotation, copies and colour per part. Only these
   parameters are stored; the original STL files are never changed. */

export const edicaoSchema = z.object({
  /** Scale per axis of the original model (1 = original size). */
  escala: z.tuple([z.number().min(0.05).max(10), z.number().min(0.05).max(10), z.number().min(0.05).max(10)]),
  /** Rotation in degrees (multiples of 90): first Y, then X, then Z. Y came later, so it defaults to 0. */
  rotacao: z.object({ x: z.number(), y: z.number().default(0), z: z.number() }),
  copias: z.number().int().min(1).max(100),
  /** Gap between copies on the plate (mm). */
  espacamento: z.number().min(1).max(50),
  /** Filament id for each part (same order as the product's STL files). */
  cores: z.array(z.string()),
});
export type Edicao = z.infer<typeof edicaoSchema>;

export const edicaoInicial = (cores: string[]): Edicao => ({ escala: [1, 1, 1], rotacao: { x: 0, y: 0, z: 0 }, copias: 1, espacamento: 5, cores });

/** Keeps a margin from the plate edge so the first layer/brim does not fall off. */
export const MARGEM_MESA = 5;

export type Arranjo = { posicoes: [number, number][]; colunas: number; linhas: number; largura: number; profundidade: number; cabe: boolean; maxCopias: number };

/** Grid of copies centred on the P2S plate. `w`/`d` = footprint of one copy (mm). */
export function arranjarCopias(w: number, d: number, copias: number, gap: number): Arranjo {
  const util = MESA_P2S.x - 2 * MARGEM_MESA;
  const porLinha = Math.max(1, Math.floor((util + gap) / (w + gap)));
  const porColuna = Math.max(1, Math.floor((MESA_P2S.y - 2 * MARGEM_MESA + gap) / (d + gap)));
  const colunas = Math.max(1, Math.min(copias, porLinha));
  const linhas = Math.ceil(copias / colunas);
  const largura = colunas * w + (colunas - 1) * gap;
  const profundidade = linhas * d + (linhas - 1) * gap;
  const posicoes: [number, number][] = [];
  for (let i = 0; i < copias; i++) {
    const c = i % colunas;
    const l = Math.floor(i / colunas);
    posicoes.push([-largura / 2 + w / 2 + c * (w + gap), profundidade / 2 - d / 2 - l * (d + gap)]);
  }
  const cabe = largura <= util + 1e-6 && profundidade <= MESA_P2S.y - 2 * MARGEM_MESA + 1e-6;
  const maxCopias = w <= util && d <= util ? porLinha * porColuna : 0;
  return { posicoes, colunas, linhas, largura, profundidade, cabe, maxCopias };
}

/** Rough estimate after editing: grams scale with volume, time a bit less than linearly. */
export function estimar(base: { gramas: number; tempoMin: number; unidadesPorMesa: number }, e: Edicao) {
  const fatorVolume = e.escala[0] * e.escala[1] * e.escala[2];
  const gramasPorPeca = (base.gramas / Math.max(1, base.unidadesPorMesa)) * fatorVolume;
  const minutosPorPeca = (base.tempoMin / Math.max(1, base.unidadesPorMesa)) * Math.pow(fatorVolume, 0.85);
  return { gramas: gramasPorPeca * e.copias, tempoMin: minutosPorPeca * e.copias, fatorVolume };
}

/** Slots of the AMS in the order colours first appear in the parts (A1, A2…). */
export function slotsDasCores(cores: string[]) {
  const ordem: string[] = [];
  cores.forEach((c) => !ordem.includes(c) && ordem.push(c));
  return ordem.map((filamento, i) => ({ slot: i + 1, filamento }));
}

/** Normalises any angle to 0, 90, 180 or 270. */
export const angulo90 = (graus: number) => ((((Math.round(graus / 90) * 90) % 360) + 360) % 360);
