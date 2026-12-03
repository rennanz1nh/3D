"use client";

import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert } from "lucide-react";

/** Message left by the OAuth routes in the URL (?conectado=1, ?desconectado=1, ?erro=…). */
export function AvisoRetorno() {
  const q = useSearchParams();
  const erro = q.get("erro");
  if (erro)
    return (
      <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-line bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="min-w-0 break-words">{erro}</span>
      </div>
    );
  const ok = q.get("conectado") ? "Conta conectada. Os pedidos começam a chegar na próxima sincronização (a cada 15 minutos)." : q.get("desconectado") ? "Canal desconectado e tokens apagados." : null;
  if (!ok) return null;
  return (
    <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-line bg-good-bg px-3.5 py-2.5 text-[13px] text-good">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{ok}</span>
    </div>
  );
}
