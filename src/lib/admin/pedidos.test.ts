import { describe, expect, it } from "vitest";
import type { Canal } from "@/lib/schema";
import { adivinharTransportadora, calcularTotais, enderecoTexto, enderecoVazio, linkRastreio, PROXIMO, taxaEstimada } from "./pedidos";

const canais: Canal[] = [
  { id: "venda-direta", nome: "Direto", faixas: [{ ate: null, pct: 0, fixo: 0 }] },
  { id: "etsy", nome: "Etsy", faixas: [{ ate: null, pct: 0.095, fixo: 0.45 }] },
  {
    id: "ebay",
    nome: "eBay",
    faixas: [
      { ate: 10, pct: 0.136, fixo: 0.3 },
      { ate: null, pct: 0.136, fixo: 0.4 },
    ],
  },
] as Canal[];

describe("calcularTotais", () => {
  it("sums items, shipping and tax minus discount", () => {
    expect(calcularTotais([{ quantity: 2, unit_price: 12.99 }, { quantity: 1, unit_price: 5 }], { shipping: 4.5, tax: 2.1, discount: 3 })).toEqual({
      subtotal: 30.98,
      total: 34.58,
      unidades: 3,
    });
  });
  it("never goes negative", () => {
    expect(calcularTotais([], { discount: 10 }).total).toBe(0);
    expect(calcularTotais([{ quantity: -1, unit_price: 10 }], {}).subtotal).toBe(0);
  });
});

describe("workflow", () => {
  it("goes new → printing → ready → shipped → delivered", () => {
    expect(PROXIMO.novo?.status).toBe("imprimindo");
    expect(PROXIMO.imprimindo?.status).toBe("pronto");
    expect(PROXIMO.pronto?.status).toBe("enviado");
    expect(PROXIMO.enviado?.status).toBe("entregue");
    expect(PROXIMO.entregue).toBeUndefined();
  });
});

describe("tracking", () => {
  it("guesses the carrier", () => {
    expect(adivinharTransportadora("1Z999AA10123456784")).toBe("UPS");
    expect(adivinharTransportadora("9400 1000 0000 0000 0000 00")).toBe("USPS");
    expect(adivinharTransportadora("123456789012")).toBe("FedEx");
    expect(adivinharTransportadora("abc")).toBeNull();
  });
  it("builds the tracking link", () => {
    expect(linkRastreio("USPS", "9400100000000000000000")).toContain("tools.usps.com");
    expect(linkRastreio(null, "1Z999AA10123456784")).toContain("ups.com");
    expect(linkRastreio("Outra", "XYZ")).toBeNull();
    expect(linkRastreio("UPS", "")).toBeNull();
  });
});

describe("taxaEstimada", () => {
  it("uses the channel fee table", () => {
    expect(taxaEstimada("Etsy", 20, canais)).toBe(2.35);
    expect(taxaEstimada("eBay", 8, canais)).toBe(1.39);
    expect(taxaEstimada("eBay", 20, canais)).toBe(3.12);
    expect(taxaEstimada("Manual", 20, canais)).toBe(0);
    expect(taxaEstimada("Walmart", 20, canais)).toBeNull();
  });
});

describe("endereço", () => {
  it("formats in label order", () => {
    expect(enderecoTexto({ line1: "1 Main St", line2: "Apt 2", city: "Miami", state: "FL", zip: "33101", country: "US" })).toBe("1 Main St, Apt 2\nMiami, FL 33101");
    expect(enderecoTexto({ line1: "5 Rue", city: "Paris", country: "FR" })).toBe("5 Rue\nParis\nFR");
    expect(enderecoVazio({ country: "US" })).toBe(true);
    expect(enderecoVazio(null)).toBe(true);
  });
});
