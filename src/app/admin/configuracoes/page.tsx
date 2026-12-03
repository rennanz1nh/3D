import type { Metadata } from "next";
import { Notificacoes } from "@/components/admin/configuracoes/Notificacoes";

export const metadata: Metadata = { title: "Notificações" };

export default function NotificacoesPage() {
  return <Notificacoes />;
}
