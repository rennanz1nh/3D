"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { apagarProdutoCriado } from "@/app/admin/modelos/criar-acoes";
import { arquivosAtualizados } from "@/app/admin/modelos/arquivos-acoes";
import { chamarFuncao, senhaGuardada } from "@/components/produto/ArquivosNuvem";
import { Button } from "@/components/ui/button";

/**
 * Deletes a product: its files in the bucket, its row in prophecy_3d.produtos (site products) and
 * marks the slug as removed, which also hides products that live in catalogo/.
 */
export function ApagarProduto({ slug, nome, caminhos, doRepositorio, compacto }: { slug: string; nome: string; caminhos: string[]; doRepositorio?: boolean; /** Icon only (product cards). */ compacto?: boolean }) {
  const router = useRouter();
  const [apagando, setApagando] = useState(false);
  const apagar = async () => {
    let senha = senhaGuardada();
    if (!senha) senha = window.prompt("Senha do estúdio para apagar o produto:") ?? "";
    const aviso = doRepositorio
      ? `Apagar “${nome}”? Ele some do site e os arquivos dele saem do Supabase. A pasta original continua no repositório (catalogo/produtos/${slug}) como reserva.`
      : `Apagar “${nome}” e os arquivos dele no Supabase? Não dá para desfazer.`;
    if (!senha || !window.confirm(aviso)) return;
    setApagando(true);
    try {
      for (const caminho of caminhos) await chamarFuncao({ acao: "apagar", senha, produto: slug, caminho }).catch(() => undefined);
      const r = await apagarProdutoCriado(senha, slug);
      if (!r.ok) throw new Error(r.erro);
      await arquivosAtualizados();
      router.push("/admin/modelos");
      router.refresh();
    } catch (e) {
      window.alert((e as Error).message);
      setApagando(false);
    }
  };
  if (compacto)
    return (
      <Button
        variant="outline"
        size="icon"
        onClick={(e) => {
          e.preventDefault();
          void apagar();
        }}
        disabled={apagando}
        aria-label={`Apagar ${nome}`}
        title="Apagar produto"
        className="h-8 w-8 bg-surface/90 text-bad shadow-sm backdrop-blur"
      >
        {apagando ? <Loader2 className="animate-spin" /> : <Trash2 />}
      </Button>
    );
  return (
    <Button variant="outline" onClick={apagar} disabled={apagando} className="text-bad">
      {apagando ? <Loader2 className="animate-spin" /> : <Trash2 />} Apagar produto
    </Button>
  );
}
