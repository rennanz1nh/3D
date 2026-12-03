"use client";

/* Dashboard of the store (Cosmetic Dashboard2, for 3D): period + channel filter, KPIs with comparison,
   sales chart, channels, best sellers, print queue, attention list and recent orders. Starts empty. */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, Inbox, MessageSquare, Package, Plus, Printer, RefreshCw, ShoppingBag, Star, Truck,
} from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { dbNavegador } from "@/lib/db/cliente";
import {
  DIAS_SEMANA, estoqueBaixo, filaDeImpressao, filtrarPeriodo, paraImprimir, porCanal, porDiaDaSemana, recentes, resumir, serie, topProdutos, variacao,
  type PedidoDash, type ProdutoDash, type Resumo,
} from "@/lib/admin/dashboard";
import { fmtDataNY, hojeNY, intervaloAnterior, intervaloDo, PERIODOS, type Periodo } from "@/lib/admin/datas";
import { numeroPedido } from "@/lib/admin/pedidos";
import type { CanalPedido } from "@/lib/loja/tipos";
import { cn, formatNum, formatPct, formatUSD } from "@/lib/utils";
import { BarrasHorizontais, BarrasVerticais } from "./Graficos";
import { Carregando, EstadoVazio, ErroCarga, Segmentos } from "./kit";
import { CanalMarca, corDoCanal, StatusPedidoBadge } from "../pedidos/CanalMarca";

const usd0 = (v: number) => (v >= 1000 ? `$${formatNum(v / 1000, 1)}k` : `$${formatNum(v, 0)}`);

type Contagens = { clientes: number; mensagens: number; avaliacoes: number };

