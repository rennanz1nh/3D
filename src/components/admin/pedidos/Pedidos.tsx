"use client";

/* Orders list (Cosmetic admin-pages/Orders, for the 3D workflow): search, period, channel, status chips with
   counts, next-step button (Começar a imprimir → Marcar pronto → Marcar enviado → Marcar entregue),
   order sheet to create/edit, CSV export, phone cards + desktop table. Starts empty. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Download, Loader2, Plus, Search, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dbNavegador } from "@/lib/db/cliente";
import type { Canal } from "@/lib/schema";
import { diaNY, fmtDataNY, hojeNY, intervaloDo, noIntervalo, PERIODOS, type Periodo } from "@/lib/admin/datas";
import { contaComoVenda, enderecoTexto, numeroPedido, PAGAMENTO_LABEL, PROXIMO, STATUS_LABEL } from "@/lib/admin/pedidos";
import { casaBusca, paraCsv } from "@/lib/admin/texto";
import { CANAIS_PEDIDO, type CanalPedido, type StatusPedido } from "@/lib/loja/tipos";
import { cn, formatUSD } from "@/lib/utils";
import { baixarArquivo, Carregando, Chip, EstadoVazio, ErroCarga, Seletor, useAvisos } from "../dashboard/kit";
import { CanalMarca, StatusPedidoBadge } from "./CanalMarca";
import { SELECT_CLIENTE, SELECT_PEDIDO, SELECT_PRODUTO, type ClientePedido, type PedidoComItens, type ProdutoPedido } from "./dados";
import { FormPedido } from "./FormPedido";
import { MarcarEnviado } from "./MarcarEnviado";

const GRUPOS: { id: string; rotulo: string; status: StatusPedido[] }[] = [
  { id: "producao", rotulo: "Em produção", status: ["novo", "imprimindo"] },
  { id: "novo", rotulo: "Novos", status: ["novo"] },
  { id: "imprimindo", rotulo: "Imprimindo", status: ["imprimindo"] },
  { id: "pronto", rotulo: "Prontos", status: ["pronto"] },
  { id: "enviado", rotulo: "Enviados", status: ["enviado"] },
  { id: "entregue", rotulo: "Entregues", status: ["entregue"] },
  { id: "cancelado", rotulo: "Cancelados", status: ["cancelado", "reembolsado"] },
];

const itensTexto = (p: PedidoComItens) => p.itens.map((i) => `${i.quantity}× ${i.name}`).join(" + ") || "Sem itens";

export function Pedidos({
  canais,
  pedidoInicial,
  novoInicial,
  statusInicial,
  clienteInicial,
}: {
  canais: Canal[];
  pedidoInicial?: string | null;
  novoInicial?: boolean;
  statusInicial?: string | null;
  /** Client id to pre-fill a new order (from the client card). */
  clienteInicial?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { avisar, avisos } = useAvisos();
  const [pedidos, setPedidos] = useState<PedidoComItens[]>([]);
  const [produtos, setProdutos] = useState<ProdutoPedido[]>([]);
  const [clientes, setClientes] = useState<ClientePedido[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("tudo");
  const [canal, setCanal] = useState<CanalPedido | "">("");
  const [grupo, setGrupo] = useState<string | null>(GRUPOS.some((g) => g.id === statusInicial) ? statusInicial! : null);
  // Sheet: "novo", an order id, or closed.
  const [aberto, setAberto] = useState<string | null>(novoInicial ? "novo" : (pedidoInicial ?? null));
  const [enviar, setEnviar] = useState<PedidoComItens | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [p, pr, cl] = await Promise.all([
      db.from("orders").select(SELECT_PEDIDO).order("placed_at", { ascending: false }),
      db.from("store_products").select(SELECT_PRODUTO).order("name"),
      db.from("clients").select(SELECT_CLIENTE).order("name"),
    ]);
    setErro(p.error?.message ?? "");
    setPedidos((p.data ?? []) as PedidoComItens[]);
    setProdutos((pr.data ?? []) as ProdutoPedido[]);
    setClientes((cl.data ?? []) as ClientePedido[]);
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const fechar = useCallback(() => {
    setAberto(null);
    // Drop ?pedido= / ?novo= so a refresh doesn't reopen the sheet.
    if (pedidoInicial || novoInicial) router.replace(pathname, { scroll: false });
  }, [pedidoInicial, novoInicial, router, pathname]);

  const hoje = useMemo(() => hojeNY(), []);
  const base = useMemo(() => {
    const i = intervaloDo(periodo, hoje);
    return pedidos.filter(
      (p) =>
        (!canal || p.channel === canal) &&
        noIntervalo(diaNY(p.placed_at), i) &&
        casaBusca(busca.replace(/^#/, ""), [p.order_number, p.channel_order_id, p.customer_name, p.customer_email, p.tracking_number, ...p.itens.map((x) => x.name), ...p.itens.map((x) => x.sku)])
    );
  }, [pedidos, periodo, canal, busca, hoje]);
  const visiveis = useMemo(() => {
    const g = GRUPOS.find((x) => x.id === grupo);
    return g ? base.filter((p) => g.status.includes(p.status)) : base;
  }, [base, grupo]);
  const receita = visiveis.filter((p) => contaComoVenda(p.status)).reduce((s, p) => s + Number(p.total), 0);

  const avancar = async (p: PedidoComItens) => {
    const prox = PROXIMO[p.status];
    if (!prox) return;
    if (prox.status === "enviado") return setEnviar(p);
    setOcupado(p.id);
    const dados = { status: prox.status, updated_at: new Date().toISOString() };
    const { error } = await dbNavegador().from("orders").update(dados).eq("id", p.id);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setPedidos((l) => l.map((x) => (x.id === p.id ? { ...x, ...dados } : x)));
    avisar(`${numeroPedido(p.order_number)}: ${STATUS_LABEL[prox.status]}.`);
  };

  const exportar = () => {
    const cab = ["Pedido", "Data", "Canal", "Nº no canal", "Status", "Pagamento", "Cliente", "E-mail", "Telefone", "Endereço", "Itens", "Subtotal", "Frete", "Sales tax", "Desconto", "Taxas", "Total", "Transportadora", "Rastreio"];
    const linhas = visiveis.map((p) => [
      p.order_number, fmtDataNY(p.placed_at), p.channel, p.channel_order_id, STATUS_LABEL[p.status], PAGAMENTO_LABEL[p.payment_status], p.customer_name, p.customer_email, p.customer_phone,
      enderecoTexto(p.shipping_address).replace(/\n/g, ", "), itensTexto(p), p.subtotal, p.shipping, p.tax, p.discount, p.fees, p.total, p.carrier, p.tracking_number,
    ]);
    baixarArquivo(`pedidos-${hoje}.csv`, paraCsv([cab, ...linhas]));
  };

  const emEdicao = aberto && aberto !== "novo" ? (pedidos.find((p) => p.id === aberto) ?? null) : null;

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Vendas"
        title="Pedidos"
        description="Todos os canais num lugar só. Fluxo: novo → imprimindo → pronto → enviado → entregue."
        actions={
          <>
            {pedidos.length > 0 && (
              <Button variant="outline" onClick={exportar} className="max-md:hidden">
                <Download /> Exportar CSV
              </Button>
            )}
            <Button onClick={() => setAberto("novo")}>
              <Plus /> Novo pedido
            </Button>
          </>
        }
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}

      {carregando ? (
        <Carregando />
      ) : pedidos.length === 0 ? (
        <EstadoVazio
          icone={ShoppingBag}
          titulo="Nenhum pedido ainda"
          acao={
            <Button onClick={() => setAberto("novo")}>
              <Plus /> Lançar primeiro pedido
            </Button>
          }
        >
          Pedidos do site chegam sozinhos. Vendas na feira, por Instagram ou de um marketplace ainda não conectado você lança aqui (o celular recebe o aviso de “Nova venda”).
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nº, cliente, e-mail, item ou rastreio" className="pl-8" />
            </div>
            <div className="flex gap-2">
              <Seletor value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} className="min-w-0 flex-1 md:w-36">
                {PERIODOS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === "tudo" ? "Todo o período" : p.rotulo}
                  </option>
                ))}
              </Seletor>
              <Seletor value={canal} onChange={(e) => setCanal(e.target.value as CanalPedido | "")} className="min-w-0 flex-1 md:w-40">
                <option value="">Todos os canais</option>
                {CANAIS_PEDIDO.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Seletor>
            </div>
          </div>
          <div className="v2-noscrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            <Chip ativo={grupo === null} onClick={() => setGrupo(null)} conta={base.length}>
              Todos
            </Chip>
            {GRUPOS.map((g) => (
              <Chip key={g.id} ativo={grupo === g.id} onClick={() => setGrupo(grupo === g.id ? null : g.id)} conta={base.filter((p) => g.status.includes(p.status)).length}>
                {g.rotulo}
              </Chip>
            ))}
          </div>

          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-surface py-10 text-center text-[13px] text-muted">Nenhum pedido com esses filtros.</p>
          ) : (
            <>
              {/* Phones */}
              <ul className="flex flex-col gap-2 md:hidden">
                {visiveis.map((p) => {
                  const prox = PROXIMO[p.status];
                  return (
                    <li key={p.id} className={cn("rounded-xl border border-line bg-surface", !contaComoVenda(p.status) && "opacity-60")}>
                      <button type="button" onClick={() => setAberto(p.id)} className="flex w-full items-start gap-3 p-3 text-left">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2 text-[13px] font-bold">
                            <span className="v2-mono">{numeroPedido(p.order_number)}</span>
                            <CanalMarca canal={p.channel} nome={false} />
                            <span className="truncate">{p.customer_name || "Sem cliente"}</span>
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[12px] text-muted">{itensTexto(p)}</p>
                          <p className="mt-1 text-[11.5px] text-muted">{fmtDataNY(p.placed_at)}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[14px] font-extrabold tabular-nums">{formatUSD(Number(p.total))}</span>
                          <StatusPedidoBadge status={p.status} />
                        </div>
                      </button>
                      {prox && (
                        <div className="border-t border-line px-3 py-2">
                          <Button size="sm" variant="outline" className="w-full" disabled={ocupado === p.id} onClick={() => avancar(p)}>
                            {ocupado === p.id && <Loader2 className="animate-spin" />} {prox.acao}
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Desktop */}
              <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pedido</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Canal</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Itens</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Próximo passo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visiveis.map((p) => {
                      const prox = PROXIMO[p.status];
                      return (
                        <TableRow key={p.id} className={cn("cursor-pointer", !contaComoVenda(p.status) && "text-muted")} onClick={(e) => !(e.target as HTMLElement).closest("button,a") && setAberto(p.id)}>
                          <TableCell className="v2-mono font-bold">
                            {numeroPedido(p.order_number)}
                            {p.channel_order_id && <span className="block text-[10.5px] font-normal text-muted">{p.channel_order_id}</span>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-[12.5px]">{fmtDataNY(p.placed_at)}</TableCell>
                          <TableCell>
                            <CanalMarca canal={p.channel} />
                          </TableCell>
                          <TableCell className="max-w-[180px]">
                            <span className="block truncate font-semibold">{p.customer_name || "—"}</span>
                            {p.shipping_address?.state && <span className="text-[11px] text-muted">{[p.shipping_address.city, p.shipping_address.state].filter(Boolean).join(", ")}</span>}
                          </TableCell>
                          <TableCell className="max-w-[260px]">
                            <span className="line-clamp-2 text-[12.5px]">{itensTexto(p)}</span>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="font-bold tabular-nums">{formatUSD(Number(p.total))}</span>
                            {p.payment_status !== "pago" && (
                              <Badge variant={p.payment_status === "pendente" ? "warn" : "bad"} className="ml-1.5">
                                {PAGAMENTO_LABEL[p.payment_status]}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusPedidoBadge status={p.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            {prox && (
                              <Button size="sm" variant="outline" disabled={ocupado === p.id} onClick={() => avancar(p)}>
                                {ocupado === p.id && <Loader2 className="animate-spin" />} {prox.acao}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-[12px] text-muted">
                {visiveis.length} pedido(s) · {formatUSD(receita)} em vendas (sem cancelados)
              </p>
            </>
          )}
        </>
      )}

      {!carregando && aberto && (aberto === "novo" || emEdicao) && (
        <FormPedido
          key={aberto}
          aberto
          pedido={emEdicao}
          aoFechar={fechar}
          produtos={produtos}
          clientes={clientes}
          canais={canais}
          clienteInicial={aberto === "novo" && clienteInicial ? (clientes.find((c) => c.id === clienteInicial) ?? null) : null}
          aoErro={(m) => avisar(m, "erro")}
          aoSalvar={(p, novo) => {
            setPedidos((l) => (novo ? [p, ...l] : l.map((x) => (x.id === p.id ? p : x))));
            avisar(novo ? `Pedido ${numeroPedido(p.order_number)} criado.` : "Pedido salvo.");
            fechar();
            if (novo) void carregar(); // stock and new client
          }}
          aoApagar={(id) => {
            setPedidos((l) => l.filter((x) => x.id !== id));
            avisar("Pedido apagado.");
            fechar();
          }}
        />
      )}
      {enviar && (
        <MarcarEnviado
          pedido={enviar}
          aoFechar={() => setEnviar(null)}
          aoErro={(m) => avisar(m, "erro")}
          aoSalvar={(p) => {
            setPedidos((l) => l.map((x) => (x.id === p.id ? p : x)));
            setEnviar(null);
            avisar(`${numeroPedido(p.order_number)} enviado.`);
          }}
        />
      )}
    </div>
  );
}
