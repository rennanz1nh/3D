import { describe, expect, it } from "vitest";
import { dadosDoJson, dadosVazios, detectarSite, idMakerWorld, idPrintables, lerNumero, medidasDoTexto, mesclarDados, normalizarUrl, rotuloTamanho, slugify } from "./campos";

describe("links de origem", () => {
  it("reconhece o site e o id", () => {
    expect(detectarSite("https://makerworld.com/en/models/1214395-dragon")).toBe("makerworld");
    expect(detectarSite("https://www.printables.com/model/3161-3d-benchy")).toBe("printables");
    expect(detectarSite("nada")).toBe("outro");
    expect(idMakerWorld("https://makerworld.com/en/models/1214395-dragon#profileId-1")).toBe("1214395");
    expect(idMakerWorld("https://makerworld.com/models/42")).toBe("42");
    expect(idPrintables("https://www.printables.com/pt/model/3161-3d-benchy")).toBe("3161");
  });
  it("normaliza o link colado", () => {
    expect(normalizarUrl("makerworld.com/en/models/1?utm_source=x&a=1")).toBe("https://makerworld.com/en/models/1?a=1");
    expect(normalizarUrl("javascript:alert(1)")).toBeNull();
    expect(normalizarUrl("  ")).toBeNull();
  });
});

describe("números e medidas", () => {
  it("lê números escritos de vários jeitos", () => {
    expect(lerNumero("1,234.5")).toBe(1234.5);
    expect(lerNumero("12,5 mm")).toBe(12.5);
    expect(lerNumero(7)).toBe(7);
    expect(lerNumero("abc")).toBeNull();
  });
  it("acha W×D×H no texto", () => {
    expect(medidasDoTexto("Size: 120 x 80 x 45 mm")).toEqual({ larguraMm: 120, profundidadeMm: 80, alturaMm: 45 });
    expect(medidasDoTexto("12 × 8 × 4.5 cm")).toEqual({ larguraMm: 120, profundidadeMm: 80, alturaMm: 45 });
    expect(medidasDoTexto("It stands 4 in tall").alturaMm).toBe(101.6);
    expect(medidasDoTexto("Height: 15 cm, width: 9cm")).toMatchObject({ alturaMm: 150, larguraMm: 90 });
    expect(medidasDoTexto("nothing here")).toEqual({ larguraMm: null, profundidadeMm: null, alturaMm: null });
  });
  it("rótulo de tamanho pela maior medida", () => {
    expect(rotuloTamanho({ larguraMm: 40, profundidadeMm: 30, alturaMm: 50 })).toBe("Small");
    expect(rotuloTamanho({ larguraMm: 100, profundidadeMm: null, alturaMm: 140 })).toBe("Medium");
    expect(rotuloTamanho({ larguraMm: null, profundidadeMm: null, alturaMm: 200 })).toBe("Large");
    expect(rotuloTamanho({ larguraMm: null, profundidadeMm: null, alturaMm: null })).toBe("");
  });
});

describe("mesclarDados", () => {
  it("só preenche o que está vazio", () => {
    const atual = { ...dadosVazios("https://makerworld.com/en/models/1"), nome: "Meu nome" };
    const { dados, preenchidos } = mesclarDados(atual, { nome: "Outro", autor: "Ana", material: "PETG", alturaMm: 120, cores: [] });
    expect(dados.nome).toBe("Meu nome");
    expect(dados.autor).toBe("Ana");
    expect(dados.material).toBe("PETG");
    expect(dados.tamanho).toBe("Medium");
    expect(preenchidos).toEqual(["autor", "material", "alturaMm"]);
  });
  it("volta de JSON parcial", () => {
    const d = dadosDoJson({ nome: "X", alturaMm: "50", cores: ["#FFF", 3] });
    expect(d.nome).toBe("X");
    expect(d.alturaMm).toBe(50);
    expect(d.cores).toEqual(["#FFF"]);
    expect(d.diasProducao).toBe(3);
  });
  it("slug", () => {
    expect(slugify("Cute Dragon Egg! (Articulated)")).toBe("cute-dragon-egg-articulated");
    expect(slugify("Ação")).toBe("acao");
  });
});
