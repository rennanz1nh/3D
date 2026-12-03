/* Pure rules of the order sync (tested): sync window, which new orders get imported and what an
   update may change on an order the studio is already working on. */
import type { StatusPedido } from "@/lib/loja/tipos";
import type { PedidoCanal } from "./tipos";

const HORA = 3600_000;

/** From when to ask the channel: last sync minus 2 h of overlap, at most 7 days back; first sync = 48 h
    (so connecting an old shop does not fire dozens of "Nova venda" pushes). Walmart filters by creation
    date, so it always looks 3 days back. */
export function janelaSync(ultimoSync: string | null, agora = Date.now(), minimoHoras = 0): Date {
  const primeira = agora - 48 * HORA;
  let desde = ultimoSync ? new Date(ultimoSync).getTime() - 2 * HORA : primeira;
  if (!Number.isFinite(desde)) desde = primeira;
  desde = Math.max(desde, agora - 7 * 24 * HORA);
  if (minimoHoras) desde = Math.min(desde, agora - minimoHoras * HORA);
  return new Date(desde);
}

/** A new order is created only when it is paid and not cancelled/refunded (the insert fires the push). */
export const importarNovo = (p: PedidoCanal["pedido"]) =>
  p.payment_status === "pago" && p.status !== "cancelado" && p.status !== "reembolsado" && p.total > 0;

const ORDEM: StatusPedido[] = ["novo", "imprimindo", "pronto", "enviado", "entregue"];

type Existente = { status: StatusPedido; payment_status: string; carrier: string | null; tracking_number: string | null; shipped_at: string | null };

/** Fields to update on an order we already have. The studio's own status (imprimindo, pronto…) is kept;
    the channel may only move it forward to enviado/entregue, or to cancelado/reembolsado. */
export function mudancasPedido(atual: Existente, novo: PedidoCanal["pedido"]): Record<string, unknown> {
  const m: Record<string, unknown> = {};
  if (novo.status === "cancelado" || novo.status === "reembolsado") {
    if (atual.status !== novo.status) m.status = novo.status;
  } else if ((novo.status === "enviado" || novo.status === "entregue") && ORDEM.includes(atual.status) && ORDEM.indexOf(novo.status) > ORDEM.indexOf(atual.status)) {
    m.status = novo.status;
  }
  if (novo.payment_status === "reembolsado" && atual.payment_status !== "reembolsado") m.payment_status = "reembolsado";
  else if (novo.payment_status === "pago" && atual.payment_status === "pendente") m.payment_status = "pago";
  if (novo.tracking_number && !atual.tracking_number) {
    m.tracking_number = novo.tracking_number;
    if (novo.carrier && !atual.carrier) m.carrier = novo.carrier;
  }
  if (novo.shipped_at && !atual.shipped_at) m.shipped_at = novo.shipped_at;
  return m;
}
