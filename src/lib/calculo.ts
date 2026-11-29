import type { Canal, Config, Faixa, Filamento, Produto } from "./schema";

/* Pure pricing math shared by the calculator page and the product pages.
   Inputs are for the WHOLE PLATE (what Bambu Studio reports); costs come out per unit. */

export type LinhaFilamento = { nome?: string; gramas: number; precoKg: number };

export type CustoInput = {
  filamentos: LinhaFilamento[];
  /** Flush + prime tower waste of the whole plate, charged at the average filament price. */
  purgaG: number;
  tempoMin: number;
  unidadesPorMesa: number;
  maoDeObraMin: number;
  embalagem: number;
  extras: number;
};

export type CustoParams = Pick<Config, "impressora" | "energia" | "maoDeObra" | "falhaPct">;

export type CustoResultado = {
  filamento: number;
  purga: number;
  energia: number;
  maquina: number;
  /** Filament + energy + machine, per unit, before the failure allowance. */
  impressao: number;
  falha: number;
  maoDeObra: number;
  embalagem: number;
  extras: number;
  total: number;
  gramasPorUnidade: number;
  minutosPorUnidade: number;
};

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function calcularCusto(input: CustoInput, p: CustoParams): CustoResultado {
  const un = Math.max(1, Math.floor(n(input.unidadesPorMesa)) || 1);
  const totalG = input.filamentos.reduce((s, f) => s + n(f.gramas), 0);
  const custoFil = input.filamentos.reduce((s, f) => s + (n(f.gramas) * n(f.precoKg)) / 1000, 0);
  const precoMedioKg = totalG > 0 ? (custoFil / totalG) * 1000 : input.filamentos[0]?.precoKg ?? 0;
  const custoPurga = (n(input.purgaG) * n(precoMedioKg)) / 1000;
  const horas = n(input.tempoMin) / 60;
  const energia = horas * (n(p.impressora.consumoMedioW) / 1000) * n(p.energia.tarifaKwh);
  const porHoraMaquina = n(p.impressora.valor) / Math.max(1, n(p.impressora.vidaUtilHoras)) + n(p.impressora.manutencaoPorHora);
  const maquina = horas * porHoraMaquina;

  const filamento = custoFil / un;
  const purga = custoPurga / un;
  const energiaUn = energia / un;
  const maquinaUn = maquina / un;
  const impressao = filamento + purga + energiaUn + maquinaUn;
  const falha = impressao * n(p.falhaPct);
  const maoDeObra = (n(input.maoDeObraMin) / 60) * n(p.maoDeObra.valorHora);
  const embalagem = n(input.embalagem);
  const extras = n(input.extras);

  return {
    filamento,
    purga,
    energia: energiaUn,
    maquina: maquinaUn,
    impressao,
    falha,
    maoDeObra,
    embalagem,
    extras,
    total: impressao + falha + maoDeObra + embalagem + extras,
    gramasPorUnidade: (totalG + n(input.purgaG)) / un,
    minutosPorUnidade: n(input.tempoMin) / un,
  };
}

/** The fee tier that applies to a sale at `preco` (tiers sorted by their upper limit). */
export function faixaDoPreco(canal: Canal, preco: number): Faixa {
  const faixas = [...canal.faixas].sort((a, b) => (a.ate ?? Infinity) - (b.ate ?? Infinity));
  return faixas.find((f) => f.ate === null || preco <= f.ate) ?? faixas[faixas.length - 1];
}

export type Venda = {
  preco: number;
  taxaPct: number;
  taxaFixa: number;
  taxa: number;
  imposto: number;
  custo: number;
  lucro: number;
  margem: number;
};

export function simularVenda(preco: number, custo: number, canal: Canal, impostoPct: number): Venda {
  const f = faixaDoPreco(canal, preco);
  const taxa = preco * f.pct + f.fixo;
  const imposto = preco * n(impostoPct);
  const lucro = preco - taxa - imposto - custo;
  return { preco, taxaPct: f.pct, taxaFixa: f.fixo, taxa, imposto, custo, lucro, margem: preco > 0 ? lucro / preco : 0 };
}

/** Lowest price whose profit is `margem` of the price, honouring each fee tier's range. */
export function precoSugerido(custo: number, canal: Canal, margem: number, impostoPct: number): number | null {
  const faixas = [...canal.faixas].sort((a, b) => (a.ate ?? Infinity) - (b.ate ?? Infinity));
  let piso = 0;
  for (const f of faixas) {
    const div = 1 - f.pct - n(impostoPct) - margem;
    if (div > 0) {
      const p = (custo + f.fixo) / div;
      const teto = f.ate ?? Infinity;
      if (p <= teto) return arredondar(Math.max(p, piso));
    }
    piso = (f.ate ?? Infinity) + 0.01;
  }
  return null;
}

/** Rounds up to the next "x.99" price, the usual US price point ($23.41 → $23.99). */
export function arredondar(p: number): number {
  if (!Number.isFinite(p) || p <= 0) return 0;
  const base = Math.floor(p);
  const alvo = base + 0.99;
  return Math.round((p <= alvo ? alvo : alvo + 1) * 100) / 100;
}

// ── Helpers for catalog products ───────────────────────────────────────────────

export function custoInputDoProduto(produto: Produto, filamentos: Filamento[], config: Config): CustoInput {
  const byId = new Map(filamentos.map((f) => [f.id, f]));
  return {
    filamentos: produto.impressao.ams.map((a) => ({
      nome: byId.get(a.filamento)?.cor ?? a.filamento,
      gramas: a.gramas,
      precoKg: byId.get(a.filamento)?.precoKg ?? 0,
    })),
    purgaG: produto.impressao.purgaG,
    tempoMin: produto.impressao.tempoMin,
    unidadesPorMesa: produto.impressao.unidadesPorMesa,
    maoDeObraMin: produto.venda.maoDeObraMin,
    embalagem: produto.venda.embalagem ?? config.embalagemPadrao,
    extras: produto.venda.extras.reduce((s, e) => s + e.valor, 0),
  };
}

export function custoDoProduto(produto: Produto, filamentos: Filamento[], config: Config) {
  return calcularCusto(custoInputDoProduto(produto, filamentos, config), config);
}
