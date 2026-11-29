import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { analisarMalha } from "./analise-malha";
import { gerar3MF, gerarSTL, gerarZipSTL } from "./exportar3mf";

// One triangle-pair square (two faces) is enough to check structure.
const quad = new Float32Array([0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0]);

describe("exportação do editor", () => {
  it("gera um 3MF com objetos, componentes e o slot de cada parte", () => {
    const zip = unzipSync(
      gerar3MF(
        [
          { nome: "Cópia 1", partes: [{ nome: "Base", slot: 2, vertices: quad }, { nome: "Texto", slot: 1, vertices: quad }] },
          { nome: "Cópia 2", partes: [{ nome: "Base", slot: 2, vertices: quad }] },
        ],
        "Teste"
      )
    );
    expect(Object.keys(zip).sort()).toEqual(["3D/3dmodel.model", "Metadata/model_settings.config", "[Content_Types].xml", "_rels/.rels"]);
    const modelo = strFromU8(zip["3D/3dmodel.model"]);
    expect(modelo.match(/<item /g)).toHaveLength(2);
    expect(modelo.match(/<component /g)).toHaveLength(3);
    expect(modelo.match(/<vertex /g)).toHaveLength(12); // 4 unique vertices × 3 parts
    expect(modelo).toContain('x="128" y="128" z="0"'); // centre of the plate → 3MF corner origin
    const cfg = strFromU8(zip["Metadata/model_settings.config"]);
    expect(cfg).toContain('<metadata key="extruder" value="2"/>');
    expect(cfg).toContain('<metadata key="name" value="Texto"/><metadata key="extruder" value="1"/>');
  });

  it("gera STL binário legível e um zip por cor", () => {
    const stl = gerarSTL(quad);
    expect(stl.byteLength).toBe(84 + 2 * 50);
    const dv = new DataView(stl.buffer);
    expect(dv.getUint32(80, true)).toBe(2);
    const v = new Float32Array(18);
    for (let t = 0; t < 2; t++) for (let k = 0; k < 9; k++) v[t * 9 + k] = dv.getFloat32(84 + t * 50 + 12 + k * 4, true);
    expect(analisarMalha(v).areaMm2).toBeCloseTo(100);
    expect(Object.keys(unzipSync(gerarZipSTL([{ arquivo: "A1-preto.stl", vertices: quad }])))).toEqual(["A1-preto.stl"]);
  });
});
