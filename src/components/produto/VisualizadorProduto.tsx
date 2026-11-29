"use client";

import { useState } from "react";
import { AlertTriangle, Box, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { checagens, type Nivel } from "@/lib/analise-malha";
import { gerarDicas, type ContextoDicas, type Dica } from "@/lib/dicas-impressao";
import { cn } from "@/lib/utils";
import { Visualizador3D, type Peca, type ResultadoAnalise } from "./Visualizador3D";

const ICONE: Record<Nivel, React.ReactNode> = {
  ok: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" />,
  atencao: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />,
  erro: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />,
};

function Etapa({ titulo, dicas, inicio }: { titulo: string; dicas: Dica[]; inicio: number }) {
  return (
    <div>
      <p className="v2-mono mb-2 text-[10.5px] uppercase tracking-[0.16em] text-accent">{titulo}</p>
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {dicas.map((d, i) => (
          <li key={d.titulo} className={cn("flex gap-3 rounded-lg p-2.5", d.destaque ? "bg-pill/60" : "bg-surface-2/60")}>
            <span className="v2-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-fg">{inicio + i}</span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold">{d.titulo}</span>
              <span className="block text-[12.5px] leading-snug text-muted">{d.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Photo / 3D gallery of the product page, plus the printability report and print tips. */
export function VisualizadorProduto({ nome, fotos, pecas, contexto }: { nome: string; fotos: string[]; pecas: Peca[]; contexto: Omit<ContextoDicas, "partes"> }) {
  const tem3d = pecas.length > 0;
  const [vista, setVista] = useState<"3d" | number>(tem3d ? "3d" : 0);
  const [res, setRes] = useState<ResultadoAnalise | null>(null);

  const lista = res ? checagens(res.total) : [];
  const problemas = lista.filter((c) => c.nivel !== "ok");
  const dicas = res ? gerarDicas(res.total, { ...contexto, partes: res.partes }) : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {vista === "3d" && tem3d ? (
          <Visualizador3D pecas={pecas} onAnalise={setRes} className="aspect-[4/3] w-full" />
        ) : fotos.length ? (
          <a href={fotos[vista as number]} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fotos[vista as number]} alt={nome} className="aspect-[4/3] w-full object-contain p-3" />
          </a>
        ) : null}

        {(tem3d ? 1 : 0) + fotos.length > 1 && (
          <div className="v2-noscrollbar mt-2 flex gap-2 overflow-x-auto">
            {tem3d && (
              <button
                type="button"
                onClick={() => setVista("3d")}
                className={cn("flex h-16 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border bg-surface-2 text-[11px] font-bold", vista === "3d" ? "border-flag" : "border-line text-muted")}
              >
                <Box className="h-5 w-5" /> 3D
              </button>
            )}
            {fotos.map((f, i) => (
              <button key={f} type="button" onClick={() => setVista(i)} className={cn("h-16 w-20 shrink-0 overflow-hidden rounded-lg border bg-surface-2", vista === i ? "border-flag" : "border-line")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f} alt={`${nome} — foto ${i + 1}`} className="h-full w-full object-contain p-1" />
              </button>
            ))}
          </div>
        )}
      </div>

      {tem3d && (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Análise do arquivo</CardTitle>
              <CardDescription>Li os .stl do produto e conferi se estão prontos para a P1S.</CardDescription>
            </div>
            {res ? (
              problemas.some((c) => c.nivel === "erro") ? (
                <Badge variant="bad">Precisa de ajuste</Badge>
              ) : problemas.length ? (
                <Badge variant="warn">Atenção</Badge>
              ) : (
                <Badge variant="good">Pronto para imprimir</Badge>
              )
            ) : (
              <Badge variant="muted">
                <Loader2 className="h-3 w-3 animate-spin" /> Analisando
              </Badge>
            )}
          </CardHeader>
          {res && (
            <CardContent className="flex flex-col gap-5">
              <div className="grid gap-2 sm:grid-cols-2">
                {lista.map((c) => (
                  <div key={c.titulo} className="flex gap-2.5 rounded-lg border border-line p-2.5">
                    {ICONE[c.nivel]}
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold">{c.titulo}</span>
                      <span className="block text-[12px] leading-snug text-muted">{c.detalhe}</span>
                    </span>
                  </div>
                ))}
              </div>
              <p className="v2-mono text-[11px] text-muted">
                {res.total.triangulos.toLocaleString("en-US")} triângulos · volume {res.total.volumeCm3.toLocaleString("en-US", { maximumFractionDigits: 1 })} cm³ · {pecas.length} {pecas.length > 1 ? "partes" : "parte"}
              </p>

              {dicas && (
                <div className="border-t border-line pt-4">
                  <h3 className="mb-3 text-[15px] font-bold">Como imprimir do melhor jeito</h3>
                  <div className="flex flex-col gap-4">
                    <Etapa titulo="Antes de começar" dicas={dicas.antes} inicio={1} />
                    <Etapa titulo="No Bambu Studio" dicas={dicas.fatiar} inicio={dicas.antes.length + 1} />
                    <Etapa titulo="Durante e depois" dicas={dicas.depois} inicio={dicas.antes.length + dicas.fatiar.length + 1} />
                  </div>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