export function Dashboard() {
  const [pedidos, setPedidos] = useState<PedidoDash[]>([]);
  const [produtos, setProdutos] = useState<ProdutoDash[]>([]);
  const [contagens, setContagens] = useState<Contagens>({ clientes: 0, mensagens: 0, avaliacoes: 0 });
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("30d");
  const [canal, setCanal] = useState<CanalPedido | "todos">("todos");
  const [metrica, setMetrica] = useState<"receita" | "pedidos">("receita");
  const hoje = useMemo(() => hojeNY(), []);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [p, pr, cl, msg, av] = await Promise.all([
      db
        .from("orders")
        .select("id, order_number, channel, status, payment_status, total, tax, fees, shipping, discount, placed_at, customer_name, client_id, itens:order_items(product_id, name, quantity, unit_price, options)")
        .order("placed_at", { ascending: false }),
      db.from("store_products").select("id, name, cost, stock, made_to_order, status, images, store_visible"),
      db.from("clients").select("id", { count: "exact", head: true }),
      db.from("contact_messages").select("id", { count: "exact", head: true }).eq("read", false),
      db.from("reviews").select("id", { count: "exact", head: true }).eq("approved", false),
    ]);
    const falha = p.error ?? pr.error;
    if (falha) setErro(falha.message);
    else setErro("");
    setPedidos((p.data ?? []) as unknown as PedidoDash[]);
    setProdutos((pr.data ?? []) as unknown as ProdutoDash[]);
    setContagens({ clientes: cl.count ?? 0, mensagens: msg.count ?? 0, avaliacoes: av.count ?? 0 });
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const atualizar = async () => {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  };

  const custos = useMemo(() => new Map(produtos.map((p) => [p.id, p.cost == null ? null : Number(p.cost)])), [produtos]);
  const intervalo = useMemo(() => intervaloDo(periodo, hoje), [periodo, hoje]);
  const anterior = useMemo(() => intervaloAnterior(intervalo), [intervalo]);
  const doPeriodo = useMemo(() => filtrarPeriodo(pedidos, intervalo), [pedidos, intervalo]);
  const doAnterior = useMemo(() => (anterior ? filtrarPeriodo(pedidos, anterior) : []), [pedidos, anterior]);
  const canais = useMemo(() => porCanal(doPeriodo), [doPeriodo]);
  const todos = useMemo(() => resumir(doPeriodo, custos), [doPeriodo, custos]);
  const filtrar = useCallback((l: PedidoDash[]) => (canal === "todos" ? l : l.filter((p) => p.channel === canal)), [canal]);
  const atual = useMemo(() => resumir(filtrar(doPeriodo), custos), [doPeriodo, filtrar, custos]);
  const antes = useMemo(() => resumir(filtrar(doAnterior), custos), [doAnterior, filtrar, custos]);
  const grafico = useMemo(() => serie(filtrar(pedidos), intervalo, hoje), [pedidos, filtrar, intervalo, hoje]);
  const top = useMemo(() => topProdutos(filtrar(doPeriodo), 6), [doPeriodo, filtrar]);
  const semana = useMemo(() => porDiaDaSemana(filtrar(doPeriodo)), [doPeriodo, filtrar]);
  const imprimir = useMemo(() => paraImprimir(pedidos), [pedidos]);
  const fila = useMemo(() => filaDeImpressao(pedidos), [pedidos]);
  const baixo = useMemo(() => estoqueBaixo(produtos), [produtos]);
  const prontos = pedidos.filter((p) => p.status === "pronto").length;
  const ultimos = useMemo(() => recentes(pedidos, 6), [pedidos]);
  const imagens = useMemo(() => new Map(produtos.map((p) => [p.id, p.images?.[0] ?? null])), [produtos]);
  const comparacao = anterior ? (periodo === "hoje" ? "vs ontem" : `vs ${PERIODOS.find((p) => p.id === periodo)?.rotulo.toLowerCase()} anteriores`) : "";

  if (carregando) return <Carregando texto="Carregando o dashboard…" />;

  const nadaAinda = pedidos.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        className="mb-1"
        eyebrow="Visão geral"
        title="Dashboard"
        description="Vendas, lucro estimado, canais e o que precisa de ação na produção."
        actions={
          <>
            <Button variant="outline" onClick={atualizar} disabled={atualizando}>
              <RefreshCw className={cn(atualizando && "animate-spin")} /> {atualizando ? "Atualizando…" : "Atualizar"}
            </Button>
            <Button asChild>
              <Link href="/admin/pedidos?novo=1">
                <Plus /> Novo pedido
              </Link>
            </Button>
          </>
        }
      />

      {erro && <ErroCarga mensagem={erro} aoTentar={atualizar} />}

      <div className="flex flex-wrap items-center gap-2">
        <Segmentos opcoes={PERIODOS} valor={periodo} aoMudar={setPeriodo} />
        {comparacao && <span className="text-[12px] text-muted">{comparacao}</span>}
      </div>

      {nadaAinda && (
        <EstadoVazio
          icone={ShoppingBag}
          titulo="Nenhuma venda ainda"
          acao={
            <>
              <Button asChild>
                <Link href="/admin/produtos/novo">
                  <Package /> Criar primeiro produto
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/admin/pedidos?novo=1">
                  <Plus /> Lançar pedido manual
                </Link>
              </Button>
            </>
          }
        >
          Quando entrarem pedidos (site, Etsy, eBay, TikTok Shop, feiras…) os números aparecem aqui. Cadastre os produtos e envie para a loja para começar.
        </EstadoVazio>
      )}

      {/* Channel tiles: click to filter everything below */}
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
        <TileCanal nome="Todos os canais" ativo={canal === "todos"} onClick={() => setCanal("todos")} receita={todos.receita} pedidos={todos.pedidos} />
        {canais.map((c) => (
          <TileCanal key={c.canal} canal={c.canal} nome={c.canal} ativo={canal === c.canal} onClick={() => setCanal(canal === c.canal ? "todos" : c.canal)} receita={c.receita} pedidos={c.pedidos} />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi rotulo="Receita" valor={formatUSD(atual.receita)} atual={atual.receita} antes={antes.receita} temComparacao={!!anterior} />
        <Kpi rotulo="Pedidos" valor={formatNum(atual.pedidos, 0)} atual={atual.pedidos} antes={antes.pedidos} temComparacao={!!anterior} nota={atual.cancelados ? `+${atual.cancelados} cancelado(s)` : undefined} />
        <Kpi rotulo="Ticket médio" valor={formatUSD(atual.ticket)} atual={atual.ticket} antes={antes.ticket} temComparacao={!!anterior} />
        <Kpi rotulo="Unidades" valor={formatNum(atual.unidades, 0)} atual={atual.unidades} antes={antes.unidades} temComparacao={!!anterior} />
        <Kpi
          rotulo="Lucro estimado"
          valor={formatUSD(atual.lucro)}
          atual={atual.lucro}
          antes={antes.lucro}
          temComparacao={!!anterior}
          nota={atual.receita ? `margem ${formatPct(atual.margem)}` : "receita − taxas − custo"}
          className="col-span-2 lg:col-span-1"
          destaque
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Cartao
          titulo={grafico.porMes ? "Vendas por mês" : "Vendas por dia"}
          className="xl:col-span-2"
          acoes={
            <Segmentos
              opcoes={[
                { id: "receita", rotulo: "Receita" },
                { id: "pedidos", rotulo: "Pedidos" },
              ]}
              valor={metrica}
              aoMudar={setMetrica}
            />
          }
        >
          <BarrasVerticais
            barras={grafico.pontos.map((p) => ({
              chave: p.chave,
              rotulo: p.rotulo,
              valor: metrica === "receita" ? p.receita : p.pedidos,
              extra: metrica === "receita" ? `${p.pedidos} pedido(s)` : formatUSD(p.receita),
            }))}
            formatar={metrica === "receita" ? formatUSD : (v) => formatNum(v, 0)}
            eixo={metrica === "receita" ? usd0 : (v) => formatNum(v, 1)}
            vazio="Sem vendas no período."
          />
        </Cartao>
        <Cartao titulo="Para onde foi o dinheiro">
          <Cascata r={atual} />
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Receita por canal">
          <BarrasHorizontais
            linhas={canais.map((c) => ({ chave: c.canal, rotulo: <CanalMarca canal={c.canal} />, valor: c.receita, detalhe: `${c.pedidos} ped.`, cor: corDoCanal(c.canal) }))}
            formatar={formatUSD}
            vazio="Nenhuma venda no período."
          />
        </Cartao>
        <Cartao titulo="Produtos mais vendidos" acoes={<Link href="/admin/produtos" className="text-[12px] font-semibold text-accent hover:underline">Ver produtos</Link>}>
          {top.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {top.map((t, i) => {
                const img = t.product_id ? imagens.get(t.product_id) : null;
                return (
                  <li key={t.chave} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="v2-mono w-4 text-[11px] text-muted">{i + 1}</span>
                    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-2">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-4 w-4 text-muted" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{t.nome}</span>
                      <span className="text-[11.5px] text-muted">{formatNum(t.unidades, 0)} un.</span>
                    </span>
                    <span className="text-[13px] font-bold tabular-nums">{formatUSD(t.receita)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-6 text-center text-[13px] text-muted">Os campeões de venda aparecem aqui.</p>
          )}
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao
          titulo="Imprimir agora"
          icone={Printer}
          acoes={<Link href="/admin/pedidos?status=producao" className="text-[12px] font-semibold text-accent hover:underline">Ver fila</Link>}
        >
          {imprimir.length ? (
            <>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {fila.slice(0, 8).map((l) => (
                  <span key={l.nome} className="rounded-full bg-pill px-2.5 py-1 text-[12px] font-semibold">
                    {l.unidades}× {l.nome}
                  </span>
                ))}
              </div>
              <ul className="flex flex-col divide-y divide-line">
                {imprimir.slice(0, 6).map((p) => (
                  <LinhaPedido key={p.id} p={p} />
                ))}
              </ul>
              {imprimir.length > 6 && <p className="mt-2 text-[12px] text-muted">+{imprimir.length - 6} pedido(s) na fila</p>}
            </>
          ) : (
            <p className="py-6 text-center text-[13px] text-muted">Nada na fila. Pedidos novos e em impressão aparecem aqui, do mais antigo para o mais novo.</p>
          )}
        </Cartao>

        <Cartao titulo="Precisa de atenção" icone={AlertTriangle}>
          <ul className="flex flex-col gap-2">
            <Atencao href="/admin/pedidos/envios" icone={Truck} n={prontos} texto="pedido(s) prontos para enviar" vazio="Nenhum pedido esperando envio" />
            <Atencao href="/admin/clientes/mensagens" icone={MessageSquare} n={contagens.mensagens} texto="mensagem(ns) do site não lida(s)" vazio="Nenhuma mensagem nova" />
            <Atencao href="/admin/produtos/avaliacoes" icone={Star} n={contagens.avaliacoes} texto="avaliação(ões) esperando aprovação" vazio="Nenhuma avaliação pendente" />
            <Atencao
              href="/admin/produtos?filtro=estoque-baixo"
              icone={Boxes}
              n={baixo.length}
              texto={`produto(s) a pronta entrega com estoque baixo${baixo.length ? `: ${baixo.slice(0, 3).map((p) => `${p.name} (${p.stock})`).join(", ")}` : ""}`}
              vazio="Estoque em dia (produtos sob encomenda não contam)"
            />
            <Atencao
              href="/admin/produtos?filtro=sem-custo"
              icone={Package}
              n={atual.semCusto}
              texto="unidade(s) vendida(s) de produto sem custo: o lucro está otimista"
              vazio="Todos os produtos vendidos têm custo"
            />
          </ul>
          <p className="mt-3 text-[11.5px] text-muted">
            {formatNum(produtos.length, 0)} produto(s) · {formatNum(produtos.filter((p) => p.store_visible && p.status === "active").length, 0)} na loja · {formatNum(contagens.clientes, 0)} cliente(s)
          </p>
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Pedidos recentes" className="lg:col-span-2" acoes={<Link href="/admin/pedidos" className="text-[12px] font-semibold text-accent hover:underline">Todos os pedidos</Link>}>
          {ultimos.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {ultimos.map((p) => (
                <LinhaPedido key={p.id} p={p} />
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-[13px] text-muted">
              <Inbox className="h-6 w-6" strokeWidth={1.5} />
              Os últimos pedidos aparecem aqui.
            </div>
          )}
        </Cartao>
        <Cartao titulo="Vendas por dia da semana">
          <BarrasHorizontais
            linhas={semana.map((s, i) => ({ chave: String(i), rotulo: DIAS_SEMANA[i], valor: s.receita, detalhe: `${s.pedidos}` }))}
            formatar={formatUSD}
            vazio="—"
          />
        </Cartao>
      </div>
    </div>
  );
}

function Cartao({ titulo, icone: Icone, acoes, children, className }: { titulo: string; icone?: React.ComponentType<{ className?: string }>; acoes?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[14px] font-bold">
          {Icone && <Icone className="h-4 w-4 text-accent" />}
          {titulo}
        </h2>
        {acoes}
      </div>
      {children}
    </section>
  );
}

function Delta({ v }: { v: number | null }) {
  if (v == null) return <span className="text-muted">—</span>;
  const sobe = v >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-bold", sobe ? "text-good" : "text-bad")}>
      {sobe ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {formatPct(Math.abs(v), 0)}
    </span>
  );
}

function Kpi({
  rotulo, valor, atual, antes, temComparacao, nota, className, destaque,
}: { rotulo: string; valor: string; atual: number; antes: number; temComparacao: boolean; nota?: string; className?: string; destaque?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-xl border bg-surface p-4", destaque ? "border-flag" : "border-line", className)}>
      <p className="v2-mono text-[10px] uppercase tracking-[0.16em] text-muted">{rotulo}</p>
      <p className="mt-1.5 truncate text-[22px] font-extrabold leading-none tracking-tight tabular-nums">{valor}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-muted">
        {temComparacao && <Delta v={variacao(atual, antes)} />}
        {nota && <span className="truncate">{nota}</span>}
      </p>
    </div>
  );
}

function TileCanal({ canal, nome, ativo, onClick, receita, pedidos }: { canal?: CanalPedido; nome: string; ativo: boolean; onClick: () => void; receita: number; pedidos: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={cn("min-w-0 rounded-xl border bg-surface px-3 py-2.5 text-left transition-shadow", ativo ? "border-flag shadow-[0_0_0_1px_var(--v2-flag)]" : "border-line hover:border-muted")}
    >
      {canal ? <CanalMarca canal={canal} /> : <span className="text-[12.5px] font-semibold">{nome}</span>}
      <span className="mt-1 block truncate text-[16px] font-extrabold tabular-nums">{formatUSD(receita)}</span>
      <span className="text-[11px] text-muted">{pedidos} pedido(s)</span>
    </button>
  );
}

/** Revenue → profit breakdown (Cosmetic "Waterfall"). */
function Cascata({ r }: { r: Resumo }) {
  const linhas = [
    { rotulo: "Receita (total dos pedidos)", valor: r.receita, sinal: 1 },
    { rotulo: "Sales tax (do estado)", valor: r.impostos, sinal: -1 },
    { rotulo: "Taxas das plataformas", valor: r.taxas, sinal: -1 },
    { rotulo: "Custo dos produtos", valor: r.custo, sinal: -1 },
  ];
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      {linhas.map((l) => (
        <div key={l.rotulo} className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
          <span className="text-muted">{l.rotulo}</span>
          <span className={cn("font-semibold tabular-nums", l.sinal < 0 && l.valor > 0 && "text-bad")}>
            {l.sinal < 0 && l.valor > 0 ? "− " : ""}
            {formatUSD(l.valor)}
          </span>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-3 pt-1">
        <span className="font-bold">Lucro estimado</span>
        <span className={cn("text-[18px] font-extrabold tabular-nums", r.lucro < 0 ? "text-bad" : "text-good")}>{formatUSD(r.lucro)}</span>
      </div>
      <p className="text-[11.5px] leading-snug text-muted">
        Usa o custo cadastrado em cada produto. Frete pago na etiqueta e anúncios ainda não entram.
        {r.semCusto > 0 && ` ${r.semCusto} unidade(s) sem custo cadastrado.`}
      </p>
    </div>
  );
}

function LinhaPedido({ p }: { p: PedidoDash }) {
  const itens = p.itens.map((i) => `${i.quantity}× ${i.name}`).join(" + ") || "Sem itens";
  return (
    <li>
      <Link href={`/admin/pedidos?pedido=${p.id}`} className="flex items-start gap-3 py-2.5 hover:bg-surface-2/50">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold">
            <span className="v2-mono">{numeroPedido(p.order_number)}</span>
            <CanalMarca canal={p.channel} nome={false} />
            <span className="truncate">{p.customer_name || "Sem cliente"}</span>
          </p>
          <p className="truncate text-[12px] text-muted">
            {fmtDataNY(p.placed_at)} · {itens}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-[13px] font-bold tabular-nums">{formatUSD(Number(p.total) || 0)}</span>
          <StatusPedidoBadge status={p.status} />
        </div>
      </Link>
    </li>
  );
}

function Atencao({ href, icone: Icone, n, texto, vazio }: { href: string; icone: React.ComponentType<{ className?: string }>; n: number; texto: string; vazio: string }) {
  return (
    <li>
      <Link href={href} className={cn("flex items-center gap-3 rounded-lg border px-3 py-2 text-[13px]", n ? "border-warn/40 bg-warn-bg" : "border-line hover:bg-surface-2")}>
        <Icone className={cn("h-4 w-4 shrink-0", n ? "text-warn" : "text-muted")} />
        <span className={cn("min-w-0 flex-1", !n && "text-muted")}>
          {n ? (
            <>
              <b className="tabular-nums">{n}</b> {texto}
            </>
          ) : (
            vazio
          )}
        </span>
      </Link>
    </li>
  );
}
