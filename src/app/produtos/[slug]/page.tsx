import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { montarDados } from "@/components/produto/dados";
import { PaginaProduto } from "@/components/produto/PaginaProduto";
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
  const d = await montarDados(slug);
  if (!d) notFound();

  return <PaginaProduto d={d} />;
}
