import type { Metadata } from "next";
import { CheckCircle2, CircleDashed, CircleAlert } from "lucide-react";
import { VARIAVEIS_SITE } from "@/lib/canais/info";
import { envDefinidas } from "@/lib/canais/painel";

export const metadata: Metadata = { title: "Integrações" };
export const dynamic = "force-dynamic";

/** Checklist of every env var the site reads: only "definida / não definida", never the value. */
export default function IntegracoesPage() {
  const todas = VARIAVEIS_SITE.flatMap((g) => g.vars.map((v) => v.nome));
  const env = envDefinidas(todas);
  const obrigatorias = VARIAVEIS_SITE.flatMap((g) => g.vars.filter((v) => !v.opcional));
  const faltando = obrigatorias.filter((v) => !env[v.nome]).length;
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted">
        Variáveis de ambiente do projeto na Vercel (Settings › Environment Variables). Aqui só aparece se cada uma está definida — os valores nunca saem do servidor. Depois de mudar uma variável, faça um novo deploy.
        {faltando > 0 && <b className="text-ink"> {faltando} obrigatória(s) ainda faltando.</b>}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {VARIAVEIS_SITE.map((g) => (
          <div key={g.grupo} className="rounded-xl border border-line bg-surface">
            <h3 className="border-b border-line px-4 py-2.5 text-[14px] font-bold">{g.grupo}</h3>
            <ul>
              {g.vars.map((v) => (
                <li key={v.nome} className="flex items-start gap-2.5 border-b border-line px-4 py-2.5 last:border-0">
                  {env[v.nome] ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" />
                  ) : v.opcional ? (
                    <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                  ) : (
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <code className="v2-mono break-all text-[12px] font-semibold">{v.nome}</code>
                      <span className={`text-[11px] ${env[v.nome] ? "text-good" : "text-muted"}`}>{env[v.nome] ? "definida" : v.opcional ? "não definida (opcional)" : "não definida"}</span>
                    </div>
                    <p className="text-[12px] text-muted">{v.descricao}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
