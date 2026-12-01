"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { apagarProdutoCriado } from "@/app/produtos/criar-acoes";
import { arquivosAtualizados } from "@/app/produtos/arquivos-acoes";
import { chamarFuncao, senhaGuardada } from "@/components/produto/ArquivosNuvem";
import { Button } from "@/components/ui/button";

/** Deletes a product created on the site: its files in the bucket and its row in prophecy_3d.produtos. */
export function ApagarProduto({ slug, nome, caminhos }: { slug: string; nome: string; caminhos: string[] }) {
  const router = useRouter();
  const [apagando, setApagando] = useState(false);
  const apagar = async () => {
    let senha = senhaGuardada();
    if (!senha) senha = window.prompt("Senha do estúdio para apagar o produto:") ?? "";
    if (!senha || !window.confirm(`Apagar “${nome}” e os arquivos dele no Supabase? Não dá para desfazer.`)) return;
    setApagando(true);
    try {
      for (const caminho of caminhos) await chamarFuncao({ acao: "apagar", senha, produto: slug, caminho }).catch(() => undefined);
      const r = await apagarProdutoCriado(senha, slug);
      if (!r.ok) throw new Error(r.erro);
      await arquivosAtualizados();
      router.push("/produtos");
    } catch (e) {
      window.alert((e as Error).message);
      setApagando(false);
    }
  };
  return (
    <Button variant="outline" onClick={apagar} disabled={apagando} className="text-bad">
      {apagando ? <Loader2 className="animate-spin" /> : <Trash2 />} Apagar produto
    </Button>
  );
}
