"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { ehOrdem, filtrarProdutos, ORDENS, type Filtro, type Grupo, type NotaProduto, type Ordem, type ProdutoVitrine } from "@/lib/loja/vitrine";
import { cn } from "@/lib/utils";
import { CartaoProduto } from "./CartaoProduto";

const INICIAL = 12;
const PASSO = 12;

type Props = {
  produtos: ProdutoVitrine[];
  notas?: Record<string, NotaProduto>;
  categorias: Grupo[];
  colecoes?: Grupo[];
  /** Slot shown after the first 8 cards (Cosmetic's mid banner). */
  meio?: React.ReactNode;
  /** Hide filters that the page already fixes (e.g. on /collections/[x]). */
  fixo?: Pick<Filtro, "colecao" | "soPromocao">;
  semBusca?: boolean;
};

function Grade({
  produtos,
  notas = {},
  categorias,
  colecoes = [],
  meio,
  fixo,
  semBusca,
  filtro,
  texto,
  mudar,
  mudarTexto,
}: Props & { filtro: Filtro; texto: string; mudar: (f: Partial<Filtro>) => void; mudarTexto: (t: string) => void }) {
  const [visiveis, setVisiveis] = useState(INICIAL);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const chaveFiltro = JSON.stringify(filtro);
  const [chaveAnterior, setChaveAnterior] = useState(chaveFiltro);
  // New filter → start again from the first page (state adjusted during render, no effect needed).
  if (chaveAnterior !== chaveFiltro) {
    setChaveAnterior(chaveFiltro);
    setVisiveis(INICIAL);
  }

  const lista = useMemo(() => filtrarProdutos(produtos, { ...filtro, ...fixo }), [produtos, filtro, fixo]);
  const mostrados = lista.slice(0, visiveis);
  const ativos = [filtro.q, filtro.categoria, !fixo?.colecao && filtro.colecao].filter(Boolean).length;
  const limpar = () => {
    mudarTexto("");
    mudar({ q: undefined, categoria: undefined, colecao: fixo?.colecao ? filtro.colecao : undefined });
  };

  const seletor = "appearance-none rounded-full border-2 border-loja-line bg-loja-card py-2 pr-9 pl-4 text-sm font-semibold text-loja-ink outline-none focus:border-loja-yellow";

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {!semBusca && (
          <div className="relative md:w-80">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-loja-muted" />
            <input
              type="search"
              value={texto}
              onChange={(e) => mudarTexto(e.target.value)}
              placeholder="Search the shop…"
              aria-label="Search products"
              className="w-full rounded-full border-2 border-loja-line bg-loja-card py-2.5 pr-10 pl-10 text-sm text-loja-ink outline-none placeholder:text-loja-muted focus:border-loja-yellow"
            />
            {texto && (
              <button type="button" onClick={() => mudarTexto("")} className="absolute top-1/2 right-3 -translate-y-1/2 text-loja-muted hover:text-loja-ink" aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 md:ml-auto">
          {colecoes.length > 0 && !fixo?.colecao && (
            <button
              type="button"
              onClick={() => setFiltrosAbertos((v) => !v)}
              className={cn("inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold md:hidden", filtrosAbertos ? "border-loja-yellow text-loja-yellow" : "border-loja-line")}
              aria-expanded={filtrosAbertos}
            >
              <SlidersHorizontal size={15} /> Filters{ativos ? ` (${ativos})` : ""}
            </button>
          )}
          {colecoes.length > 0 && !fixo?.colecao && (
            <div className={cn("relative", filtrosAbertos ? "block" : "hidden md:block")}>
              <select value={filtro.colecao ?? ""} onChange={(e) => mudar({ colecao: e.target.value || undefined })} className={seletor} aria-label="Collection">
                <option value="">All collections</option>
                {colecoes.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nome} ({c.total})
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-loja-yellow" />
            </div>
          )}
          <div className="relative ml-auto md:ml-0">
            <select value={filtro.ordem ?? "featured"} onChange={(e) => mudar({ ordem: ehOrdem(e.target.value) ? e.target.value : undefined })} className={seletor} aria-label="Sort by">
              {ORDENS.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-loja-yellow" />
          </div>
        </div>
      </div>

      {categorias.length > 0 && (
        <div className="sem-barra -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter by category">
          {[{ slug: "", nome: "All", total: produtos.length, imagem: null } as Grupo, ...categorias].map((c) => {
            const ativo = (filtro.categoria ?? "") === c.slug;
            return (
              <button
                key={c.slug || "todos"}
                type="button"
                onClick={() => mudar({ categoria: c.slug || undefined })}
                aria-pressed={ativo}
                className={cn(
                  "shrink-0 rounded-full border-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors",
                  ativo ? "border-loja-yellow bg-loja-yellow text-loja-black" : "border-loja-line text-loja-ink hover:border-loja-ink",
                )}
              >
                {c.nome} <span className={ativo ? "text-loja-black/60" : "text-loja-muted"}>{c.total}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-5 mb-4 flex items-center justify-between text-sm text-loja-muted">
        <p aria-live="polite">
          {lista.length} product{lista.length === 1 ? "" : "s"}
          {filtro.q ? ` for “${filtro.q}”` : ""}
        </p>
        {ativos > 0 && (
          <button type="button" onClick={limpar} className="font-semibold text-loja-yellow hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {lista.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-loja-line px-6 py-16 text-center">
          <p className="titulo-loja text-3xl">Nothing matches… yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-loja-muted">Try another word or category — or ask us to print exactly what you have in mind.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={limpar} className="rounded-full border-2 border-loja-ink px-5 py-2.5 text-xs font-extrabold uppercase">
              Clear filters
            </button>
            <Link href="/custom-orders" className="rounded-full bg-loja-yellow px-5 py-2.5 text-xs font-extrabold uppercase text-loja-black">
              Request a custom print
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-4 2xl:grid-cols-5">
            {mostrados.slice(0, 8).map((p, i) => (
              <CartaoProduto key={p.id} produto={p} nota={notas[p.id]} prioridade={i < 4} />
            ))}
          </div>
          {meio && mostrados.length >= 8 && <div className="my-10">{meio}</div>}
          {mostrados.length > 8 && (
            <div className={cn("grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-4 2xl:grid-cols-5", !(meio && mostrados.length >= 8) && "mt-8")}>
              {mostrados.slice(8).map((p) => (
                <CartaoProduto key={p.id} produto={p} nota={notas[p.id]} />
              ))}
            </div>
          )}
          {visiveis < lista.length && (
            <div className="mt-10 flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-loja-muted">
                Showing {mostrados.length} of {lista.length}
              </p>
              <div className="h-1 w-48 overflow-hidden rounded-full bg-loja-card-2">
                <div className="h-full bg-loja-yellow" style={{ width: `${(mostrados.length / lista.length) * 100}%` }} />
              </div>
              <button type="button" onClick={() => setVisiveis((v) => v + PASSO)} className="mt-2 rounded-full bg-loja-ink px-8 py-3.5 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow">
                Load more
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Home / collection version: filters live in component state. */
export function NavegadorProdutos(props: Props & { inicial?: Filtro }) {
  const [filtro, setFiltro] = useState<Filtro>(props.inicial ?? {});
  const [texto, setTexto] = useState(props.inicial?.q ?? "");
  return (
    <Grade
      {...props}
      filtro={filtro}
      texto={texto}
      mudar={(f) => setFiltro((a) => ({ ...a, ...f }))}
      mudarTexto={(t) => {
        setTexto(t);
        setFiltro((a) => ({ ...a, q: t.trim() || undefined }));
      }}
    />
  );
}

const lerFiltro = (p: URLSearchParams): Filtro => {
  const ordem = p.get("sort");
  return {
    q: p.get("q")?.trim() || undefined,
    categoria: p.get("category") || undefined,
    colecao: p.get("collection") || undefined,
    ordem: ehOrdem(ordem) ? (ordem as Ordem) : undefined,
  };
};

/** /products version: filters live in the URL (?q=&category=&collection=&sort=) so links and the
    header search work; updated with history.replaceState, so nothing is refetched from the server. */
export function NavegadorProdutosUrl(props: Props) {
  const params = useSearchParams();
  const filtro = useMemo(() => lerFiltro(new URLSearchParams(params.toString())), [params]);
  const [texto, setTexto] = useState(filtro.q ?? "");
  const [qAnterior, setQAnterior] = useState(filtro.q ?? "");
  if ((filtro.q ?? "") !== qAnterior) {
    // The header search changed ?q= while this page was open.
    setQAnterior(filtro.q ?? "");
    if ((filtro.q ?? "") !== texto.trim()) setTexto(filtro.q ?? "");
  }

  const escrever = (f: Filtro) => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.categoria) p.set("category", f.categoria);
    if (f.colecao) p.set("collection", f.colecao);
    if (f.ordem && f.ordem !== "featured") p.set("sort", f.ordem);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };

  return (
    <Grade
      {...props}
      filtro={filtro}
      texto={texto}
      mudar={(f) => escrever({ ...filtro, ...f })}
      mudarTexto={(t) => {
        setTexto(t);
        escrever({ ...filtro, q: t.trim() || undefined });
      }}
    />
  );
}
