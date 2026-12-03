import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Banners } from "@/components/admin/loja/Banners";
import { ConfigLojaForm } from "@/components/admin/loja/ConfigLojaForm";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Loja online" };

export default function LojaPage() {
  return (
    <>
      <PageHeader
        eyebrow="Canais de venda"
        title="Loja online"
        description="Nome, avisos, redes sociais, frete e banners da loja (em inglês, para clientes nos EUA)."
        actions={
          <Button asChild variant="outline">
            <a href="/" target="_blank" rel="noopener noreferrer">
              Ver loja <ExternalLink />
            </a>
          </Button>
        }
      />
      <div className="space-y-6">
        <ConfigLojaForm />
        <Banners />
      </div>
    </>
  );
}
