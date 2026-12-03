import { Suspense } from "react";
import type { Metadata } from "next";
import { BannerMeio } from "@/components/loja/BannerMeio";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { NavegadorProdutos, NavegadorProdutosUrl } from "@/components/loja/NavegadorProdutos";
import { VazioLoja } from "@/components/loja/VazioLoja";
import { listarBanners, listarProdutos, notasPorProduto } from "@/lib/loja/consultas";
import { categoriasDe, colecoesDe } from "@/lib/loja/vitrine";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Shop all 3D prints",
  description: "Shop 3D printed figures, busts, decor, gifts, nativity sets and keychains — printed to order in Florida and shipped across the US.",
  alternates: { canonical: "/products" },
};

export default async function ProdutosPagina() {
  const [produtos, notas, meios] = await Promise.all([listarProdutos(), notasPorProduto(), listarBanners("mid")]);
  const props = { produtos, notas, categorias: categoriasDe(produtos), colecoes: colecoesDe(produtos), meio: <BannerMeio banner={meios[0]} /> };

  return (
    <>
      <CabecalhoPagina titulo="Shop all" sobretitulo={`${produtos.length} piece${produtos.length === 1 ? "" : "s"} · printed to order`} trilha={[{ nome: "Shop" }]} />
      <div className="mx-auto max-w-[1600px] px-4 py-8 md:py-12 lg:px-8">
        {produtos.length === 0 ? (
          <VazioLoja origem="products-empty" />
        ) : (
          // The server-rendered fallback is the unfiltered grid; the URL filters apply once hydrated.
          <Suspense fallback={<NavegadorProdutos {...props} />}>
            <NavegadorProdutosUrl {...props} />
          </Suspense>
        )}
      </div>
    </>
  );
}
