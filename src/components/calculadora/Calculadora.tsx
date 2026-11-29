"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Calculator, Check, ClipboardCopy, Package, Plus, RotateCcw, Settings2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { calcularCusto, precoSugerido, simularVenda, type CustoInput } from "@/lib/calculo";
import type { Canal, Config, Filamento } from "@/lib/schema";
import { cn, formatUSD, formatDuracao, formatGramas, formatPct } from "@/lib/utils";

export type ProdutoResumo = { slug: string; nome: string; foto: string | null; categoria: string; ams: { filamento: string; gramas: number }[]; input: CustoInput };

type Linha = { id: number; filamento: string; gramas: string; precoKg: string };
type Estado = {
  linhas: Linha[];
  purgaG: string;
  horas: string;
  minutos: string;
  unidades: string;
  maoDeObraMin: string;
  embalagem: string;
  extras: string;
  precoTeste: string;
  margem: string;
  // Studio costs (start from catalogo/config.json, editable here)
  tarifaKwh: string;
  consumoW: string;
  valorImpressora: string;
  vidaUtil: string;
  manutencao: string;
  valorHora: string;
  falha: string;
  imposto: string;
};

const CHAVE = "prophecy-calc-usd-v1";
const MANUAL = "manual";

/** Accepts "1.5" and also "1,5" (Brazilian habit). */
const num = (s: string) => {
  const v = parseFloat(String(s).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : 0;
};
const str = (n: number, casas = 2) => String(Math.round(n * 10 ** casas) / 10 ** casas);

function padrao(config: Config, filamentos: Filamento[]): Estado {
  const f = filamentos.find((x) => x.material === "PLA") ?? filamentos[0];
  return {
    linhas: [{ id: 1, filamento: f?.id ?? MANUAL, gramas: "50", precoKg: str(f?.precoKg ?? 120) }],
    purgaG: "0",
    horas: "2",
    minutos: "0",
    unidades: "1",
    maoDeObraMin: "10",
    embalagem: str(config.embalagemPadrao),
    extras: "0",
    precoTeste: "",
    margem: str(config.margemAlvoPct * 100, 1),
    ...custosDoConfig(config),
  };
}

function custosDoConfig(config: Config) {
  return {
    tarifaKwh: str(config.energia.tarifaKwh),
    consumoW: str(config.impressora.consumoMedioW, 0),
    valorImpressora: str(config.impressora.valor, 0),
    vidaUtil: str(config.impressora.vidaUtilHoras, 0),
    manutencao: str(config.impressora.manutencaoPorHora),
    valorHora: str(config.maoDeObra.valorHora),
    falha: str(config.falhaPct * 100, 1),
    imposto: str(config.impostoPct * 100, 1),
  };
}

function doProduto(p: ProdutoResumo, base: Estado): Estado {
  const i = p.input;
  return {
    ...base,
    linhas: p.ams.map((a, k) => ({ id: k + 1, filamento: a.filamento, gramas: str(a.gramas, 1), precoKg: str(i.filamentos[k]?.precoKg ?? 0) })),
    purgaG: str(i.purgaG, 1),
    horas: String(Math.floor(i.tempoMin / 60)),
    minutos: String(Math.round(i.tempoMin % 60)),
    unidades: String(i.unidadesPorMesa),
    maoDeObraMin: str(i.maoDeObraMin, 0),
    embalagem: str(i.embalagem),
    extras: str(i.extras),
  };
}

function lerSalvo(): Partial<Estado> | null {
  try {
    const s = window.localStorage.getItem(CHAVE);
    return s ? (JSON.parse(s) as Partial<Estado>) : null;
  } catch {
    return null;
  }
}

function Campo({ label, value, onChange, prefixo, sufixo, className, dica }: { label: string; value: string; onChange: (v: string) => void; prefixo?: string; sufixo?: string; className?: string; dica?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label title={dica} className="truncate whitespace-nowrap">
        {label}
      </Label>
      <div className="relative">
        {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12.5px] text-muted">{prefixo}</span>}
        <Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={cn(prefixo && "pl-7", sufixo && "pr-12", "v2-mono")} />
        {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-muted">{sufixo}</span>}
      </div>
    </div>
  );
}

export function Calculadora({ config, canais, filamentos, produtos }: { config: Config; canais: Canal[]; filamentos: Filamento[]; produtos: ProdutoResumo[] }) {
  const params = useSearchParams();
  const byId = useMemo(() => new Map(filamentos.map((f) => [f.id, f])), [filamentos]);

  // This component only renders in the browser (useSearchParams under Suspense on a static
  // page), so reading localStorage in the initializer is safe.
  const [produtoSel, setProdutoSel] = useState<string>(() => (params.get("produto") && produtos.some((p) => p.slug === params.get("produto")) ? params.get("produto")! : MANUAL));
  const [e, setE] = useState<Estado>(() => {
    const base = padrao(config, filamentos);
    const p = produtos.find((x) => x.slug === params.get("produto"));
    if (p) return doProduto(p, { ...base, ...pickCustos(lerSalvo()) });
    const salvo = lerSalvo();
    return salvo ? { ...base, ...salvo } : base;
  });
  const [mostrarCustos, setMostrarCustos] = useState(false);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const [resultadoVisivel, setResultadoVisivel] = useState(false);
  useEffect(() => {
    const el = resultadoRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => setResultadoVisivel(entry.isIntersecting), { rootMargin: "0px 0px -40% 0px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAVE, JSON.stringify(e));
    } catch {
      // Storage blocked: the calculator still works, it just won't remember.
    }
  }, [e]);

  const set = <K extends keyof Estado>(k: K) => (v: Estado[K]) => setE((s) => ({ ...s, [k]: v }));
  const setLinha = (id: number, patch: Partial<Linha>) => setE((s) => ({ ...s, linhas: s.linhas.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

  const params2 = {
    impressora: { nome: config.impressora.nome, valor: num(e.valorImpressora), vidaUtilHoras: num(e.vidaUtil), manutencaoPorHora: num(e.manutencao), consumoMedioW: num(e.consumoW) },
    energia: { tarifaKwh: num(e.tarifaKwh) },
    maoDeObra: { valorHora: num(e.valorHora) },
    falhaPct: num(e.falha) / 100,
  };
  const input: CustoInput = {
    filamentos: e.linhas.map((l) => ({ gramas: num(l.gramas), precoKg: num(l.precoKg) })),
    purgaG: num(e.purgaG),
    tempoMin: num(e.horas) * 60 + num(e.minutos),
    unidadesPorMesa: Math.max(1, Math.round(num(e.unidades))),
    maoDeObraMin: num(e.maoDeObraMin),
    embalagem: num(e.embalagem),
    extras: num(e.extras),
  };
  const custo = calcularCusto(input, params2);
  const margem = Math.min(0.9, num(e.margem) / 100);
  const imposto = num(e.imposto) / 100;
  const precoTeste = num(e.precoTeste);
  const precoDireto = canais[0] ? precoSugerido(custo.total, canais[0], margem, imposto) : null;

  const partes = [
    { label: "Filamento", v: custo.filamento, cor: "var(--v2-flag)" },
    { label: "Purga", v: custo.purga, cor: "#D97706" },
    { label: "Energia", v: custo.energia, cor: "#0EA5E9" },
    { label: "Máquina", v: custo.maquina, cor: "#8B5CF6" },
    { label: "Falhas", v: custo.falha, cor: "#EF4444" },
    { label: "Mão de obra", v: custo.maoDeObra, cor: "#10B981" },
    { label: "Embalagem", v: custo.embalagem + custo.extras, cor: "#64748B" },
  ];

  const carregarProduto = (slug: string) => {
    setProdutoSel(slug);
    const p = produtos.find((x) => x.slug === slug);
    if (p) setE((s) => doProduto(p, s));
  };

  const copiarJson = async () => {
    const json = {
      impressao: {
        unidadesPorMesa: input.unidadesPorMesa,
        tempoMin: input.tempoMin,
        ams: e.linhas.map((l, i) => ({ slot: i + 1, filamento: l.filamento === MANUAL ? "id-do-filamento" : l.filamento, parte: "", gramas: num(l.gramas) })),
        purgaG: input.purgaG,
        origem: "fatiado",
      },
      venda: { maoDeObraMin: input.maoDeObraMin, embalagem: input.embalagem },
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(json, null, 2));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      window.prompt("Copie o JSON:", JSON.stringify(json, null, 2));
    }
  };

  return (
    <div className="grid gap-5 pb-16 md:pb-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* ── Entradas ─────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-col gap-4">
        <Card>
          <CardHeader className="flex-row items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Label>Partir de um produto do catálogo</Label>
              <Select value={produtoSel} onValueChange={(v) => (v === MANUAL ? setProdutoSel(MANUAL) : carregarProduto(v))}>
                <SelectTrigger className="mt-1.5 h-12 pl-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={MANUAL}>
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-muted">
                        <Calculator className="h-4 w-4" />
                      </span>
                      Cálculo livre
                    </span>
                  </SelectItem>
                  {produtos.map((p) => (
                    <SelectItem key={p.slug} value={p.slug}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        {p.foto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.foto} alt="" className="h-9 w-9 shrink-0 rounded-md border border-line bg-surface-2 object-contain p-0.5" />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-muted">
                            <Package className="h-4 w-4" />
                          </span>
                        )}
                        <span className="min-w-0 text-left leading-tight">
                          <span className="block truncate font-semibold">{p.nome}</span>
                          <span className="block truncate text-[11.5px] text-muted">{p.categoria}</span>
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="ghost"
              size="icon"
              title="Recomeçar"
              aria-label="Recomeçar"
              onClick={() => {
                setProdutoSel(MANUAL);
                setE(padrao(config, filamentos));
              }}
            >
              <RotateCcw />
            </Button>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Filamentos da mesa</CardTitle>
            <CardDescription>Um por cor do AMS, com as gramas que o Bambu Studio mostra para a mesa inteira.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {e.linhas.map((l, i) => {
              const f = byId.get(l.filamento);
              return (
                <div key={l.id} className="relative grid grid-cols-2 items-end gap-2 rounded-lg border border-line p-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                    <Label>Slot {i + 1}</Label>
                    <Select
                      value={l.filamento}
                      onValueChange={(v) => setLinha(l.id, { filamento: v, ...(byId.get(v) ? { precoKg: str(byId.get(v)!.precoKg) } : {}) })}
                    >
                      <SelectTrigger>
                        <span className="flex min-w-0 items-center gap-2">
                          {f && <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-[rgba(128,128,128,.5)]" style={{ background: f.hex }} />}
                          <SelectValue />
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        {filamentos.map((x) => (
                          <SelectItem key={x.id} value={x.id}>
                            {x.material} {x.cor} · {x.marca}
                          </SelectItem>
                        ))}
                        <SelectItem value={MANUAL}>Outro (digitar preço)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Campo label="Gramas" value={l.gramas} onChange={(v) => setLinha(l.id, { gramas: v })} sufixo="g" />
                  <Campo label="Preço/kg" value={l.precoKg} onChange={(v) => setLinha(l.id, { precoKg: v })} prefixo="$" />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover filamento"
                    className="absolute right-1.5 top-1.5 h-8 w-8 sm:static sm:h-9 sm:w-9"
                    disabled={e.linhas.length === 1}
                    onClick={() => setE((s) => ({ ...s, linhas: s.linhas.filter((x) => x.id !== l.id) }))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
            <div className="flex flex-wrap items-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setE((s) => {
                    const prox = filamentos.find((f) => !s.linhas.some((l) => l.filamento === f.id)) ?? filamentos[0];
                    return { ...s, linhas: [...s.linhas, { id: Math.max(0, ...s.linhas.map((l) => l.id)) + 1, filamento: prox?.id ?? MANUAL, gramas: "0", precoKg: str(prox?.precoKg ?? 0) }] };
                  })
                }
              >
                <Plus /> Adicionar cor
              </Button>
              <Campo label="Purga / torre (troca de cor)" value={e.purgaG} onChange={set("purgaG")} sufixo="g" className="w-48" dica="Desperdício de troca de cor que o Bambu Studio mostra (flush + prime tower)" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tempo e trabalho</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Campo label="Tempo da mesa" value={e.horas} onChange={set("horas")} sufixo="h" />
            <Campo label="+ minutos" value={e.minutos} onChange={set("minutos")} sufixo="min" />
            <Campo label="Peças na mesa" value={e.unidades} onChange={set("unidades")} sufixo="un" />
            <Campo label="Mão de obra / peça" value={e.maoDeObraMin} onChange={set("maoDeObraMin")} sufixo="min" dica="Tirar da mesa, acabamento, embalar" />
            <Campo label="Embalagem / peça" value={e.embalagem} onChange={set("embalagem")} prefixo="$" />
            <Campo label="Extras / peça" value={e.extras} onChange={set("extras")} prefixo="$" dica="Argolas, ímãs, parafusos, cartão…" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Custos do estúdio</CardTitle>
              <CardDescription>Padrão vem do catalogo/config.json.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setMostrarCustos((v) => !v)}>
              <Settings2 /> {mostrarCustos ? "Esconder" : "Ajustar"}
            </Button>
          </CardHeader>
          {mostrarCustos && (
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Campo label="Tarifa de energia" value={e.tarifaKwh} onChange={set("tarifaKwh")} prefixo="$" sufixo="/kWh" />
              <Campo label="Consumo médio" value={e.consumoW} onChange={set("consumoW")} sufixo="W" dica="Meça com uma tomada inteligente para ficar exato" />
              <Campo label="Valor da impressora" value={e.valorImpressora} onChange={set("valorImpressora")} prefixo="$" />
              <Campo label="Vida útil" value={e.vidaUtil} onChange={set("vidaUtil")} sufixo="h" />
              <Campo label="Manutenção" value={e.manutencao} onChange={set("manutencao")} prefixo="$" sufixo="/h" />
              <Campo label="Seu tempo vale" value={e.valorHora} onChange={set("valorHora")} prefixo="$" sufixo="/h" />
              <Campo label="Margem de falha" value={e.falha} onChange={set("falha")} sufixo="%" />
              <Campo label="Custo extra por venda" value={e.imposto} onChange={set("imposto")} sufixo="%" dica="Sales tax é cobrado do cliente (Etsy, eBay, Amazon e TikTok recolhem sozinhos), então normalmente fica 0" />
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={() => setE((s) => ({ ...s, ...custosDoConfig(config) }))}>
                  <RotateCcw /> Voltar ao padrão
                </Button>
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {/* ── Resultado ────────────────────────────────────────────── */}
      <div id="resultado" ref={resultadoRef} className="flex min-w-0 scroll-mt-20 flex-col gap-4 xl:sticky xl:top-[76px] xl:self-start">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Custo por unidade</CardTitle>
              <CardDescription>
                {formatGramas(custo.gramasPorUnidade)} · {formatDuracao(custo.minutosPorUnidade)} de máquina por peça
              </CardDescription>
            </div>
            <span className="text-right">
              <span className="block text-[28px] font-extrabold leading-none tracking-tight">{formatUSD(custo.total)}</span>
            </span>
          </CardHeader>
          <CardContent>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-2">
              {partes.map((p) => (custo.total > 0 && p.v > 0 ? <span key={p.label} title={`${p.label}: ${formatUSD(p.v)}`} style={{ width: `${(p.v / custo.total) * 100}%`, background: p.cor }} /> : null))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">
              {partes.map((p) => (
                <div key={p.label} className="flex items-center gap-2 text-[12.5px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.cor }} />
                  <span className="min-w-0 flex-1 truncate text-muted">{p.label}</span>
                  <span className="v2-mono font-semibold">{formatUSD(p.v)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row flex-wrap items-end justify-between gap-3">
            <div>
              <CardTitle>Preço por canal</CardTitle>
              <CardDescription>Menor preço que deixa a margem de lucro escolhida, já com as taxas.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Campo label="Margem de lucro" value={e.margem} onChange={set("margem")} sufixo="%" className="w-32" />
              <Campo label="Testar um preço" value={e.precoTeste} onChange={set("precoTeste")} prefixo="$" className="w-36" />
            </div>
          </CardHeader>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Canal</TableHead>
                  <TableHead className="text-right">Preço</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Taxas</TableHead>
                  <TableHead className="text-right">Lucro</TableHead>
                  {precoTeste > 0 && <TableHead className="text-right">A {formatUSD(precoTeste)}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {canais.map((c) => {
                  const p = precoSugerido(custo.total, c, margem, imposto);
                  const v = p ? simularVenda(p, custo.total, c, imposto) : null;
                  const t = precoTeste > 0 ? simularVenda(precoTeste, custo.total, c, imposto) : null;
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <span className="font-semibold">{c.nome}</span>
                        {v && (
                          <span className="v2-mono block text-[11px] text-muted">
                            {formatPct(v.taxaPct)}
                            {v.taxaFixa ? ` + ${formatUSD(v.taxaFixa)}` : ""}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-[15px] font-extrabold text-accent">{p ? formatUSD(p) : "—"}</TableCell>
                      <TableCell className="v2-mono hidden text-right text-muted sm:table-cell">{v ? formatUSD(v.taxa + v.imposto) : "—"}</TableCell>
                      <TableCell className="v2-mono text-right">{v ? formatUSD(v.lucro) : "—"}</TableCell>
                      {t && (
                        <TableCell className={cn("v2-mono text-right font-semibold", t.lucro < 0 ? "text-bad" : "text-good")}>
                          {formatUSD(t.lucro)}
                          <span className="block text-[11px] font-normal">{formatPct(t.margem, 0)}</span>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="px-3 pb-2 pt-3 text-[11.5px] text-muted">
              Preços arredondados para cima em .99. As taxas (catalogo/canais.json) são de referência: confira no painel de vendedor de cada plataforma.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col items-start gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12.5px] text-muted">
              Fatiou no Bambu Studio e quer guardar? Copie os números no formato do <code className="v2-mono">produto.json</code>.
            </p>
            <Button variant="outline" size="sm" onClick={copiarJson} className="shrink-0">
              {copiado ? <Check /> : <ClipboardCopy />} {copiado ? "Copiado" : "Copiar JSON"}
            </Button>
          </CardContent>
        </Card>
        {produtoSel !== MANUAL && (
          <Badge variant="muted" className="self-start">
            Valores carregados de “{produtos.find((p) => p.slug === produtoSel)?.nome}”: altere à vontade, o catálogo não muda.
          </Badge>
        )}
      </div>

      {/* Phones: the result sits below all the inputs, so keep a summary pinned above the tab bar. */}
      {!resultadoVisivel && (
        <div className="fixed inset-x-3 bottom-[76px] z-20 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,.18)] md:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-muted">Custo / peça</span>
            <span className="block text-[17px] font-extrabold leading-tight">{formatUSD(custo.total)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] text-muted">{canais[0]?.nome.split(" ")[0]}</span>
            <span className="block text-[17px] font-extrabold leading-tight text-accent">{precoDireto ? formatUSD(precoDireto) : "—"}</span>
          </span>
          <Button size="sm" onClick={() => resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            Ver preços
          </Button>
        </div>
      )}
    </div>
  );
}

function pickCustos(s: Partial<Estado> | null): Partial<Estado> {
  if (!s) return {};
  const keys: (keyof Estado)[] = ["tarifaKwh", "consumoW", "valorImpressora", "vidaUtil", "manutencao", "valorHora", "falha", "imposto", "margem"];
  return Object.fromEntries(keys.filter((k) => s[k] != null).map((k) => [k, s[k]]));
}
