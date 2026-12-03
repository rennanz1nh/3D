import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { SemAcesso } from "@/components/shell/SemAcesso";
import { carregarFilamentos, getConfig } from "@/lib/catalogo";
import { usuarioAtual } from "@/lib/db/servidor";

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Prophecy Studio" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { usuario, admin } = await usuarioAtual();
  if (!usuario) redirect("/login");
  if (!admin) return <SemAcesso email={usuario.email ?? ""} />;
  const config = getConfig();
  // Spool colours drawn on the printer thumbnail: the first four PLA rolls we have in stock.
  const amsCores = (await carregarFilamentos())
    .filter((f) => f.amsCompativel && (f.estoqueG ?? 1) > 0)
    .slice(0, 4)
    .map((f) => f.hex);
  return (
    <div lang="pt-BR">
      <AppShell printer={config.impressora.nome} amsCores={amsCores} email={usuario.email ?? ""}>
        {children}
      </AppShell>
    </div>
  );
}
