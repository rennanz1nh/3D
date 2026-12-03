/* Suggested price for a ready-made model, from the filament grams and print time read from the
   source (or the 3MF). Uses the studio's pricing functions in src/lib/calculo.ts. Pure. */

import { calcularCusto, precoSugerido } from "@/lib/calculo";
import type { Canal, Config } from "@/lib/schema";

export type ParamsPreco = { config: Pick<Config, "impressora" | "energia" | "maoDeObra" | "falhaPct" | "margemAlvoPct" | "impostoPct" | "embalagemPadrao">; canal: Canal; precoKg: number };

/** Minutes of hands-on work for a print-and-ship order (remove supports, pack, label). */
export const MAO_DE_OBRA_PADRAO_MIN = 10;

export function sugerirPreco(d: { filamentoG: number | null; tempoMin: number | null }, p: ParamsPreco) {
  if (!d.filamentoG || !d.tempoMin) return null;
  const custo = calcularCusto(
    {
      filamentos: [{ gramas: d.filamentoG, precoKg: p.precoKg }],
      purgaG: 0,
      tempoMin: d.tempoMin,
      unidadesPorMesa: 1,
      maoDeObraMin: MAO_DE_OBRA_PADRAO_MIN,
      embalagem: p.config.embalagemPadrao ?? 0,
      extras: 0,
    },
    p.config
  );
  const preco = precoSugerido(custo.total, p.canal, p.config.margemAlvoPct, p.config.impostoPct);
  return { custo: Math.round(custo.total * 100) / 100, preco };
}
