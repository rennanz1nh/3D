import { describe, expect, it } from "vitest";
import { arredondar, calcularCusto, faixaDoPreco, precoSugerido, simularVenda } from "./calculo";
import type { Canal } from "./schema";

const params = {
  impressora: { nome: "P1S", valor: 6000, vidaUtilHoras: 6000, manutencaoPorHora: 0, consumoMedioW: 100 },
  energia: { tarifaKwh: 1 },
  maoDeObra: { valorHora: 30 },
  falhaPct: 0.1,
};

const shopee: Canal = {
  id: "shopee",
  nome: "Shopee",
  faixas: [
    { ate: 79.99, pct: 0.2, fixo: 4.5 },
    { ate: 99.99, pct: 0.14, fixo: 16 },
    { ate: null, pct: 0.14, fixo: 20 },
  ],
};
const pix: Canal = { id: "pix", nome: "Pix", faixas: [{ ate: null, pct: 0, fixo: 0 }] };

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
  it("escolhe a faixa certa da Shopee", () => {
    expect(faixaDoPreco(shopee, 50).fixo).toBe(4.5);
    expect(faixaDoPreco(shopee, 85).fixo).toBe(16);
    expect(faixaDoPreco(shopee, 300).fixo).toBe(20);
  });

  it("simula o lucro de uma venda", () => {
    const v = simularVenda(50, 20, shopee, 0);
    expect(v.taxa).toBeCloseTo(14.5);
    expect(v.lucro).toBeCloseTo(15.5);
  });

  it("sugere o menor preço que dá a margem pedida, já arredondado em ,90", () => {
    const p = precoSugerido(20, pix, 0.4, 0)!;
    expect(p).toBe(33.9); // 20 / 0,6 = 33,33
    expect(simularVenda(p, 20, pix, 0).margem).toBeGreaterThanOrEqual(0.4);
  });

  it("respeita a faixa da Shopee e garante a margem", () => {
    for (const custo of [5, 15, 30, 45]) {
      const p = precoSugerido(custo, shopee, 0.3, 0)!;
      expect(simularVenda(p, custo, shopee, 0).margem).toBeGreaterThanOrEqual(0.3 - 1e-9);
    }
  });

  it("arredonda para o próximo ,90", () => {
    expect(arredondar(23.41)).toBe(23.9);
    expect(arredondar(23.95)).toBe(24.9);
    expect(arredondar(23.9)).toBe(23.9);
  });
});
