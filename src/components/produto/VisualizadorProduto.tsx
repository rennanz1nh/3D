"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, Box, CheckCircle2, Loader2, PencilRuler, Trash2, XCircle } from "lucide-react";
import { apagarEdicao, listarEdicoes, type VersaoSalva } from "@/app/admin/modelos/acoes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { checagens, type Nivel } from "@/lib/analise-malha";
import { gerarDicas, type ContextoDicas, type Dica } from "@/lib/dicas-impressao";
import { checagensRegras, gramasSuporte } from "@/lib/regras-impressao";
import { cn } from "@/lib/utils";
import { AmsSimulado } from "./AmsSimulado";
import type { FilamentoEditor } from "./EditorModelo";
import { Visualizador3D, type Peca, type ResultadoAnalise } from "./Visualizador3D";
import type { Edicao } from "@/lib/edicao";

// The editor (three.js + panels) only loads when it is opened.
const EditorModelo = dynamic(() => import("./EditorModelo").then((m) => m.EditorModelo), { ssr: false });

type DadosEditor = { produto: { slug: string; nome: string }; filamentos: FilamentoEditor[]; base: { gramas: number; tempoMin: number; unidadesPorMesa: number } };
type PecaComFilamento = Peca & { filamento: string };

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
export function VisualizadorProduto({
  nome,
  fotos,
  pecas,
  contexto,
  editor,
}: {
  nome: string;
  fotos: string[];
  pecas: PecaComFilamento[];
  contexto: Omit<ContextoDicas, "partes">;
  editor: DadosEditor;
}) {
  const tem3d = pecas.length > 0;
  const [vista, setVista] = useState<"3d" | number>(tem3d ? "3d" : 0);
  const [res, setRes] = useState<ResultadoAnalise | null>(null);
  const [editando, setEditando] = useState<{ nome: string; edicao: Edicao } | null | false>(false);
  const [versoes, setVersoes] = useState<VersaoSalva[]>([]);
  const carregarVersoes = useCallback(() => {
    listarEdicoes(editor.produto.slug).then(setVersoes);
  }, [editor.produto.slug]);
  useEffect(() => {
    if (tem3d) carregarVersoes();
  }, [tem3d, carregarVersoes]);
  const apagar = async (v: VersaoSalva) => {
    let senha = "";
    try {
      senha = window.localStorage.getItem("prophecy-senha-estudio") ?? "";
    } catch {
      // storage blocked
    }
    if (!senha) senha = window.prompt("Senha do estúdio para apagar a versão:") ?? "";
    if (!senha || !window.confirm(`Apagar a versão “${v.nome}”?`)) return;
    const r = await apagarEdicao(senha, v.id);
    if (!r.ok) window.alert(r.erro);
    carregarVersoes();
  };

  // Short bridges (up to 5 mm) print without support: they don't count as overhang.
  const total = res && res.regras ? { ...res.total, balancoMm2: Math.max(0, res.total.balancoMm2 - res.regras.pontes.areaCurtasMm2) } : res?.total;
  const lista = res && total ? [...checagens(total), ...(res.regras ? checagensRegras(res.regras) : [])] : [];
  const problemas = lista.filter((c) => c.nivel !== "ok");
  const melhor = res?.posicoes?.[0];
  const atual = res?.posicoes?.find((p) => p.rot.x === 0 && p.rot.y === 0);
  const trocarPosicao = melhor && atual && melhor !== atual ? melhor : null;
  const dicas = res && total ? gerarDicas(total, { ...contexto, partes: res.partes, regras: res.regras, melhorPosicao: trocarPosicao ?? undefined }) : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {tem3d && vista === "3d" && <AmsSimulado slots={contexto.slots.map((s) => ({ slot: s.slot, nome: s.nome, parte: s.parte, hex: s.hex ?? "#9CA3AF", gramas: s.gramas }))} />}
        {vista === "3d" && tem3d ? (
          <div className="relative">
            <Visualizador3D pecas={pecas} onAnalise={setRes} className="-mt-px aspect-[16/10] max-h-[440px] w-full rounded-t-none" />
            <Button size="sm" className="absolute left-3 top-3 shadow-md" onClick={() => setEditando(null)}>
              <PencilRuler /> Editar para imprimir
            </Button>
          </div>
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

      {tem3d && versoes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Versões editadas</CardTitle>
            <CardDescription>Tamanho, cópias e cores salvos no editor. Abra para baixar o 3MF ou ajustar de novo.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {versoes.map((v) => (
              <div key={v.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{v.nome}</span>
                  <span className="v2-mono block text-[11px] text-muted">
                    {v.dados.copias}× · escala {v.dados.escala.map((x) => Math.round(x * 100)).join("/")}% · {new Date(v.criadoEm).toLocaleDateString("en-US")}
                  </span>
                </span>
                <Button size="sm" variant="outline" onClick={() => setEditando({ nome: v.nome, edicao: v.dados })}>
                  Abrir
                </Button>
                <Button size="icon" variant="ghost" aria-label={`Apagar ${v.nome}`} onClick={() => apagar(v)}>
                  <Trash2 />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {editando !== false && (
        <EditorModelo
          produto={editor.produto}
          pecas={pecas.map((p) => ({ url: p.url, nome: p.nome, filamento: p.filamento }))}
          filamentos={editor.filamentos}
          base={editor.base}
          inicial={editando}
          onFechar={() => setEditando(false)}
          onSalvo={carregarVersoes}
        />
      )}

      {tem3d && (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Análise do arquivo</CardTitle>
              <CardDescription>Li os .stl do produto e conferi se estão prontos para a P2S.</CardDescription>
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
              {res.posicoes && (
                <div className={cn("flex gap-2.5 rounded-lg border p-2.5", trocarPosicao ? "border-warn/40 bg-warn-bg" : "border-line")}>
                  {trocarPosicao ? ICONE.atencao : ICONE.ok}
                  <span className="min-w-0 text-[12px] leading-snug">
                    <span className="block text-[13px] font-bold">{trocarPosicao ? "Tem posição melhor na mesa" : "Já está na melhor posição"}</span>
                    <span className="block text-muted">
                      {trocarPosicao
                        ? `${trocarPosicao.nome}: ${trocarPosicao.suporteG < 0.5 ? "sem suporte" : `≈ ${trocarPosicao.suporteG.toFixed(1)} g de suporte`} (hoje ${atual!.suporteG < 0.5 ? "sem suporte" : `≈ ${atual!.suporteG.toFixed(1)} g`}). Em “Editar para imprimir”, use Melhor posição.`
                        : `Testei as 6 posições: ${atual && atual.suporteG >= 0.5 ? `a atual pede ≈ ${atual.suporteG.toFixed(1)} g de suporte, e nenhuma outra pede menos` : "a atual não pede suporte e tem a maior área encostada na mesa"}.`}
                    </span>
                  </span>
                </div>
              )}
              <p className="v2-mono text-[11px] text-muted">
                {res.total.triangulos.toLocaleString("en-US")} triângulos · volume {res.total.volumeCm3.toLocaleString("en-US", { maximumFractionDigits: 1 })} cm³ · {pecas.length} {pecas.length > 1 ? "partes" : "parte"}
                {res.regras && ` · suporte ≈ ${gramasSuporte(res.regras.suporteCm3).toFixed(1)} g · ${res.regras.paredes.amostras.toLocaleString("en-US")} pontos de parede medidos`}
                {!res.regras && " · medindo paredes…"}
              </p>
              <p className="text-[11px] text-muted">
                Regras de impressão adaptadas do{" "}
                <a href="https://github.com/earthtojake/text-to-cad" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
                  text-to-cad
                </a>{" "}
                (MIT), com números dos guias da Protolabs, Hubs e Xometry.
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
