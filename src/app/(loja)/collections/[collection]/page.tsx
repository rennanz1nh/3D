import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { NavegadorProdutos } from "@/components/loja/NavegadorProdutos";
import { listarProdutos, notasPorProduto } from "@/lib/loja/consultas";
import { categoriasDe, colecoesDe, filtrarProdutos } from "@/lib/loja/vitrine";

export const revalidate = 60;

// Collection pages render on first visit and are then cached (ISR, 60 s).
export async function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ collection: string }> };

async function dados(slug: string) {
  const produtos = await listarProdutos();
  const colecao = colecoesDe(produtos).find((c) => c.slug === slug) ?? null;
  return { colecao, lista: colecao ? filtrarProdutos(produtos, { colecao: slug }) : [] };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { collection } = await params;
  const { colecao } = await dados(collection);
  if (!colecao) return { title: "Collection not found" };
  return {
    title: `${colecao.nome} — 3D printed collection`,
    description: `Shop the ${colecao.nome} collection: ${colecao.total} 3D printed piece${colecao.total === 1 ? "" : "s"}, printed to order in Florida.`,
    alternates: { canonical: `/collections/${colecao.slug}` },
    openGraph: colecao.imagem ? { images: [colecao.imagem] } : undefined,
  };
}

export default async function ColecaoPagina({ params }: Params) {
  const { collection } = await params;
  const [{ colecao, lista }, notas] = await Promise.all([dados(collection), notasPorProduto()]);
  if (!colecao) notFound();
  return (
    <>
      <CabecalhoPagina titulo={colecao.nome} sobretitulo={`Collection · ${colecao.total} piece${colecao.total === 1 ? "" : "s"}`} trilha={[{ nome: "Collections", href: "/collections" }, { nome: colecao.nome }]} />
      <div className="mx-auto max-w-[1600px] px-4 py-8 md:py-12 lg:px-8">
        <NavegadorProdutos produtos={lista} notas={notas} categorias={categoriasDe(lista)} fixo={{ colecao: colecao.slug }} />
      </div>
    </>
  );
}
