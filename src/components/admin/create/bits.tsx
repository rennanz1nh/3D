"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/* Small shared pieces of the Create and Social pages. */

export function Campo({ rotulo, dica, children, className }: { rotulo: string; dica?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="text-[12px] font-semibold text-muted">{rotulo}</span>
      {children}
      {dica && <span className="text-[11.5px] text-muted">{dica}</span>}
    </label>
  );
}

export const AreaTexto = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea
    className={cn(
      "min-h-[90px] w-full rounded-md border border-line bg-surface px-3 py-2 text-[13.5px] text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag disabled:opacity-50",
      className
    )}
    {...p}
  />
);

export const Selecao = ({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cn("h-9 w-full rounded-md border border-line bg-surface px-2 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag", className)} {...p} />
);

export function Passo({ n, titulo, descricao, acoes, children, id }: { n: number; titulo: string; descricao?: React.ReactNode; acoes?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border border-line bg-surface">
      <header className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-flag text-[13px] font-extrabold text-black">{n}</span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-tight">{titulo}</h2>
            {descricao && <p className="mt-0.5 text-[12.5px] text-muted">{descricao}</p>}
          </div>
        </div>
        {acoes && <div className="flex shrink-0 flex-wrap gap-2">{acoes}</div>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Aviso({ tom = "info", children, className }: { tom?: "info" | "bom" | "atencao" | "erro"; children: React.ReactNode; className?: string }) {
  const cores = { info: "border-line bg-surface-2 text-ink", bom: "border-transparent bg-good-bg text-good", atencao: "border-transparent bg-warn-bg text-warn", erro: "border-transparent bg-bad-bg text-bad" };
  return <div className={cn("rounded-lg border px-3 py-2 text-[12.5px] leading-relaxed", cores[tom], className)}>{children}</div>;
}

/** Character counter "12/140" that turns red past the limit. */
export const Contador = ({ n, max }: { n: number; max: number }) => <span className={cn("v2-mono text-[11px]", n > max ? "font-bold text-bad" : "text-muted")}>{n}/{max}</span>;

/** Simple modal sheet (full screen on phones). */
export function Modal({ aberto, aoFechar, titulo, children, largura = "max-w-2xl" }: { aberto: boolean; aoFechar: () => void; titulo: string; children: React.ReactNode; largura?: string }) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [aberto, aoFechar]);
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={aoFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={cn("flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-bg shadow-xl sm:max-h-[92vh] sm:rounded-2xl", largura)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
          <h2 className="truncate text-[15px] font-bold">{titulo}</h2>
          <button type="button" onClick={aoFechar} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

/** Copies text and returns whether it worked. */
export async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** Number input bound to number | null. */
export function CampoNumero({ valor, aoMudar, passo = "any", placeholder, className }: { valor: number | null; aoMudar: (v: number | null) => void; passo?: string; placeholder?: string; className?: string }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={passo}
      min={0}
      value={valor ?? ""}
      placeholder={placeholder}
      onChange={(e) => {
        const v = e.target.value === "" ? null : Number(e.target.value);
        aoMudar(v != null && Number.isFinite(v) ? v : null);
      }}
      className={cn(
        "flex h-9 w-full rounded-md border border-line bg-surface px-3 text-[13.5px] text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag",
        className
      )}
    />
  );
}
