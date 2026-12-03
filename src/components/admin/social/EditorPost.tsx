"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, Check, Copy, Download, ExternalLink, Hash, ImagePlus, Link2, Loader2, RefreshCw, Save, Send, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { atualizarStatusZernio, cancelarAgendamentoZernio, gerarLegendaIA, publicarViaZernio } from "@/app/admin/social/acoes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { mover } from "@/lib/create/artes";
import type { PostSocial } from "@/lib/loja/tipos";
import { deISO, dataHoraUS, paraISO } from "@/lib/social/calendario";
import { extrairHashtags, legendaCompleta, LIMITE_LEGENDA_IG, linhaHashtags, MAX_HASHTAGS_IG, somarGrupo, type GrupoHashtag } from "@/lib/social/hashtags";
import { ehVideo, MAX_CARROSSEL, postDoProduto, problemasParaPublicar, ROTULO_STATUS, ROTULO_TIPO, tipoPelaMidia, TIPOS_POST, VARIANTE_STATUS } from "@/lib/social/posts";
import { cn } from "@/lib/utils";
import { AreaTexto, Aviso, Campo, Contador, copiar, Selecao } from "@/components/admin/create/bits";
import { baixarUrl, carregarImagem, enviarArquivo, extensao, paraBlob, reduzir } from "@/components/admin/create/imagens";
import type { ProdutoResumo } from "./dados";

type Rascunho = Pick<PostSocial, "product_id" | "kind" | "caption" | "hashtags" | "media" | "scheduled_at">;

const vazio = (): Rascunho => ({ product_id: null, kind: "post", caption: "", hashtags: [], media: [], scheduled_at: null });

export function Midia({ url, className }: { url: string; className?: string }) {
  return ehVideo(url) ? (
    <video src={url} className={cn("object-cover", className)} muted playsInline preload="metadata" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={cn("object-cover", className)} loading="lazy" />
  );
}

