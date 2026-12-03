import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { NavegadorProdutos } from "@/components/loja/NavegadorProdutos";
import { VazioLoja } from "@/components/loja/VazioLoja";
import { listarProdutos, notasPorProduto } from "@/lib/loja/consultas";
import { categoriasDe, ofertas } from "@/lib/loja/vitrine";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Sale",
  description: "3D printed figures, decor and gifts on sale — limited time, printed to order in Florida.",
  alternates: { canonical: "/sale" },
};

export default async function PromocaoPagina() {
  const [produtos, notas] = await Promise.all([listarProdutos(), notasPorProduto()]);
  const lista = ofertas(produtos);
  return (
    <>
      <CabecalhoPagina amarelo titulo="Sale" sobretitulo="Limited time · while the filament lasts" texto="Real markdowns on finished designs. Same made-to-order quality, smaller price." trilha={[{ nome: "Sale" }]} />
      <div className="mx-auto max-w-[1600px] px-4 py-8 md:py-12 lg:px-8">
        {lista.length === 0 ? (
          <VazioLoja titulo="No deals right now" texto="Join the drop list and we'll tell you the moment a sale starts — subscribers hear first." origem="sale-empty" />
        ) : (
          <NavegadorProdutos produtos={lista} notas={notas} categorias={categoriasDe(lista)} fixo={{ soPromocao: true }} />
        )}
      </div>
    </>
  );
}
