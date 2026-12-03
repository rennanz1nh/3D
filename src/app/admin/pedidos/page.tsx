import type { Metadata } from "next";
import { Pedidos } from "@/components/admin/pedidos/Pedidos";
import { carregarCanaisTaxa } from "@/lib/admin/modelos-servidor";

export const metadata: Metadata = { title: "Pedidos" };

const um = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);

export default async function PedidosPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const sp = await searchParams;
  return <Pedidos canais={carregarCanaisTaxa()} pedidoInicial={um(sp.pedido)} novoInicial={um(sp.novo) === "1"} statusInicial={um(sp.status)} clienteInicial={um(sp.cliente)} />;
}
