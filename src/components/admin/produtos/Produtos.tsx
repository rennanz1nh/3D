"use client";

/* Store products list (Cosmetic admin-pages/Products): search, quick filters with counts, category, sort,
   selection with bulk actions, publish toggle, CSV export, phone cards + desktop table. Starts empty. */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Boxes, CheckSquare, Download, Loader2, Package, Plus, Search, Store, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dbNavegador } from "@/lib/db/cliente";
import { margemDe, STATUS_PRODUTO_LABEL, type ModeloImportavel } from "@/lib/admin/produto";
import { casaBusca, paraCsv } from "@/lib/admin/texto";
import { medidasTexto, precoFinal, type ProdutoLoja } from "@/lib/loja/tipos";
import { cn, formatNum, formatPct, formatUSD } from "@/lib/utils";
import { baixarArquivo, Carregando, Chip, EstadoVazio, ErroCarga, Seletor, useAvisos } from "../dashboard/kit";
import { apagarFotos } from "./fotos-upload";
import { ImportarModelo } from "./ImportarModelo";

type Linha = ProdutoLoja & { vendidos: number };

const FILTROS = [
  { id: "na-loja", rotulo: "Na loja", f: (p: Linha) => p.store_visible && p.status === "active" },
  { id: "fora", rotulo: "Fora da loja", f: (p: Linha) => !(p.store_visible && p.status === "active") && p.status !== "archived" },
  { id: "sem-foto", rotulo: "Sem foto", f: (p: Linha) => !p.images?.length },
  { id: "sem-preco", rotulo: "Sem preço", f: (p: Linha) => !(Number(p.price) > 0) },
  { id: "sem-custo", rotulo: "Sem custo", f: (p: Linha) => p.cost == null },
  { id: "estoque-baixo", rotulo: "Estoque baixo", f: (p: Linha) => !p.made_to_order && p.stock <= 3 && p.status !== "archived" },
  { id: "sob-encomenda", rotulo: "Sob encomenda", f: (p: Linha) => p.made_to_order },
  { id: "destaque", rotulo: "Destaque", f: (p: Linha) => p.featured },
  { id: "arquivados", rotulo: "Arquivados", f: (p: Linha) => p.status === "archived" },
] as const;
type Filtro = (typeof FILTROS)[number]["id"];

const ORDENS = {
  recentes: { rotulo: "Mais recentes", f: (a: Linha, b: Linha) => b.updated_at.localeCompare(a.updated_at) },
  nome: { rotulo: "Nome (A–Z)", f: (a: Linha, b: Linha) => a.name.localeCompare(b.name, "en") },
  preco: { rotulo: "Maior preço", f: (a: Linha, b: Linha) => precoFinal(b) - precoFinal(a) },
  vendidos: { rotulo: "Mais vendidos", f: (a: Linha, b: Linha) => b.vendidos - a.vendidos },
  estoque: { rotulo: "Menor estoque", f: (a: Linha, b: Linha) => a.stock - b.stock },
} as const;
type Ordem = keyof typeof ORDENS;

