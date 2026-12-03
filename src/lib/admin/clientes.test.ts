import { describe, expect, it } from "vitest";
import { enderecoCliente, lerInstagram, telefoneDigitos, totaisPorCliente, type PedidoDoCliente } from "./clientes";

describe("totaisPorCliente", () => {
  const clientes = [
    { id: "c1", email: "Ana@Example.com" },
    { id: "c2", email: null },
  ];
  const pedidos: PedidoDoCliente[] = [
    { id: "1", client_id: "c1", customer_email: null, channel: "Etsy", status: "entregue", total: 20, placed_at: "2026-10-01T10:00:00Z", unidades: 2 },
    { id: "2", client_id: null, customer_email: "ana@example.com ", channel: "Site", status: "novo", total: 15, placed_at: "2026-11-01T10:00:00Z", unidades: 1 },
    { id: "3", client_id: "c1", customer_email: null, channel: "eBay", status: "cancelado", total: 99, placed_at: "2026-12-01T10:00:00Z" },
    { id: "4", client_id: null, customer_email: "other@x.com", channel: "Site", status: "novo", total: 5, placed_at: "2026-12-01T10:00:00Z" },
  ];
  it("adds orders by client id and by e-mail, without cancelled ones", () => {
    const t = totaisPorCliente(clientes, pedidos);
    expect(t.get("c1")).toEqual({
      pedidos: 2,
      cancelados: 1,
      unidades: 3,
      total: 35,
      primeira: "2026-10-01T10:00:00Z",
      ultima: "2026-11-01T10:00:00Z",
      origem: "Etsy",
    });
    expect(t.has("c2")).toBe(false);
    expect(t.size).toBe(1);
  });
});

describe("helpers", () => {
  it("address", () => {
    expect(enderecoCliente({ address_line1: "1 Main", address_line2: null, city: "Orlando", state: "FL", zip: "32801", country: "US" })).toBe("1 Main\nOrlando, FL 32801");
  });
  it("instagram", () => {
    expect(lerInstagram("https://www.instagram.com/prophecy.3d/?hl=en")).toBe("@prophecy.3d");
    expect(lerInstagram("@abc")).toBe("@abc");
    expect(lerInstagram(" ")).toBe("");
  });
  it("phone digits", () => {
    expect(telefoneDigitos("(305) 555-0100")).toBe("13055550100");
    expect(telefoneDigitos("+55 11 99999-0000")).toBe("5511999990000");
  });
});
