import type { Metadata } from "next";
import { Mensagens } from "@/components/admin/clientes/Mensagens";

export const metadata: Metadata = { title: "Mensagens do site" };

export default function MensagensPage() {
  return <Mensagens />;
}
