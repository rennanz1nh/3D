import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ProdutoCard, Vazio } from "@/components/catalogo/bits";
import { ApagarProduto } from "@/components/produtos/ApagarProduto";
import { BarraCriarProduto } from "@/components/produtos/CriarProduto";
import { carregarFilamentos, getCanais, getConfig, carregarProdutos } from "@/lib/catalogo";
import { custoDoProduto, precoSugerido } from "@/lib/calculo";
import { STATUS, STATUS_LABEL } from "@/lib/schema";

// The AI (create product / editor bar) runs in Server Actions on this page; Claude can take a minute.
export const maxDuration = 300;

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
            Produtos do repositório (<code className="v2-mono text-[12px]">catalogo/produtos/</code>) e os criados aqui com a IA. Arquivos e fotos ficam no Supabase. O preço sugerido usa a
            margem alvo de {Math.round(config.margemAlvoPct * 100)}%.
          </>
        }
      />
      <BarraCriarProduto filamentos={filamentos.map((f) => ({ id: f.id, nome: `${f.linha ?? f.material} ${f.cor}`, hex: f.hex }))} />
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
                return (
                  <div key={p.slug} className="group/card relative">
                    <ProdutoCard produto={p} filamentos={filamentos} custo={custo} preco={precoSugerido(custo, direta, config.margemAlvoPct, config.impostoPct)} />
                    <div className="absolute right-2 top-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/card:opacity-100 sm:focus-within:opacity-100">
                      <ApagarProduto
                        compacto
                        slug={p.slug}
                        nome={p.nome}
                        doRepositorio={!p.doBanco}
                        caminhos={[...p.arquivosDisco.map((a) => a.caminho), ...p.fotos.map((f) => `fotos/${decodeURIComponent(f.split("/").pop() ?? "")}`)]}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
