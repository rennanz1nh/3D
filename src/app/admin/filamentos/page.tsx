import type { Metadata } from "next";
import { Stat } from "@/components/shell/PageHeader";
import { CabecalhoFilamentos, FilamentosProvider, PainelFilamento } from "@/components/filamentos/FormFilamento";
import { VistaFilamentos, type ItemFilamento } from "@/components/filamentos/VistaFilamentos";
import { carregarFilamentos, carregarProdutos } from "@/lib/catalogo";
import { formatNum, formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Filamentos" };

export default async function Filamentos() {
  const filamentos = [...(await carregarFilamentos())].sort((a, b) => a.material.localeCompare(b.material) || a.cor.localeCompare(b.cor, "pt-BR"));
  const produtos = await carregarProdutos();
  const itens: ItemFilamento[] = filamentos.map((f) => ({
    f,
    usos: produtos.filter((p) => p.impressao.ams.some((a) => a.filamento === f.id)).map((p) => ({ slug: p.slug, nome: p.nome })),
  }));
  const estoqueG = filamentos.reduce((s, f) => s + (f.estoqueG ?? 0), 0);
  const valor = filamentos.reduce((s, f) => s + ((f.estoqueG ?? 0) / 1000) * f.precoKg, 0);
  const acabando = filamentos.filter((f) => f.estoqueG != null && f.estoqueG / f.pesoRoloG < 0.2);

  return (
    <FilamentosProvider>
      <CabecalhoFilamentos
        eyebrow="Impressão"
        titulo="Filamentos"
        descricao="Os rolos que temos, com cor, preço e quanto sobrou. O preço por kg entra no custo de todos os produtos."
      />
      <PainelFilamento idsExistentes={filamentos.map((f) => f.id)} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Rolos" value={filamentos.length} hint={(() => {
            const n = new Set(filamentos.map((f) => f.material)).size;
            return `${n} ${n === 1 ? "material" : "materiais"}`;
          })()} />
        <Stat label="Em estoque" value={`${formatNum(estoqueG / 1000)} kg`} hint="somando todos os rolos" />
        <Stat label="Valor em estoque" value={formatUSD(valor)} hint="pelo preço por kg" />
        <Stat label="Acabando" value={acabando.length} hint={acabando.length ? acabando.map((f) => `${f.material} ${f.cor}`).join(", ") : "nenhum rolo abaixo de 20%"} />
      </div>

      <VistaFilamentos itens={itens} />
    </FilamentosProvider>
  );
}
