import { describe, expect, it } from "vitest";
import { ajustarTexto, ARTES, ARTES_ESTEIRA, arquivoDaArte, contraste, corCss, cotas, encaixar, grade, imagensParaLoja, mover, quebrarTexto, textoCota, textoPreco } from "./artes";

const medir = (s: string, t = 10) => s.length * t; // 1 char = t px

describe("layout das artes", () => {
  it("tem 7 artes de anúncio e 3 extras", () => {
    expect(new Set(ARTES.map((a) => a.tipo)).size).toBe(ARTES.length);
    expect(ARTES_ESTEIRA).toHaveLength(7);
    expect(ARTES_ESTEIRA[0].tipo).toBe("capa");
    expect(ARTES.filter((a) => a.grupo === "extra").map((a) => a.tipo)).toEqual(["oferta", "instagram", "story"]);
  });

  it("a capa sai em PNG (guarda o fundo transparente) e o resto em JPEG", () => {
    expect(arquivoDaArte("capa")).toMatchObject({ mime: "image/png", ext: "png" });
    expect(arquivoDaArte("medidas")).toMatchObject({ mime: "image/jpeg", ext: "jpg" });
  });

  it("divide a caixa em painéis iguais para os casos de uso", () => {
    const g = grade({ x: 0, y: 0, w: 100, h: 100 }, 4, 10);
    expect(g).toHaveLength(4);
    expect(g[0]).toEqual({ x: 0, y: 0, w: 45, h: 45 });
    expect(g[3]).toEqual({ x: 55, y: 55, w: 45, h: 45 });
    expect(grade({ x: 0, y: 0, w: 100, h: 100 }, 1, 10)[0]).toEqual({ x: 0, y: 0, w: 100, h: 100 });
    expect(grade({ x: 0, y: 0, w: 100, h: 100 }, 2, 10).map((r) => r.x)).toEqual([0, 55]);
  });
  it("encaixa contain/cover centralizado", () => {
    expect(encaixar(200, 100, { x: 0, y: 0, w: 100, h: 100 })).toEqual({ x: 0, y: 25, w: 100, h: 50 });
    expect(encaixar(200, 100, { x: 0, y: 0, w: 100, h: 100 }, "cover")).toEqual({ x: -50, y: 0, w: 200, h: 100 });
  });
  it("cotas abaixo e à direita, em mm e polegadas", () => {
    const c = cotas({ x: 100, y: 100, w: 400, h: 600 }, { larguraMm: 120, alturaMm: 254 }, 40);
    expect(c).toHaveLength(2);
    expect(c[0]).toMatchObject({ y1: 740, x1: 100, x2: 500, texto: "12 cm · 4.7 in", vertical: false });
    expect(c[1]).toMatchObject({ x1: 540, y1: 100, y2: 700, texto: "25.4 cm · 10 in", vertical: true });
    expect(textoCota(45)).toBe("45 mm · 1.8 in");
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
    expect(corCss("Deep Violet")).toBe("#7B3FA0");
    expect(corCss("Matte Charcoal")).toBe("#36393D");
    expect(corCss("Cor inventada")).toBe("#9A958B");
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
      { id: "d", tipo: "oferta", titulo: "", url: "u4", formato: "listing" },
      { id: "e", tipo: "casos", titulo: "", url: "u5", formato: "listing" },
    ];
    // Preço e story não vão para o anúncio; a de medidas foi desmarcada.
    expect(imagensParaLoja(artes)).toEqual(["u1", "u5"]);
  });
});
