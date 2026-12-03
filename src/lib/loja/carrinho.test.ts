import { describe, expect, it } from "vitest";
import {
  adicionarLinha,
  calcularFrete,
  chaveLinha,
  contarItens,
  faltaParaFreteGratis,
  mudarQuantidade,
  QTD_MAXIMA,
  removerLinha,
  resumoCarrinho,
  sanitizarCarrinho,
  subtotalCarrinho,
  textoOpcoes,
  type LinhaCarrinho,
} from "./carrinho";

const base = { id: "p1", slug: "dragon", name: "Dragon", price: 24.99, image: null, options: {} };
const regra = { flat_shipping: 5.99, free_shipping_over: 50 };

describe("cart lines", () => {
  it("keys lines by product + options, independent of option order", () => {
    expect(chaveLinha("p1")).toBe("p1");
    expect(chaveLinha("p1", { Size: "L", Color: "Red" })).toBe(chaveLinha("p1", { Color: "Red", Size: "L" }));
    expect(chaveLinha("p1", { Color: "Red" })).not.toBe(chaveLinha("p1", { Color: "Blue" }));
  });

  it("merges the same product/options and splits different options", () => {
    let c: LinhaCarrinho[] = [];
    c = adicionarLinha(c, base, 1);
    c = adicionarLinha(c, base, 2);
    expect(c).toHaveLength(1);
    expect(c[0].quantity).toBe(3);
    c = adicionarLinha(c, { ...base, options: { Color: "Red" } });
    expect(c).toHaveLength(2);
    expect(contarItens(c)).toBe(4);
  });

  it("caps quantity and removes on zero", () => {
    let c = adicionarLinha([], base, 999);
    expect(c[0].quantity).toBe(QTD_MAXIMA);
    c = mudarQuantidade(c, "p1", 2);
    expect(c[0].quantity).toBe(2);
    expect(mudarQuantidade(c, "p1", 0)).toHaveLength(0);
    expect(removerLinha(c, "p1")).toHaveLength(0);
  });

  it("sums without floating point noise", () => {
    const c = adicionarLinha(adicionarLinha([], { ...base, price: 0.1 }, 3), { ...base, id: "p2", price: 0.2 }, 1);
    expect(subtotalCarrinho(c)).toBe(0.5);
  });
});

describe("shipping rule", () => {
  it("charges the flat rate below the free threshold", () => {
    expect(calcularFrete(49.99, regra)).toBe(5.99);
    expect(calcularFrete(50, regra)).toBe(0);
    expect(calcularFrete(0, regra)).toBe(0);
  });

  it("works without a free tier", () => {
    expect(calcularFrete(500, { flat_shipping: 7.99, free_shipping_over: null })).toBe(7.99);
    expect(faltaParaFreteGratis(10, { flat_shipping: 7.99, free_shipping_over: null })).toBeNull();
  });

  it("says how much is missing for free shipping", () => {
    expect(faltaParaFreteGratis(30.01, regra)).toBe(19.99);
    expect(faltaParaFreteGratis(60, regra)).toBeNull();
  });

  it("builds a summary", () => {
    const r = resumoCarrinho(adicionarLinha([], base, 1), regra);
    expect(r).toMatchObject({ subtotal: 24.99, frete: 5.99, total: 30.98, itens: 1, falta: 25.01 });
    expect(r.progresso).toBeCloseTo(0.4998, 3);
  });
});

describe("storage sanitizer", () => {
  it("drops junk and keeps valid lines", () => {
    const c = sanitizarCarrinho([{ ...base, quantity: 2 }, { id: "" }, "x", null, { ...base, price: -1, quantity: 1 }]);
    expect(c).toHaveLength(1);
    expect(c[0].quantity).toBe(2);
    expect(sanitizarCarrinho("nope")).toEqual([]);
  });

  it("formats options", () => {
    expect(textoOpcoes({ Color: "Red", Size: "" })).toBe("Color: Red");
  });
});
