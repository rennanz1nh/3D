import type { Metadata } from "next";
import { FormProduto } from "@/components/admin/produtos/FormProduto";
import { carregarModelosImportaveis } from "@/lib/admin/modelos-servidor";
import { canaisConectados, estadoIA } from "@/lib/admin/conectados";

// As artes de IA (Gemini/Magnific) rodam em server actions desta página e podem levar minutos.
export const maxDuration = 300;


export const metadata: Metadata = { title: "Novo produto" };

export default async function NovoProdutoPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const { modelo } = await searchParams;
  const [modelos, conectados] = await Promise.all([carregarModelosImportaveis(), canaisConectados()]);
  const slug = typeof modelo === "string" ? modelo : null;
  // key: picking another model from the list remounts the form with that model's data.
  return <FormProduto key={slug ?? "vazio"} inicial={null} modelos={modelos} modeloInicial={slug} conectados={conectados} ia={estadoIA()} />;
}
