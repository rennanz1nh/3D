"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Megaphone, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { PageHeader, Stat } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dbNavegador } from "@/lib/db/cliente";
import type { Campanha } from "@/lib/loja/tipos";
import { fmtData, formatNum, formatUSD } from "@/lib/utils";

const CANAIS_CAMPANHA = ["Etsy", "eBay", "Amazon", "Walmart", "TikTok Shop", "Instagram", "Site", "E-mail", "Outro"];
const STATUS: { id: string; nome: string; cor: "good" | "warn" | "muted" | "outline" }[] = [
  { id: "rascunho", nome: "Rascunho", cor: "outline" },
  { id: "ativa", nome: "Ativa", cor: "good" },
  { id: "pausada", nome: "Pausada", cor: "warn" },
  { id: "encerrada", nome: "Encerrada", cor: "muted" },
];

type Form = { id?: string; name: string; channel: string; status: string; daily_budget: string; spend: string; sales: string; orders: string; product_ids: string[]; starts_at: string; ends_at: string; notes: string };
const VAZIO: Form = { name: "", channel: "Etsy", status: "rascunho", daily_budget: "", spend: "0", sales: "0", orders: "0", product_ids: [], starts_at: "", ends_at: "", notes: "" };

const n = (s: string) => {
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) ? v : 0;
};

const seletor = "mt-1 flex h-9 w-full rounded-md border border-line bg-surface px-2.5 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag";

