import { describe, expect, it } from "vitest";
import { centavos, juntarMetadados, localDoVisitante, metadadosEmPartes, montarCheckout, opcoesConferidas, pedidoCheckoutSchema, type ProdutoCheckout } from "./checkout";

const regra = { flat_shipping: 5.99, free_shipping_over: 50 };

function p(over: Partial<ProdutoCheckout>): ProdutoCheckout {
  return {
    id: "a",
    slug: "a",
    name: "Dragon",
    price: 24.99,
    sale_price: null,
    stock: 0,
    made_to_order: true,
    production_days: 4,
    sku: null,
    images: [],
    options: [{ name: "Color", values: ["Black", "Gold"] }],
    colors: [],
    ...over,
  };
}

describe("checkout payload", () => {
  it("rejects bad input", () => {
    expect(pedidoCheckoutSchema.safeParse({ lines: [] }).success).toBe(false);
    expect(pedidoCheckoutSchema.safeParse({ lines: [{ id: "a", quantity: 0 }] }).success).toBe(false);
    expect(pedidoCheckoutSchema.safeParse({ lines: [{ id: "a", quantity: 2, options: { Color: "Gold" } }] }).success).toBe(true);
  });
});

describe("montarCheckout", () => {
  it("uses database prices, never the client's", () => {
    const m = montarCheckout({ lines: [{ id: "a", quantity: 2 }] }, [p({ sale_price: 19.99 })], regra);
    expect(m.itens[0].preco).toBe(19.99);
    expect(m).toMatchObject({ subtotal: 39.98, frete: 5.99, total: 45.97, diasProducao: 4 });
  });

  it("gives free shipping over the threshold", () => {
    const m = montarCheckout({ lines: [{ id: "a", quantity: 3 }] }, [p({})], regra);
    expect(m.frete).toBe(0);
  });

  it("drops unknown, unpriced and sold-out items and caps to stock", () => {
    const m = montarCheckout(
      {
        lines: [
          { id: "zzz", quantity: 1 },
          { id: "b", quantity: 1 },
          { id: "c", quantity: 1 },
          { id: "d", quantity: 5 },
        ],
      },
      [p({ id: "b", price: null }), p({ id: "c", made_to_order: false, stock: 0 }), p({ id: "d", made_to_order: false, stock: 2 })],
      regra,
    );
    expect(m.itens.map((i) => [i.produto.id, i.quantidade])).toEqual([["d", 2]]);
    expect(m.problemas).toHaveLength(4);
  });

  it("validates options and merges identical lines", () => {
    expect(opcoesConferidas(p({}), { Color: "Pink", Hack: "x" })).toEqual({ Color: "Black" });
    const m = montarCheckout(
      {
        lines: [
          { id: "a", quantity: 1, options: { Color: "Gold" } },
          { id: "a", quantity: 1, options: { Color: "Gold" } },
          { id: "a", quantity: 1, options: { Color: "Black" } },
        ],
      },
      [p({})],
      regra,
    );
    expect(m.itens.map((i) => [i.opcoes.Color, i.quantidade])).toEqual([
      ["Gold", 2],
      ["Black", 1],
    ]);
  });
});

describe("helpers", () => {
  it("converts to cents", () => {
    expect(centavos(19.99)).toBe(1999);
    expect(centavos(0.1 + 0.2)).toBe(30);
  });

  it("chunks metadata and joins it back", () => {
    const texto = "x".repeat(1234);
    const meta = metadadosEmPartes("cart", texto);
    expect(Object.keys(meta)).toEqual(["cart_0", "cart_1", "cart_2"]);
    expect(Object.values(meta).every((v) => v.length <= 500)).toBe(true);
    expect(juntarMetadados("cart", meta)).toBe(texto);
  });

  it("formats the visitor location", () => {
    expect(localDoVisitante("San%20Jos%C3%A9", "CA", "US")).toBe("San José, CA");
    expect(localDoVisitante(null, null, null)).toBe("unknown");
    expect(localDoVisitante("Toronto", "ON", "CA")).toBe("Toronto, ON, CA");
  });
});
