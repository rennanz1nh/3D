import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { gerarSTL } from "@/lib/exportar3mf";
import { medir3MF, medirArquivo, medirSTL } from "./medir";

// One triangle spanning 0..20 × 0..10 × 0..5 is enough for a bounding box.
const tri = new Float32Array([0, 0, 0, 20, 0, 0, 0, 10, 5]);

describe("medir modelos", () => {
  it("STL binário", () => {
    const m = medirSTL(gerarSTL(tri));
    expect(m.tamanho).toEqual([20, 10, 5]);
    expect(m.triangulos).toBe(1);
  });
  it("STL ASCII", () => {
    const txt = "solid x\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 30 0 0\nvertex 0 15 7.5\nendloop\nendfacet\nendsolid";
    expect(medirSTL(strToU8(txt)).tamanho).toEqual([30, 15, 7.5]);
  });
  it("3MF com componentes, transformações e slice_info", () => {
    const objeto = `<model><resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="20" z="30"/><vertex x="5" y="5" z="5"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources></model>`;
    const raiz = `<model><resources><object id="2" type="model"><components><component p:path="/3D/Objects/o.model" objectid="1" transform="2 0 0 0 2 0 0 0 2 0 0 0"/></components></object></resources>
      <build><item objectid="2" transform="1 0 0 0 1 0 0 0 1 100 100 0"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 300 100 0"/></build></model>`;
    const slice = `<config><plate><metadata key="index" value="1"/><metadata key="prediction" value="3600"/><metadata key="weight" value="25.5"/><filament id="1" type="PLA" color="#FFC400" used_g="25.5"/></plate></config>`;
    const zip = zipSync({ "3D/3dmodel.model": strToU8(raiz), "3D/Objects/o.model": strToU8(objeto), "Metadata/slice_info.config": strToU8(slice) });
    const m = medir3MF(zip);
    expect(m.maiorObjeto).toEqual([20, 40, 60]);
    expect(m.tamanho).toEqual([220, 40, 60]);
    expect(m.objetos).toBe(2);
    expect(m.placas).toBe(1);
    expect(m.tempoMin).toBe(60);
    expect(m.filamentoG).toBe(25.5);
    expect(m.materiais).toEqual(["PLA"]);
    expect(m.cores).toEqual(["#FFC400"]);
  });
  it("recusa outros formatos", () => {
    expect(() => medirArquivo("a.obj", new Uint8Array())).toThrow();
  });
});
