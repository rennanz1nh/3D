import type { Metadata } from "next";
import { BlocosColecoes } from "@/components/loja/BlocosColecoes";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { listarProdutos } from "@/lib/loja/consultas";
import { categoriasDe, colecoesDe } from "@/lib/loja/vitrine";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Collections",
  description: "Browse every Prophecy Studio collection of 3D printed figures, decor and gifts.",
  alternates: { canonical: "/collections" },
};

export default async function ColecoesPagina() {
  const produtos = await listarProdutos();
  const colecoes = colecoesDe(produtos);
  return (
    <>
      <CabecalhoPagina titulo="Collections" sobretitulo="Find your thing" trilha={[{ nome: "Collections" }]} />
      <BlocosColecoes titulo={colecoes.length ? "All collections" : "Shop by category"} colecoes={colecoes} limite={60} categorias={categoriasDe(produtos)} />
    </>
  );
}
