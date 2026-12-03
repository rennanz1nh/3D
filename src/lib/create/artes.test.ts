import { describe, expect, it } from "vitest";
import { ajustarTexto, ARTES, contraste, corCss, cotas, encaixar, imagensParaLoja, mover, quebrarTexto, textoCota, textoPreco } from "./artes";

const medir = (s: string, t = 10) => s.length * t; // 1 char = t px

describe("layout das artes", () => {
  it("tem 7 artes", () => {
    expect(ARTES).toHaveLength(7);
    expect(new Set(ARTES.map((a) => a.tipo)).size).toBe(7);
  });
  it("encaixa contain/cover centralizado", () => {
    expect(encaixar(200, 100, { x: 0, y: 0, w: 100, h: 100 })).toEqual({ x: 0, y: 25, w: 100, h: 50 });
    expect(encaixar(200, 100, { x: 0, y: 0, w: 100, h: 100 }, "cover")).toEqual({ x: -50, y: 0, w: 200, h: 100 });
  });
  it("cotas abaixo e à direita, em mm e polegadas", () => {
    const c = cotas({ x: 100, y: 100, w: 400, h: 600 }, { larguraMm: 120, alturaMm: 254 }, 40);
    expect(c).toHaveLength(2);
    expect(c[0]).toMatchObject({ y1: 740, x1: 100, x2: 500, texto: "120 mm · 4.7 in", vertical: false });
    expect(c[1]).toMatchObject({ x1: 540, y1: 100, y2: 700, texto: "254 mm · 10 in", vertical: true });
    expect(cotas({ x: 0, y: 0, w: 1, h: 1 }, { larguraMm: null, alturaMm: 0 }, 1)).toEqual([]);
    expect(textoCota(null)).toBe("");
  });
  it("quebra e ajusta texto", () => {
    expect(quebrarTexto("aa bb cc", 50, (s) => medir(s))).toEqual(["aa bb", "cc"]);
    const r = ajustarTexto("hello world again", 100, 2, 20, 6, medir);
    expect(r.linhas.length).toBeLessThanOrEqual(2);
    expect(r.linhas.every((l) => medir(l, r.tamanho) <= 100)).toBe(true);
  });
  it("preço com oferta", () => {
    expect(textoPreco(30, 24)).toEqual({ principal: "$24.00", riscado: "$30.00", desconto: "20% OFF" });
    expect(textoPreco(19.99, null)).toEqual({ principal: "$19.99", riscado: "", desconto: "" });
    expect(textoPreco(10, 12).riscado).toBe("");
    expect(textoPreco(null, null).principal).toBe("");
  });
  it("cores e contraste", () => {
    expect(corCss("#ffc400")).toBe("#ffc400");
    expect(corCss("Silk Red")).toBe("#D7263D");
    expect(contraste("#FFC400")).toBe("#0A0A0A");
    expect(contraste("#111111")).toBe("#FFFFFF");
  });
  it("ordem e escolha", () => {
    expect(mover([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(mover([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    const artes = [
      { id: "a", tipo: "capa", titulo: "", url: "u1", formato: "listing" },
      { id: "b", tipo: "story", titulo: "", url: "u2", formato: "story" },
      { id: "c", tipo: "medidas", titulo: "", url: "u3", usar: false },
    ];
    expect(imagensParaLoja(artes)).toEqual(["u1"]);
  });
});
