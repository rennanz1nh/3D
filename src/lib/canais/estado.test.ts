import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assinarEstado, lerEstado, pkce } from "./estado";

describe("estado OAuth", () => {
  const segredo = "segredo-de-teste";
  const e = { canal: "etsy", nonce: "abc123", criadoEm: 1_000_000, verificador: "v" };
  const cookie = assinarEstado(e, segredo);

  it("aceita o cookie certo", () => {
    expect(lerEstado(cookie, segredo, { canal: "etsy", nonce: "abc123" }, 1_000_000 + 60_000)).toEqual(e);
  });
  it("recusa nonce, canal, segredo, adulteração e validade", () => {
    expect(lerEstado(cookie, segredo, { canal: "etsy", nonce: "outro" }, 1_000_100)).toBeNull();
    expect(lerEstado(cookie, segredo, { canal: "ebay", nonce: "abc123" }, 1_000_100)).toBeNull();
    expect(lerEstado(cookie, "outro-segredo", { canal: "etsy", nonce: "abc123" }, 1_000_100)).toBeNull();
    const [, sig] = cookie.split(".");
    const falso = Buffer.from(JSON.stringify({ ...e, canal: "etsy", nonce: "abc123", criadoEm: 2_000_000 })).toString("base64url");
    expect(lerEstado(`${falso}.${sig}`, segredo, { canal: "etsy", nonce: "abc123" }, 2_000_100)).toBeNull();
    expect(lerEstado(cookie, segredo, { canal: "etsy", nonce: "abc123" }, 1_000_000 + 16 * 60_000)).toBeNull();
    expect(lerEstado(undefined, segredo, { canal: "etsy", nonce: "abc123" })).toBeNull();
    expect(lerEstado(cookie, segredo, { canal: "etsy", nonce: null })).toBeNull();
  });
  it("PKCE S256", () => {
    const { verificador, desafio } = pkce();
    expect(verificador.length).toBeGreaterThanOrEqual(43);
    expect(desafio).toBe(createHash("sha256").update(verificador).digest("base64url"));
  });
});
