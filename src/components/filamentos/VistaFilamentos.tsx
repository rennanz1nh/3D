"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, LayoutGrid, Loader2, List, Lock, Minus, Plus, Save, Thermometer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Filamento } from "@/lib/schema";
import { cn, formatNum, formatUSD } from "@/lib/utils";
import { usePref, writePref } from "@/components/shell/prefs";
import { salvarEstoqueFilamento } from "@/app/admin/filamentos/acoes";
import { Carretel } from "./Carretel";
import { BotaoEditar } from "./FormFilamento";
import { guardarSenha, lerSenha } from "./senha";

export type ItemFilamento = { f: Filamento; usos: { slug: string; nome: string }[] };

/** Which view the user left open, remembered per browser. */
const VISTA_KEY = "prophecy-filamentos-vista";
/** How much one click on − / + takes off or puts back, in grams. */
const PASSO_G = 50;

const restanteDe = (f: Filamento) => (f.estoqueG != null ? f.estoqueG / f.pesoRoloG : null);
const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

export function VistaFilamentos({ itens }: { itens: ItemFilamento[] }) {
  const lista = usePref(VISTA_KEY) === "lista";
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[12.5px] text-muted">
          {itens.length} {itens.length === 1 ? "rolo cadastrado" : "rolos cadastrados"}
        </p>
        <div className="flex shrink-0 items-center gap-0.5 rounded-[10px] border border-line bg-surface p-0.5">
          {[
            { id: "cards", title: "Cards", icon: LayoutGrid },
            { id: "lista", title: "Lista", icon: List },
          ].map((v) => {
            const on = (v.id === "lista") === lista;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => writePref(VISTA_KEY, v.id)}
                aria-pressed={on}
                title={`Ver em ${v.title.toLowerCase()}`}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-semibold transition-colors",
                  on ? "bg-active text-ink shadow-[0_0_0_1px_var(--v2-border)]" : "text-muted hover:text-ink"
                )}
              >
                <v.icon className="h-[15px] w-[15px]" strokeWidth={1.9} />
                <span className="hidden sm:inline">{v.title}</span>
              </button>
            );
          })}
        </div>
      </div>
      {lista ? <Estoque itens={itens} /> : <Cards itens={itens} />}
    </>
  );
}

