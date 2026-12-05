import { describe, expect, it } from "vitest";
import { planosDaEsteira } from "@/lib/create/esteira";
import { briefDoRascunho } from "./produto-artes";
import { rascunhoVazio, type RascunhoProduto } from "./produto";

const rascunho = (p: Partial<RascunhoProduto> = {}): RascunhoProduto => ({
  ...rascunhoVazio(),
  name: "Articulated Crystal Dragon",
  subtitle: "Print-in-place fidget figure",
  highlights: "Prints in one piece\n  Made to order in Florida  \n",
  colors: ["Black", "Silk Gold"],
  material: "PLA Silk",
  finish: "Silk",
  size_label: "Medium",
  width_mm: "120",
  height_mm: "45",
  price: "24.99",
  sale_price: "19.99",
  production_days: "4",
  marketplace_specs: {
    valores: {
      item_type: "Figurine",
      theme: "Dragons",
      style: "Fantasy",
      seals: ["Made in USA", "Made to Order"],
      differentials: ["Printed in the USA", "Custom colors"],
      perfect_for: ["Desk decor"],
      room: ["Home Office"],
      gift_line: "The perfect gift for dragon lovers",
      slogan: "Meet your new desk buddy",
    },
  },
  ...p,
});

describe("briefDoRascunho", () => {
  it("leva o produto e as especificações para o brief das artes", () => {
    const b = briefDoRascunho(rascunho(), { handle: "@prophecystudio" });
    expect(b.nome).toBe("Articulated Crystal Dragon");
    expect(b.tipoPeca).toBe("Figurine");
    expect(b.cores).toEqual(["Black", "Silk Gold"]);
    expect(b.destaques).toEqual(["Prints in one piece", "Made to order in Florida"]);
    expect(b.selos).toEqual(["Made in USA", "Made to Order"]);
    expect(b.ambientes).toEqual(["Home Office"]);
    expect(b.larguraMm).toBe(120);
    expect(b.alturaMm).toBe(45);
    expect(b.diasProducao).toBe(4);
    expect(b.handle).toBe("@prophecystudio");
    expect(b.loja).toBe("Prophecy Studios");
  });

  it("usa o preço promocional só quando é menor", () => {
    expect(briefDoRascunho(rascunho()).precoPromo).toBe(19.99);
    expect(briefDoRascunho(rascunho({ sale_price: "29.99" })).precoPromo).toBeNull();
    expect(briefDoRascunho(rascunho({ sale_price: "" })).precoPromo).toBeNull();
  });

  it("cai no subtítulo quando não há frase principal", () => {
    const b = briefDoRascunho(rascunho({ marketplace_specs: {} }));
    expect(b.slogan).toBe("Print-in-place fidget figure");
    expect(b.material).toBe("PLA Silk");
    expect(b.selos).toEqual([]);
  });

  it("gera as 7 artes a partir do brief de um produto vazio sem quebrar", () => {
    const planos = planosDaEsteira(briefDoRascunho(rascunhoVazio()));
    expect(planos).toHaveLength(7);
    for (const p of planos) expect(p.prompt).toContain("Keep the product exactly as it is");
  });
});
