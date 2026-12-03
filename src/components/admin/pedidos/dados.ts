"use client";

/* Rows the order pages read, and the packing slip. */

import type { Cliente, ItemPedido, Pedido, ProdutoLoja } from "@/lib/loja/tipos";
import { enderecoTexto, numeroPedido } from "@/lib/admin/pedidos";
import { fmtDataNY } from "@/lib/admin/datas";

export type PedidoComItens = Pedido & { itens: ItemPedido[] };
export type ProdutoPedido = Pick<ProdutoLoja, "id" | "name" | "sku" | "price" | "sale_price" | "cost" | "options" | "images" | "made_to_order" | "stock" | "status">;
export type ClientePedido = Pick<Cliente, "id" | "name" | "email" | "phone" | "address_line1" | "address_line2" | "city" | "state" | "zip" | "country">;

export const SELECT_PEDIDO = "*, itens:order_items(*)";
export const SELECT_PRODUTO = "id, name, sku, price, sale_price, cost, options, images, made_to_order, stock, status";
export const SELECT_CLIENTE = "id, name, email, phone, address_line1, address_line2, city, state, zip, country";

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Opens a printable packing slip (English, for the box). */
export function imprimirNotaDeEnvio(p: PedidoComItens) {
  const w = window.open("", "_blank", "width=720,height=900");
  if (!w) return false;
  const itens = p.itens
    .map((i) => {
      const op = i.options ? Object.entries(i.options).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(" · ") : "";
      return `<tr><td>${esc(i.quantity)}</td><td><b>${esc(i.name)}</b>${op ? `<br><small>${op}</small>` : ""}${i.sku ? `<br><small>SKU ${esc(i.sku)}</small>` : ""}</td></tr>`;
    })
    .join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Packing slip ${esc(numeroPedido(p.order_number))}</title>
<style>body{font:14px/1.45 -apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:32px}h1{font-size:20px;margin:0 0 4px}small{color:#555}
table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#555}
.cols{display:flex;gap:32px;margin-top:16px}.box{flex:1}.muted{color:#555}footer{margin-top:28px;font-size:13px}</style></head><body>
<h1>Prophecy Studio</h1><div class="muted">Packing slip · Order ${esc(numeroPedido(p.order_number))} · ${esc(fmtDataNY(p.placed_at))}${p.channel_order_id ? ` · ${esc(p.channel)} #${esc(p.channel_order_id)}` : ""}</div>
<div class="cols"><div class="box"><b>Ship to</b><br>${esc(p.customer_name)}<br>${esc(enderecoTexto(p.shipping_address)).replace(/\n/g, "<br>")}</div>
<div class="box"><b>Shipping</b><br>${esc(p.carrier ?? "")} ${esc(p.tracking_number ?? "")}</div></div>
<table><thead><tr><th style="width:60px">Qty</th><th>Item</th></tr></thead><tbody>${itens}</tbody></table>
<footer>Thank you for supporting a small 3D printing studio! Questions? Just reply to your order message.</footer>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}
