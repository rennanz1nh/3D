import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ProdutoCard, Vazio } from "@/components/catalogo/bits";
import { carregarFilamentos, getCanais, getConfig, carregarProdutos } from "@/lib/catalogo";
import { custoDoProduto, precoSugerido } from "@/lib/calculo";
import { STATUS, STATUS_LABEL } from "@/lib/schema";

export const metadata: Metadata = { title: "Produtos" };

export default async function Produtos() {
  const config = getConfig();
  const produtos = await carregarProdutos();
  const filamentos = await carregarFilamentos();
  const direta = getCanais().find((c) => c.id === "venda-direta") ?? getCanais()[0];
  const grupos = STATUS.map((s) => ({ s, itens: produtos.filter((p) => p.status === s) })).filter((g) => g.itens.length);

  return (
    <div>
      <PageHeader
        eyebrow="Catálogo"
        title="Produtos"
        description={
          <>
            Cada produto é uma pasta em <code className="v2-mono text-[12px]">catalogo/produtos/</code> com o <code className="v2-mono text-[12px]">produto.json</code>, os arquivos de
            impressão e as fotos. O preço sugerido usa a margem alvo de {Math.round(config.margemAlvoPct * 100)}%.
          </>
        }
      />
      {!produtos.length && <Vazio titulo="Nenhum produto ainda">Crie uma pasta em catalogo/produtos seguindo o modelo do README.</Vazio>}
      <div className="flex flex-col gap-8">
        {grupos.map((g) => (
          <section key={g.s}>
            <h2 className="v2-mono mb-3 text-[11px] uppercase tracking-[0.18em] text-muted">
              {STATUS_LABEL[g.s]} · {g.itens.length}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {g.itens.map((p) => {
                const custo = custoDoProduto(p, filamentos, config).total;
                return <ProdutoCard key={p.slug} produto={p} filamentos={filamentos} custo={custo} preco={precoSugerido(custo, direta, config.margemAlvoPct, config.impostoPct)} />;
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
