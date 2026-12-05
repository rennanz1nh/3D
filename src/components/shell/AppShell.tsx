"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, Menu, Moon, PanelLeft, Sun, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ImpressoraP2S } from "./ImpressoraP2S";
import { Logo, LogoMark } from "./logo";
import { SECTIONS, TABS, TOPO, itemActive, ramoActive, type NavItem } from "./nav";
import { NAV_KEY, RAIL_KEY, THEME_KEY, usePref, writePref } from "./prefs";
import { Sair } from "./Sair";

function Glyph({ item, slot = 28 }: { item: NavItem; slot?: number }) {
  const Icon = item.icon;
  return (
    <span className="inline-flex shrink-0 items-center justify-center" style={{ width: slot, height: slot }}>
      <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
    </span>
  );
}

/** One side-menu link, plus its sub-items indented underneath. */
function ItemMenu({ item, pathname, rail, nivel = 0 }: { item: NavItem; pathname: string; rail: boolean; nivel?: number }) {
  const on = itemActive(pathname, item);
  const filhos = item.filhos ?? [];
  return (
    <>
      <Link
        href={item.url}
        title={item.title}
        aria-current={on ? "page" : undefined}
        className={cn(
          "relative flex h-10 items-center gap-[11px] rounded-[10px] transition-colors",
          nivel > 0 ? "text-[13px]" : "text-[13.5px]",
          rail ? "justify-center" : "pl-3 pr-2.5",
          on ? "bg-active font-bold text-ink shadow-[0_0_0_1px_var(--v2-border)]" : "font-medium text-muted hover:bg-surface-2 hover:text-ink"
        )}
        style={!rail && nivel > 0 ? { marginLeft: 14 + (nivel - 1) * 12 } : undefined}
      >
        <span className={cn("absolute bottom-[9px] left-0 top-[9px] w-[3px] rounded-r", on ? "bg-flag" : "bg-transparent")} />
        <Glyph item={item} slot={nivel > 0 && !rail ? 24 : 28} />
        {!rail && <span className="min-w-0 flex-1 truncate">{item.title}</span>}
      </Link>
      {filhos.map((filho) => (
        <ItemMenu key={filho.url} item={filho} pathname={pathname} rail={rail} nivel={nivel + 1} />
      ))}
    </>
  );
}

