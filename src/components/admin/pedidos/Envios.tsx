"use client";

/* Envios: orders ready to ship (mark shipped with carrier + tracking) and shipped ones (tracking link,
   mark delivered). */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, ExternalLink, Loader2, PackageCheck, Printer, Truck } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { dbNavegador } from "@/lib/db/cliente";
import { fmtDataNY } from "@/lib/admin/datas";
import { enderecoTexto, linkRastreio, numeroPedido } from "@/lib/admin/pedidos";
import { formatUSD } from "@/lib/utils";
import { Carregando, Chip, copiar, EstadoVazio, ErroCarga, useAvisos } from "../dashboard/kit";
import { CanalMarca, StatusPedidoBadge } from "./CanalMarca";
import { imprimirNotaDeEnvio, SELECT_PEDIDO, type PedidoComItens } from "./dados";
import { MarcarEnviado } from "./MarcarEnviado";

type Aba = "pronto" | "enviado" | "entregue";

export function Envios() {
  const { avisar, avisos } = useAvisos();
  const [pedidos, setPedidos] = useState<PedidoComItens[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>("pronto");
  const [enviar, setEnviar] = useState<PedidoComItens | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await dbNavegador()
      .from("orders")
      .select(SELECT_PEDIDO)
      .in("status", ["imprimindo", "pronto", "enviado", "entregue"])
      .order("placed_at", { ascending: true });
    setErro(error?.message ?? "");
    setPedidos((data ?? []) as PedidoComItens[]);
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const grupos = useMemo(
    () => ({
      pronto: pedidos.filter((p) => p.status === "pronto"),
      enviado: pedidos.filter((p) => p.status === "enviado").sort((a, b) => (b.shipped_at ?? "").localeCompare(a.shipped_at ?? "")),
      entregue: pedidos.filter((p) => p.status === "entregue").sort((a, b) => (b.shipped_at ?? b.placed_at).localeCompare(a.shipped_at ?? a.placed_at)).slice(0, 50),
    }),
    [pedidos]
  );
  const imprimindo = pedidos.filter((p) => p.status === "imprimindo").length;

  const entregue = async (p: PedidoComItens) => {
    setOcupado(p.id);
    const dados = { status: "entregue" as const, updated_at: new Date().toISOString() };
    const { error } = await dbNavegador().from("orders").update(dados).eq("id", p.id);
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setPedidos((l) => l.map((x) => (x.id === p.id ? { ...x, ...dados } : x)));
    avisar(`${numeroPedido(p.order_number)} entregue.`);
  };

  const lista = grupos[aba];

  return (
    <div>
      {avisos}
      <PageHeader eyebrow="Vendas" title="Envios" description="Pedidos prontos para despachar e os que estão a caminho." />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}
      {carregando ? (
        <Carregando />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1.5">
            <Chip ativo={aba === "pronto"} onClick={() => setAba("pronto")} conta={grupos.pronto.length}>
              Prontos para enviar
            </Chip>
            <Chip ativo={aba === "enviado"} onClick={() => setAba("enviado")} conta={grupos.enviado.length}>
              A caminho
            </Chip>
            <Chip ativo={aba === "entregue"} onClick={() => setAba("entregue")} conta={grupos.entregue.length}>
              Entregues
            </Chip>
          </div>
          {lista.length === 0 ? (
            <EstadoVazio
              icone={aba === "pronto" ? PackageCheck : Truck}
              titulo={aba === "pronto" ? "Nada esperando envio" : aba === "enviado" ? "Nenhum pacote a caminho" : "Nenhuma entrega ainda"}
              acao={
                <Button variant="outline" asChild>
                  <Link href="/admin/pedidos?status=producao">Ver pedidos em produção</Link>
                </Button>
              }
            >
              {aba === "pronto"
                ? `Quando você marcar um pedido como “pronto” ele aparece aqui para etiquetar e despachar.${imprimindo ? ` ${imprimindo} pedido(s) ainda na impressora.` : ""}`
                : "Pedidos marcados como enviados aparecem aqui com o link de rastreio."}
            </EstadoVazio>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {lista.map((p) => {
                const end = enderecoTexto(p.shipping_address);
                const link = linkRastreio(p.carrier, p.tracking_number);
                return (
                  <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <Link href={`/admin/pedidos?pedido=${p.id}`} className="flex items-center gap-2 text-[14px] font-bold hover:underline">
                          <span className="v2-mono">{numeroPedido(p.order_number)}</span>
                          <CanalMarca canal={p.channel} nome={false} />
                          <span className="truncate">{p.customer_name || "Sem cliente"}</span>
                        </Link>
                        <p className="text-[11.5px] text-muted">
                          Pedido em {fmtDataNY(p.placed_at)}
                          {p.shipped_at && ` · enviado em ${fmtDataNY(p.shipped_at)}`} · {formatUSD(Number(p.total))}
                        </p>
                      </div>
                      <StatusPedidoBadge status={p.status} />
                    </div>
                    <ul className="text-[13px]">
                      {p.itens.map((i) => (
                        <li key={i.id}>
                          <b>{i.quantity}×</b> {i.name}
                          {i.options && Object.keys(i.options).length > 0 && <span className="text-muted"> · {Object.values(i.options).join(", ")}</span>}
                        </li>
                      ))}
                    </ul>
                    {end ? (
                      <div className="flex items-start gap-2 rounded-lg bg-surface-2/60 px-3 py-2 text-[12.5px]">
                        <p className="min-w-0 flex-1 whitespace-pre-line">{end}</p>
                        <button type="button" title="Copiar endereço" className="text-muted hover:text-ink" onClick={async () => avisar((await copiar(`${p.customer_name ?? ""}\n${end}`)) ? "Endereço copiado." : "Não deu para copiar.")}>
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <p className="rounded-lg bg-warn-bg px-3 py-2 text-[12px] text-warn">Sem endereço de entrega.</p>
                    )}
                    {p.tracking_number && (
                      <p className="flex items-center gap-2 text-[12.5px]">
                        <Truck className="h-4 w-4 text-muted" />
                        <span className="font-semibold">{p.carrier || "Rastreio"}</span>
                        <span className="v2-mono truncate">{p.tracking_number}</span>
                        {link && (
                          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                            Rastrear <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">
                      <Button size="sm" variant="outline" onClick={() => imprimirNotaDeEnvio(p) || avisar("Libere pop-ups para imprimir.", "erro")}>
                        <Printer /> Nota de envio
                      </Button>
                      {p.status === "pronto" && (
                        <Button size="sm" onClick={() => setEnviar(p)}>
                          <Truck /> Marcar enviado
                        </Button>
                      )}
                      {p.status === "enviado" && (
                        <Button size="sm" variant="outline" disabled={ocupado === p.id} onClick={() => entregue(p)}>
                          {ocupado === p.id ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Marcar entregue
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {enviar && (
        <MarcarEnviado
          pedido={enviar}
          aoFechar={() => setEnviar(null)}
          aoErro={(m) => avisar(m, "erro")}
          aoSalvar={(p) => {
            setPedidos((l) => l.map((x) => (x.id === p.id ? p : x)));
            setEnviar(null);
            setAba("enviado");
            avisar(`${numeroPedido(p.order_number)} enviado.`);
          }}
        />
      )}
    </div>
  );
}
