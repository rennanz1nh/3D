import { describe, expect, it } from "vitest";
import { estimarProduto, limparScad, montarProduto, normalizarResposta, paraSlug, regrasScad, type RespostaCriar } from "./produto-ia";
import { produtoSchema } from "./schema";

const FIL = ["pla-insignia-matte-preto", "pla-insignia-matte-branco"];
const base: RespostaCriar = {
  resposta: "Fiz um chaveiro.",
  produto: { nome: "Chaveiro Patinha", slug: "Chaveiro Patinha!", categoria: "Chaveiros", resumo: "Chaveiro com nome.", tags: ["pet"], orientacao: "Deitado", personalizacao: [{ campo: "Nome", descricao: "Até 8 letras", exemplo: "Luna" }], notas: "Uma troca de cor." },
  partes: [
    { id: "Base", nome: "Base", filamento: "pla-insignia-matte-preto" },
    { id: "texto", nome: "Nome", filamento: "nao-existe" },
  ],
  scad: '```openscad\ninclude <MCAD/x.scad>\nparte = "tudo";\nimport("a.stl");\ncube(1);\n```',
  unidadesPorMesa: 250,
  maoDeObraMin: -2,
};

describe("criar produto com IA", () => {
  it("corrige o que a IA pode errar", () => {
    const n = normalizarResposta(base, FIL)!;
    expect(n.produto.slug).toBe("chaveiro-patinha");
    expect(n.partes.map((p) => p.id)).toEqual(["base", "texto"]);
    expect(n.partes[1].filamento).toBe("pla-insignia-matte-branco");
    expect(n.unidadesPorMesa).toBe(100);
    expect(n.maoDeObraMin).toBe(0);
    expect(n.scad).not.toMatch(/```|include <|^\s*import\(/m);
    expect(n.scad).toContain("cube(1);");
    expect(normalizarResposta({ ...base, scad: "  " }, FIL)).toBeNull();
  });

  it("limpa código e slug", () => {
    expect(limparScad("use <x.scad>\nsurface(file=\"a\");")).toBe('// (removido: arquivos externos não são permitidos)\n// surface(file="a");');
    expect(paraSlug("Porta-Copos Hexágono (kit 4)")).toBe("porta-copos-hexagono-kit-4");
  });

  it("estima gramas, purga e tempo pelo volume", () => {
    const n = normalizarResposta({ ...base, unidadesPorMesa: 10 }, FIL)!;
    const e = estimarProduto(n, { partes: [{ id: "base", volumeCm3: 4 }, { id: "texto", volumeCm3: 0.4 }], tamanho: [60, 20, 4.2] });
    expect(e.ams).toEqual([
      { slot: 1, filamento: "pla-insignia-matte-preto", parte: "Base", gramas: 37.2 },
      { slot: 2, filamento: "pla-insignia-matte-branco", parte: "Nome", gramas: 3.7 },
    ]);
    expect(e.purgaG).toBe(3);
    expect(e.tempoMin).toBe(Math.round(40.9 * 2.2 + 4));
  });

  it("monta um produto válido para o catálogo", () => {
    const n = normalizarResposta({ ...base, unidadesPorMesa: 10 }, FIL)!;
    const p = montarProduto(n, { partes: [{ id: "base", volumeCm3: 4 }, { id: "texto", volumeCm3: 0.4 }], tamanho: [60.04, 20, 4.2] }, n.produto.slug);
    const r = produtoSchema.safeParse(p);
    expect(r.success).toBe(true);
    expect(p.status).toBe("ideia");
    expect(p.impressao.perfil).toBe("pla-020-multicor");
    expect((p.arquivos ?? []).map((a) => [a.caminho, a.slot])).toEqual([
      ["arquivos/chaveiro-patinha.scad", undefined],
      ["arquivos/base.stl", 1],
      ["arquivos/texto.stl", 2],
    ]);
    expect(p.tags).toContain("criado-com-ia");
  });

  it("passa os filamentos e as regras para a IA", () => {
    const t = regrasScad([{ id: "pla-x", nome: "PLA X", hex: "#000000" }]);
    expect(t).toContain("pla-x: PLA X");
    expect(t).toContain('parte = "tudo"');
    expect(t).toMatch(/0,8 mm/);
  });
});
