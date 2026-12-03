"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PostSocial } from "@/lib/loja/tipos";
import { agruparPorDia, chaveDia, dataDoPost, DIAS_SEMANA, MESES, paraISO, semanasDoMes } from "@/lib/social/calendario";
import { ROTULO_STATUS, ROTULO_TIPO, VARIANTE_STATUS } from "@/lib/social/posts";
import { cn } from "@/lib/utils";
import { Aviso, Modal } from "@/components/admin/create/bits";
import { EditorPost, Midia } from "./EditorPost";
import { useSocial } from "./useSocial";

const COR_STATUS: Record<PostSocial["status"], string> = { rascunho: "bg-muted", agendado: "bg-warn", publicado: "bg-good", falhou: "bg-bad" };
const hora = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function CalendarioPosts({ zernio }: { zernio: boolean }) {
  const { posts, produtos, grupos, erro, salvo, apagado } = useSocial();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { ano: d.getFullYear(), mes: d.getMonth() };
  });
  const [diaSel, setDiaSel] = useState<string | null>(null);
  const [aberto, setAberto] = useState<string | null | undefined>(undefined);
  const [chave, setChave] = useState(0);
  const [diaNovo, setDiaNovo] = useState<string | null>(null);

  const semanas = useMemo(() => semanasDoMes(cursor.ano, cursor.mes), [cursor]);
  const porDia = useMemo(() => agruparPorDia(posts ?? []), [posts]);
  const hoje = chaveDia(new Date());
  const doMes = useMemo(
    () =>
      (posts ?? [])
        .filter((p) => {
          const iso = dataDoPost(p);
          if (!iso) return false;
          const d = new Date(iso);
          return d.getFullYear() === cursor.ano && d.getMonth() === cursor.mes;
        })
        .sort((a, b) => Date.parse(dataDoPost(a)!) - Date.parse(dataDoPost(b)!)),
    [posts, cursor]
  );
  const semData = (posts ?? []).filter((p) => !dataDoPost(p) && p.status === "rascunho").length;
  const lista = diaSel ? porDia.get(diaSel) ?? [] : doMes;
  const editando = typeof aberto === "string" ? (posts ?? []).find((p) => p.id === aberto) ?? null : null;

  const passo = (d: number) =>
    setCursor((c) => {
      const n = new Date(c.ano, c.mes + d, 1);
      return { ano: n.getFullYear(), mes: n.getMonth() };
    });
  const abrir = (id: string | null, dia: string | null = null) => {
    setChave((c) => c + 1);
    setDiaNovo(dia);
    setAberto(id);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" onClick={() => passo(-1)} aria-label="Mês anterior">
            <ChevronLeft />
          </Button>
          <h2 className="min-w-[150px] text-center text-[16px] font-extrabold">
            {MESES[cursor.mes]} {cursor.ano}
          </h2>
          <Button type="button" variant="outline" size="icon" onClick={() => passo(1)} aria-label="Próximo mês">
            <ChevronRight />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const d = new Date();
              setCursor({ ano: d.getFullYear(), mes: d.getMonth() });
              setDiaSel(null);
            }}
          >
            Hoje
          </Button>
        </div>
        <div className="flex items-center gap-3 text-[11.5px] text-muted">
          {(["agendado", "publicado", "falhou"] as const).map((s) => (
            <span key={s} className="flex items-center gap-1">
              <span className={cn("h-2 w-2 rounded-full", COR_STATUS[s])} /> {ROTULO_STATUS[s]}
            </span>
          ))}
        </div>
      </div>
      {erro && <Aviso tom="erro">{erro}</Aviso>}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-7 border-b border-line bg-surface-2">
          {DIAS_SEMANA.map((d) => (
            <div key={d} className="px-1 py-1.5 text-center text-[11px] font-bold uppercase tracking-wide text-muted">
              {d}
            </div>
          ))}
        </div>
        {posts === null ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </div>
        ) : (
          semanas.map((s, i) => (
            <div key={i} className="grid grid-cols-7 border-b border-line last:border-b-0">
              {s.map((d) => {
                const k = chaveDia(d);
                const doDia = porDia.get(k) ?? [];
                const fora = d.getMonth() !== cursor.mes;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDiaSel(diaSel === k ? null : k)}
                    className={cn(
                      "flex min-h-[58px] flex-col gap-0.5 border-r border-line p-1 text-left align-top last:border-r-0 sm:min-h-[96px] sm:p-1.5",
                      fora && "bg-surface-2/60 text-muted",
                      diaSel === k && "bg-pill"
                    )}
                  >
                    <span className={cn("grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold", k === hoje && "bg-flag text-black")}>{d.getDate()}</span>
                    {/* Phones: dots. Larger screens: one line per post. */}
                    <span className="flex flex-wrap gap-0.5 sm:hidden">
                      {doDia.slice(0, 6).map((p) => (
                        <span key={p.id} className={cn("h-1.5 w-1.5 rounded-full", COR_STATUS[p.status])} />
                      ))}
                    </span>
                    <span className="hidden flex-col gap-0.5 sm:flex">
                      {doDia.slice(0, 3).map((p) => (
                        <span key={p.id} className="flex items-center gap-1 truncate rounded bg-surface-2 px-1 py-0.5 text-[10.5px] font-semibold">
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", COR_STATUS[p.status])} />
                          <span className="truncate">
                            {hora(dataDoPost(p)!)} {ROTULO_TIPO[p.kind]}
                          </span>
                        </span>
                      ))}
                      {doDia.length > 3 && <span className="text-[10px] text-muted">+{doDia.length - 3}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold">
          {diaSel ? `Posts de ${diaSel.slice(5, 7)}/${diaSel.slice(8, 10)}/${diaSel.slice(0, 4)}` : `Posts de ${MESES[cursor.mes].toLowerCase()}`} ({lista.length})
        </h3>
        <Button type="button" size="sm" onClick={() => abrir(null, diaSel)}>
          <Plus /> Novo post{diaSel ? " neste dia" : ""}
        </Button>
      </div>
      {semData > 0 && !diaSel && <p className="-mt-2 text-[12px] text-muted">{semData} rascunho(s) sem data ficam só na aba Posts.</p>}
      {lista.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-[13px] text-muted">Nada agendado {diaSel ? "neste dia" : "neste mês"}.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {lista.map((p) => (
            <button key={p.id} type="button" onClick={() => abrir(p.id)} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2 text-left hover:border-flag">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-surface-2">{p.media[0] && <Midia url={p.media[0]} className="h-full w-full" />}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{p.caption?.trim() || "Sem legenda"}</p>
                <p className="text-[11.5px] text-muted">
                  {new Date(dataDoPost(p)!).toLocaleString("en-US", { month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit" })} · {ROTULO_TIPO[p.kind]}
                </p>
              </div>
              <Badge variant={VARIANTE_STATUS[p.status]}>{ROTULO_STATUS[p.status]}</Badge>
            </button>
          ))}
        </div>
      )}

      <Modal aberto={aberto !== undefined && (aberto === null || !!editando)} aoFechar={() => setAberto(undefined)} titulo={aberto === null ? "Novo post" : "Editar post"}>
        {aberto !== undefined && (aberto === null || editando) && (
          <EditorPost
            key={chave}
            post={editando}
            dataInicial={aberto === null && diaNovo ? paraISO(diaNovo, "10:00") : null}
            produtos={produtos}
            grupos={grupos}
            zernio={zernio}
            aoSalvar={(p) => {
              salvo(p);
              if (aberto === null) setAberto(p.id);
            }}
            aoApagar={(id) => {
              apagado(id);
              setAberto(undefined);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
