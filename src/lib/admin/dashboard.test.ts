import { describe, expect, it } from "vitest";
import { estoqueBaixo, filaDeImpressao, paraImprimir, porCanal, porDiaDaSemana, recentes, resumir, serie, topProdutos, variacao, type PedidoDash, type ProdutoDash } from "./dashboard";
import { filtrarPeriodo } from "./dashboard";

let seq = 1000;
function pedido(p: Partial<PedidoDash>): PedidoDash {
  seq++;
  return {
    id: `o${seq}`,
    order_number: seq,
    channel: "Etsy",
    status: "entregue",
    payment_status: "pago",
    total: 0,
    tax: 0,
    fees: 0,
    shipping: 0,
    discount: 0,
    placed_at: "2026-12-01T15:00:00Z",
    customer_name: null,
    client_id: null,
    itens: [],
    ...p,
  };
}

const pedidos = [
  pedido({ channel: "Etsy", total: 30, fees: 3, tax: 2, placed_at: "2026-12-01T15:00:00Z", itens: [{ product_id: "p1", name: "Dragon", quantity: 2, unit_price: 14 }] }),
  pedido({ channel: "Site", total: 20, status: "novo", placed_at: "2026-12-03T15:00:00Z", itens: [{ product_id: "p2", name: "Vase", quantity: 1, unit_price: 20 }] }),
  pedido({ channel: "Etsy", total: 50, status: "cancelado", placed_at: "2026-12-02T15:00:00Z", itens: [{ product_id: "p1", name: "Dragon", quantity: 5, unit_price: 10 }] }),
  pedido({ channel: "eBay", total: 10, status: "imprimindo", placed_at: "2026-11-02T15:00:00Z", itens: [{ product_id: null, name: "Custom sign", quantity: 1, unit_price: 10 }] }),
];
const custos = new Map<string, number | null>([
  ["p1", 4],
  ["p2", null],
]);

describe("resumir", () => {
  it("is all zeros with no orders", () => {
    const r = resumir([], custos);
    expect(r).toMatchObject({ receita: 0, pedidos: 0, unidades: 0, ticket: 0, lucro: 0, margem: 0 });
  });
  it("skips cancelled orders and computes profit", () => {
    const r = resumir(pedidos, custos);
    expect(r.pedidos).toBe(3);
    expect(r.cancelados).toBe(1);
    expect(r.receita).toBe(60);
    expect(r.unidades).toBe(4);
    expect(r.custo).toBe(8);
    expect(r.semCusto).toBe(2);
    expect(r.lucro).toBe(60 - 2 - 3 - 8);
    expect(r.ticket).toBe(20);
  });
  it("variation", () => {
    expect(variacao(15, 10)).toBe(0.5);
    expect(variacao(5, 0)).toBeNull();
  });
});

describe("breakdowns", () => {
  it("by channel, sorted by revenue", () => {
    expect(porCanal(pedidos)).toEqual([
      { canal: "Etsy", receita: 30, pedidos: 1 },
      { canal: "Site", receita: 20, pedidos: 1 },
      { canal: "eBay", receita: 10, pedidos: 1 },
    ]);
  });
  it("top products", () => {
    const t = topProdutos(pedidos);
    expect(t[0]).toMatchObject({ nome: "Dragon", unidades: 2, receita: 28 });
    expect(t.map((x) => x.nome)).toEqual(["Dragon", "Vase", "Custom sign"]);
  });
  it("by weekday", () => {
    const w = porDiaDaSemana(pedidos);
    expect(w.reduce((s, x) => s + x.pedidos, 0)).toBe(3);
    // 2026-12-01 is a Tuesday
    expect(w[2].receita).toBe(30);
  });
  it("filters by period in New York days", () => {
    expect(filtrarPeriodo(pedidos, { de: "2026-12-01", ate: "2026-12-03" }).length).toBe(3);
  });
});

describe("serie", () => {
  it("fills every day with zeros", () => {
    const { pontos, porMes } = serie(pedidos, { de: "2026-11-27", ate: "2026-12-03" }, "2026-12-03");
    expect(porMes).toBe(false);
    expect(pontos).toHaveLength(7);
    expect(pontos.find((p) => p.chave === "2026-12-01")?.receita).toBe(30);
    // the cancelled order of 12/02 doesn't count
    expect(pontos.find((p) => p.chave === "2026-12-02")?.receita).toBe(0);
    expect(pontos.at(-1)?.rotulo).toBe("12/03");
  });
  it("groups by month for long ranges", () => {
    const { pontos, porMes } = serie(pedidos, { de: "2026-01-01", ate: "2026-12-03" }, "2026-12-03");
    expect(porMes).toBe(true);
    expect(pontos).toHaveLength(12);
    expect(pontos.find((p) => p.chave === "2026-11")?.receita).toBe(10);
  });
  it("works with no orders", () => {
    const { pontos } = serie([], { de: null, ate: null }, "2026-12-03");
    expect(pontos).toHaveLength(30);
    expect(pontos.every((p) => p.receita === 0)).toBe(true);
  });
});

describe("operation", () => {
  it("orders to print, oldest first", () => {
    expect(paraImprimir(pedidos).map((p) => p.status)).toEqual(["imprimindo", "novo"]);
    expect(filaDeImpressao(pedidos).map((l) => l.nome)).toEqual(["Custom sign", "Vase"]);
  });
  it("recent orders", () => {
    expect(recentes(pedidos, 2).map((p) => p.placed_at)).toEqual(["2026-12-03T15:00:00Z", "2026-12-02T15:00:00Z"]);
  });
  it("low stock ignores made-to-order and archived products", () => {
    const base = { name: "x", cost: 1, images: [], store_visible: true, status: "active" as const };
    const produtos: ProdutoDash[] = [
      { ...base, id: "a", stock: 0, made_to_order: false },
      { ...base, id: "b", stock: 0, made_to_order: true },
      { ...base, id: "c", stock: 10, made_to_order: false },
      { ...base, id: "d", stock: 1, made_to_order: false, status: "archived" },
      { ...base, id: "e", stock: 2, made_to_order: false },
    ];
    expect(estoqueBaixo(produtos).map((p) => p.id)).toEqual(["a", "e"]);
  });
});
