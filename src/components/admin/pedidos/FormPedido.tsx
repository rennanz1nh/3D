"use client";

/* Order form in a sheet (Cosmetic OrderForm, for the 3D workflow): date, channel, channel order #, client
   (pick or create), address, items from the store products or free text, totals with fee estimate,
   status/payment, tracking, notes. Inserting fires the "Nova venda" push (DB trigger), like on Cosmetic. */

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, Package, Plus, Printer, Search, Trash2, UserRound, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import type { Canal } from "@/lib/schema";
import { diaNY, diaParaIso, hojeNY } from "@/lib/admin/datas";
import {
  adivinharTransportadora, calcularTotais, enderecoTexto, linkRastreio, numeroPedido, PAGAMENTO_LABEL, STATUS_LABEL, taxaEstimada, TRANSPORTADORAS, type Endereco,
} from "@/lib/admin/pedidos";
import { casaBusca, lerNumero, numParaTexto } from "@/lib/admin/texto";
import { CANAIS_PEDIDO, precoFinal, STATUS_PEDIDO, type CanalPedido, type Pedido, type StatusPedido } from "@/lib/loja/tipos";
import { cn, formatPct, formatUSD } from "@/lib/utils";
import { AreaTexto, Campo, copiar, Folha, Seletor } from "../dashboard/kit";
import { CanalMarca } from "./CanalMarca";
import { imprimirNotaDeEnvio, type ClientePedido, type PedidoComItens, type ProdutoPedido } from "./dados";

type LinhaItem = { chave: string; product_id: string | null; name: string; sku: string; options: Record<string, string>; quantity: string; unit_price: string };

type Estado = {
  dia: string;
  channel: CanalPedido;
  channel_order_id: string;
  status: StatusPedido;
  payment_status: Pedido["payment_status"];
  client_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  endereco: Required<Endereco>;
  itens: LinhaItem[];
  shipping: string;
  tax: string;
  discount: string;
  fees: string;
  carrier: string;
  tracking_number: string;
  notes: string;
  salvarCliente: boolean;
};

let seq = 0;
const novaChave = () => `i${++seq}`;
const enderecoVazio = (): Required<Endereco> => ({ line1: "", line2: "", city: "", state: "", zip: "", country: "US" });

function estadoDe(p: PedidoComItens | null): Estado {
  if (!p)
    return {
      dia: hojeNY(),
      channel: "Manual",
      channel_order_id: "",
      status: "novo",
      payment_status: "pago",
      client_id: null,
      customer_name: "",
      customer_email: "",
      customer_phone: "",
      endereco: enderecoVazio(),
      itens: [],
      shipping: "",
      tax: "",
      discount: "",
      fees: "",
      carrier: "",
      tracking_number: "",
      notes: "",
      salvarCliente: true,
    };
  return {
    dia: diaNY(p.placed_at),
    channel: p.channel,
    channel_order_id: p.channel_order_id ?? "",
    status: p.status,
    payment_status: p.payment_status,
    client_id: p.client_id,
    customer_name: p.customer_name ?? "",
    customer_email: p.customer_email ?? "",
    customer_phone: p.customer_phone ?? "",
    endereco: { ...enderecoVazio(), ...(p.shipping_address ?? {}) } as Required<Endereco>,
    itens: [...p.itens].map((i) => ({
      chave: novaChave(),
      product_id: i.product_id,
      name: i.name,
      sku: i.sku ?? "",
      options: (i.options as Record<string, string>) ?? {},
      quantity: String(i.quantity),
      unit_price: numParaTexto(i.unit_price),
    })),
    shipping: numParaTexto(p.shipping || null),
    tax: numParaTexto(p.tax || null),
    discount: numParaTexto(p.discount || null),
    fees: numParaTexto(p.fees || null),
    carrier: p.carrier ?? "",
    tracking_number: p.tracking_number ?? "",
    notes: p.notes ?? "",
    salvarCliente: false,
  };
}

