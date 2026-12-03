import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { dadosVazios } from "./campos";
import { avisosCopy, copyDoJson, copySchema, cortarTitulo, descricaoCompleta, extracaoParaDados, extracaoSchema, limparTag, limparTags, normalizarCopy, promptCopy } from "./copy";

describe("copy do anúncio", () => {
  it("corta o título em palavra inteira, até 140", () => {
    const longo = "Articulated Dragon Fidget Toy, 3D Printed Flexi Dragon, Desk Decor Gift for Kids and Adults, Made to Order in Florida USA, Many Colors Available Now";
    const t = cortarTitulo(longo);
    expect(t.length).toBeLessThanOrEqual(140);
    expect(longo.startsWith(t)).toBe(true);
    expect(t).not.toMatch(/[,\s]$/);
    expect(cortarTitulo("  a   b ")).toBe("a b");
  });
  it("tags do Etsy: minúsculas, ≤ 20, únicas, 13", () => {
    expect(limparTag("#Articulated Dragon Toy!")).toBe("articulated dragon");
    expect(limparTag("supercalifragilisticexpialidocious")).toBe("");
    const tags = limparTags(["Dragon", "dragon", "desk toy", ...Array.from({ length: 20 }, (_, i) => `tag ${i}`)]);
    expect(tags.length).toBe(13);
    expect(tags.filter((t) => t === "dragon").length).toBe(1);
    expect(tags.every((t) => t.length <= 20)).toBe(true);
  });
  it("normaliza o que a IA escreveu", () => {
    const c = normalizarCopy({ titulo: "X", bullets: ["• one", "- two", " "], hashtags: ["#3DPrinting", "3dprinting", "bambu lab", "2026"], legenda: "Hi #tag there\nok", slogan: "s" });
    expect(c.bullets).toEqual(["one", "two"]);
    expect(c.hashtags).toEqual(["3DPrinting", "bambulab"]);
    expect(c.legenda).toBe("Hi there\nok");
    expect(avisosCopy(c).length).toBeGreaterThan(0);
    expect(descricaoCompleta({ ...c, descricao: "Desc" })).toBe("Desc\n\n• one\n• two");
    expect(copyDoJson({ titulo: "a", tags: ["x", 1] })).toMatchObject({ titulo: "a", tags: ["x"], bullets: [] });
  });
  it("extração da IA vira campos", () => {
    const d = extracaoParaDados({ nome: " Vase ", autor: null, licenca: "CC BY", larguraMm: 100.04, profundidadeMm: null, alturaMm: 0, pesoG: null, material: "petg", cores: ["red", " "], tempoMin: 90.6, filamentoG: null, placas: 2, descricaoFonte: "" });
    expect(d).toEqual({ nome: "Vase", licenca: "CC BY", larguraMm: 100, material: "PETG", tempoMin: 91, placas: 2, cores: ["red"] });
  });
  it("prompt com medidas em polegadas e crédito", () => {
    const p = promptCopy({ ...dadosVazios(), nome: "Vase", alturaMm: 254, autor: "Ana", licenca: "CC BY 4.0", site: "makerworld" }, 24.99);
    expect(p).toContain("10 in");
    expect(p).toContain("Design by Ana (MakerWorld)");
    expect(p).toContain("$24.99");
  });
  it("schemas convertem para o formato do Claude", () => {
    expect(JSON.stringify(betaZodOutputFormat(copySchema))).toContain("legenda");
    expect(JSON.stringify(betaZodOutputFormat(extracaoSchema))).toContain("alturaMm");
  });
});
