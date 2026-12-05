import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FormProduto } from "@/components/admin/produtos/FormProduto";
import { carregarModelosImportaveis } from "@/lib/admin/modelos-servidor";
import { canaisConectados, estadoIA } from "@/lib/admin/conectados";
import { dbSessao } from "@/lib/db/servidor";
import type { ProdutoLoja } from "@/lib/loja/tipos";

// As artes de IA (Gemini/Magnific) rodam em server actions desta página e podem levar minutos.
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Shared by generateMetadata and the page (one query per request).
const buscar = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const db = await dbSessao();
  const { data } = await db.from("store_products").select("*").eq("id", id).maybeSingle();
  return (data as ProdutoLoja | null) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await buscar((await params).id);
  return { title: p?.name ?? "Produto" };
}

export default async function EditarProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [produto, modelos, conectados] = await Promise.all([buscar(id), carregarModelosImportaveis(), canaisConectados()]);
  if (!produto) notFound();
  return <FormProduto key={produto.id} inicial={produto} modelos={modelos} conectados={conectados} ia={estadoIA()} />;
}
