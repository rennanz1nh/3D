import { CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";
import type { InfoCanal } from "@/lib/canais/info";
import { Copiar } from "./Copiar";

/** How to create the Prophecy app on the provider + which env vars are set (names only). */
export function PassosConfiguracao({ info, env, origem }: { info: InfoCanal; env: Record<string, boolean>; origem: string }) {
  const redirect = `${origem}/api/canais/${info.id}/retorno`;
  const trocar = (s: string) =>
    s.replace("{redirect}", redirect).replace("{login}", `${origem}/api/canais/${info.id}/conectar`).replace("{recusado}", `${redirect}?recusado=1`);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface p-4">
        <h3 className="text-[14px] font-bold">Criar o app da Prophecy</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">
          Em{" "}
          <a href={info.portalDev.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-accent hover:underline">
            {info.portalDev.nome} <ExternalLink className="h-3 w-3" />
          </a>
          . Use só contas novas da Prophecy — nada da Cosmetic.
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13px] leading-snug">
          {info.passos.map((p) => (
            <li key={p} className="break-words">{trocar(p)}</li>
          ))}
        </ol>
        {info.ondeRedirect && (
          <div className="mt-3">
            <p className="mb-1 text-[12px] font-semibold text-muted">{info.ondeRedirect}</p>
            <Copiar valor={redirect} />
            <p className="mt-1 text-[11.5px] text-muted">Conecte sempre pelo mesmo endereço cadastrado (o domínio de produção).</p>
          </div>
        )}
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <h3 className="text-[14px] font-bold">Variáveis na Vercel</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">Project › Settings › Environment Variables (Production). Depois de salvar, faça um novo deploy.</p>
        <ul className="mt-3 space-y-2">
          {info.env.map((v) => (
            <li key={v.nome} className="flex items-start gap-2 text-[13px]">
              {env[v.nome] ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
              <span className="min-w-0">
                <code className="v2-mono break-all text-[12px] font-semibold">{v.nome}</code>
                {v.opcional && <span className="ml-1 text-[11px] text-muted">(opcional)</span>}
                <span className="block text-[12px] text-muted">{v.descricao}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
