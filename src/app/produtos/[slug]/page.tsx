import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Voltar } from "@/components/produto/blocos";
import { montarDados } from "@/components/produto/dados";
import { LayoutAbas, LayoutFicha, LayoutOficina, LayoutPainel } from "@/components/produto/layouts";
import { SeletorLayout } from "@/components/produto/SeletorLayout";
import { getProduto, getProdutos } from "@/lib/catalogo";

export function generateStaticParams() {
  return getProdutos().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getProduto(slug)?.nome ?? "Produto" };
}

export default async function ProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = montarDados(slug);
  if (!d) notFound();

  return (
    <SeletorLayout
      voltar={<Voltar />}
      layouts={{
        abas: <LayoutAbas d={d} />,
        painel: <LayoutPainel d={d} />,
        oficina: <LayoutOficina d={d} />,
        ficha: <LayoutFicha d={d} />,
      }}
    />
  );
}
