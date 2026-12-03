"use client";

/* Small building blocks shared by the Dashboard, Produtos, Pedidos and Clientes admin pages
   (sheet, empty state, chips, fields, toasts, tag input). Admin V2 tokens, light + dark, phone first. */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Loader2, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// ── Sheet (side panel on desktop, full screen on phones) ───────────────────────────────────
export function Folha({
  aberta,
  aoFechar,
  titulo,
  subtitulo,
  children,
  rodape,
  largura = "max-w-2xl",
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  children: React.ReactNode;
  rodape?: React.ReactNode;
  largura?: string;
}) {
  const [montado, setMontado] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- portal target exists only after mount
  useEffect(() => setMontado(true), []);
  useEffect(() => {
    if (!aberta) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", esc);
    };
  }, [aberta, aoFechar]);
  if (!montado || !aberta) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/45 backdrop-blur-[1px]" onClick={aoFechar} />
      <div className={cn("relative flex h-[100dvh] w-full flex-col border-l border-line bg-bg text-ink shadow-2xl", largura)}>
        <div className="flex items-start gap-3 border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] font-extrabold leading-tight">{titulo}</h2>
            {subtitulo && <div className="mt-0.5 text-[12.5px] text-muted">{subtitulo}</div>}
          </div>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {rodape && <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">{rodape}</div>}
      </div>
    </div>,
    document.body
  );
}

// ── Empty state with the primary action ────────────────────────────────────────────────────
export function EstadoVazio({
  icone: Icone,
  titulo,
  children,
  acao,
  className,
}: {
  icone: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  titulo: string;
  children?: React.ReactNode;
  acao?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center", className)}>
      <span className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-pill">
        <Icone className="h-6 w-6 text-accent" strokeWidth={1.6} />
      </span>
      <p className="text-[15px] font-bold">{titulo}</p>
      {children && <div className="max-w-md text-[13px] text-muted">{children}</div>}
      {acao && <div className="mt-2 flex flex-wrap justify-center gap-2">{acao}</div>}
    </div>
  );
}

export function Carregando({ texto = "Carregando…", className }: { texto?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-16 text-[13px] text-muted", className)}>
      <Loader2 className="h-4 w-4 animate-spin" /> {texto}
    </div>
  );
}

export function ErroCarga({ mensagem, aoTentar }: { mensagem: string; aoTentar?: () => void }) {
  return (
    <div className="rounded-xl border border-bad/30 bg-bad-bg px-4 py-3 text-[13px] text-bad">
      Não deu para carregar: {mensagem}
      {aoTentar && (
        <button type="button" onClick={aoTentar} className="ml-2 font-bold underline">
          Tentar de novo
        </button>
      )}
    </div>
  );
}

// ── Filter pills (Cosmetic "quick filters") ────────────────────────────────────────────────
export function Chip({ ativo, onClick, children, conta }: { ativo: boolean; onClick: () => void; children: React.ReactNode; conta?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12.5px] font-semibold transition-colors",
        ativo ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:text-ink"
      )}
    >
      {children}
      {conta != null && <span className="opacity-60">{conta}</span>}
    </button>
  );
}