const PAGAMENTOS = Object.keys(PAGAMENTO_LABEL) as Pedido["payment_status"][];

export function FormPedido({
  aberto,
  pedido,
  aoFechar,
  aoSalvar,
  aoApagar,
  produtos,
  clientes,
  canais,
  aoErro,
  clienteInicial,
}: {
  clienteInicial?: ClientePedido | null;
  aberto: boolean;
  pedido: PedidoComItens | null;
  aoFechar: () => void;
  aoSalvar: (p: PedidoComItens, novo: boolean) => void;
  aoApagar: (id: string) => void;
  produtos: ProdutoPedido[];
  clientes: ClientePedido[];
  canais: Canal[];
  aoErro: (m: string) => void;
}) {
  const [e, setE] = useState<Estado>(() => {
    const base = estadoDe(pedido);
    const c = !pedido ? clienteInicial : null;
    if (!c) return base;
    return {
      ...base,
      client_id: c.id,
      customer_name: c.name,
      customer_email: c.email ?? "",
      customer_phone: c.phone ?? "",
      endereco: { line1: c.address_line1 ?? "", line2: c.address_line2 ?? "", city: c.city ?? "", state: c.state ?? "", zip: c.zip ?? "", country: c.country ?? "US" },
      salvarCliente: false,
    };
  });
  const [salvando, setSalvando] = useState(false);
  const [buscaCliente, setBuscaCliente] = useState("");
  const [buscaProduto, setBuscaProduto] = useState("");
  const set = <K extends keyof Estado>(k: K, v: Estado[K]) => setE((x) => ({ ...x, [k]: v }));
  const setEnd = (k: keyof Endereco, v: string) => setE((x) => ({ ...x, endereco: { ...x.endereco, [k]: v } }));
  const setItem = (chave: string, mud: Partial<LinhaItem>) => setE((x) => ({ ...x, itens: x.itens.map((i) => (i.chave === chave ? { ...i, ...mud } : i)) }));

  const porId = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);
  const itensCalc = e.itens.map((i) => ({ quantity: lerNumero(i.quantity) ?? 0, unit_price: lerNumero(i.unit_price) ?? 0 }));
  const tot = calcularTotais(itensCalc, { shipping: lerNumero(e.shipping), tax: lerNumero(e.tax), discount: lerNumero(e.discount) });
  const fees = lerNumero(e.fees) ?? 0;
  const custo = e.itens.reduce((s, i, k) => s + (i.product_id ? (Number(porId.get(i.product_id)?.cost) || 0) * itensCalc[k].quantity : 0), 0);
  const lucro = tot.total - (lerNumero(e.tax) ?? 0) - fees - custo;
  const estimada = taxaEstimada(e.channel, tot.total, canais);

  const clientesAchados = useMemo(
    () => (buscaCliente.trim() ? clientes.filter((c) => casaBusca(buscaCliente, [c.name, c.email, c.phone])).slice(0, 6) : []),
    [clientes, buscaCliente]
  );
  const produtosAchados = useMemo(
    () => produtos.filter((p) => p.status !== "archived" && casaBusca(buscaProduto, [p.name, p.sku])).slice(0, buscaProduto ? 8 : 5),
    [produtos, buscaProduto]
  );
  const clienteEscolhido = e.client_id ? clientes.find((c) => c.id === e.client_id) : null;

  const escolherCliente = (c: ClientePedido) => {
    setE((x) => ({
      ...x,
      client_id: c.id,
      customer_name: c.name,
      customer_email: c.email ?? "",
      customer_phone: c.phone ?? "",
      endereco: x.endereco.line1 ? x.endereco : { line1: c.address_line1 ?? "", line2: c.address_line2 ?? "", city: c.city ?? "", state: c.state ?? "", zip: c.zip ?? "", country: c.country ?? "US" },
      salvarCliente: false,
    }));
    setBuscaCliente("");
  };

  const adicionarProduto = (p: ProdutoPedido) => {
    const options = Object.fromEntries((p.options ?? []).filter((o) => o.values?.length).map((o) => [o.name, o.values[0]]));
    setE((x) => ({ ...x, itens: [...x.itens, { chave: novaChave(), product_id: p.id, name: p.name, sku: p.sku ?? "", options, quantity: "1", unit_price: numParaTexto(precoFinal(p)) }] }));
    setBuscaProduto("");
  };

  const salvar = async () => {
    const itens = e.itens.filter((i) => i.name.trim());
    if (!itens.length) return aoErro("Adicione pelo menos um item.");
    if (!e.customer_name.trim()) return aoErro("Escreva o nome do cliente.");
    setSalvando(true);
    const db = dbNavegador();
    try {
      let clientId = e.client_id;
      if (!clientId && e.salvarCliente) {
        const email = e.customer_email.trim().toLowerCase();
        const existente = email ? clientes.find((c) => c.email?.trim().toLowerCase() === email) : null;
        if (existente) clientId = existente.id;
        else {
          const { data, error } = await db
            .from("clients")
            .insert({
              name: e.customer_name.trim(),
              email: email || null,
              phone: e.customer_phone.trim() || null,
              address_line1: e.endereco.line1 || null,
              address_line2: e.endereco.line2 || null,
              city: e.endereco.city || null,
              state: e.endereco.state || null,
              zip: e.endereco.zip || null,
              country: e.endereco.country || "US",
              source: e.channel,
            })
            .select("id")
            .single();
          if (error) throw new Error(`Cliente: ${error.message}`);
          clientId = (data as { id: string }).id;
        }
      }
      const endereco = Object.fromEntries(Object.entries(e.endereco).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
      const enviadoAgora = (e.status === "enviado" || e.status === "entregue") && !pedido?.shipped_at;
      const linha = {
        channel: e.channel,
        channel_order_id: e.channel_order_id.trim() || null,
        status: e.status,
        payment_status: e.payment_status,
        client_id: clientId,
        customer_name: e.customer_name.trim(),
        customer_email: e.customer_email.trim() || null,
        customer_phone: e.customer_phone.trim() || null,
        shipping_address: Object.keys(endereco).length ? endereco : null,
        country: e.endereco.country || "US",
        subtotal: tot.subtotal,
        shipping: lerNumero(e.shipping) ?? 0,
        tax: lerNumero(e.tax) ?? 0,
        discount: lerNumero(e.discount) ?? 0,
        fees,
        total: tot.total,
        carrier: e.carrier.trim() || null,
        tracking_number: e.tracking_number.trim() || null,
        notes: e.notes.trim() || null,
        placed_at: pedido && diaNY(pedido.placed_at) === e.dia ? pedido.placed_at : diaParaIso(e.dia),
        shipped_at: enviadoAgora ? new Date().toISOString() : (pedido?.shipped_at ?? null),
      };
      let id = pedido?.id;
      if (pedido) {
        const { error } = await db.from("orders").update({ ...linha, updated_at: new Date().toISOString() }).eq("id", pedido.id);
        if (error) throw new Error(error.message);
        const { error: e2 } = await db.from("order_items").delete().eq("order_id", pedido.id);
        if (e2) throw new Error(e2.message);
      } else {
        const { data, error } = await db.from("orders").insert(linha).select("id").single();
        if (error) throw new Error(error.message);
        id = (data as { id: string }).id;
      }
      const linhasItens = itens.map((i) => ({
        order_id: id,
        product_id: i.product_id,
        name: i.name.trim(),
        sku: i.sku.trim() || null,
        options: Object.keys(i.options).length ? i.options : null,
        quantity: Math.max(1, Math.round(lerNumero(i.quantity) ?? 1)),
        unit_price: lerNumero(i.unit_price) ?? 0,
      }));
      const { error: e3 } = await db.from("order_items").insert(linhasItens);
      if (e3) throw new Error(`Itens: ${e3.message}`);
      // Ready-made pieces leave the stock when the order is created (made-to-order products don't count).
      if (!pedido) {
        for (const i of linhasItens) {
          const p = i.product_id ? porId.get(i.product_id) : null;
          if (p && !p.made_to_order) await db.from("store_products").update({ stock: Math.max(0, (p.stock ?? 0) - i.quantity) }).eq("id", p.id);
        }
      }
      const { data: completo, error: e4 } = await db.from("orders").select("*, itens:order_items(*)").eq("id", id).single();
      if (e4) throw new Error(e4.message);
      aoSalvar(completo as PedidoComItens, !pedido);
    } catch (err) {
      const m = (err as Error).message;
      aoErro(/orders_channel_channel_order_id_key/.test(m) ? "Já existe um pedido desse canal com esse número." : m);
    } finally {
      setSalvando(false);
    }
  };

  const apagar = async () => {
    if (!pedido || !confirm(`Apagar o pedido ${numeroPedido(pedido.order_number)}? Não dá para desfazer.`)) return;
    setSalvando(true);
    const { error } = await dbNavegador().from("orders").delete().eq("id", pedido.id);
    setSalvando(false);
    if (error) return aoErro(error.message);
    aoApagar(pedido.id);
  };

  const rastreio = linkRastreio(e.carrier, e.tracking_number);
  const endTexto = enderecoTexto(e.endereco);

  return (
    <Folha
      aberta={aberto}
      aoFechar={aoFechar}
      titulo={pedido ? `Pedido ${numeroPedido(pedido.order_number)}` : "Novo pedido"}
      subtitulo={pedido ? <CanalMarca canal={pedido.channel} /> : "Venda manual, feira, Instagram ou de um marketplace."}
      largura="max-w-3xl"
      rodape={
        <div className="flex flex-wrap items-center gap-2">
          {pedido && (
            <>
              <Button variant="ghost" size="sm" className="text-bad" onClick={apagar} disabled={salvando}>
                <Trash2 /> Apagar
              </Button>
              <Button variant="outline" size="sm" onClick={() => imprimirNotaDeEnvio(pedido)}>
                <Printer /> Nota de envio
              </Button>
            </>
          )}
          <div className="flex-1" />
          <span className="text-[13px] font-bold tabular-nums">{formatUSD(tot.total)}</span>
          <Button onClick={salvar} disabled={salvando}>
            {salvando ? <Loader2 className="animate-spin" /> : <Check />} {pedido ? "Salvar" : "Criar pedido"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Channel and status */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo rotulo="Data">
            <Input type="date" value={e.dia} max={hojeNY()} onChange={(ev) => set("dia", ev.target.value)} />
          </Campo>
          <Campo rotulo="Canal">
            <Seletor value={e.channel} onChange={(ev) => set("channel", ev.target.value as CanalPedido)}>
              {CANAIS_PEDIDO.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Seletor>
          </Campo>
          <Campo rotulo="Nº no canal" className="col-span-2">
            <Input value={e.channel_order_id} onChange={(ev) => set("channel_order_id", ev.target.value)} placeholder="Etsy receipt, eBay order…" className="v2-mono" />
          </Campo>
          <Campo rotulo="Status" className="col-span-1">
            <Seletor value={e.status} onChange={(ev) => set("status", ev.target.value as StatusPedido)}>
              {STATUS_PEDIDO.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Seletor>
          </Campo>
          <Campo rotulo="Pagamento">
            <Seletor value={e.payment_status} onChange={(ev) => set("payment_status", ev.target.value as Pedido["payment_status"])}>
              {PAGAMENTOS.map((s) => (
                <option key={s} value={s}>
                  {PAGAMENTO_LABEL[s]}
                </option>
              ))}
            </Seletor>
          </Campo>
        </div>

        {/* Client */}
        <Bloco titulo="Cliente" icone={UserRound}>
          {clienteEscolhido ? (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-pill/50 px-3 py-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate">
                Cliente cadastrado: <b>{clienteEscolhido.name}</b>
              </span>
              <button type="button" onClick={() => set("client_id", null)} className="text-muted hover:text-bad" aria-label="Desvincular cliente">
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            clientes.length > 0 && (
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input value={buscaCliente} onChange={(ev) => setBuscaCliente(ev.target.value)} placeholder="Buscar cliente cadastrado (nome, e-mail, telefone)" className="pl-8" />
                {clientesAchados.length > 0 && (
                  <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
                    {clientesAchados.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => escolherCliente(c)} className="flex w-full flex-col px-3 py-2 text-left hover:bg-surface-2">
                          <span className="text-[13px] font-semibold">{c.name}</span>
                          <span className="text-[11.5px] text-muted">{[c.email, c.phone, c.city].filter(Boolean).join(" · ")}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Nome *">
              <Input value={e.customer_name} onChange={(ev) => set("customer_name", ev.target.value)} />
            </Campo>
            <Campo rotulo="E-mail">
              <Input type="email" value={e.customer_email} onChange={(ev) => set("customer_email", ev.target.value)} />
            </Campo>
            <Campo rotulo="Telefone">
              <Input type="tel" value={e.customer_phone} onChange={(ev) => set("customer_phone", ev.target.value)} />
            </Campo>
          </div>
          {!e.client_id && (
            <label className="mt-2 flex items-center gap-2 text-[12.5px] text-muted">
              <input type="checkbox" checked={e.salvarCliente} onChange={(ev) => set("salvarCliente", ev.target.checked)} className="h-4 w-4 accent-[var(--v2-flag)]" />
              Salvar em Clientes (usa o cadastro existente se o e-mail já estiver lá)
            </label>
          )}
        </Bloco>

        {/* Address */}
        <Bloco
          titulo="Endereço de entrega"
          acoes={
            endTexto && (
              <Button type="button" variant="ghost" size="sm" onClick={async () => (await copiar(`${e.customer_name}\n${endTexto}`)) || aoErro("Não deu para copiar.")}>
                <Copy /> Copiar
              </Button>
            )
          }
        >
          <div className="grid grid-cols-6 gap-3">
            <Campo rotulo="Endereço" className="col-span-6 sm:col-span-4">
              <Input value={e.endereco.line1} onChange={(ev) => setEnd("line1", ev.target.value)} placeholder="123 Main St" autoComplete="off" />
            </Campo>
            <Campo rotulo="Apto / complemento" className="col-span-6 sm:col-span-2">
              <Input value={e.endereco.line2} onChange={(ev) => setEnd("line2", ev.target.value)} placeholder="Apt 4B" />
            </Campo>
            <Campo rotulo="Cidade" className="col-span-6 sm:col-span-3">
              <Input value={e.endereco.city} onChange={(ev) => setEnd("city", ev.target.value)} />
            </Campo>
            <Campo rotulo="Estado" className="col-span-2 sm:col-span-1">
              <Input value={e.endereco.state} onChange={(ev) => setEnd("state", ev.target.value.toUpperCase().slice(0, 3))} placeholder="FL" />
            </Campo>
            <Campo rotulo="ZIP" className="col-span-2 sm:col-span-1">
              <Input value={e.endereco.zip} onChange={(ev) => setEnd("zip", ev.target.value)} inputMode="numeric" placeholder="33101" />
            </Campo>
            <Campo rotulo="País" className="col-span-2 sm:col-span-1">
              <Input value={e.endereco.country} onChange={(ev) => setEnd("country", ev.target.value.toUpperCase().slice(0, 2))} placeholder="US" />
            </Campo>
          </div>
        </Bloco>

        {/* Items */}
        <Bloco titulo="Itens" icone={Package}>
          {e.itens.length > 0 && (
            <ul className="mb-3 flex flex-col gap-2">
              {e.itens.map((i) => {
                const p = i.product_id ? porId.get(i.product_id) : null;
                return (
                  <li key={i.chave} className="rounded-lg border border-line bg-surface-2/40 p-2.5">
                    <div className="flex items-start gap-2">
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-2">
                        {p?.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-4 w-4 text-muted" />
                        )}
                      </span>
                      <div className="grid min-w-0 flex-1 grid-cols-6 gap-2">
                        <Input value={i.name} onChange={(ev) => setItem(i.chave, { name: ev.target.value })} placeholder="Descrição do item" className="col-span-6 font-semibold sm:col-span-3" />
                        <Input value={i.quantity} onChange={(ev) => setItem(i.chave, { quantity: ev.target.value })} inputMode="numeric" aria-label="Quantidade" className="col-span-2 sm:col-span-1" />
                        <div className="relative col-span-4 sm:col-span-2">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-muted">$</span>
                          <Input value={i.unit_price} onChange={(ev) => setItem(i.chave, { unit_price: ev.target.value })} inputMode="decimal" aria-label="Preço unitário" className="pl-6" />
                        </div>
                        {(p?.options ?? []).filter((o) => o.values?.length).map((o) => (
                          <Seletor
                            key={o.name}
                            value={i.options[o.name] ?? ""}
                            onChange={(ev) => setItem(i.chave, { options: { ...i.options, [o.name]: ev.target.value } })}
                            className="col-span-3"
                            aria-label={o.name}
                          >
                            {o.values.map((v) => (
                              <option key={v} value={v}>
                                {o.name}: {v}
                              </option>
                            ))}
                          </Seletor>
                        ))}
                        {!p && (
                          <Input
                            value={Object.entries(i.options).map(([k, v]) => `${k}: ${v}`).join("; ")}
                            onChange={(ev) =>
                              setItem(i.chave, {
                                options: Object.fromEntries(
                                  ev.target.value
                                    .split(";")
                                    .map((x) => x.split(":").map((y) => y.trim()))
                                    .filter((x) => x[0] && x[1])
                                    .map((x) => [x[0], x.slice(1).join(":")])
                                ),
                              })
                            }
                            placeholder="Personalização (ex.: Name: Emma; Color: Pink)"
                            className="col-span-6 text-[12.5px]"
                          />
                        )}
                      </div>
                      <button type="button" onClick={() => set("itens", e.itens.filter((x) => x.chave !== i.chave))} className="mt-2 text-muted hover:text-bad" aria-label="Tirar item">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={buscaProduto} onChange={(ev) => setBuscaProduto(ev.target.value)} placeholder={produtos.length ? "Adicionar produto da loja (nome ou SKU)" : "Nenhum produto cadastrado ainda"} className="pl-8" disabled={!produtos.length} />
          </div>
          {(buscaProduto || e.itens.length === 0) && produtosAchados.length > 0 && (
            <ul className="mt-1.5 flex flex-col overflow-hidden rounded-lg border border-line">
              {produtosAchados.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => adicionarProduto(p)} className="flex w-full items-center gap-2 border-b border-line px-3 py-2 text-left last:border-0 hover:bg-surface-2">
                    <Plus className="h-4 w-4 text-accent" />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.name}</span>
                    <span className="v2-mono text-[11px] text-muted">{p.sku}</span>
                    <span className="text-[12.5px] font-bold">{formatUSD(precoFinal(p))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            onClick={() => set("itens", [...e.itens, { chave: novaChave(), product_id: null, name: buscaProduto, sku: "", options: {}, quantity: "1", unit_price: "" }])}
          >
            <Plus /> Item avulso (encomenda personalizada)
          </Button>
        </Bloco>

        {/* Totals */}
        <Bloco titulo="Valores">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Campo rotulo="Frete cobrado">
              <Input value={e.shipping} onChange={(ev) => set("shipping", ev.target.value)} inputMode="decimal" placeholder="0.00" />
            </Campo>
            <Campo rotulo="Sales tax">
              <Input value={e.tax} onChange={(ev) => set("tax", ev.target.value)} inputMode="decimal" placeholder="0.00" />
            </Campo>
            <Campo rotulo="Desconto">
              <Input value={e.discount} onChange={(ev) => set("discount", ev.target.value)} inputMode="decimal" placeholder="0.00" />
            </Campo>
            <Campo rotulo="Taxa da plataforma">
              <div className="flex gap-1">
                <Input value={e.fees} onChange={(ev) => set("fees", ev.target.value)} inputMode="decimal" placeholder="0.00" />
                {estimada != null && estimada !== fees && (
                  <Button type="button" variant="outline" size="icon" title={`Estimar pela tabela do canal: ${formatUSD(estimada)}`} onClick={() => set("fees", String(estimada))}>
                    <Wand2 />
                  </Button>
                )}
              </div>
            </Campo>
          </div>
          <dl className="mt-3 grid gap-1 rounded-lg bg-surface-2/60 p-3 text-[13px]">
            <Linha r="Itens" v={`${formatUSD(tot.subtotal)} · ${tot.unidades} un.`} />
            <Linha r="Total cobrado do cliente" v={formatUSD(tot.total)} forte />
            <Linha r="Custo dos produtos" v={custo ? `− ${formatUSD(custo)}` : "—"} />
            <Linha
              r="Lucro estimado"
              v={
                <span className={cn(lucro < 0 ? "text-bad" : "text-good")}>
                  {formatUSD(lucro)}
                  {tot.total > 0 && <span className="ml-1 text-[11.5px] font-medium text-muted">({formatPct(lucro / tot.total, 0)})</span>}
                </span>
              }
              forte
            />
          </dl>
        </Bloco>

        {/* Shipping */}
        <Bloco titulo="Envio">
          <div className="grid grid-cols-3 gap-3">
            <Campo rotulo="Transportadora">
              <Seletor value={e.carrier} onChange={(ev) => set("carrier", ev.target.value)}>
                <option value="">—</option>
                {TRANSPORTADORAS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
                {e.carrier && !(TRANSPORTADORAS as readonly string[]).includes(e.carrier) && <option>{e.carrier}</option>}
              </Seletor>
            </Campo>
            <Campo rotulo="Código de rastreio" className="col-span-2">
              <div className="flex gap-2">
                <Input
                  value={e.tracking_number}
                  onChange={(ev) => {
                    const v = ev.target.value;
                    setE((x) => ({ ...x, tracking_number: v, carrier: x.carrier || adivinharTransportadora(v) || "" }));
                  }}
                  className="v2-mono"
                />
                {rastreio && (
                  <Button variant="outline" size="icon" asChild>
                    <a href={rastreio} target="_blank" rel="noreferrer" title="Rastrear">
                      <ExternalLink />
                    </a>
                  </Button>
                )}
              </div>
            </Campo>
          </div>
          {e.tracking_number && e.status !== "enviado" && e.status !== "entregue" && (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => set("status", "enviado")}>
              Marcar como enviado
            </Button>
          )}
        </Bloco>

        <Campo rotulo="Observações internas">
          <AreaTexto value={e.notes} onChange={(ev) => set("notes", ev.target.value)} rows={3} placeholder="Cor pedida, nome para gravar, prazo combinado…" />
        </Campo>
      </div>
    </Folha>
  );
}

function Bloco({ titulo, icone: Icone, acoes, children }: { titulo: string; icone?: React.ComponentType<{ className?: string }>; acoes?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-3.5 sm:p-4">
      <div className="mb-3 flex items-center gap-2">
        {Icone && <Icone className="h-4 w-4 text-accent" />}
        <h3 className="flex-1 text-[13.5px] font-bold">{titulo}</h3>
        {acoes}
      </div>
      {children}
    </section>
  );
}

function Linha({ r, v, forte }: { r: string; v: React.ReactNode; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{r}</dt>
      <dd className={cn("tabular-nums", forte && "font-bold")}>{v}</dd>
    </div>
  );
}
