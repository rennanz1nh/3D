"use client";

/* Plain CSS charts (no chart package): vertical bars by day/month and horizontal bars. */

import { useState } from "react";
import { cn } from "@/lib/utils";

export type Barra = { chave: string; rotulo: string; valor: number; extra?: string };

/** "Nice" top of the axis: 0, 10, 25, 50, 100, 250… */
function teto(max: number) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (max <= m * p) return m * p;
  return 10 * p;
}

export function BarrasVerticais({
  barras,
  formatar,
  eixo = formatar,
  altura = 180,
  vazio,
}: {
  barras: Barra[];
  formatar: (v: number) => string;
  eixo?: (v: number) => string;
  altura?: number;
  vazio?: string;
}) {
  const [foco, setFoco] = useState<number | null>(null);
  const max = teto(Math.max(0, ...barras.map((b) => b.valor)));
  const total = barras.reduce((s, b) => s + b.valor, 0);
  const passo = Math.max(1, Math.ceil(barras.length / 8));
  const f = foco != null ? barras[foco] : null;
  return (
    <div>
      <div className="mb-2 flex h-5 items-baseline justify-between gap-2 text-[12px]">
        {f ? (
          <>
            <span className="font-semibold">{f.rotulo}</span>
            <span className="font-bold tabular-nums">
              {formatar(f.valor)}
              {f.extra && <span className="ml-1 font-medium text-muted">· {f.extra}</span>}
            </span>
          </>
        ) : (
          <span className="text-muted">{total === 0 && vazio ? vazio : "Toque numa barra para ver o valor"}</span>
        )}
      </div>
      <div className="relative" style={{ height: altura }}>
        {[1, 0.5, 0].map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center gap-2" style={{ top: `${(1 - t) * 100}%` }}>
            <span className="v2-mono w-12 shrink-0 -translate-y-1/2 text-right text-[9.5px] text-muted">{eixo(max * t)}</span>
            <span className="h-px flex-1 -translate-y-1/2 bg-line" />
          </div>
        ))}
        <div className="absolute inset-y-0 left-14 right-0 flex items-end gap-[2px]" onMouseLeave={() => setFoco(null)}>
          {barras.map((b, i) => (
            <button
              key={b.chave}
              type="button"
              aria-label={`${b.rotulo}: ${formatar(b.valor)}`}
              onMouseEnter={() => setFoco(i)}
              onFocus={() => setFoco(i)}
              onClick={() => setFoco(i)}
              className="group relative flex h-full min-w-0 flex-1 items-end"
            >
              <span
                className={cn("block w-full rounded-t-[3px] transition-colors", foco === i ? "bg-accent" : b.valor > 0 ? "bg-flag" : "bg-surface-2")}
                style={{ height: b.valor > 0 ? `max(3px, ${(b.valor / max) * 100}%)` : "3px" }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="ml-14 mt-1.5 flex gap-[2px]">
        {barras.map((b, i) => (
          <span key={b.chave} className="v2-mono min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[9.5px] text-muted">
            {i % passo === 0 ? b.rotulo : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarrasHorizontais({
  linhas,
  formatar,
  vazio,
}: {
  linhas: { chave: string; rotulo: React.ReactNode; valor: number; detalhe?: React.ReactNode; cor?: string }[];
  formatar: (v: number) => string;
  vazio: React.ReactNode;
}) {
  if (!linhas.length) return <p className="py-6 text-center text-[13px] text-muted">{vazio}</p>;
  const max = Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <ul className="flex flex-col gap-3">
      {linhas.map((l) => (
        <li key={l.chave}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate">{l.rotulo}</span>
            <span className="shrink-0 font-bold tabular-nums">
              {formatar(l.valor)}
              {l.detalhe && <span className="ml-1.5 text-[11.5px] font-medium text-muted">{l.detalhe}</span>}
            </span>
          </div>
          <span className="block h-2 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (l.valor / max) * 100)}%`, background: l.cor ?? "var(--v2-flag)" }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
