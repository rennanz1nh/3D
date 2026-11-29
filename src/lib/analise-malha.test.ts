import { describe, expect, it } from "vitest";
import { analisarMalha, checagens, juntarAnalises, niveisDeTopo } from "./analise-malha";

/** Closed axis-aligned box with outward-facing triangles. */
function caixa(x0: number, y0: number, z0: number, sx: number, sy: number, sz: number, semTampa = false) {
  const x1 = x0 + sx, y1 = y0 + sy, z1 = z0 + sz;
  const p = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], // bottom (normal -Z)
    [4, 5, 6], [4, 6, 7], // top
    [0, 1, 5], [0, 5, 4],
    [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6],
    [3, 0, 4], [3, 4, 7],
  ];
  const usadas = semTampa ? faces.filter((_, i) => i !== 2 && i !== 3) : faces;
  return new Float32Array(usadas.flatMap((f) => f.flatMap((i) => p[i])));
}

describe("análise de malha", () => {
  it("reconhece uma caixa fechada e bem apoiada", () => {
    const a = analisarMalha(caixa(0, 0, 0, 20, 10, 5));
    expect(a.triangulos).toBe(12);
    expect(a.bordasAbertas).toBe(0);
    expect(a.arestasNaoManifold).toBe(0);
    expect(a.normaisInvertidas).toBe(false);
    expect(a.volumeCm3).toBeCloseTo(1);
    expect(a.contatoMesaMm2).toBeCloseTo(200);
    expect(a.balancoMm2).toBe(0);
    expect(checagens(a).every((c) => c.nivel === "ok")).toBe(true);
  });

  it("acha buracos numa caixa sem tampa", () => {
    const a = analisarMalha(caixa(0, 0, 0, 10, 10, 10, true));
    expect(a.bordasAbertas).toBe(4);
    expect(checagens(a)[0].nivel).toBe("erro");
  });

  it("acha balanço numa peça suspensa e avisa se não cabe na mesa", () => {
    const base = analisarMalha(caixa(0, 0, 0, 10, 10, 10));
    const ponte = analisarMalha(caixa(0, 0, 20, 300, 10, 2), { zMesa: 0 }); // floating slab, wider than the bed
    const t = juntarAnalises([base, ponte]);
    expect(t.balancoMm2).toBeCloseTo(3000);
    const c = checagens(t);
    expect(c.find((x) => x.titulo.startsWith("Não cabe"))?.nivel).toBe("erro");
    expect(c.find((x) => x.titulo === "Tem partes no ar")?.nivel).toBe("atencao");
  });

  it("não conta como balanço uma cor apoiada em cima da outra (placa multicor)", () => {
    const baseV = caixa(0, 0, 0, 100, 140, 2.4);
    const relevo = caixa(10, 10, 2.4, 20, 20, 0.8);
    const a = analisarMalha(relevo, { zMesa: 0, apoios: niveisDeTopo(baseV) });
    expect(a.balancoMm2).toBe(0);
    expect(analisarMalha(relevo, { zMesa: 0 }).balancoMm2).toBeCloseTo(400); // without the base it would hang
  });

  it("detecta faces invertidas", () => {
    const v = caixa(0, 0, 0, 5, 5, 5);
    for (let t = 0; t < v.length; t += 9) for (let k = 0; k < 3; k++) [v[t + 3 + k], v[t + 6 + k]] = [v[t + 6 + k], v[t + 3 + k]];
    expect(analisarMalha(v).normaisInvertidas).toBe(true);
  });
});
