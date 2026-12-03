import { Abas } from "@/components/shell/Abas";
import { PageHeader } from "@/components/shell/PageHeader";
import { ABAS_CREATE } from "./abas";

export default function CreateLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Create"
        title="Create"
        description="Do link do modelo (MakerWorld, Printables…) ao anúncio pronto: medidas, 7 artes a partir de uma foto, texto em inglês, produto na loja e post no Instagram."
      />
      <Abas abas={ABAS_CREATE} />
      {children}
    </div>
  );
}
