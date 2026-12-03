import type { Metadata } from "next";
import { Abas } from "@/components/shell/Abas";
import { Produtos } from "@/components/admin/produtos/Produtos";
import { carregarModelosImportaveis } from "@/lib/admin/modelos-servidor";
import { ABAS_PRODUTOS } from "./abas";

export const metadata: Metadata = { title: "Produtos" };

export default async function ProdutosPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const { filtro } = await searchParams;
  const modelos = await carregarModelosImportaveis();
  return (
    <>
      <Abas abas={ABAS_PRODUTOS} />
      <Produtos modelos={modelos} filtroInicial={typeof filtro === "string" ? filtro : null} />
    </>
  );
}
