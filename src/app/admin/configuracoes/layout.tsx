import { PageHeader } from "@/components/shell/PageHeader";
import { Abas } from "@/components/shell/Abas";

export default function ConfiguracoesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader eyebrow="Sistema" title="Configurações" description="Avisos no celular, variáveis do site e quem pode entrar no painel." />
      <Abas
        abas={[
          { title: "Notificações", url: "/admin/configuracoes", exact: true },
          { title: "Integrações", url: "/admin/configuracoes/integracoes" },
          { title: "Admins", url: "/admin/configuracoes/admins" },
        ]}
      />
      {children}
    </>
  );
}