export function Produtos({ modelos, filtroInicial }: { modelos: ModeloImportavel[]; filtroInicial?: string | null }) {
  const router = useRouter();
  const { avisar, avisos } = useAvisos();
  const [lista, setLista] = useState<Linha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro | null>(FILTROS.some((f) => f.id === filtroInicial) ? (filtroInicial as Filtro) : null);
  const [categoria, setCategoria] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [selecionando, setSelecionando] = useState(false);
  const [selecao, setSelecao] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [importar, setImportar] = useState(false);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [p, v] = await Promise.all([db.from("store_products").select("*").order("updated_at", { ascending: false }), db.from("order_items").select("product_id, quantity")]);
    if (p.error) setErro(p.error.message);
    else setErro("");
    const vendidos = new Map<string, number>();
    for (const i of (v.data ?? []) as { product_id: string | null; quantity: number }[]) if (i.product_id) vendidos.set(i.product_id, (vendidos.get(i.product_id) ?? 0) + (Number(i.quantity) || 0));
    setLista(((p.data ?? []) as ProdutoLoja[]).map((x) => ({ ...x, vendidos: vendidos.get(x.id) ?? 0 })));
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const categorias = useMemo(() => [...new Set(lista.map((p) => p.category).filter((c): c is string => !!c))].sort(), [lista]);
  const base = useMemo(
    () => lista.filter((p) => (!categoria || p.category === categoria) && casaBusca(busca, [p.name, p.sku, p.slug, p.category, p.material, ...(p.tags ?? []), ...(p.collections ?? [])])),
    [lista, busca, categoria]
  );
  const visiveis = useMemo(() => {
    const f = FILTROS.find((x) => x.id === filtro);
    // Archived products only show in their own filter.
    const l = f ? base.filter(f.f) : base.filter((p) => p.status !== "archived");
    return [...l].sort(ORDENS[ordem].f);
  }, [base, filtro, ordem]);
  const usados = useMemo(() => new Map(lista.filter((p) => p.studio_slug).map((p) => [p.studio_slug!, p.name])), [lista]);

  const alternarSelecao = (id: string) =>
    setSelecao((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const atualizar = async (ids: string[], dados: Partial<ProdutoLoja>, msg: string) => {
    setOcupado(ids.length === 1 ? ids[0] : "lote");
    const { error } = await dbNavegador()
      .from("store_products")
      .update({ ...dados, updated_at: new Date().toISOString() })
      .in("id", ids);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.map((p) => (ids.includes(p.id) ? { ...p, ...dados } : p)));
    avisar(msg);
    router.refresh();
  };

  const publicar = (ids: string[], sim: boolean) => {
    if (sim) {
      const semPreco = lista.filter((p) => ids.includes(p.id) && !(Number(p.price) > 0));
      if (semPreco.length) return avisar(`Sem preço: ${semPreco.map((p) => p.name).join(", ")}. Preencha antes de enviar para a loja.`, "erro");
      return atualizar(ids, { store_visible: true, status: "active" }, ids.length > 1 ? `${ids.length} produtos enviados para a loja.` : "Enviado para a loja.");
    }
    return atualizar(ids, { store_visible: false }, ids.length > 1 ? `${ids.length} produtos tirados da loja.` : "Tirado da loja.");
  };

  const apagar = async (ids: string[]) => {
    const nomes = lista.filter((p) => ids.includes(p.id)).map((p) => p.name);
    if (!confirm(`Apagar ${ids.length === 1 ? `“${nomes[0]}”` : `${ids.length} produtos`}? As avaliações também somem; pedidos antigos continuam.`)) return;
    setOcupado("lote");
    const { error } = await dbNavegador().from("store_products").delete().in("id", ids);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    void apagarFotos(lista.filter((p) => ids.includes(p.id)).flatMap((p) => p.images ?? []));
    setLista((l) => l.filter((p) => !ids.includes(p.id)));
    setSelecao(new Set());
    avisar(ids.length === 1 ? "Produto apagado." : `${ids.length} produtos apagados.`);
  };

  const exportar = () => {
    const cab = ["SKU", "Nome", "Slug", "Status", "Na loja", "Preço", "Promo", "Custo", "Estoque", "Sob encomenda", "Categoria", "Coleções", "Tamanho", "Medidas", "Peso (g)", "Material", "Cores", "Tags", "Hashtags", "Vendidos", "Foto"];
    const linhas = visiveis.map((p) => [
      p.sku, p.name, p.slug, STATUS_PRODUTO_LABEL[p.status], p.store_visible ? "sim" : "não", p.price, p.sale_price, p.cost, p.stock, p.made_to_order ? "sim" : "não", p.category,
      (p.collections ?? []).join("; "), p.size_label, medidasTexto(p), p.weight_g, p.material, (p.colors ?? []).join("; "), (p.tags ?? []).join("; "), (p.hashtags ?? []).join(" "), p.vendidos, p.images?.[0],
    ]);
    baixarArquivo(`produtos-${new Date().toISOString().slice(0, 10)}.csv`, paraCsv([cab, ...linhas]));
  };

  const acoesTopo = (
    <>
      {lista.length > 0 && (
        <Button variant="outline" onClick={exportar} className="max-md:hidden">
          <Download /> Exportar CSV
        </Button>
      )}
      {modelos.length > 0 && (
        <Button variant="outline" onClick={() => setImportar(true)}>
          <Boxes /> Importar de um Modelo 3D
        </Button>
      )}
      <Button asChild>
        <Link href="/admin/produtos/novo">
          <Plus /> Novo produto
        </Link>
      </Button>
    </>
  );

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Loja"
        title="Produtos"
        description="Os produtos da loja online e dos marketplaces. Envie para a loja quando estiver pronto."
        actions={acoesTopo}
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}

      {carregando ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <EstadoVazio
          icone={Package}
          titulo="Nenhum produto na loja ainda"
          acao={
            <>
              <Button asChild>
                <Link href="/admin/produtos/novo">
                  <Plus /> Criar primeiro produto
                </Link>
              </Button>
              {modelos.length > 0 && (
                <Button variant="outline" onClick={() => setImportar(true)}>
                  <Boxes /> Importar de um Modelo 3D
                </Button>
              )}
            </>
          }
        >
          Cadastre fotos, preço, medidas e tags. Se o produto já existe no estúdio ({modelos.length} modelo{modelos.length === 1 ? "" : "s"}), importe e os dados de impressão e custo vêm prontos.
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, SKU, tag ou coleção" className="pl-8" />
            </div>
            <div className="flex gap-2">
              {categorias.length > 0 && (
                <Seletor value={categoria} onChange={(e) => setCategoria(e.target.value)} className="min-w-0 flex-1 md:w-44">
                  <option value="">Todas as categorias</option>
                  {categorias.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Seletor>
              )}
              <Seletor value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className="min-w-0 flex-1 md:w-40">
                {(Object.keys(ORDENS) as Ordem[]).map((o) => (
                  <option key={o} value={o}>
                    {ORDENS[o].rotulo}
                  </option>
                ))}
              </Seletor>
              <Button
                variant={selecionando ? "default" : "outline"}
                size="icon"
                title="Selecionar vários"
                onClick={() => {
                  setSelecionando((v) => !v);
                  setSelecao(new Set());
                }}
              >
                <CheckSquare />
              </Button>
            </div>
          </div>
          <div className="v2-noscrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            <Chip ativo={filtro === null} onClick={() => setFiltro(null)} conta={base.filter((p) => p.status !== "archived").length}>
              Todos
            </Chip>
            {FILTROS.map((f) => (
              <Chip key={f.id} ativo={filtro === f.id} onClick={() => setFiltro(filtro === f.id ? null : f.id)} conta={base.filter(f.f).length}>
                {f.rotulo}
              </Chip>
            ))}
          </div>

          {selecionando && (
            <div className="sticky top-14 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-flag bg-surface px-3 py-2">
              <span className="text-[13px] font-semibold">{selecao.size} selecionado(s)</span>
              <Button variant="ghost" size="sm" onClick={() => setSelecao(selecao.size === visiveis.length ? new Set() : new Set(visiveis.map((p) => p.id)))}>
                {selecao.size === visiveis.length ? "Limpar" : "Todos"}
              </Button>
              <div className="flex-1" />
              <Button size="sm" disabled={!selecao.size || !!ocupado} onClick={() => publicar([...selecao], true)}>
                <Store /> Enviar para a loja
              </Button>
              <Button size="sm" variant="outline" disabled={!selecao.size || !!ocupado} onClick={() => publicar([...selecao], false)}>
                Tirar da loja
              </Button>
              <Button size="sm" variant="outline" disabled={!selecao.size || !!ocupado} onClick={() => atualizar([...selecao], { status: "archived", store_visible: false }, "Arquivado(s).")}>
                <Archive /> Arquivar
              </Button>
              <Button size="sm" variant="destructive" disabled={!selecao.size || !!ocupado} onClick={() => apagar([...selecao])}>
                <Trash2 /> Apagar
              </Button>
            </div>
          )}

          {visiveis.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface py-10 text-center text-[13px] text-muted">
              Nenhum produto com esses filtros.{" "}
              <button
                type="button"
                className="font-semibold text-accent underline"
                onClick={() => {
                  setBusca("");
                  setFiltro(null);
                  setCategoria("");
                }}
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              {/* Phones */}
              <ul className="flex flex-col gap-2 md:hidden">
                {visiveis.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
                    {selecionando && <Caixa marcada={selecao.has(p.id)} aoMudar={() => alternarSelecao(p.id)} />}
                    <Link href={`/admin/produtos/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <Miniatura url={p.images?.[0]} className="h-16 w-16" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold">{p.name}</span>
                        <span className="v2-mono block truncate text-[11px] text-muted">{p.sku || "sem SKU"}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Preco p={p} />
                          <EstadoLoja p={p} />
                        </span>
                      </span>
                    </Link>
                    <span className="text-right text-[11px] text-muted">
                      {p.made_to_order ? "encomenda" : (
                        <b className={cn("text-[13px]", p.stock <= 3 ? "text-bad" : "text-ink")}>{p.stock}</b>
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Desktop */}
              <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {selecionando && <TableHead className="w-10" />}
                      <TableHead className="w-16" />
                      <TableHead>Produto</TableHead>
                      <TableHead>Preço</TableHead>
                      <TableHead>Custo / margem</TableHead>
                      <TableHead>Estoque</TableHead>
                      <TableHead>Vendidos</TableHead>
                      <TableHead>Loja</TableHead>
                      <TableHead className="text-right">Ação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visiveis.map((p) => {
                      const m = margemDe(precoFinal(p) || null, p.cost);
                      const naLoja = p.store_visible && p.status === "active";
                      return (
                        <TableRow key={p.id} className="cursor-pointer" onClick={(e) => !(e.target as HTMLElement).closest("button,a,input") && router.push(`/admin/produtos/${p.id}`)}>
                          {selecionando && (
                            <TableCell>
                              <Caixa marcada={selecao.has(p.id)} aoMudar={() => alternarSelecao(p.id)} />
                            </TableCell>
                          )}
                          <TableCell className="py-2">
                            <Miniatura url={p.images?.[0]} className="h-12 w-12" />
                          </TableCell>
                          <TableCell className="max-w-[340px]">
                            <Link href={`/admin/produtos/${p.id}`} className="block truncate text-[13.5px] font-bold hover:underline">
                              {p.name}
                            </Link>
                            <span className="v2-mono block truncate text-[11px] text-muted">
                              {[p.sku || "sem SKU", p.category, p.size_label].filter(Boolean).join(" · ")}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Preco p={p} />
                          </TableCell>
                          <TableCell className="text-[12.5px]">
                            {p.cost != null ? formatUSD(Number(p.cost)) : <span className="text-muted">—</span>}
                            {m != null && <span className={cn("ml-1.5 font-semibold", m < 0.3 ? "text-warn" : "text-good")}>{formatPct(m, 0)}</span>}
                          </TableCell>
                          <TableCell className="text-[12.5px]">
                            {p.made_to_order ? (
                              <span className="text-muted">Sob encomenda{p.stock > 0 ? ` (+${p.stock})` : ""}</span>
                            ) : (
                              <span className={cn("font-bold", p.stock <= 0 ? "text-bad" : p.stock <= 3 ? "text-warn" : "")}>{p.stock <= 0 ? "Esgotado" : p.stock}</span>
                            )}
                          </TableCell>
                          <TableCell className="tabular-nums">{formatNum(p.vendidos, 0)}</TableCell>
                          <TableCell>
                            <EstadoLoja p={p} />
                          </TableCell>
                          <TableCell className="text-right">
                            {p.status !== "archived" && (
                              <Button size="sm" variant={naLoja ? "outline" : "default"} disabled={ocupado === p.id} onClick={() => publicar([p.id], !naLoja)}>
                                {ocupado === p.id ? <Loader2 className="animate-spin" /> : naLoja ? <X /> : <Store />}
                                {naLoja ? "Tirar" : "Enviar para a loja"}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-[12px] text-muted">
                {visiveis.length} de {lista.length} produto(s)
              </p>
            </>
          )}
        </>
      )}

      <ImportarModelo
        aberta={importar}
        aoFechar={() => setImportar(false)}
        modelos={modelos}
        usados={usados}
        aoEscolher={(m) => router.push(`/admin/produtos/novo?modelo=${encodeURIComponent(m.slug)}`)}
      />
    </div>
  );
}

function Miniatura({ url, className }: { url?: string; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Package className="h-5 w-5 text-muted" strokeWidth={1.4} />
      )}
    </span>
  );
}

function Preco({ p }: { p: ProdutoLoja }) {
  if (!(Number(p.price) > 0)) return <span className="text-[12.5px] text-muted">sem preço</span>;
  const promo = p.sale_price != null && p.price != null && p.sale_price > 0 && p.sale_price < p.price;
  return (
    <span className="text-[13px] font-bold tabular-nums">
      {formatUSD(precoFinal(p))}
      {promo && <span className="ml-1 text-[11px] font-medium text-muted line-through">{formatUSD(Number(p.price))}</span>}
    </span>
  );
}

function EstadoLoja({ p }: { p: ProdutoLoja }) {
  if (p.status === "archived") return <Badge variant="muted">Arquivado</Badge>;
  if (p.store_visible && p.status === "active")
    return (
      <span className="flex flex-wrap gap-1">
        <Badge variant="good">Na loja</Badge>
        {p.featured && <Badge>Destaque</Badge>}
      </span>
    );
  return <Badge variant="outline">{p.store_visible ? "Rascunho" : "Fora da loja"}</Badge>;
}

function Caixa({ marcada, aoMudar }: { marcada: boolean; aoMudar: () => void }) {
  return <input type="checkbox" checked={marcada} onChange={aoMudar} className="h-4 w-4 shrink-0 accent-[var(--v2-flag)]" aria-label="Selecionar" />;
}
