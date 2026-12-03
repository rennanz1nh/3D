import type { Metadata } from "next";
import { Clientes } from "@/components/admin/clientes/Clientes";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const { cliente } = await searchParams;
  return <Clientes clienteInicial={typeof cliente === "string" ? cliente : null} />;
}
