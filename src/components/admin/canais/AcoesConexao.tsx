"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, RefreshCw, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sincronizarAgora } from "@/app/admin/canais/acoes";
import type { CanalVenda } from "@/lib/canais/tipos";

/** Conectar / Reconectar (GET to the OAuth route), Sincronizar agora (server action) and Desconectar (form POST). */
export function AcoesConexao({ canal, conectado, compacto }: { canal: CanalVenda; conectado: boolean; compacto?: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const tam = compacto ? "sm" : "default";

  const sincronizar = () =>
    iniciar(async () => {
      setMsg(null);
      const r = await sincronizarAgora(canal);
      setMsg(r.mensagem);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {/* Plain <a>: a route handler that redirects to the provider, never prefetched. */}
        <Button asChild size={tam} variant={conectado ? "outline" : "default"}>
          <a href={`/api/canais/${canal}/conectar`}>
            <Link2 />
            {conectado ? "Reconectar" : "Conectar"}
          </a>
        </Button>
        {conectado && (
          <>
            <Button size={tam} variant="outline" onClick={sincronizar} disabled={pendente}>
              {pendente ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Sincronizar agora
            </Button>
            <form
              method="post"
              action={`/api/canais/${canal}/desconectar`}
              onSubmit={(e) => {
                if (!confirm("Desconectar este canal? Os tokens são apagados e a sincronização para até conectar de novo.")) e.preventDefault();
              }}
            >
              <Button size={tam} variant="ghost" type="submit">
                <Unplug />
                Desconectar
              </Button>
            </form>
          </>
        )}
      </div>
      {msg && <p className="text-[12px] text-muted">{msg}</p>}
    </div>
  );
}