export function AppShell({ children, printer, amsCores, email }: { children: React.ReactNode; printer: string; amsCores?: string[]; email?: string }) {
  const pathname = usePathname();
  const theme = usePref(THEME_KEY);
  const dark = theme === "dark";
  const rail = usePref(RAIL_KEY) === "1";
  const fechadas = (usePref(NAV_KEY) ?? "").split(" ").filter(Boolean);
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  const toggleDark = () => writePref(THEME_KEY, dark ? "light" : "dark");
  const alternarSecao = (id: string) => writePref(NAV_KEY, (fechadas.includes(id) ? fechadas.filter((x) => x !== id) : [...fechadas, id]).join(" "));
  const iconBtn = "flex h-11 w-11 items-center justify-center rounded-[10px] text-muted hover:bg-surface-2 hover:text-ink md:h-[38px] md:w-[38px]";

  return (
    <div data-menu-open={menuOpen} className="flex min-h-screen w-full bg-bg text-ink">
      <aside
        aria-label="Menu principal"
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-side transition-[width] duration-200 md:flex"
        style={{ width: rail ? 72 : 248 }}
      >
        <Link href="/admin" className={cn("flex h-16 shrink-0 items-center border-b border-line", rail ? "justify-center" : "px-4")}>
          {rail ? <LogoMark /> : <Logo />}
        </Link>

        <nav className="v2-noscrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-3.5">
          {SECTIONS.map((section) => {
            // Collapsed groups only hide their links when the menu is wide: the rail has no titles to click.
            const fechada = !rail && fechadas.includes(section.id);
            const temAtivo = section.items.some((i) => ramoActive(pathname, i));
            return (
              <div key={section.id} className="flex flex-col gap-0.5">
                {rail ? (
                  <div className="mx-2 mb-2 h-px bg-line" />
                ) : (
                  <button
                    type="button"
                    onClick={() => alternarSecao(section.id)}
                    aria-expanded={!fechada}
                    title={fechada ? `Abrir ${section.title}` : `Recolher ${section.title}`}
                    className="group mb-1.5 flex h-6 items-center gap-1 rounded-[7px] px-2.5 text-left hover:bg-surface-2"
                  >
                    <ChevronDown className={cn("h-3 w-3 shrink-0 text-muted transition-transform duration-200", fechada && "-rotate-90")} strokeWidth={2.4} />
                    <span className={cn("v2-mono min-w-0 flex-1 truncate text-[10px] uppercase tracking-[0.18em]", fechada && temAtivo ? "text-accent" : "text-muted group-hover:text-ink")}>
                      {section.title}
                    </span>
                  </button>
                )}
                {!fechada && section.items.map((item) => <ItemMenu key={item.url} item={item} pathname={pathname} rail={rail} />)}
              </div>
            );
          })}
        </nav>

        <div className={cn("flex shrink-0 items-center gap-2.5 border-t border-line p-3", rail && "justify-center")}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface">
            <ImpressoraP2S cores={amsCores} className="h-9 w-9" />
          </span>
          {!rail && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{printer}</span>
              <span className="v2-mono block truncate text-[10.5px] text-muted">bico 0.4 aço · AMS 2 Pro</span>
            </span>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-bar pl-3 pr-1.5 md:gap-1.5 md:px-4">
          <button type="button" onClick={() => writePref(RAIL_KEY, rail ? "0" : "1")} aria-label="Recolher ou expandir menu" title="Recolher / expandir menu" className={cn(iconBtn, "hidden md:flex")}>
            <PanelLeft className="h-[19px] w-[19px]" strokeWidth={1.8} />
          </button>
          <Link href="/admin" className="md:hidden">
            <Logo />
          </Link>
          <div className="flex-1" />
          <Link href="/" target="_blank" title="Abrir a loja" className={cn(iconBtn, "w-auto gap-1.5 px-2.5 text-[13px] font-semibold md:w-auto")}>
            <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
            <span className="hidden sm:inline">Ver loja</span>
          </Link>
          {TOPO.map((item) => {
            const on = itemActive(pathname, item);
            return (
              <Link
                key={item.url}
                href={item.url}
                title={item.title}
                aria-current={on ? "page" : undefined}
                className={cn(iconBtn, "hidden w-auto gap-1.5 px-2.5 text-[13px] font-semibold md:flex md:w-auto", on && "bg-active text-ink shadow-[0_0_0_1px_var(--v2-border)]")}
              >
                <item.icon className="h-4 w-4" strokeWidth={1.8} />
                <span className="hidden lg:inline">{item.title}</span>
              </Link>
            );
          })}
          {email && <span className="hidden max-w-[200px] truncate text-[12px] text-muted lg:inline">{email}</span>}
          <Sair compacto className="h-[38px] border-0 px-2.5" />
          <button type="button" onClick={toggleDark} aria-label={dark ? "Mudar para modo claro" : "Mudar para modo noturno"} title={dark ? "Modo claro" : "Modo noturno"} className={cn(iconBtn, "text-accent")}>
            {dark ? <Sun className="h-[19px] w-[19px]" strokeWidth={1.8} /> : <Moon className="h-[19px] w-[19px]" strokeWidth={1.8} />}
          </button>
        </header>

        <main className="flex flex-1 flex-col gap-5 px-4 pb-28 pt-4 md:px-7 md:pb-8 md:pt-5">
          <div className="min-w-0 flex-1">{children}</div>
        </main>
      </div>

      {menuOpen && (
        <div className="fixed inset-x-0 bottom-[68px] top-14 z-30 overflow-y-auto bg-bg p-4 md:hidden">
          <div className="flex flex-col gap-[18px]">
            {[...SECTIONS, { id: "topo", title: "", items: TOPO }].map((section) => (
              <div key={section.id} className="flex flex-col gap-2.5">
                {section.title && <p className="v2-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">{section.title}</p>}
                <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
                  {section.items.flatMap((item) => [item, ...(item.filhos ?? [])]).map((item, i) => (
                    <Link key={item.url} href={item.url} className={cn("flex h-[50px] items-center gap-3 px-3.5 text-sm font-semibold", i > 0 && "border-t border-line")}>
                      <Glyph item={item} slot={26} />
                      <span className="flex-1">{item.title}</span>
                      <ChevronRight className="h-4 w-4 text-muted" />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" onClick={toggleDark} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[13px] font-bold">
              {dark ? <Sun className="h-[17px] w-[17px] text-accent" /> : <Moon className="h-[17px] w-[17px] text-accent" />}
              {dark ? "Modo claro" : "Modo noturno"}
            </button>
          </div>
        </div>
      )}

      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 grid h-[68px] grid-cols-4 border-t border-line bg-bar px-2 pb-2.5 pt-1.5 md:hidden">
        {TABS.map((tab) => {
          const on = !menuOpen && itemActive(pathname, tab);
          return (
            <Link key={tab.url} href={tab.url} aria-current={on ? "page" : undefined} className={cn("flex flex-col items-center justify-center gap-[3px] text-[11px]", on ? "font-bold text-ink" : "font-semibold text-muted")}>
              <span className={cn("flex h-7 w-[52px] items-center justify-center rounded-full", on && "bg-pill")}>
                <tab.icon className="h-[21px] w-[21px]" strokeWidth={1.9} />
              </span>
              {tab.title}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
          aria-expanded={menuOpen}
          className={cn("flex flex-col items-center justify-center gap-[3px] text-[11px]", menuOpen ? "font-bold text-ink" : "font-semibold text-muted")}
        >
          <span className={cn("flex h-7 w-[52px] items-center justify-center rounded-full", menuOpen && "bg-pill")}>
            {menuOpen ? <X className="h-[21px] w-[21px]" strokeWidth={1.9} /> : <Menu className="h-[21px] w-[21px]" strokeWidth={1.9} />}
          </span>
          Menu
        </button>
      </nav>
    </div>
  );
}
