import { Abas } from "@/components/shell/Abas";

export default function ClientesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Abas
        abas={[
          { title: "Clientes", url: "/admin/clientes", exact: true },
          { title: "Mensagens do site", url: "/admin/clientes/mensagens" },
          { title: "Newsletter", url: "/admin/clientes/newsletter" },
        ]}
      />
      {children}
    </>
  );
}
