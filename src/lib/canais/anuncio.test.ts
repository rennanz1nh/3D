import { describe, expect, it } from "vitest";
import { cortar, pacoteAnuncio, precoCanal, type ProdutoAnuncio } from "./anuncio";

const produto: ProdutoAnuncio = {
  id: "p1", slug: "vaso-geo", name: "Geometric Low Poly Planter for Succulents and Small Cacti", subtitle: "Modern Desk Decor with Drainage Tray",
  description: "A faceted planter.", highlights: ["Drainage hole", "Matte finish"], price: 24.99, sale_price: null, sku: "P3D-VASO",
  tags: ["planter", "Succulent Pot", "a very long tag that exceeds twenty", "planter"], material: "PLA", colors: ["White", "Black"],
  width_mm: 100, depth_mm: 100, height_mm: 90, weight_g: 120, images: ["https://x/1.jpg"], made_to_order: true, production_days: 3,
  channel_ids: { etsy: "123" }, status: "active",
};

describe("cortar", () => {
  it("respeita o limite cortando na palavra", () => {
    const t = cortar("one two three four five", 12);
    expect(t.length).toBeLessThanOrEqual(12);
    expect(t).toBe("one two");
  });
});

describe("precoCanal", () => {
  it("termina em .99", () => {
    expect(precoCanal(24.99)).toBe(24.99);
    expect(precoCanal(24.99, 10)).toBe(27.99); // 27.489 → 27.99
    expect(precoCanal(20, 0)).toBe(20.99);
    expect(precoCanal(0)).toBe(0);
  });
});

describe("pacoteAnuncio", () => {
  it("eBay: título até 80", () => {
    const p = pacoteAnuncio("ebay", produto);
    expect(p.titulo.length).toBeLessThanOrEqual(80);
    expect(p.tituloCortado).toBe(true);
    expect(p.anuncioId).toBeNull();
  });
  it("Etsy: tags únicas, minúsculas e até 20 letras", () => {
    const p = pacoteAnuncio("etsy", produto);
    expect(p.tags).toEqual(["planter", "succulent pot"]);
    expect(p.anuncioId).toBe("123");
    expect(p.descricao).toContain("Size: 3.9 × 3.9 × 3.5 in (100 × 100 × 90 mm)");
  });
  it("Amazon: até 5 bullets", () => {
    const p = pacoteAnuncio("amazon", produto);
    expect(p.bullets.length).toBeLessThanOrEqual(5);
    expect(p.bullets[0]).toBe("Drainage hole");
    expect(p.sku).toBe("P3D-VASO");
  });
});
