import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { analisarRegras, checagensRegras, girar, juntarRegras, medirParedes, melhoresPosicoes } from "./regras-impressao";

/** Closed axis-aligned box with outward-facing triangles. */
function caixa(x0: number, y0: number, z0: number, sx: number, sy: number, sz: number) {
  const x1 = x0 + sx, y1 = y0 + sy, z1 = z0 + sz;
  const p = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return faces.flatMap((f) => f.flatMap((i) => p[i]));
}

/** Prism whose cross-section (XZ) is a triangle with a 30° tip at x = 0: a knife edge along Y. */
function cunha() {
  const h = 10 * Math.tan(Math.PI / 6);
  const a = [0, 0, 0], b = [10, 0, 0], c = [10, 0, h], A = [0, 10, 0], B = [10, 10, 0], C = [10, 10, h];
  const tri = (...ps: number[][]) => ps.flat();
  return new Float32Array([
    ...tri(a, c, b), ...tri(A, B, C), // ends (−Y, +Y)
    ...tri(a, b, B), ...tri(a, B, A), // bottom
    ...tri(b, c, C), ...tri(b, C, B), // back wall (x = 10)
    ...tri(a, A, C), ...tri(a, C, c), // slope
  ]);
}

describe("regras de impressão (text-to-cad)", () => {
  it("caixa grossa passa em tudo", () => {
    const r = analisarRegras(new Float32Array(caixa(0, 0, 0, 20, 10, 5)), { amostras: 400 });
    expect(r.paredes.emPe.finas).toBe(0);
    expect(r.paredes.deitadas.finas).toBe(0);
    expect(r.pontes.quantidade).toBe(0);
    expect(r.facas.arestas).toBe(0);
    expect(r.suporteCm3).toBe(0);
  });

  it("mede parede em pé fina (0,5 mm) e piso fino (0,3 mm)", () => {
    const aleta = medirParedes(new Float32Array(caixa(0, 0, 0, 20, 0.5, 10)), 400);
    expect(aleta.emPe.finas).toBeGreaterThan(50);
    expect(aleta.emPe.criticas).toBe(0);
    expect(aleta.emPe.minMm).toBeCloseTo(0.5, 2);
    const chapa = medirParedes(new Float32Array(caixa(0, 0, 0, 20, 20, 0.3)), 400);
    expect(chapa.deitadas.finas).toBeGreaterThan(100);
    expect(chapa.deitadas.minMm).toBeCloseTo(0.3, 2);
  });

  it("separa ponte curta (até 5 mm) de teto longo", () => {
    const curta = analisarRegras(new Float32Array(caixa(0, 0, 5, 4, 10, 2)), { zMesa: 0, amostras: 50 });
    expect(curta.pontes).toMatchObject({ quantidade: 1, longas: 0 });
    expect(curta.pontes.maiorVaoMm).toBeCloseTo(4);
    expect(curta.suporteCm3).toBe(0);
    const longa = analisarRegras(new Float32Array(caixa(0, 0, 5, 8, 10, 2)), { zMesa: 0, amostras: 50 });
    expect(longa.pontes.longas).toBe(1);
    expect(longa.suporteCm3).toBeCloseTo((8 * 10 * 5) / 1000);
  });

  it("acha a quina faca de 30°", () => {
    const r = analisarRegras(cunha(), { amostras: 50 });
    expect(r.facas.arestas).toBe(1);
    expect(r.facas.comprimentoMm).toBeCloseTo(10);
  });

  it("junta as partes", () => {
    const a = analisarRegras(new Float32Array(caixa(0, 0, 0, 20, 0.5, 10)), { amostras: 200 });
    const b = analisarRegras(cunha(), { amostras: 200 });
    const j = juntarRegras([a, b]);
    expect(j.paredes.amostras).toBe(400);
    expect(j.facas.arestas).toBe(1);
    expect(j.paredes.emPe.minMm).toBeCloseTo(0.5, 2);
  });

  it("gira igual ao editor (Rx · Ry)", () => {
    const v = new Float32Array(caixa(1, 2, 3, 4, 5, 6));
    for (const rot of [{ x: 90, y: 0 }, { x: 0, y: 90 }, { x: 270, y: 90 }, { x: 180, y: 270 }]) {
      const m = new THREE.Matrix4().makeRotationX((rot.x * Math.PI) / 180).multiply(new THREE.Matrix4().makeRotationY((rot.y * Math.PI) / 180));
      const esperado = new THREE.BufferAttribute(new Float32Array(v), 3).applyMatrix4(m).array;
      const g = girar(v, rot);
      g.forEach((x, i) => expect(x).toBeCloseTo(esperado[i], 4));
    }
  });

  it("sugere virar um cogumelo de cabeça para baixo", () => {
    const cogumelo = new Float32Array([...caixa(4, 4, 0, 2, 2, 10), ...caixa(0, 0, 10, 10, 10, 2)]);
    const [melhor] = melhoresPosicoes([cogumelo]);
    expect(melhor.rot).toEqual({ x: 180, y: 0 });
    expect(melhor.suporteG).toBeLessThan(0.01); // só a face interna entre as duas caixas
    const [caixaDeitada] = melhoresPosicoes([new Float32Array(caixa(0, 0, 0, 30, 20, 4))]);
    expect(caixaDeitada.rot).toEqual({ x: 0, y: 0 });
  });

  it("vira checagens para a página", () => {
    const grossa = checagensRegras(analisarRegras(new Float32Array(caixa(0, 0, 0, 20, 10, 5)), { amostras: 300 }));
    expect(grossa.every((c) => c.nivel === "ok")).toBe(true);
    const aleta = checagensRegras(analisarRegras(new Float32Array(caixa(0, 0, 0, 20, 0.5, 10)), { amostras: 300 }));
    expect(aleta.find((c) => c.titulo === "Paredes finas")?.nivel).toBe("atencao");
    const teto = checagensRegras(analisarRegras(new Float32Array(caixa(0, 0, 5, 8, 10, 2)), { zMesa: 0, amostras: 50 }));
    expect(teto.some((c) => c.titulo === "Teto sem apoio")).toBe(true);
  });
});
