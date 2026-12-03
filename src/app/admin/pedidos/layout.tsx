import { Abas } from "@/components/shell/Abas";

export default function PedidosLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Abas
        abas={[
          { title: "Pedidos", url: "/admin/pedidos", exact: true },
          { title: "Envios", url: "/admin/pedidos/envios" },
        ]}
      />
      {children}
    </>
  );
}
