import { describe, expect, it } from "vitest";
import { arredondar, calcularCusto, faixaDoPreco, precoSugerido, simularVenda } from "./calculo";
import type { Canal } from "./schema";

const params = {
  impressora: { nome: "P1S", valor: 6000, vidaUtilHoras: 6000, manutencaoPorHora: 0, consumoMedioW: 100 },
  energia: { tarifaKwh: 1 },
  maoDeObra: { valorHora: 30 },
  falhaPct: 0.1,
};

// Tiered channel shaped like eBay (per-order fee changes at $10) plus a made-up third tier.
const tiers: Canal = {
  id: "tiers",
  nome: "Faixas",
  faixas: [
    { ate: 10, pct: 0.136, fixo: 0.3 },
    { ate: 50, pct: 0.136, fixo: 0.4 },
    { ate: null, pct: 0.1, fixo: 2 },
  ],
};
const direto: Canal = { id: "direto", nome: "Direto", faixas: [{ ate: null, pct: 0, fixo: 0 }] };
const handmade: Canal = { id: "amazon-handmade", nome: "Amazon Handmade", faixas: [{ ate: 6.67, pct: 0, fixo: 1 }, { ate: null, pct: 0.15, fixo: 0 }] };

describe("calcularCusto", () => {
  it("soma filamento, energia, máquina, falha e mão de obra por unidade", () => {
    const c = calcularCusto(
      { filamentos: [{ gramas: 100, precoKg: 100 }], purgaG: 0, tempoMin: 120, unidadesPorMesa: 2, maoDeObraMin: 6, embalagem: 1, extras: 0.5 },
      params
    );
    expect(c.filamento).toBeCloseTo(5); // R$ 10 de filamento / 2 unidades
    expect(c.energia).toBeCloseTo(0.1); // 2h × 0,1 kW × R$ 1 / 2
    expect(c.maquina).toBeCloseTo(1); // 2h × R$ 1/h / 2
    expect(c.falha).toBeCloseTo(0.61); // 10% de (5 + 0,1 + 1)
    expect(c.maoDeObra).toBeCloseTo(3); // 6 min a R$ 30/h
    expect(c.total).toBeCloseTo(5 + 0.1 + 1 + 0.61 + 3 + 1 + 0.5);
    expect(c.gramasPorUnidade).toBe(50);
  });

  it("cobra a purga pelo preço médio dos filamentos", () => {
    const c = calcularCusto(
      { filamentos: [{ gramas: 10, precoKg: 100 }, { gramas: 10, precoKg: 200 }], purgaG: 10, tempoMin: 0, unidadesPorMesa: 1, maoDeObraMin: 0, embalagem: 0, extras: 0 },
      params
    );
    expect(c.purga).toBeCloseTo(1.5);
  });

  it("não quebra com campos vazios", () => {
    const c = calcularCusto({ filamentos: [], purgaG: NaN, tempoMin: -5, unidadesPorMesa: 0, maoDeObraMin: 0, embalagem: 0, extras: 0 }, params);
    expect(c.total).toBe(0);
  });
});

describe("taxas e preços", () => {
  it("escolhe a faixa certa pelo preço", () => {
    expect(faixaDoPreco(tiers, 8).fixo).toBe(0.3);
    expect(faixaDoPreco(tiers, 10).fixo).toBe(0.3);
    expect(faixaDoPreco(tiers, 25).fixo).toBe(0.4);
    expect(faixaDoPreco(tiers, 300).fixo).toBe(2);
  });

  it("simula o lucro de uma venda", () => {
    const v = simularVenda(20, 5, tiers, 0);
    expect(v.taxa).toBeCloseTo(20 * 0.136 + 0.4);
    expect(v.lucro).toBeCloseTo(20 - 3.12 - 5);
  });

  it("aplica a taxa mínima da Amazon Handmade", () => {
    expect(simularVenda(5, 1, handmade, 0).taxa).toBe(1);
    expect(simularVenda(20, 1, handmade, 0).taxa).toBeCloseTo(3);
  });

  it("sugere o menor preço que dá a margem pedida, já arredondado em .99", () => {
    const p = precoSugerido(20, direto, 0.4, 0)!;
    expect(p).toBe(33.99); // 20 / 0.6 = 33.33
    expect(simularVenda(p, 20, direto, 0).margem).toBeGreaterThanOrEqual(0.4);
  });

  it("respeita as faixas e garante a margem", () => {
    for (const custo of [0.5, 2, 5, 15, 30]) {
      for (const canal of [tiers, handmade]) {
        const p = precoSugerido(custo, canal, 0.3, 0)!;
        expect(simularVenda(p, custo, canal, 0).margem, `${canal.id} custo ${custo}`).toBeGreaterThanOrEqual(0.3 - 1e-9);
      }
    }
  });

  it("arredonda para o próximo .99", () => {
    expect(arredondar(23.41)).toBe(23.99);
    expect(arredondar(23.995)).toBe(24.99);
    expect(arredondar(23.99)).toBe(23.99);
  });
});
