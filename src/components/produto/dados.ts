import "server-only";
import { carregarFilamentos, carregarProduto, getCanais, getConfig, getPerfis } from "@/lib/catalogo";
import { custoDoProduto, precoSugerido, simularVenda } from "@/lib/calculo";
import { formatPct } from "@/lib/utils";

/** Everything a product page layout needs, computed once on the server. */
export async function montarDados(slug: string) {
  const produto = await carregarProduto(slug);
  if (!produto) return null;
  const config = getConfig();
  const canais = getCanais();
  const filamentos = await carregarFilamentos();
  const perfil = getPerfis().find((p) => p.id === produto.impressao.perfil)!;
  const byId = new Map(filamentos.map((f) => [f.id, f]));
  const custo = custoDoProduto(produto, filamentos, config);
  const imp = produto.impressao;
  const totalG = imp.ams.reduce((s, a) => s + a.gramas, 0);
  const ajustes = { ...(perfil.ajustes ?? {}), ...(imp.ajustes ?? {}) };

  const linhasCusto = [
    { label: "Filamento", v: custo.filamento },
    { label: "Purga (troca de cor)", v: custo.purga },
    { label: "Energia", v: custo.energia },
    { label: "Desgaste da máquina", v: custo.maquina },
    { label: `Margem de falha (${formatPct(config.falhaPct, 0)})`, v: custo.falha },
    { label: `Mão de obra (${produto.venda.maoDeObraMin} min)`, v: custo.maoDeObra },
    { label: "Embalagem", v: custo.embalagem },
    ...(custo.extras ? [{ label: produto.venda.extras.map((e) => e.item).join(", "), v: custo.extras }] : []),
  ];

  const precos = canais.map((canal) => {
    const sugerido = precoSugerido(custo.total, canal, config.margemAlvoPct, config.impostoPct);
    const praticado = produto.venda.precos[canal.id] ?? null;
    return {
      canal,
      sugerido,
      venda: sugerido ? simularVenda(sugerido, custo.total, canal, config.impostoPct) : null,
      praticado,
      vendaPraticada: praticado ? simularVenda(praticado, custo.total, canal, config.impostoPct) : null,
    };
  });

  // A slot whose filament is missing (deleted/renamed in the database) still renders, in grey.
  const ams = imp.ams.map((a) => ({
    ...a,
    filamentoInfo:
      byId.get(a.filamento) ??
      ({ id: a.filamento, marca: "?", material: "PLA", cor: a.filamento, hex: "#9CA3AF", precoKg: 0, pesoRoloG: 1000, amsCompativel: true } as (typeof filamentos)[number]),
  }));
  const ok = produto.impressoes.filter((i) => i.resultado === "ok").length;

  return { produto, config, perfil, custo, imp, ams, totalG, ajustes, linhasCusto, precos, ok, filamentos };
}

export type DadosProduto = NonNullable<Awaited<ReturnType<typeof montarDados>>>;
