import type { Metadata } from "next";
import { Abas } from "@/components/shell/Abas";
import { Avaliacoes } from "@/components/admin/produtos/Avaliacoes";
import { ABAS_PRODUTOS } from "../abas";

export const metadata: Metadata = { title: "Avaliações" };

export default function AvaliacoesPage() {
  return (
    <>
      <Abas abas={ABAS_PRODUTOS} />
      <Avaliacoes />
    </>
  );
}
