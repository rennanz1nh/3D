import { describe, expect, it } from "vitest";
import { importarNovo, janelaSync, mudancasPedido } from "./regras-sync";
import type { PedidoCanal } from "./tipos";

const H = 3600_000;
const agora = Date.UTC(2026, 11, 3, 12);

const base: PedidoCanal["pedido"] = {
  channel: "Etsy", channel_order_id: "1", status: "novo", payment_status: "pago", customer_name: null, customer_email: null, customer_phone: null,
  shipping_address: null, country: "US", subtotal: 10, shipping: 0, tax: 0, discount: 0, fees: 0, total: 10, currency: "USD", carrier: null,
  tracking_number: null, placed_at: new Date(agora).toISOString(), shipped_at: null, raw: null,
};

describe("janelaSync", () => {
  it("primeira vez: 48 h", () => expect(janelaSync(null, agora).getTime()).toBe(agora - 48 * H));
  it("depois: último sync menos 2 h", () => expect(janelaSync(new Date(agora - H).toISOString(), agora).getTime()).toBe(agora - 3 * H));
  it("no máximo 7 dias", () => expect(janelaSync(new Date(agora - 30 * 24 * H).toISOString(), agora).getTime()).toBe(agora - 7 * 24 * H));
  it("mínimo de horas (Walmart)", () => expect(janelaSync(new Date(agora - H).toISOString(), agora, 72).getTime()).toBe(agora - 72 * H));
});

describe("importarNovo", () => {
  it("só pagos, não cancelados e com valor", () => {
    expect(importarNovo(base)).toBe(true);
    expect(importarNovo({ ...base, payment_status: "pendente" })).toBe(false);
    expect(importarNovo({ ...base, status: "cancelado" })).toBe(false);
    expect(importarNovo({ ...base, total: 0 })).toBe(false);
  });
});

describe("mudancasPedido", () => {
  const atual = { status: "imprimindo" as const, payment_status: "pago", carrier: null, tracking_number: null, shipped_at: null };
  it("mantém o status do estúdio quando o canal ainda diz novo", () => expect(mudancasPedido(atual, base)).toEqual({}));
  it("avança para enviado com rastreio", () => {
    expect(mudancasPedido(atual, { ...base, status: "enviado", carrier: "USPS", tracking_number: "94", shipped_at: "2026-12-03T00:00:00.000Z" })).toEqual({
      status: "enviado", carrier: "USPS", tracking_number: "94", shipped_at: "2026-12-03T00:00:00.000Z",
    });
  });
  it("não volta de entregue para enviado", () => expect(mudancasPedido({ ...atual, status: "entregue" }, { ...base, status: "enviado" })).toEqual({}));
  it("cancelamento e reembolso sempre valem", () => {
    expect(mudancasPedido(atual, { ...base, status: "cancelado" })).toEqual({ status: "cancelado" });
    expect(mudancasPedido(atual, { ...base, status: "reembolsado", payment_status: "reembolsado" })).toEqual({ status: "reembolsado", payment_status: "reembolsado" });
  });
});