/** Row of segmented buttons (period presets). */
export function Segmentos<T extends string>({ opcoes, valor, aoMudar, className }: { opcoes: { id: T; rotulo: string }[]; valor: T; aoMudar: (v: T) => void; className?: string }) {
  return (
    <div className={cn("v2-noscrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-surface-2 p-1", className)}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => aoMudar(o.id)}
          className={cn(
            "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[12.5px] transition-colors",
            valor === o.id ? "bg-surface font-bold text-ink shadow-sm" : "font-medium text-muted hover:text-ink"
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

// ── Form bits ──────────────────────────────────────────────────────────────────────────────
export function Campo({ rotulo, dica, children, className, htmlFor }: { rotulo: React.ReactNode; dica?: React.ReactNode; children: React.ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{rotulo}</Label>
      {children}
      {dica && <p className="text-[11.5px] leading-snug text-muted">{dica}</p>}
    </div>
  );
}

export function AreaTexto({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-[84px] w-full rounded-md border border-line bg-surface px-3 py-2 text-[13.5px] leading-relaxed text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

/** Native select styled like the inputs (works everywhere, no portal). */
export function Seletor({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className)}>
      <select
        className="h-9 w-full appearance-none rounded-md border border-line bg-surface pl-3 pr-8 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag disabled:opacity-50"
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
}

export function Interruptor({ ligado, aoMudar, rotulo, dica, disabled }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: React.ReactNode; dica?: React.ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer items-start gap-3", disabled && "cursor-not-allowed opacity-60")}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={ligado}
        disabled={disabled}
        onClick={() => aoMudar(!ligado)}
        className={cn("relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors", ligado ? "bg-primary" : "bg-line")}
      >
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-surface shadow transition-all", ligado ? "left-[18px]" : "left-0.5")} />
      </button>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{rotulo}</span>
        {dica && <span className="block text-[11.5px] leading-snug text-muted">{dica}</span>}
      </span>
    </label>
  );
}

/** Card section; on phones it folds (Cosmetic "MobileFold") showing a one-line summary. */
export function Secao({
  titulo,
  icone: Icone,
  resumo,
  acoes,
  children,
  abertaNoCelular = false,
  className,
}: {
  titulo: string;
  icone?: React.ComponentType<{ className?: string }>;
  resumo?: React.ReactNode;
  acoes?: React.ReactNode;
  children: React.ReactNode;
  abertaNoCelular?: boolean;
  className?: string;
}) {
  const [aberta, setAberta] = useState(abertaNoCelular);
  return (
    <section className={cn("rounded-xl border border-line bg-surface", className)}>
      <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
        <button type="button" onClick={() => setAberta((v) => !v)} className="flex min-w-0 flex-1 items-center gap-2 text-left sm:pointer-events-none" aria-expanded={aberta}>
          {Icone && <Icone className="h-4 w-4 shrink-0 text-accent" />}
          <span className="text-[14px] font-bold">{titulo}</span>
          {resumo && <span className="min-w-0 flex-1 truncate text-right text-[12px] text-muted sm:hidden">{resumo}</span>}
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted transition-transform sm:hidden", aberta && "rotate-180")} />
        </button>
        {acoes && <div className="hidden shrink-0 items-center gap-2 sm:flex">{acoes}</div>}
      </div>
      <div className={cn("border-t border-line px-4 py-4 sm:block sm:px-5", aberta ? "block" : "hidden")}>
        {acoes && <div className="mb-3 flex flex-wrap gap-2 sm:hidden">{acoes}</div>}
        {children}
      </div>
    </section>
  );
}

/** Chips input: Enter, comma or paste adds; × removes. */
export function EntradaLista({
  valores,
  aoMudar,
  placeholder,
  normalizar = (v) => [v.trim()].filter(Boolean),
  limite,
  sugestoes,
}: {
  valores: string[];
  aoMudar: (v: string[]) => void;
  placeholder?: string;
  normalizar?: (texto: string) => string[];
  limite?: number;
  sugestoes?: string[];
}) {
  const [texto, setTexto] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const lista = useId();
  const adicionar = (t: string) => {
    const novos = normalizar(t);
    if (!novos.length) return;
    const atuais = new Set(valores.map((v) => v.toLowerCase()));
    aoMudar([...valores, ...novos.filter((n) => !atuais.has(n.toLowerCase()))]);
    setTexto("");
  };
  const excedeu = limite != null && valores.length > limite;
  return (
    <div>
      <div
        className={cn("flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border bg-surface px-2 py-1.5 focus-within:ring-2 focus-within:ring-flag", excedeu ? "border-bad" : "border-line")}
        onClick={() => ref.current?.focus()}
      >
        {valores.map((v, i) => (
          <span key={`${v}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-pill px-2 py-0.5 text-[12px] font-semibold text-ink">
            {v}
            <button type="button" aria-label={`Tirar ${v}`} className="text-muted hover:text-bad" onClick={() => aoMudar(valores.filter((_, j) => j !== i))}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={ref}
          value={texto}
          list={sugestoes?.length ? lista : undefined}
          onChange={(e) => {
            const v = e.target.value;
            if (/[,\n]/.test(v)) adicionar(v.replace(/\n/g, ","));
            else setTexto(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              adicionar(texto);
            } else if (e.key === "Backspace" && !texto && valores.length) aoMudar(valores.slice(0, -1));
          }}
          onBlur={() => texto.trim() && adicionar(texto)}
          placeholder={valores.length ? "" : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted"
        />
        {sugestoes?.length ? (
          <datalist id={lista}>
            {sugestoes.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        ) : null}
      </div>
      {limite != null && (
        <p className={cn("mt-1 text-right text-[11px]", excedeu ? "font-bold text-bad" : "text-muted")}>
          {valores.length}/{limite}
        </p>
      )}
    </div>
  );
}

// ── Toasts ─────────────────────────────────────────────────────────────────────────────────
type Aviso = { id: number; texto: string; tipo: "ok" | "erro" };

export function useAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const avisar = useCallback((texto: string, tipo: Aviso["tipo"] = "ok") => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a, { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === "erro" ? 7000 : 3500);
  }, []);
  const elemento = (
    <div className="pointer-events-none fixed inset-x-0 bottom-[140px] z-[80] md:bottom-4 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {avisos.map((a) => (
        <div
          key={a.id}
          className={cn(
            "pointer-events-auto max-w-md rounded-lg border px-4 py-2.5 text-[13px] font-semibold shadow-lg",
            a.tipo === "erro" ? "border-bad/40 bg-bad-bg text-bad" : "border-line bg-primary text-primary-fg"
          )}
        >
          {a.texto}
        </div>
      ))}
    </div>
  );
  return { avisar, avisos: elemento };
}

// ── Browser helpers ────────────────────────────────────────────────────────────────────────
export function baixarArquivo(nome: string, conteudo: string, tipo = "text/csv;charset=utf-8") {
  const blob = new Blob([tipo.startsWith("text/csv") ? "﻿" + conteudo : conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** Little "label: value" tile used in sheets. */
export function Mini({ rotulo, valor, nota, className }: { rotulo: string; valor: React.ReactNode; nota?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5", className)}>
      <p className="truncate text-[17px] font-extrabold leading-tight tabular-nums">{valor}</p>
      <p className="v2-mono mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-muted">{rotulo}</p>
      {nota && <p className="truncate text-[11px] text-muted">{nota}</p>}
    </div>
  );
}
