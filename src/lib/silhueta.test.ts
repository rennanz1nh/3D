import { describe, expect, it } from "vitest";
import { comDesenho, limiarOtsu, MARCA_DESENHO, moduloDesenho, semDesenho, tracarSilhueta, type Pixels } from "./silhueta";

/** White picture with a black rectangle (and a 1-pixel speck). */
function imagem(w: number, h: number, ret: [number, number, number, number], fundo = 255, tinta = 0): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dentro = x >= ret[0] && x < ret[0] + ret[2] && y >= ret[1] && y < ret[1] + ret[3];
      const v = dentro ? tinta : fundo;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

describe("silhueta da imagem", () => {
  it("separa tinta e fundo", () => {
    expect(limiarOtsu([10, 10, 12, 240, 250, 250])).toBeGreaterThanOrEqual(12);
    expect(limiarOtsu([10, 10, 12, 240, 250, 250])).toBeLessThan(240);
  });

  it("recorta o desenho e converte para mm", () => {
    const s = tracarSilhueta(imagem(100, 60, [20, 10, 40, 20]), { larguraMm: 80 })!;
    expect(s.larguraPx).toBe(40);
    expect(s.alturaPx).toBe(20);
    expect(s.mmPorPx).toBe(2);
    expect(s.alturaMm).toBe(40);
    expect(s.runs).toHaveLength(20);
    expect(s.runs[0]).toEqual([19, 0, 40]);
    expect(s.cobertura).toBe(1);
  });

  it("entende logo claro em fundo escuro e permite inverter", () => {
    const claro = tracarSilhueta(imagem(50, 50, [10, 10, 10, 10], 0, 255))!;
    expect(claro.larguraPx).toBe(10);
    const invertido = tracarSilhueta(imagem(50, 50, [10, 10, 10, 10]), { inverter: true })!;
    expect(invertido.larguraPx).toBe(50);
  });

  it("devolve nada numa imagem lisa", () => {
    expect(tracarSilhueta(imagem(20, 20, [0, 0, 0, 0]))).toBeNull();
  });

  it("anexa o módulo só quando o código usa desenho()", () => {
    const s = tracarSilhueta(imagem(30, 30, [5, 5, 10, 10]))!;
    const mod = moduloDesenho(s);
    expect(mod).toContain("module desenho()");
    expect(comDesenho("cube(1);", s)).toBe("cube(1);");
    const usado = comDesenho("linear_extrude(2) desenho();", s);
    expect(usado).toContain(MARCA_DESENHO);
    expect(semDesenho(usado)).toBe("linear_extrude(2) desenho();");
    // replacing keeps a single block
    expect(comDesenho(usado, s).split(MARCA_DESENHO)).toHaveLength(2);
  });
});
