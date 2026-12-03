"use client";

/* "Importar de um Modelo 3D": pick a studio model (/admin/modelos) to pre-fill a store product. */

import { useMemo, useState } from "react";
import { Boxes, Clock, Layers, Package, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { ModeloImportavel } from "@/lib/admin/produto";
import { casaBusca } from "@/lib/admin/texto";
import { formatDuracao, formatGramas, formatUSD } from "@/lib/utils";
import { EstadoVazio, Folha } from "../dashboard/kit";

export function ImportarModelo({
  aberta,
  aoFechar,
  modelos,
  usados,
  aoEscolher,
}: {
  aberta: boolean;
  aoFechar: () => void;
  modelos: ModeloImportavel[];
  /** studio_slug → store product name, for models already in the store. */
  usados: Map<string, string>;
  aoEscolher: (m: ModeloImportavel) => void;
}) {
  const [busca, setBusca] = useState("");
  const lista = useMemo(() => modelos.filter((m) => casaBusca(busca, [m.nome, m.categoria, m.slug, ...m.tags])), [modelos, busca]);
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Importar de um Modelo 3D"
      subtitulo="Nome, descrição, fotos, medidas, filamento, tempo e custo vêm do modelo do estúdio. Você revisa antes de salvar."
    >
      {modelos.length === 0 ? (
        <EstadoVazio icone={Boxes} titulo="Nenhum modelo no estúdio">
          Crie ou importe modelos em <b>Modelos 3D</b> e volte aqui.
        </EstadoVazio>
      ) : (
        <>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo" className="pl-8" />
          </div>
          <ul className="flex flex-col gap-2">
            {lista.map((m) => {
              const usado = usados.get(m.slug);
              return (
                <li key={m.slug}>
                  <button
                    type="button"
                    onClick={() => aoEscolher(m)}
                    className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-2.5 text-left transition-shadow hover:shadow-[0_0_0_1px_var(--v2-flag)]"
                  >
                    <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
                      {m.fotos[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.fotos[0]} alt="" className="h-full w-full object-contain p-1" />
                      ) : (
                        <Package className="h-6 w-6 text-muted" strokeWidth={1.4} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="v2-mono block text-[10px] uppercase tracking-[0.14em] text-muted">{m.categoria}</span>
                      <span className="block truncate text-[14px] font-bold">{m.nome}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3 w-3" /> {formatGramas(m.gramas)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formatDuracao(m.minutos)}
                        </span>
                        {m.custo != null && <span>custo {formatUSD(m.custo)}</span>}
                        {m.precoSugerido != null && <span className="font-semibold text-accent">sugerido {formatUSD(m.precoSugerido)}</span>}
                      </span>
                      {usado && (
                        <Badge variant="muted" className="mt-1">
                          Já na loja como “{usado}”
                        </Badge>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {!lista.length && <p className="py-8 text-center text-[13px] text-muted">Nenhum modelo com “{busca}”.</p>}
          </ul>
        </>
      )}
    </Folha>
  );
}
