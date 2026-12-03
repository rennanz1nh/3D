import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assinarTikTok } from "./tiktok-assinatura";

describe("assinatura TikTok Shop", () => {
  it("ordena parâmetros, ignora sign/access_token e inclui o corpo", () => {
    const s = assinarTikTok({ caminho: "/order/202309/orders/search", consulta: { timestamp: "100", app_key: "k", sign: "x", access_token: "y" }, corpo: '{"a":1}', segredo: "s" });
    const esperado = createHmac("sha256", "s").update('s/order/202309/orders/searchapp_keyktimestamp100{"a":1}s').digest("hex");
    expect(s).toBe(esperado);
  });
});
