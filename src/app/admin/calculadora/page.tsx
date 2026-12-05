import type { Metadata } from "next";
import { Suspense } from "react";
import { Abas } from "@/components/shell/Abas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Calculadora, type ProdutoResumo } from "@/components/calculadora/Calculadora";
import { ABAS_CALCULADORA } from "./abas";
import { carregarFilamentos, getCanais, getConfig, carregarProdutos } from "@/lib/catalogo";
import { custoInputDoProduto } from "@/lib/calculo";

export const metadata: Metadata = { title: "Calculadora" };

export default async function CalculadoraPage() {
  const config = getConfig();
  const filamentos = await carregarFilamentos();
  const produtos: ProdutoResumo[] = (await carregarProdutos()).map((p) => ({
    slug: p.slug,
    nome: p.nome,
    foto: p.fotos[0] ?? null,
    categoria: p.categoria,
    ams: p.impressao.ams.map((a) => ({ filamento: a.filamento, gramas: a.gramas })),
    input: custoInputDoProduto(p, filamentos, config),
  }));

  return (
    <div>
      <Abas abas={ABAS_CALCULADORA} />
      <PageHeader
        eyebrow="Preços"
        title="Calculadora de preço"
        description="Custo real por unidade (filamento, purga do AMS, energia, desgaste, falhas, mão de obra) e o preço para ter lucro em cada canal. Os valores ficam salvos neste navegador."
      />
      <Suspense>
        <Calculadora config={config} canais={getCanais()} filamentos={filamentos} produtos={produtos} />
      </Suspense>
    </div>
  );
}
