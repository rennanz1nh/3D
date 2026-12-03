import { describe, expect, it } from "vitest";
import { getCanais, getConfig } from "@/lib/catalogo";
import { sugerirPreco } from "./preco";

describe("preço sugerido", () => {
  const config = getConfig();
  const canal = getCanais().find((c) => c.id === "etsy")!;
  it("calcula custo e preço terminando em .99", () => {
    const r = sugerirPreco({ filamentoG: 50, tempoMin: 120 }, { config, canal, precoKg: 20 })!;
    expect(r.custo).toBeGreaterThan(1);
    expect(r.preco).toBeGreaterThan(r.custo);
    expect(Math.round((r.preco! % 1) * 100)).toBe(99);
  });
  it("sem dados não sugere", () => {
    expect(sugerirPreco({ filamentoG: null, tempoMin: 60 }, { config, canal, precoKg: 20 })).toBeNull();
  });
});