export function Campanhas() {
  const [lista, setLista] = useState<Campanha[] | null>(null);
  const [produtos, setProdutos] = useState<{ id: string; name: string }[]>([]);
  const [filtro, setFiltro] = useState("todos");
  const [form, setForm] = useState<Form | null>(null);
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [c, p] = await Promise.all([
      db.from("campaigns").select("*").order("created_at", { ascending: false }),
      db.from("store_products").select("id, name").neq("status", "archived").order("name"),
    ]);
    if (c.error) setErro(c.error.message);
    setLista((c.data ?? []) as Campanha[]);
    setProdutos((p.data ?? []) as { id: string; name: string }[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const visiveis = useMemo(() => (lista ?? []).filter((c) => filtro === "todos" || c.channel === filtro), [lista, filtro]);
  const totais = useMemo(() => {
    const spend = visiveis.reduce((s, c) => s + Number(c.spend || 0), 0);
    const sales = visiveis.reduce((s, c) => s + Number(c.sales || 0), 0);
    const orders = visiveis.reduce((s, c) => s + Number(c.orders || 0), 0);
    return { spend, sales, orders, roas: spend > 0 ? sales / spend : null, ativas: visiveis.filter((c) => c.status === "ativa").length };
  }, [visiveis]);
  const canaisUsados = useMemo(() => [...new Set((lista ?? []).map((c) => c.channel))], [lista]);

  const editar = (c: Campanha) =>
    setForm({
      id: c.id,
      name: c.name,
      channel: c.channel,
      status: c.status,
      daily_budget: c.daily_budget != null ? String(c.daily_budget) : "",
      spend: String(c.spend ?? 0),
      sales: String(c.sales ?? 0),
      orders: String(c.orders ?? 0),
      product_ids: c.product_ids ?? [],
      starts_at: c.starts_at ?? "",
      ends_at: c.ends_at ?? "",
      notes: c.notes ?? "",
    });

  const salvar = async () => {
    if (!form) return;
    if (!form.name.trim()) return setErro("Dê um nome à campanha.");
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) return setErro("O fim não pode ser antes do início.");
    setSalvando(true);
    setErro(null);
    const linha = {
      name: form.name.trim(),
      channel: form.channel,
      status: form.status,
      daily_budget: form.daily_budget.trim() ? n(form.daily_budget) : null,
      spend: n(form.spend),
      sales: n(form.sales),
      orders: Math.round(n(form.orders)),
      product_ids: form.product_ids,
      starts_at: form.starts_at || null,
      ends_at: form.ends_at || null,
      notes: form.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const db = dbNavegador();
    const { error } = form.id ? await db.from("campaigns").update(linha).eq("id", form.id) : await db.from("campaigns").insert(linha);
    setSalvando(false);
    if (error) return setErro(error.message);
    setForm(null);
    void carregar();
  };

  const apagar = async (c: Campanha) => {
    if (!confirm(`Apagar a campanha “${c.name}”?`)) return;
    const { error } = await dbNavegador().from("campaigns").delete().eq("id", c.id);
    if (error) setErro(error.message);
    else setLista((l) => l?.filter((x) => x.id !== c.id) ?? null);
  };

  const produtosFiltrados = produtos.filter((p) => !busca || p.name.toLowerCase().includes(busca.toLowerCase()));

  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Campanhas"
        description="Anúncios e promoções em cada canal, com gasto e retorno. Os números são lançados à mão até as APIs de anúncios serem ligadas."
        actions={
          !form && (
            <Button onClick={() => setForm({ ...VAZIO, channel: filtro !== "todos" ? filtro : "Etsy" })}>
              <Plus /> Nova campanha
            </Button>
          )
        }
      />

      {erro && <p className="mb-4 rounded-lg bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">{erro}</p>}

      {form && (
        <div className="mb-5 rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold">{form.id ? "Editar campanha" : "Nova campanha"}</h2>
            <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setForm(null)}>
              <X />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Label htmlFor="c-nome">Nome</Label>
              <Input id="c-nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Etsy Ads — vasos de Natal" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="c-canal">Canal</Label>
              <select id="c-canal" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className={seletor}>
                {CANAIS_CAMPANHA.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="c-status">Status</Label>
              <select id="c-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={seletor}>
                {STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="c-orc">Orçamento diário (US$)</Label>
              <Input id="c-orc" inputMode="decimal" value={form.daily_budget} onChange={(e) => setForm({ ...form, daily_budget: e.target.value })} placeholder="5.00" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="c-ini">Início</Label>
              <Input id="c-ini" type="date" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="c-fim">Fim</Label>
              <Input id="c-fim" type="date" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className="mt-1" />
            </div>
            <div className="hidden lg:block" />
            <div>
              <Label htmlFor="c-gasto">Gasto até agora (US$)</Label>
              <Input id="c-gasto" inputMode="decimal" value={form.spend} onChange={(e) => setForm({ ...form, spend: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="c-vendas">Vendas atribuídas (US$)</Label>
              <Input id="c-vendas" inputMode="decimal" value={form.sales} onChange={(e) => setForm({ ...form, sales: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="c-ped">Pedidos atribuídos</Label>
              <Input id="c-ped" inputMode="numeric" value={form.orders} onChange={(e) => setForm({ ...form, orders: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Label htmlFor="c-busca">Produtos ({form.product_ids.length} selecionados)</Label>
              <Input id="c-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar produto…" className="mt-1" />
              <div className="mt-1.5 max-h-44 overflow-y-auto rounded-md border border-line">
                {produtosFiltrados.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 border-b border-line px-3 py-1.5 text-[13px] last:border-0 hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={form.product_ids.includes(p.id)}
                      onChange={(e) => setForm({ ...form, product_ids: e.target.checked ? [...form.product_ids, p.id] : form.product_ids.filter((x) => x !== p.id) })}
                      className="h-4 w-4 accent-[var(--v2-flag)]"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
                {!produtosFiltrados.length && <p className="px-3 py-3 text-[12.5px] text-muted">Nenhum produto.</p>}
              </div>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Label htmlFor="c-notas">Notas</Label>
              <textarea id="c-notas" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? <Loader2 className="animate-spin" /> : <Save />}
              Salvar
            </Button>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
          </div>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ativas" value={totais.ativas} hint={`${visiveis.length} no total`} />
        <Stat label="Gasto" value={formatUSD(totais.spend)} />
        <Stat label="Vendas" value={formatUSD(totais.sales)} hint={`${totais.orders} pedido(s)`} />
        <Stat label="ROAS" value={totais.roas != null ? `${formatNum(totais.roas, 2)}×` : "—"} hint={totais.spend > 0 && totais.sales > 0 ? `ACoS ${formatNum((totais.spend / totais.sales) * 100, 1)}%` : "vendas ÷ gasto"} />
      </div>

      <div className="v2-noscrollbar mb-3 flex gap-1.5 overflow-x-auto">
        {["todos", ...CANAIS_CAMPANHA.filter((c) => canaisUsados.includes(c))].map((c) => (
          <button
            key={c}
            onClick={() => setFiltro(c)}
            className={`shrink-0 rounded-full border px-3 py-1 text-[12.5px] font-semibold ${filtro === c ? "border-flag bg-pill text-ink" : "border-line bg-surface text-muted hover:text-ink"}`}
          >
            {c === "todos" ? "Todos os canais" : c}
          </button>
        ))}
      </div>

      {lista === null ? (
        <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
      ) : !visiveis.length ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-surface px-5 py-12 text-center">
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-pill text-accent">
            <Megaphone className="h-5 w-5" />
          </span>
          <h2 className="text-[16px] font-bold">Nenhuma campanha ainda</h2>
          <p className="mt-1 max-w-md text-[13px] text-muted">Nada está rodando. Quando começar a anunciar (Etsy Ads, eBay Promoted Listings, Amazon Ads…), registre aqui o orçamento e os resultados para comparar os canais.</p>
          {!form && (
            <Button className="mt-4" onClick={() => setForm({ ...VAZIO })}>
              <Plus /> Criar a primeira
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visiveis.map((c) => {
            const st = STATUS.find((s) => s.id === c.status);
            const roas = Number(c.spend) > 0 ? Number(c.sales) / Number(c.spend) : null;
            return (
              <div key={c.id} className="flex flex-col rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold">{c.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge variant="default">{c.channel}</Badge>
                      <Badge variant={st?.cor ?? "muted"}>{st?.nome ?? c.status}</Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0">
                    <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => editar(c)}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="Apagar" onClick={() => apagar(c)}><Trash2 /></Button>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                  <div><dt className="text-muted">Gasto</dt><dd className="font-bold">{formatUSD(Number(c.spend))}</dd></div>
                  <div><dt className="text-muted">Vendas</dt><dd className="font-bold">{formatUSD(Number(c.sales))}</dd></div>
                  <div><dt className="text-muted">ROAS</dt><dd className="font-bold">{roas != null ? `${formatNum(roas, 2)}×` : "—"}</dd></div>
                </dl>
                <p className="mt-2 text-[12px] text-muted">
                  {c.daily_budget != null ? `${formatUSD(Number(c.daily_budget))}/dia · ` : ""}
                  {c.starts_at ? fmtData(c.starts_at) : "sem início"}
                  {c.ends_at ? ` → ${fmtData(c.ends_at)}` : ""} · {c.orders} pedido(s) · {c.product_ids?.length ?? 0} produto(s)
                </p>
                {c.notes && <p className="mt-1.5 line-clamp-2 text-[12px] text-muted">{c.notes}</p>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