export function EditorPost({
  post,
  produtos,
  grupos,
  zernio,
  aoSalvar,
  aoApagar,
  dataInicial = null,
}: {
  post: PostSocial | null;
  /** New post only: pre-filled date and time (ISO), e.g. the day clicked on the calendar. */
  dataInicial?: string | null;
  produtos: ProdutoResumo[];
  grupos: GrupoHashtag[];
  zernio: boolean;
  aoSalvar: (p: PostSocial) => void;
  aoApagar: (id: string) => void;
}) {
  const [r, setR] = useState<Rascunho>(() => (post ? { product_id: post.product_id, kind: post.kind, caption: post.caption ?? "", hashtags: post.hashtags, media: post.media, scheduled_at: post.scheduled_at } : { ...vazio(), scheduled_at: dataInicial }));
  const [atual, setAtual] = useState<PostSocial | null>(post);
  const [hashTexto, setHashTexto] = useState(linhaHashtags(r.hashtags));
  const inicial = deISO(r.scheduled_at);
  const [data, setData] = useState(inicial.data);
  const [hora, setHora] = useState(inicial.hora || "10:00");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [pedidoIA, setPedidoIA] = useState("");
  const [manual, setManual] = useState(false);
  const [permalink, setPermalink] = useState("");
  const [copiado, setCopiado] = useState(false);

  const produto = useMemo(() => produtos.find((p) => p.id === r.product_id) ?? null, [produtos, r.product_id]);
  const problemas = problemasParaPublicar({ ...r, caption: r.caption ?? "" });
  const publicado = atual?.status === "publicado";
  const legendaFinal = legendaCompleta(r.caption ?? "", r.hashtags);

  const mudar = (p: Partial<Rascunho>) => setR((x) => ({ ...x, ...p }));
  const mudarMidia = (media: string[]) => setR((x) => ({ ...x, media, kind: tipoPelaMidia(media, x.kind) }));

  const rodar = async (qual: string, f: () => Promise<void>) => {
    setErro("");
    setAviso("");
    setOcupado(qual);
    try {
      await f();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  /** Saves the draft fields (status stays unless given). */
  const salvar = async (extra: Partial<PostSocial> = {}): Promise<PostSocial> => {
    const quando = data ? paraISO(data, hora) : null;
    const linha = { ...r, caption: r.caption || null, scheduled_at: quando, platform: "instagram", updated_at: new Date().toISOString(), ...extra };
    const db = dbNavegador();
    const q = atual ? db.from("social_posts").update(linha).eq("id", atual.id) : db.from("social_posts").insert({ status: "rascunho", ...linha });
    const { data: salvo, error } = await q.select("*").single();
    if (error) throw new Error(error.message);
    const p = salvo as PostSocial;
    setAtual(p);
    setR((x) => ({ ...x, scheduled_at: p.scheduled_at }));
    aoSalvar(p);
    return p;
  };

  const enviarArquivos = (files: FileList | null) =>
    rodar("upload", async () => {
      if (!files?.length) return;
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const pasta = `social/${atual?.id ?? "novos"}`;
        if (f.type.startsWith("video/")) {
          if (f.size > 100 * 1024 * 1024) throw new Error(`${f.name}: vídeo acima de 100 MB.`);
          urls.push(await enviarArquivo(`${pasta}/${Date.now().toString(36)}.${extensao(f.name)}`, f));
        } else {
          const img = await carregarImagem(f);
          urls.push(await enviarArquivo(`${pasta}/${Date.now().toString(36)}.jpg`, await paraBlob(reduzir(img, 2160, "#fff"), "image/jpeg", 0.9)));
        }
      }
      mudarMidia([...r.media, ...urls]);
    });

  const preencherDoProduto = () => {
    if (!produto) return;
    const p = postDoProduto(produto);
    mudar({ caption: p.caption, hashtags: p.hashtags.length ? p.hashtags : r.hashtags });
    if (p.hashtags.length) setHashTexto(linhaHashtags(p.hashtags));
    if (!r.media.length) mudarMidia(p.media);
  };

  const gerarIA = () =>
    rodar("ia", async () => {
      const res = await gerarLegendaIA({ produto, pedido: pedidoIA, tipo: r.kind });
      if (!res.ok) throw new Error(res.erro);
      mudar({ caption: res.legenda, hashtags: res.hashtags });
      setHashTexto(linhaHashtags(res.hashtags));
    });

  const salvarRascunho = () =>
    rodar("salvar", async () => {
      await salvar(atual?.status === "falhou" ? { status: "rascunho", error: null } : {});
      setAviso("Salvo.");
    });

  const agendar = () =>
    rodar("agendar", async () => {
      const quando = data ? paraISO(data, hora) : null;
      if (!quando || Date.parse(quando) < Date.now() + 60_000) throw new Error("Escolha uma data e hora no futuro.");
      if (zernio) {
        if (problemas.length) throw new Error(problemas.join(" "));
        const p = await salvar();
        const res = await publicarViaZernio(p.id, true);
        if (!res.ok) throw new Error(res.erro);
        setAtual(res.post);
        aoSalvar(res.post);
        setAviso(`Agendado no Zernio para ${dataHoraUS(res.post.scheduled_at)}.`);
      } else {
        await salvar({ status: "agendado" });
        setAviso("Agendado no calendário. Sem o Zernio, publique manualmente no horário (o post aparece no Calendário).");
      }
    });

  const publicarAgora = () =>
    rodar("publicar", async () => {
      if (problemas.length) throw new Error(problemas.join(" "));
      const p = await salvar();
      const res = await publicarViaZernio(p.id, false);
      if (!res.ok) throw new Error(res.erro);
      setAtual(res.post);
      aoSalvar(res.post);
      setAviso(res.aviso ?? "Publicado no Instagram.");
    });

  const marcarPublicado = () =>
    rodar("manual", async () => {
      const link = permalink.trim();
      await salvar({ status: "publicado", published_at: new Date().toISOString(), external_id: link || null, error: null });
      setManual(false);
      setAviso("Marcado como publicado.");
    });

  const desagendar = () =>
    rodar("cancelar", async () => {
      if (!atual) return;
      if (zernio && atual.external_id) {
        const res = await cancelarAgendamentoZernio(atual.id);
        if (!res.ok) throw new Error(res.erro);
        setAtual(res.post);
        aoSalvar(res.post);
      } else await salvar({ status: "rascunho" });
      setAviso("Voltou para rascunho.");
    });

  const consultar = () =>
    rodar("status", async () => {
      if (!atual) return;
      const res = await atualizarStatusZernio(atual.id);
      if (!res.ok) throw new Error(res.erro);
      setAtual(res.post);
      aoSalvar(res.post);
      setAviso(res.aviso ?? `Status: ${ROTULO_STATUS[res.post.status]}.`);
    });

  const apagar = () =>
    rodar("apagar", async () => {
      if (!atual) return;
      if (!window.confirm("Apagar este post?")) return;
      if (zernio && atual.status === "agendado" && atual.external_id) await cancelarAgendamentoZernio(atual.id);
      const { error } = await dbNavegador().from("social_posts").delete().eq("id", atual.id);
      if (error) throw new Error(error.message);
      aoApagar(atual.id);
    });

  const icone = (qual: string, el: React.ReactNode) => (ocupado === qual ? <Loader2 className="animate-spin" /> : el);

  return (
    <div className="flex flex-col gap-4">
      {atual && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <Badge variant={VARIANTE_STATUS[atual.status]}>{ROTULO_STATUS[atual.status]}</Badge>
          {atual.scheduled_at && <span className="text-muted">agendado: {dataHoraUS(atual.scheduled_at)}</span>}
          {atual.published_at && <span className="text-muted">publicado: {dataHoraUS(atual.published_at)}</span>}
          {atual.external_id && /^https?:/.test(atual.external_id) && (
            <a href={atual.external_id} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
              ver no Instagram <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {atual.error && <span className="text-bad">{atual.error}</span>}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <Campo rotulo="Produto">
          <Selecao value={r.product_id ?? ""} onChange={(e) => mudar({ product_id: e.target.value || null })}>
            <option value="">— sem produto —</option>
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.status === "draft" ? " (rascunho)" : ""}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Tipo">
          <Selecao value={r.kind} onChange={(e) => mudar({ kind: e.target.value as PostSocial["kind"] })}>
            {TIPOS_POST.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO[t]}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>
      {produto && (
        <div className="-mt-1 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={preencherDoProduto}>
            Preencher com o produto
          </Button>
          {produto.images.filter((u) => !r.media.includes(u)).length > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => mudarMidia([...r.media, ...produto.images.filter((u) => !r.media.includes(u))].slice(0, MAX_CARROSSEL))}>
              + fotos do produto ({produto.images.filter((u) => !r.media.includes(u)).length})
            </Button>
          )}
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[12px] font-semibold text-muted">
            Mídia ({r.media.length}
            {r.kind === "carousel" ? `/${MAX_CARROSSEL}` : ""})
          </span>
          <span className="text-[11px] text-muted">Feed 1080×1080 ou 1080×1350 · story 1080×1920</span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {r.media.map((m, i) => (
            <div key={`${m}-${i}`} className="group relative overflow-hidden rounded-md border border-line bg-surface-2">
              <Midia url={m} className="aspect-square w-full" />
              <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] font-bold text-white">{i + 1}</span>
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/55 p-0.5">
                <button type="button" className="p-1 text-white disabled:opacity-30" onClick={() => mudarMidia(mover(r.media, i, -1))} disabled={i === 0} aria-label="Mover para trás">
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="p-1 text-white" onClick={() => mudarMidia(r.media.filter((_, j) => j !== i))} aria-label="Tirar">
                  <X className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="p-1 text-white disabled:opacity-30" onClick={() => mudarMidia(mover(r.media, i, 1))} disabled={i === r.media.length - 1} aria-label="Mover para frente">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-line text-center text-[11px] text-muted hover:text-ink">
            {icone("upload", <ImagePlus className="h-5 w-5" />)}
            Enviar
            <input type="file" accept="image/*,video/mp4,video/quicktime" multiple className="hidden" onChange={(e) => enviarArquivos(e.target.files)} />
          </label>
        </div>
        <div className="mt-2 flex gap-2">
          <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="ou cole o link de uma imagem (https://…)" className="h-8 text-[12.5px]" />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!/^https:\/\/\S+$/.test(linkUrl.trim())}
            onClick={() => {
              mudarMidia([...r.media, linkUrl.trim()]);
              setLinkUrl("");
            }}
          >
            <Link2 /> Adicionar
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-line p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={pedidoIA} onChange={(e) => setPedidoIA(e.target.value)} placeholder="Sobre o que é o post? (opcional, ex.: Black Friday, novas cores)" className="h-8 text-[12.5px]" />
          <Button type="button" size="sm" onClick={gerarIA} disabled={!!ocupado || (!produto && !pedidoIA.trim())}>
            {icone("ia", <Sparkles />)} Legenda com IA
          </Button>
        </div>
      </div>

      <Campo rotulo="Legenda (inglês)" dica={<span className="flex justify-between"><Contador n={legendaFinal.length} max={LIMITE_LEGENDA_IG} /><span>com as hashtags</span></span>}>
        <AreaTexto value={r.caption ?? ""} onChange={(e) => mudar({ caption: e.target.value })} className="min-h-[150px]" disabled={publicado} />
      </Campo>
      <Campo rotulo={`Hashtags (${r.hashtags.length}/${MAX_HASHTAGS_IG})`}>
        <AreaTexto
          value={hashTexto}
          onChange={(e) => {
            setHashTexto(e.target.value);
            mudar({ hashtags: extrairHashtags(e.target.value).slice(0, MAX_HASHTAGS_IG) });
          }}
          className="min-h-[80px]"
          disabled={publicado}
        />
      </Campo>
      {grupos.length > 0 && !publicado && (
        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          {grupos.map((g) => (
            <button
              key={g.id}
              type="button"
              className="inline-flex items-center gap-1 rounded-md bg-pill px-2 py-1 text-[11.5px] font-semibold text-ink hover:opacity-80"
              onClick={() => {
                const nova = somarGrupo(r.hashtags, g.tags);
                mudar({ hashtags: nova });
                setHashTexto(linhaHashtags(nova));
              }}
            >
              <Hash className="h-3 w-3" /> {g.nome}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <Campo rotulo="Data">
          <Input type="date" value={data} onChange={(e) => setData(e.target.value)} disabled={publicado} />
        </Campo>
        <Campo rotulo="Hora">
          <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} disabled={publicado} />
        </Campo>
      </div>

      {problemas.length > 0 && !publicado && (
        <Aviso tom="atencao">
          <ul className="list-inside list-disc">
            {problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Aviso>
      )}
      {aviso && <Aviso tom="bom">{aviso}</Aviso>}
      {erro && <Aviso tom="erro">{erro}</Aviso>}

      {manual && (
        <div className="rounded-lg border border-flag/60 bg-surface p-3">
          <p className="text-[13px] font-bold">Publicar manualmente</p>
          <ol className="mt-2 list-inside list-decimal space-y-2 text-[12.5px]">
            <li>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  if (await copiar(legendaFinal)) {
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 1500);
                  }
                }}
              >
                {copiado ? <Check /> : <Copy />} Copiar legenda + hashtags
              </Button>
            </li>
            <li>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  rodar("baixar", async () => {
                    let i = 0;
                    for (const m of r.media) await baixarUrl(m, `post-${String(++i).padStart(2, "0")}.${extensao(m)}`);
                  })
                }
                disabled={!r.media.length}
              >
                {icone("baixar", <Download />)} Baixar as {r.media.length} mídia(s)
              </Button>
            </li>
            <li>
              Abra o app do Instagram, crie o {ROTULO_TIPO[r.kind].toLowerCase()} na ordem acima e cole a legenda.{" "}
              <a className="underline" href="https://www.instagram.com/" target="_blank" rel="noreferrer">
                instagram.com
              </a>
            </li>
            <li className="space-y-2">
              <span>Cole o link do post (opcional) e marque como publicado:</span>
              <div className="flex gap-2">
                <Input value={permalink} onChange={(e) => setPermalink(e.target.value)} placeholder="https://www.instagram.com/p/…" className="h-8 text-[12.5px]" />
                <Button type="button" size="sm" onClick={marcarPublicado} disabled={!!ocupado}>
                  {icone("manual", <Check />)} Publicado
                </Button>
              </div>
            </li>
          </ol>
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-wrap gap-2 border-t border-line bg-bg px-4 py-3">
        {!publicado && (
          <Button type="button" variant="outline" onClick={salvarRascunho} disabled={!!ocupado}>
            {icone("salvar", <Save />)} Salvar
          </Button>
        )}
        {!publicado && (
          <Button type="button" variant="outline" onClick={agendar} disabled={!!ocupado || !data}>
            {icone("agendar", <CalendarClock />)} Agendar
          </Button>
        )}
        {!publicado && zernio && (
          <Button type="button" onClick={publicarAgora} disabled={!!ocupado || problemas.length > 0}>
            {icone("publicar", <Send />)} Publicar agora
          </Button>
        )}
        {!publicado && (
          <Button type="button" variant={zernio ? "ghost" : "default"} onClick={() => setManual((v) => !v)} disabled={!!ocupado}>
            Publicar manualmente
          </Button>
        )}
        {atual?.status === "agendado" && (
          <Button type="button" variant="ghost" onClick={desagendar} disabled={!!ocupado}>
            {icone("cancelar", <Undo2 />)} Desagendar
          </Button>
        )}
        {zernio && atual?.external_id && !/^https?:/.test(atual.external_id) && (
          <Button type="button" variant="ghost" onClick={consultar} disabled={!!ocupado}>
            {icone("status", <RefreshCw />)} Atualizar status
          </Button>
        )}
        {atual && (
          <Button type="button" variant="ghost" className="ml-auto hover:text-bad" onClick={apagar} disabled={!!ocupado}>
            {icone("apagar", <Trash2 />)} Apagar
          </Button>
        )}
      </div>
    </div>
  );
}
