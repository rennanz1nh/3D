import { describe, expect, it } from "vitest";
import { angulo90, arranjarCopias, edicaoInicial, edicaoSchema, estimar, slotsDasCores } from "./edicao";

describe("editor: arranjo das cópias na mesa da P2S", () => {
  it("uma cópia fica no centro", () => {
    const a = arranjarCopias(100, 140, 1, 5);
    expect(a.posicoes).toEqual([[0, 0]]);
    expect(a.cabe).toBe(true);
  });

  it("organiza em grade e calcula quantas cabem", () => {
    const a = arranjarCopias(68, 19, 12, 5);
    expect(a.colunas).toBe(3); // (246 + 5) / (68 + 5) = 3.4
    expect(a.linhas).toBe(4);
    expect(a.cabe).toBe(true);
    expect(a.maxCopias).toBe(3 * 10);
    // grid is centred: first and last copy are symmetric
    const [x0, y0] = a.posicoes[0];
    const [x1, y1] = a.posicoes[11];
    expect(x0 + x1).toBeCloseTo(0);
    expect(y0 + y1).toBeCloseTo(0);
  });

  it("avisa quando não cabe", () => {
    expect(arranjarCopias(100, 140, 4, 5).cabe).toBe(false);
    expect(arranjarCopias(300, 20, 1, 5).cabe).toBe(false);
    expect(arranjarCopias(300, 20, 1, 5).maxCopias).toBe(0);
  });
});

describe("editor: estimativas e cores", () => {
  it("gramas acompanham o volume e as cópias", () => {
    const e = { ...edicaoInicial(["a"]), escala: [2, 2, 1] as [number, number, number], copias: 3 };
    const r = estimar({ gramas: 10, tempoMin: 60, unidadesPorMesa: 1 }, e);
    expect(r.gramas).toBeCloseTo(10 * 4 * 3);
    expect(r.tempoMin).toBeGreaterThan(60 * 3);
    expect(r.tempoMin).toBeLessThan(60 * 4 * 3);
  });

  it("atribui slots do AMS pela ordem das cores", () => {
    expect(slotsDasCores(["preto", "branco", "preto"])).toEqual([
      { slot: 1, filamento: "preto" },
      { slot: 2, filamento: "branco" },
    ]);
  });

  it("normaliza ângulos e valida a edição", () => {
    expect(angulo90(-90)).toBe(270);
    expect(angulo90(450)).toBe(90);
    expect(edicaoSchema.safeParse(edicaoInicial(["x"])).success).toBe(true);
    expect(edicaoSchema.safeParse({ ...edicaoInicial(["x"]), copias: 0 }).success).toBe(false);
  });
});
