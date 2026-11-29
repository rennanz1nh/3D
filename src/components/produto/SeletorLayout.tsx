"use client";

import { LayoutGrid, LayoutPanelLeft, ListChecks, Rows3 } from "lucide-react";
import { usePref, writePref } from "@/components/shell/prefs";
import { cn } from "@/lib/utils";

const CHAVE = "prophecy-layout-produto";

export const LAYOUTS = [
  { id: "abas", label: "Abas + lateral", icon: LayoutPanelLeft },
  { id: "painel", label: "Painel", icon: LayoutGrid },
  { id: "oficina", label: "Oficina", icon: ListChecks },
  { id: "ficha", label: "Ficha única", icon: Rows3 },
] as const;
type LayoutId = (typeof LAYOUTS)[number]["id"];

/** Picks which of the (server-rendered) layouts to show; the choice is remembered per browser. */
export function SeletorLayout({ voltar, layouts }: { voltar: React.ReactNode; layouts: Record<LayoutId, React.ReactNode> }) {
  const salvo = usePref(CHAVE) as LayoutId | null;
  const atual: LayoutId = salvo && salvo in layouts ? salvo : "abas";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {voltar}
        <div role="tablist" aria-label="Layout da página" className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={atual === l.id}
              onClick={() => writePref(CHAVE, l.id)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-semibold transition-colors",
                atual === l.id ? "bg-primary text-primary-fg" : "text-muted hover:bg-surface-2 hover:text-ink"
              )}
            >
              <l.icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{l.label}</span>
            </button>
          ))}
        </div>
      </div>
      {layouts[atual]}
    </div>
  );
}
