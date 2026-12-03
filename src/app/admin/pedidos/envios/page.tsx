import type { Metadata } from "next";
import { Envios } from "@/components/admin/pedidos/Envios";

export const metadata: Metadata = { title: "Envios" };

export default function EnviosPage() {
  return <Envios />;
}
