"use client";

/* Reviews (Cosmetic admin-pages/Reviews): pending/approved filter, per product, stars filter, approve/hide,
   delete, and "Adicionar avaliação" to bring reviews from Etsy/eBay or a fair. */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, EyeOff, Loader2, MessageSquareQuote, Plus, Star, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { fmtDataNY } from "@/lib/admin/datas";
import type { Avaliacao, ProdutoLoja } from "@/lib/loja/tipos";
import { cn, formatNum } from "@/lib/utils";
import { AreaTexto, Campo, Carregando, Chip, EstadoVazio, ErroCarga, Folha, Seletor, useAvisos } from "../dashboard/kit";

type ProdutoMin = Pick<ProdutoLoja, "id" | "name" | "images" | "slug">;
type Situacao = "pendentes" | "aprovadas" | "todas";

export function Estrelas({ nota, className }: { nota: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`${nota} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn("h-3.5 w-3.5", i <= nota ? "fill-flag text-flag" : "text-line")} />
      ))}
    </span>
  );
}

export function Avaliacoes() {
  const { avisar, avisos } = useAvisos();
  const [lista, setLista] = useState<Avaliacao[]>([]);
  const [produtos, setProdutos] = useState<ProdutoMin[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("pendentes");
  const [produto, setProduto] = useState("");
  const [nota, setNota] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [nova, setNova] = useState(false);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [a, p] = await Promise.all([db.from("reviews").select("*").order("created_at", { ascending: false }), db.from("store_products").select("id, name, images, slug").order("name")]);
    setErro(a.error?.message ?? "");
    setLista((a.data ?? []) as Avaliacao[]);
    setProdutos((p.data ?? []) as ProdutoMin[]);
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const porId = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);
  const doProduto = useMemo(() => lista.filter((a) => (!produto || a.product_id === produto) && (nota == null || a.rating === nota)), [lista, produto, nota]);
  const visiveis = doProduto.filter((a) => (situacao === "todas" ? true : situacao === "aprovadas" ? a.approved : !a.approved));
  const pendentes = doProduto.filter((a) => !a.approved).length;
  const media = doProduto.length ? doProduto.reduce((s, a) => s + a.rating, 0) / doProduto.length : 0;

  const aprovar = async (a: Avaliacao, sim: boolean) => {
    setOcupado(a.id);
    const { error } = await dbNavegador().from("reviews").update({ approved: sim }).eq("id", a.id);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.map((x) => (x.id === a.id ? { ...x, approved: sim } : x)));
    avisar(sim ? "Aprovada: aparece na loja." : "Escondida da loja.");
  };

  const apagar = async (a: Avaliacao) => {
    if (!confirm(`Apagar a avaliação de ${a.author_name}?`)) return;
    setOcupado(a.id);
    const { error } = await dbNavegador().from("reviews").delete().eq("id", a.id);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.filter((x) => x.id !== a.id));
  };

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Loja"
        title="Avaliações"
        description="O que os clientes escrevem na página do produto. Só as aprovadas aparecem na loja."
        actions={
          produtos.length > 0 && (
            <Button onClick={() => setNova(true)}>
              <Plus /> Adicionar avaliação
            </Button>
          )
        }
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}
      {carregando ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <EstadoVazio
          icone={MessageSquareQuote}
          titulo="Nenhuma avaliação ainda"
          acao={
            produtos.length ? (
              <Button onClick={() => setNova(true)}>
                <Plus /> Adicionar primeira avaliação
              </Button>
            ) : (
              <Button asChild>
                <Link href="/admin/produtos/novo">
                  <Plus /> Criar primeiro produto
                </Link>
              </Button>
            )
          }
        >
          Quando um cliente avaliar um produto na loja, a avaliação chega aqui para você aprovar. Dá para trazer avaliações da Etsy ou do eBay manualmente.
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <Seletor value={produto} onChange={(e) => setProduto(e.target.value)} className="md:w-72">
              <option value="">Todos os produtos</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Seletor>
            <div className="v2-noscrollbar flex gap-1.5 overflow-x-auto">
              {[5, 4, 3, 2, 1].map((n) => (
                <Chip key={n} ativo={nota === n} onClick={() => setNota(nota === n ? null : n)} conta={lista.filter((a) => (!produto || a.product_id === produto) && a.rating === n).length}>
                  {n}★
                </Chip>
              ))}
            </div>
            <p className="text-[12.5px] text-muted md:ml-auto">
              Média <b className="text-ink">{formatNum(media, 1)}★</b> em {doProduto.length}
            </p>
          </div>
          <div className="mb-4 flex gap-1.5">
            <Chip ativo={situacao === "pendentes"} onClick={() => setSituacao("pendentes")} conta={pendentes}>
              Esperando aprovação
            </Chip>
            <Chip ativo={situacao === "aprovadas"} onClick={() => setSituacao("aprovadas")} conta={doProduto.length - pendentes}>
              Aprovadas
            </Chip>
            <Chip ativo={situacao === "todas"} onClick={() => setSituacao("todas")} conta={doProduto.length}>
              Todas
            </Chip>
          </div>
          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-surface py-10 text-center text-[13px] text-muted">
              {situacao === "pendentes" ? "Nada esperando aprovação." : "Nenhuma avaliação com esses filtros."}
            </p>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {visiveis.map((a) => {
                const p = porId.get(a.product_id);
                return (
                  <li key={a.id} className={cn("flex flex-col gap-2 rounded-xl border bg-surface p-4", a.approved ? "border-line" : "border-warn/50")}>
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
                        {p?.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Star className="h-4 w-4 text-muted" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/admin/produtos/${a.product_id}`} className="block truncate text-[12px] font-semibold text-muted hover:underline">
                          {p?.name ?? "Produto apagado"}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2">
                          <Estrelas nota={a.rating} />
                          <span className="text-[13px] font-bold">{a.author_name}</span>
                          <span className="text-[11.5px] text-muted">{fmtDataNY(a.created_at)}</span>
                        </div>
                      </div>
                      <Badge variant={a.approved ? "good" : "warn"}>{a.approved ? "Na loja" : "Pendente"}</Badge>
                    </div>
                    {a.title && <p className="text-[14px] font-bold">{a.title}</p>}
                    {a.body && <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted">{a.body}</p>}
                    <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-2">
                      {a.approved ? (
                        <Button size="sm" variant="outline" disabled={ocupado === a.id} onClick={() => aprovar(a, false)}>
                          <EyeOff /> Esconder
                        </Button>
                      ) : (
                        <Button size="sm" disabled={ocupado === a.id} onClick={() => aprovar(a, true)}>
                          {ocupado === a.id ? <Loader2 className="animate-spin" /> : <Check />} Aprovar
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-bad" disabled={ocupado === a.id} onClick={() => apagar(a)}>
                        <Trash2 /> Apagar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <NovaAvaliacao
        aberta={nova}
        aoFechar={() => setNova(false)}
        produtos={produtos}
        produtoInicial={produto}
        aoSalvar={(a) => {
          setLista((l) => [a, ...l]);
          setSituacao(a.approved ? "aprovadas" : "pendentes");
          avisar("Avaliação adicionada.");
        }}
        aoErro={(m) => avisar(m, "erro")}
      />
    </div>
  );
}

function NovaAvaliacao({
  aberta, aoFechar, produtos, produtoInicial, aoSalvar, aoErro,
}: { aberta: boolean; aoFechar: () => void; produtos: ProdutoMin[]; produtoInicial: string; aoSalvar: (a: Avaliacao) => void; aoErro: (m: string) => void }) {
  const [f, setF] = useState({ product_id: "", author_name: "", rating: 5, title: "", body: "", approved: true });
  const [salvando, setSalvando] = useState(false);
  const alvo = f.product_id || produtoInicial;
  const salvar = async () => {
    if (!alvo || !f.author_name.trim()) return aoErro("Escolha o produto e escreva o nome de quem avaliou.");
    setSalvando(true);
    const { data, error } = await dbNavegador()
      .from("reviews")
      .insert({ product_id: alvo, author_name: f.author_name.trim(), rating: f.rating, title: f.title.trim() || null, body: f.body.trim() || null, approved: f.approved })
      .select("*")
      .single();
    setSalvando(false);
    if (error) return aoErro(error.message);
    aoSalvar(data as Avaliacao);
    setF({ product_id: "", author_name: "", rating: 5, title: "", body: "", approved: true });
    aoFechar();
  };
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Adicionar avaliação"
      subtitulo="Para trazer avaliações da Etsy, do eBay ou de quem comprou na feira."
      largura="max-w-lg"
      rodape={
        <Button className="w-full" onClick={salvar} disabled={salvando}>
          {salvando ? <Loader2 className="animate-spin" /> : <Check />} Salvar avaliação
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Campo rotulo="Produto *">
          <Seletor value={alvo} onChange={(e) => setF({ ...f, product_id: e.target.value })}>
            <option value="">Escolha…</option>
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Seletor>
        </Campo>
        <Campo rotulo="Nome de quem avaliou *">
          <Input value={f.author_name} onChange={(e) => setF({ ...f, author_name: e.target.value })} placeholder="Jessica M." />
        </Campo>
        <Campo rotulo="Nota">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setF({ ...f, rating: n })} aria-label={`${n} estrelas`} className="p-1">
                <Star className={cn("h-7 w-7", n <= f.rating ? "fill-flag text-flag" : "text-line")} />
              </button>
            ))}
          </div>
        </Campo>
        <Campo rotulo="Título">
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Love it!" />
        </Campo>
        <Campo rotulo="Texto">
          <AreaTexto value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={5} />
        </Campo>
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input type="checkbox" checked={f.approved} onChange={(e) => setF({ ...f, approved: e.target.checked })} className="h-4 w-4 accent-[var(--v2-flag)]" />
          Já aprovar (aparece na loja)
        </label>
      </div>
    </Folha>
  );
}
