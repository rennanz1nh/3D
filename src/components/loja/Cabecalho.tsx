"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, LayoutDashboard, Menu, PenTool, Search, ShoppingBag, Tag, X, Zap } from "lucide-react";
import { abrirCarrinho, useCarrinho, useNoNavegador } from "@/lib/loja/carrinho-local";
import { contarItens } from "@/lib/loja/carrinho";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

export type LinkMenu = { nome: string; href: string };

/**
 * Whether this browser has a panel session (the Supabase auth cookie). It only decides if the
 * Admin shortcut shows up in the header: /admin itself checks the session and the admins table on
 * the server, so a faked cookie gets nothing.
 */
const temSessaoDoPainel = () => /sb-[^=]*-auth-token/.test(document.cookie);

type ItemNav = { nome: string; href: string; filhos?: LinkMenu[]; destaque?: "sale" | "custom" };

function BuscaForm({ autoFocus, onSubmit, className }: { autoFocus?: boolean; onSubmit?: () => void; className?: string }) {
  return (
    <form action="/products" method="get" role="search" onSubmit={onSubmit} className={cn("relative", className)}>
      <label htmlFor="busca-loja" className="sr-only">
        Search products
      </label>
      <input
        id="busca-loja"
        name="q"
        type="search"
        autoFocus={autoFocus}
        placeholder="Search dragons, busts, gifts…"
        className="w-full rounded-full border-2 border-loja-line bg-loja-card py-2.5 pr-11 pl-4 text-sm text-loja-ink placeholder:text-loja-muted outline-none focus:border-loja-yellow"
      />
      <button type="submit" aria-label="Search" className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-loja-yellow text-loja-black">
        <Search size={15} strokeWidth={3} />
      </button>
    </form>
  );
}

