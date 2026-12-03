import type { Metadata } from "next";
import { EsteiraCreate } from "@/components/admin/create/EsteiraCreate";
import { carregarFilamentos, getCanais, getConfig } from "@/lib/catalogo";
import { imagemIAConfigurada, modeloImagemIA } from "@/lib/create/imagem-ia";
import type { ParamsPreco } from "@/lib/create/preco";

// The AI reads pages, writes copy and draws scenes in Server Actions on this page; that can take a minute.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Create · Esteira 3D" };

async function paramsPreco(): Promise<ParamsPreco | null> {
  try {
    const config = getConfig();
    const canal = getCanais().find((c) => c.id === "etsy") ?? getCanais()[0];
    const pla = (await carregarFilamentos()).filter((f) => f.material === "PLA" && f.precoKg > 0);
    const precoKg = pla.length ? pla.reduce((s, f) => s + f.precoKg, 0) / pla.length : 20;
    return { config, canal, precoKg };
  } catch {
    return null;
  }
}

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const { p } = await searchParams;
  const id = typeof p === "string" && /^[0-9a-f-]{36}$/i.test(p) ? p : null;
  return <EsteiraCreate projetoId={id} ia={{ imagem: imagemIAConfigurada(), modeloImagem: modeloImagemIA() }} preco={await paramsPreco()} />;
}
