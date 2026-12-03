"use client";

/* Quick "Marcar enviado" sheet: carrier + tracking, sets status 'enviado' and shipped_at. */

import { useState } from "react";
import { Copy, Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { adivinharTransportadora, enderecoTexto, numeroPedido, TRANSPORTADORAS } from "@/lib/admin/pedidos";
import { Campo, copiar, Folha, Seletor } from "../dashboard/kit";
import type { PedidoComItens } from "./dados";

export function MarcarEnviado({
  pedido,
  aoFechar,
  aoSalvar,
  aoErro,
}: {
  pedido: PedidoComItens;
  aoFechar: () => void;
  aoSalvar: (p: PedidoComItens) => void;
  aoErro: (m: string) => void;
}) {
  const [carrier, setCarrier] = useState(pedido.carrier ?? "");
  const [tracking, setTracking] = useState(pedido.tracking_number ?? "");
  const [salvando, setSalvando] = useState(false);
  const end = enderecoTexto(pedido.shipping_address);

  const salvar = async () => {
    setSalvando(true);
    const agora = new Date().toISOString();
    const dados = { status: "enviado" as const, carrier: carrier || null, tracking_number: tracking.trim() || null, shipped_at: pedido.shipped_at ?? agora, updated_at: agora };
    const { error } = await dbNavegador().from("orders").update(dados).eq("id", pedido.id);
    setSalvando(false);
    if (error) return aoErro(error.message);
    aoSalvar({ ...pedido, ...dados });
  };

  return (
    <Folha
      aberta
      aoFechar={aoFechar}
      titulo={`Enviar ${numeroPedido(pedido.order_number)}`}
      subtitulo={pedido.customer_name ?? undefined}
      largura="max-w-md"
      rodape={
        <Button className="w-full" onClick={salvar} disabled={salvando}>
          {salvando ? <Loader2 className="animate-spin" /> : <Truck />} Marcar enviado
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        {end ? (
          <div className="rounded-lg border border-line bg-surface p-3 text-[13px]">
            <div className="mb-1 flex items-center justify-between">
              <span className="v2-mono text-[10px] uppercase tracking-[0.14em] text-muted">Entregar para</span>
              <button type="button" className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent" onClick={() => copiar(`${pedido.customer_name ?? ""}\n${end}`)}>
                <Copy className="h-3.5 w-3.5" /> Copiar
              </button>
            </div>
            <p className="whitespace-pre-line font-semibold">
              {pedido.customer_name}
              {"\n"}
              {end}
            </p>
          </div>
        ) : (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-[12.5px] text-warn">Pedido sem endereço. Edite o pedido para preencher.</p>
        )}
        <ul className="text-[13px]">
          {pedido.itens.map((i) => (
            <li key={i.id}>
              <b>{i.quantity}×</b> {i.name}
              {i.options && Object.keys(i.options).length > 0 && <span className="text-muted"> · {Object.entries(i.options).map(([k, v]) => `${k}: ${v}`).join(", ")}</span>}
            </li>
          ))}
        </ul>
        <Campo rotulo="Transportadora">
          <Seletor value={carrier} onChange={(e) => setCarrier(e.target.value)}>
            <option value="">—</option>
            {TRANSPORTADORAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Seletor>
        </Campo>
        <Campo rotulo="Código de rastreio" dica="Cole o código da etiqueta (USPS, UPS, FedEx…).">
          <Input
            autoFocus
            value={tracking}
            onChange={(e) => {
              setTracking(e.target.value);
              if (!carrier) setCarrier(adivinharTransportadora(e.target.value) ?? "");
            }}
            className="v2-mono"
          />
        </Campo>
      </div>
    </Folha>
  );
}
