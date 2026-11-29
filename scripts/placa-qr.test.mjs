import { describe, expect, it } from "vitest";
import { dadosScad, qrMatriz, resolverLink, tamanhoQueCabe } from "./placa-qr.mjs";

describe("placa QR", () => {
  it("monta os links de pagamento", () => {
    expect(resolverLink({ venmo: "@sweet-treats" })).toEqual({ link: "https://venmo.com/u/sweet-treats", rodape: "Venmo @sweet-treats" });
    expect(resolverLink({ cashapp: "$sweettreats" }).link).toBe("https://cash.app/$sweettreats");
    expect(resolverLink({ paypal: "sweettreats" }).link).toBe("https://paypal.me/sweettreats");
    expect(resolverLink({ link: "https://www.example.com/menu/" }).rodape).toBe("example.com/menu");
    expect(resolverLink({})).toBeNull();
  });

  it("gera uma matriz quadrada de 0 e 1", () => {
    const m = qrMatriz("https://venmo.com/u/sweet-treats");
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect(m.every((l) => l.length === m.length && l.every((v) => v === 0 || v === 1))).toBe(true);
  });

  it("diminui a fonte de textos compridos e escapa aspas", () => {
    expect(tamanhoQueCabe("Hi", 6.5)).toBe(6.5);
    expect(tamanhoQueCabe("A really long store name here", 6.5)).toBeLessThan(6.5);
    expect(dadosScad({ matriz: [[1]], titulo: "SCAN", nome: 'Joe "The" Pizza', rodape: "x" })).toContain('nome = "Joe \\"The\\" Pizza";');
  });
});
