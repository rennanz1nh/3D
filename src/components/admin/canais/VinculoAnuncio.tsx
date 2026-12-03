"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { vincularAnuncio } from "@/app/admin/canais/acoes";

/** Listing id of a store product on a channel (store_products.channel_ids[canal]). */
export function VinculoAnuncio({ produtoId, canal, valor, rotulo = "ID do anúncio" }: { produtoId: string; canal: string; valor: string | null; rotulo?: string }) {
  const [texto, setTexto] = useState(valor ?? "");
  const [salvo, setSalvo] = useState(valor ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const salvar = () =>
    iniciar(async () => {
      const r = await vincularAnuncio(produtoId, canal, texto);
      setMsg(r.ok ? null : r.mensagem);
      if (r.ok) setSalvo(texto.trim());
    });
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <Input aria-label={rotulo} placeholder={rotulo} value={texto} onChange={(e) => setTexto(e.target.value)} className="h-8 min-w-0 text-[12.5px]" />
        <Button size="sm" variant="outline" onClick={salvar} disabled={pendente || texto.trim() === salvo} aria-label="Salvar vínculo">
          {pendente ? <Loader2 className="animate-spin" /> : <Check />}
        </Button>
      </div>
      {msg && <p className="text-[11.5px] text-bad">{msg}</p>}
    </div>
  );
}