// ── Visão em cards ────────────────────────────────────────────────────────────
function Cards({ itens }: { itens: ItemFilamento[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {itens.map(({ f, usos }) => {
        const restante = restanteDe(f);
        return (
          <div key={f.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
            <div className="h-1.5 w-full" style={{ background: f.hex }} />
            <div className="flex gap-4 p-4">
              <Carretel hex={f.hex} restante={restante ?? 1} className="h-20 w-20" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="muted">{f.material}</Badge>
                  {!f.amsCompativel && <Badge variant="warn">fora do AMS</Badge>}
                  {restante != null && restante < 0.2 && <Badge variant="bad">acabando</Badge>}
                </div>
                <h3 className="mt-1.5 truncate text-[16px] font-bold leading-tight">{f.cor}</h3>
                <p className="truncate text-[12.5px] text-muted">
                  {f.marca}
                  {f.linha ? ` · ${f.linha}` : ""}
                </p>
                <p className="v2-mono mt-1 text-[11px] text-muted">{f.hex}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-px border-t border-line bg-line">
              <div className="bg-surface px-4 py-2.5">
                <p className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Preço</p>
                <p className="text-[14px] font-bold">
                  {formatUSD(f.precoKg)}
                  <span className="text-[11px] font-medium text-muted">/kg</span>
                </p>
              </div>
              <div className="bg-surface px-4 py-2.5">
                <p className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Estoque</p>
                {restante == null ? (
                  <p className="text-[14px] font-bold text-muted">—</p>
                ) : (
                  <>
                    <p className="text-[14px] font-bold">
                      {formatNum(f.estoqueG!, 0)} g <span className="text-[11px] font-medium text-muted">de {formatNum(f.pesoRoloG, 0)}</span>
                    </p>
                    <Barra restante={restante} className="mt-1" />
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-2 border-t border-line px-4 py-3 text-[12.5px]">
              <p className="flex items-center gap-1.5 text-muted">
                <Thermometer className="h-3.5 w-3.5" />
                {f.temperaturaBico ? `Bico ${f.temperaturaBico}°C · mesa ${f.temperaturaMesa ?? "—"}°C` : "Temperaturas não informadas"}
              </p>
              {f.presetBambu && (
                <p className="text-muted">
                  Preset: <span className="font-semibold text-ink">{f.presetBambu}</span>
                </p>
              )}
              {f.notas && <p className="leading-snug text-muted">{f.notas}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                {usos.length ? (
                  usos.map((p) => (
                    <Link key={p.slug} href={`/admin/modelos/${p.slug}`}>
                      <Badge variant="outline" className="hover:border-flag hover:text-ink">
                        {p.nome}
                      </Badge>
                    </Link>
                  ))
                ) : (
                  <span className="text-[11.5px] text-muted">Ainda não usado em produtos</span>
                )}
              </div>
              <div className="border-t border-line pt-3">
                <BotaoEditar filamento={f} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Barra({ restante, className }: { restante: number; className?: string }) {
  return (
    <span className={cn("block h-1.5 w-full overflow-hidden rounded-full bg-surface-2", className)}>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(1, Math.max(0, restante)) * 100}%`, background: restante < 0.2 ? "var(--v2-bad)" : "var(--v2-flag)" }} />
    </span>
  );
}

// ── Visão em lista: o estoque, com a quantidade de cada rolo para alterar ──────
function Estoque({ itens }: { itens: ItemFilamento[] }) {
  const router = useRouter();
  const [senha, setSenha] = useState(lerSenha);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [salvoId, setSalvoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  const valorDe = (f: Filamento) => rascunho[f.id] ?? (f.estoqueG != null ? String(f.estoqueG) : "");
  const mudou = (f: Filamento) => {
    const v = num(valorDe(f));
    return v != null && v >= 0 && Math.round(v) !== (f.estoqueG ?? -1);
  };
  const escrever = (id: string, v: string) => {
    setRascunho((s) => ({ ...s, [id]: v }));
    setSalvoId(null);
    setErro(null);
  };
  const somar = (f: Filamento, delta: number) => {
    const base = num(valorDe(f)) ?? 0;
    escrever(f.id, String(Math.max(0, Math.min(f.pesoRoloG, Math.round(base + delta)))));
  };

  const salvar = (f: Filamento) => {
    const v = num(valorDe(f));
    if (v == null) return;
    setErro(null);
    setSalvandoId(f.id);
    iniciar(async () => {
      const r = await salvarEstoqueFilamento(senha, f.id, v);
      setSalvandoId(null);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      guardarSenha(senha);
      // Tira o rascunho da linha: o valor salvo passa a vir do servidor.
      setRascunho((s) => Object.fromEntries(Object.entries(s).filter(([id]) => id !== f.id)));
      setSalvoId(f.id);
      router.refresh();
    });
  };

  const pendentes = itens.filter(({ f }) => mudou(f)).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5 sm:max-w-[320px] sm:flex-1">
          <Label htmlFor="senha-estoque">Senha do estúdio</Label>
          <span className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input id="senha-estoque" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="pl-8" />
          </span>
        </div>
        <p className="text-[12px] leading-snug text-muted sm:text-right">
          Mude a quantidade de cada rolo e clique em Salvar na linha.
          <br />
          Cada clique em − ou + vale {PASSO_G} g.
          {pendentes > 0 && <span className="mt-0.5 block font-semibold text-warn">{pendentes === 1 ? "1 rolo alterado e ainda não salvo" : `${pendentes} rolos alterados e ainda não salvos`}</span>}
        </p>
      </div>

      {erro && <p className="text-[12.5px] font-semibold text-bad">{erro}</p>}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="v2-mono hidden grid-cols-[minmax(0,1fr)_110px_96px_300px_84px] items-center gap-3 border-b border-line bg-surface-2 px-4 py-2 text-[9.5px] uppercase tracking-[0.14em] text-muted lg:grid">
          <span>Rolo</span>
          <span>Material</span>
          <span className="text-right">Preço/kg</span>
          <span>Quanto tem</span>
          <span />
        </div>
        {itens.map(({ f, usos }) => {
          const restante = restanteDe(f);
          const alterado = mudou(f);
          return (
            <div key={f.id} className="grid grid-cols-1 items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_110px_96px_300px_84px]">
              <div className="flex min-w-0 items-center gap-3">
                <span className="h-9 w-9 shrink-0 rounded-full border border-[rgba(128,128,128,.45)]" style={{ background: f.hex }} title={f.hex} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[14px] font-bold leading-tight">{f.cor}</span>
                    {restante != null && restante < 0.2 && <Badge variant="bad">acabando</Badge>}
                    {!f.amsCompativel && <Badge variant="warn">fora do AMS</Badge>}
                  </span>
                  <span className="block truncate text-[12px] text-muted">
                    {f.marca}
                    {f.linha ? ` · ${f.linha}` : ""}
                    {usos.length ? ` · em ${usos.length} ${usos.length === 1 ? "produto" : "produtos"}` : ""}
                  </span>
                </span>
              </div>

              <div className="lg:block">
                <Badge variant="muted">{f.material}</Badge>
              </div>

              <p className="text-[13.5px] font-bold lg:text-right">
                {formatUSD(f.precoKg)}
                <span className="text-[11px] font-medium text-muted lg:hidden">/kg</span>
              </p>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="icon" aria-label={`Tirar ${PASSO_G} g`} onClick={() => somar(f, -PASSO_G)} className="h-9 w-9 shrink-0">
                    <Minus />
                  </Button>
                  <span className="relative">
                    <Input
                      inputMode="numeric"
                      aria-label={`Quanto tem de ${f.material} ${f.cor}, em gramas`}
                      value={valorDe(f)}
                      onChange={(e) => escrever(f.id, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && alterado && salvar(f)}
                      className={cn("v2-mono w-[104px] pr-7 text-right", alterado && "border-flag")}
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11.5px] text-muted">g</span>
                  </span>
                  <Button variant="outline" size="icon" aria-label={`Colocar ${PASSO_G} g`} onClick={() => somar(f, PASSO_G)} className="h-9 w-9 shrink-0">
                    <Plus />
                  </Button>
                  <span className="min-w-0 flex-1 text-[11.5px] text-muted">
                    de {formatNum(f.pesoRoloG, 0)} g
                    {restante != null && <span className="block">{formatNum(Math.min(1, restante) * 100, 0)}% do rolo</span>}
                  </span>
                </div>
                {restante != null && <Barra restante={restante} />}
              </div>

              <div className="flex items-center justify-start gap-1.5 lg:justify-end">
                {alterado ? (
                  <Button size="sm" onClick={() => salvar(f)} disabled={salvandoId === f.id}>
                    {salvandoId === f.id ? <Loader2 className="animate-spin" /> : <Save />} Salvar
                  </Button>
                ) : salvoId === f.id ? (
                  <span className="flex items-center gap-1 text-[12.5px] font-semibold text-good">
                    <Check className="h-4 w-4" /> Salvo
                  </span>
                ) : (
                  <BotaoEditar filamento={f} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
