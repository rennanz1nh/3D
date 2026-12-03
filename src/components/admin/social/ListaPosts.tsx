"use client";

import { useMemo, useState } from "react";
import { ImageOff, Loader2, Plus, RefreshCw, Search } from "lucide-react";
import { Stat } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PostSocial } from "@/lib/loja/tipos";
import { dataHoraUS } from "@/lib/social/calendario";
import { ROTULO_STATUS, ROTULO_TIPO, STATUS_POST, TIPOS_POST, VARIANTE_STATUS } from "@/lib/social/posts";
import { cn } from "@/lib/utils";
import { Aviso, Modal } from "@/components/admin/create/bits";
import { EditorPost, Midia } from "./EditorPost";
import { useSocial } from "./useSocial";

type Filtro = "todos" | PostSocial["status"];

export function ListaPosts({ zernio, postInicial }: { zernio: boolean; postInicial: string | null }) {
  const { posts, produtos, grupos, erro, recarregar, salvo, apagado } = useSocial();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [tipo, setTipo] = useState<"todos" | PostSocial["kind"]>("todos");
  const [busca, setBusca] = useState("");
  // undefined = closed, null = new post, string = editing that id
  const [aberto, setAberto] = useState<string | null | undefined>(postInicial ?? undefined);
  const [recarregando, setRecarregando] = useState(false);
  // Remount the editor only when a post is opened (not when a new post gets its id on first save).
  const [chave, setChave] = useState(0);
  const abrir = (id: string | null) => {
    setChave((c) => c + 1);
    setAberto(id);
  };

  const nomeProduto = useMemo(() => new Map(produtos.map((p) => [p.id, p.name])), [produtos]);
  const contagem = useMemo(() => Object.fromEntries(STATUS_POST.map((s) => [s, (posts ?? []).filter((p) => p.status === s).length])) as Record<PostSocial["status"], number>, [posts]);
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (posts ?? [])
      .filter((p) => filtro === "todos" || p.status === filtro)
      .filter((p) => tipo === "todos" || p.kind === tipo)
      .filter((p) => !q || (p.caption ?? "").toLowerCase().includes(q) || (nomeProduto.get(p.product_id ?? "") ?? "").toLowerCase().includes(q) || p.hashtags.some((h) => h.toLowerCase().includes(q)));
  }, [posts, filtro, tipo, busca, nomeProduto]);

  const editando = typeof aberto === "string" ? (posts ?? []).find((p) => p.id === aberto) ?? null : null;
  const fechar = () => setAberto(undefined);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATUS_POST.map((s) => (
          <button key={s} type="button" className="text-left" onClick={() => setFiltro(filtro === s ? "todos" : s)}>
            <Stat label={ROTULO_STATUS[s]} value={posts ? contagem[s] : "—"} className={cn(filtro === s && "ring-2 ring-flag")} />
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar legenda, produto, hashtag" className="pl-9" />
          </div>
          <div className="v2-noscrollbar flex gap-1 overflow-x-auto">
            {(["todos", ...TIPOS_POST] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={cn("shrink-0 rounded-md border px-2.5 py-1 text-[12px] font-semibold", tipo === t ? "border-transparent bg-primary text-primary-fg" : "border-line text-muted hover:text-ink")}
              >
                {t === "todos" ? "Todos" : ROTULO_TIPO[t]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Recarregar"
            onClick={async () => {
              setRecarregando(true);
              await recarregar();
              setRecarregando(false);
            }}
          >
            {recarregando ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
          <Button type="button" onClick={() => abrir(null)}>
            <Plus /> Novo post
          </Button>
        </div>
      </div>

      {!zernio && (
        <Aviso>
          Publicação automática desligada: sem <code className="v2-mono">ZERNIO_API_KEY</code>, os posts são publicados pelo fluxo “Publicar manualmente” (copiar legenda, baixar mídia, marcar como publicado). Veja a aba Conta.
        </Aviso>
      )}
      {erro && <Aviso tom="erro">{erro}</Aviso>}

      {posts === null ? (
        <div className="flex items-center gap-2 py-10 text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-muted">
          {posts.length ? "Nenhum post com esses filtros." : "Nenhum post ainda. Crie um aqui ou pelo Create (passo 5 → Post no Instagram)."}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {lista.map((p) => (
            <button key={p.id} type="button" onClick={() => abrir(p.id)} className="flex overflow-hidden rounded-xl border border-line bg-surface text-left transition-colors hover:border-flag">
              <div className="relative w-28 shrink-0 bg-surface-2">
                {p.media[0] ? <Midia url={p.media[0]} className="h-full min-h-28 w-full" /> : <span className="grid h-full min-h-28 place-items-center text-muted"><ImageOff className="h-5 w-5" /></span>}
                {p.media.length > 1 && <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-[10px] font-bold text-white">{p.media.length}</span>}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
                <div className="flex flex-wrap gap-1">
                  <Badge variant={VARIANTE_STATUS[p.status]}>{ROTULO_STATUS[p.status]}</Badge>
                  <Badge variant="outline">{ROTULO_TIPO[p.kind]}</Badge>
                </div>
                <p className="line-clamp-2 text-[13px] font-semibold leading-snug">{p.caption?.trim() || "Sem legenda"}</p>
                {p.product_id && <p className="truncate text-[11.5px] text-muted">{nomeProduto.get(p.product_id) ?? "produto"}</p>}
                <p className="mt-auto text-[11.5px] text-muted">
                  {p.status === "publicado" ? `Publicado ${dataHoraUS(p.published_at)}` : p.scheduled_at ? `Para ${dataHoraUS(p.scheduled_at)}` : `Criado ${dataHoraUS(p.created_at)}`}
                </p>
                {p.status === "falhou" && p.error && <p className="line-clamp-2 text-[11.5px] text-bad">{p.error}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal aberto={aberto !== undefined && (aberto === null || !!editando || posts === null)} aoFechar={fechar} titulo={aberto === null ? "Novo post" : "Editar post"}>
        {aberto !== undefined && (aberto === null || editando) && (
          <EditorPost
            key={chave}
            post={editando}
            produtos={produtos}
            grupos={grupos}
            zernio={zernio}
            aoSalvar={(p) => {
              salvo(p);
              if (aberto === null) setAberto(p.id);
            }}
            aoApagar={(id) => {
              apagado(id);
              fechar();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
