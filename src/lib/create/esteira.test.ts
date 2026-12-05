import { describe, expect, it } from "vitest";
import { ARTES } from "./artes";
import { briefVazio, pendenciasDoBrief, planoDoSlot, planosDaEsteira, SLOTS, TOTAL_SLOTS, type BriefEsteira } from "./esteira";

const brief = (p: Partial<BriefEsteira> = {}): BriefEsteira => ({
  ...briefVazio(),
  nome: "Articulated Crystal Dragon",
  tipoPeca: "Figurine",
  material: "PLA Silk",
  cores: ["Black", "Silk Gold"],
  tamanho: "Medium",
  larguraMm: 120,
  alturaMm: 45,
  destaques: ["Prints in one piece", "Made to order"],
  selos: ["Made in USA"],
  slogan: "Meet your new desk buddy",
  presente: "The perfect gift for dragon lovers",
  preco: 24.99,
  handle: "@prophecystudio",
  ...p,
});

describe("SLOTS", () => {
  it("são 7 e combinam com os templates das artes", () => {
    expect(TOTAL_SLOTS).toBe(7);
    expect(SLOTS.map((s) => s.tipo).sort()).toEqual(ARTES.map((a) => a.tipo).sort());
    expect(new Set(SLOTS.map((s) => s.n)).size).toBe(7);
    for (const s of SLOTS) expect(s.motores.length, s.tipo).toBeGreaterThan(0);
  });
});

describe("planoDoSlot", () => {
  it("manda a IA preservar a peça e pede a proporção certa", () => {
    const capa = planoDoSlot("capa", brief());
    expect(capa.prompt).toContain("Keep the product exactly as it is");
    expect(capa.prompt).toContain("Square 1:1");
    expect(capa.prompt).toContain("Articulated Crystal Dragon");
    expect(capa.negativo).toContain("do not redesign the product");
    expect(planoDoSlot("story", brief()).prompt).toContain("Vertical 9:16");
  });

  it("usa a escala real quando há medidas", () => {
    expect(planoDoSlot("capa", brief()).prompt).toContain("12 cm");
    expect(planoDoSlot("capa", brief({ larguraMm: null, alturaMm: null })).prompt).not.toContain("at its largest");
  });

  it("mostra as cores cadastradas na arte de cores", () => {
    const p = planoDoSlot("cores", brief());
    expect(p.prompt).toContain("Black, Silk Gold");
    expect(p.textos).toContain("Black");
    expect(p.notas.join(" ")).not.toContain("Cadastre as cores");
  });

  it("avisa o que falta em cada slot", () => {
    expect(planoDoSlot("medidas", brief({ larguraMm: null })).notas.join(" ")).toContain("Preencha largura e altura");
    expect(planoDoSlot("cores", brief({ cores: [] })).notas.join(" ")).toContain("Cadastre as cores");
    expect(planoDoSlot("presente", brief({ selos: [] })).notas.join(" ")).toContain("Sem selos");
    expect(planoDoSlot("oferta", brief({ preco: null })).notas.join(" ")).toContain("Sem preço");
  });

  it("gera os 7 planos de uma vez", () => {
    const planos = planosDaEsteira(brief());
    expect(planos).toHaveLength(7);
    for (const p of planos) expect(p.prompt.length).toBeGreaterThan(80);
  });
});

describe("pendenciasDoBrief", () => {
  it("lista o que falta, em português", () => {
    expect(pendenciasDoBrief(brief())).toEqual([]);
    expect(pendenciasDoBrief(briefVazio())).toEqual(["nome do produto", "medidas (largura e altura)", "cores", "destaques", "preço", "frase principal", "frase de presente"]);
  });
});
