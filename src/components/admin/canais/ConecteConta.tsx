import { Plug } from "lucide-react";
import type { InfoCanal } from "@/lib/canais/info";
import { AcoesConexao } from "./AcoesConexao";

/** Empty state of every channel tab while the account is not connected. */
export function ConecteConta({ info, texto }: { info: InfoCanal; texto?: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-surface px-5 py-10 text-center">
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-pill text-accent">
        <Plug className="h-5 w-5" />
      </span>
      <h2 className="text-[16px] font-bold">Conecte a conta {info.nome}</h2>
      <p className="mt-1 max-w-md text-[13px] text-muted">
        {texto ?? `Esta aba mostra dados da conta ${info.nome} da Prophecy. Conecte a conta (nova, separada da Cosmetic) para começar.`}
      </p>
      <div className="mt-4">
        <AcoesConexao canal={info.id} conectado={false} />
      </div>
    </div>
  );
}
