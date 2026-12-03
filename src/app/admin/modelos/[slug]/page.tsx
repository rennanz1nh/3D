import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { montarDados } from "@/components/produto/dados";
import { PaginaProduto } from "@/components/produto/PaginaProduto";
import { carregarProduto, getProdutos } from "@/lib/catalogo";

// The editor AI bar runs in a Server Action on this page; Claude can take a minute.
export const maxDuration = 300;

// Products created on the site are rendered on demand (dynamicParams is on by default).
export function generateStaticParams() {
  return getProdutos().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: (await carregarProduto(slug))?.nome ?? "Produto" };
}

export default async function ProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await montarDados(slug);
  if (!d) notFound();

  return <PaginaProduto d={d} />;
}