export function Cabecalho({ categorias, colecoes }: { categorias: LinkMenu[]; colecoes: LinkMenu[] }) {
  const linhas = useCarrinho();
  const hidratado = useNoNavegador();
  const qtd = hidratado ? contarItens(linhas) : 0;
  const souAdmin = hidratado && temSessaoDoPainel();
  const caminho = usePathname();
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  const [rolou, setRolou] = useState(false);

  useEffect(() => {
    const aoRolar = () => setRolou(window.scrollY > 8);
    aoRolar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => window.removeEventListener("scroll", aoRolar);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(false);
      setBusca(false);
    };
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", esc);
    };
  }, [menu]);

  const nav: ItemNav[] = [
    { nome: "Shop all", href: "/products", filhos: categorias.length ? [{ nome: "Everything", href: "/products" }, ...categorias] : undefined },
    ...(colecoes.length ? [{ nome: "Collections", href: "/collections", filhos: colecoes.slice(0, 10) }] : []),
    { nome: "New", href: "/products?sort=newest" },
    { nome: "Sale", href: "/sale", destaque: "sale" },
    { nome: "Custom orders", href: "/custom-orders", destaque: "custom" },
    { nome: "Contact", href: "/contact-us" },
  ];

  const ativo = (href: string) => {
    const base = href.split("?")[0];
    return base === "/" ? caminho === "/" : caminho === base || caminho.startsWith(base + "/");
  };

  return (
    <header className={cn("sticky top-0 z-50 border-b transition-colors duration-300", rolou ? "border-loja-line bg-loja-bg/90 backdrop-blur-md" : "border-transparent bg-loja-bg")}>
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 md:h-20 lg:px-8">
        <button type="button" className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full text-loja-ink hover:bg-loja-card lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}>
          <Menu size={22} />
        </button>

        <Logo className="mr-auto lg:mr-6" />

        <nav className="hidden flex-1 items-center gap-1 lg:flex" aria-label="Main">
          {nav.map((item) => (
            <div key={item.nome} className="group relative">
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-bold uppercase tracking-wide transition-colors",
                  item.destaque === "sale"
                    ? "text-loja-sale hover:bg-loja-sale/10"
                    : item.destaque === "custom"
                      ? "text-loja-yellow hover:bg-loja-yellow/10"
                      : ativo(item.href)
                        ? "bg-loja-card text-loja-ink"
                        : "text-loja-ink/85 hover:bg-loja-card hover:text-loja-ink",
                )}
              >
                {item.destaque === "sale" && <Tag size={13} strokeWidth={3} />}
                {item.destaque === "custom" && <PenTool size={13} strokeWidth={3} />}
                {item.nome}
                {item.filhos && <ChevronDown size={14} className="transition-transform group-hover:rotate-180" />}
              </Link>
              {item.filhos && (
                <div className="invisible absolute top-full left-0 z-50 pt-2 opacity-0 transition-all duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <div className="min-w-[220px] rounded-2xl border border-loja-line bg-loja-card p-2 shadow-2xl shadow-black/60">
                    {item.filhos.map((f) => (
                      <Link key={f.href} href={f.href} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-loja-ink/90 hover:bg-loja-yellow hover:text-loja-black">
                        {f.nome}
                        <ChevronRight size={14} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBusca((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-loja-ink hover:bg-loja-card"
            aria-label={busca ? "Close search" : "Search"}
            aria-expanded={busca}
          >
            {busca ? <X size={20} /> : <Search size={20} />}
          </button>
          <button
            type="button"
            onClick={abrirCarrinho}
            className="relative flex h-10 items-center gap-2 rounded-full bg-loja-yellow pr-4 pl-3 text-loja-black transition-transform hover:-translate-y-0.5"
            aria-label={`Open cart, ${qtd} item${qtd === 1 ? "" : "s"}`}
          >
            <ShoppingBag size={18} strokeWidth={2.5} />
            <span className="text-sm font-extrabold tabular-nums">{qtd}</span>
          </button>
          {souAdmin && (
            <Link
              href="/admin"
              title="Painel do estúdio"
              className="flex h-10 items-center gap-2 rounded-full border-2 border-loja-line pr-3.5 pl-3 text-loja-ink transition-colors hover:border-loja-yellow hover:text-loja-yellow"
            >
              <LayoutDashboard size={18} strokeWidth={2.5} />
              <span className="hidden text-[13px] font-extrabold tracking-wide uppercase sm:inline">Admin</span>
            </Link>
          )}
        </div>
      </div>

      {busca && (
        <div className="border-t border-loja-line bg-loja-bg px-4 py-3">
          <BuscaForm autoFocus className="mx-auto max-w-2xl" onSubmit={() => setBusca(false)} />
        </div>
      )}

      {/* Mobile menu */}
      <div className={cn("fixed inset-0 z-[80] lg:hidden", menu ? "" : "pointer-events-none")} aria-hidden={!menu}>
        <div className={cn("absolute inset-0 bg-black/70 transition-opacity duration-300", menu ? "opacity-100" : "opacity-0")} onClick={() => setMenu(false)} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          inert={!menu}
          className={cn(
            "absolute inset-y-0 left-0 flex w-[86vw] max-w-[360px] flex-col border-r border-loja-line bg-loja-bg shadow-2xl transition-transform duration-300 ease-out",
            menu ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-loja-line px-4 py-3">
            <Logo onClick={() => setMenu(false)} />
            <button type="button" onClick={() => setMenu(false)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-loja-card" aria-label="Close menu">
              <X size={20} />
            </button>
          </div>
          <div className="border-b border-loja-line px-4 py-3">
            <BuscaForm onSubmit={() => setMenu(false)} />
          </div>
          <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Mobile">
            {nav.map((item) => (
              <ItemMobile key={item.nome} item={item} fechar={() => setMenu(false)} />
            ))}
          </nav>
          <div className="border-t border-loja-line p-4">
            <Link
              href="/custom-orders"
              onClick={() => setMenu(false)}
              className="flex items-center gap-3 rounded-2xl bg-loja-yellow p-4 text-loja-black"
            >
              <Zap size={22} strokeWidth={2.5} />
              <span className="text-sm leading-tight font-extrabold">
                Got an idea? <span className="block font-semibold">We&apos;ll print it for you.</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

function ItemMobile({ item, fechar }: { item: ItemNav; fechar: () => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div>
      <div className="flex items-center">
        <Link
          href={item.href}
          onClick={fechar}
          className={cn(
            "flex-1 rounded-xl px-3 py-3 text-lg font-extrabold uppercase tracking-tight",
            item.destaque === "sale" ? "text-loja-sale" : item.destaque === "custom" ? "text-loja-yellow" : "text-loja-ink",
          )}
        >
          {item.nome}
        </Link>
        {item.filhos && (
          <button type="button" onClick={() => setAberto((v) => !v)} className="flex h-11 w-11 items-center justify-center rounded-full text-loja-muted hover:bg-loja-card" aria-label={`${aberto ? "Hide" : "Show"} ${item.nome}`} aria-expanded={aberto}>
            <ChevronDown size={18} className={cn("transition-transform", aberto && "rotate-180")} />
          </button>
        )}
      </div>
      {item.filhos && aberto && (
        <div className="mb-2 ml-3 flex flex-col border-l-2 border-loja-yellow pl-3">
          {item.filhos.map((f) => (
            <Link key={f.href} href={f.href} onClick={fechar} className="py-2 text-sm font-semibold text-loja-ink/85 hover:text-loja-yellow">
              {f.nome}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
