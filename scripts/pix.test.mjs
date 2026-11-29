import { describe, expect, it } from "vitest";
import { brCode, crc16, normalizarChave } from "./lib/pix.mjs";

describe("BR Code Pix", () => {
  it("reproduz o exemplo do manual do Banco Central", () => {
    const esperado =
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";
    expect(brCode({ chave: "123e4567-e12b-12d1-a456-426655440000", nome: "Fulano de Tal", cidade: "BRASILIA" })).toBe(esperado);
  });

  it("calcula o CRC sobre o payload com 6304", () => {
    expect(crc16("123456789")).toBe("29B1"); // vetor padrão do CRC-16/CCITT-FALSE
  });

  it("normaliza os tipos de chave", () => {
    expect(normalizarChave("(11) 98765-4321")).toBe("+5511987654321");
    expect(normalizarChave("123.456.789-09")).toBe("12345678909");
    expect(normalizarChave("Loja@Exemplo.com")).toBe("loja@exemplo.com");
  });

  it("tira acentos do nome e inclui o valor", () => {
    const p = brCode({ chave: "loja@exemplo.com", nome: "João Açaí", cidade: "São Paulo", valor: 10 });
    expect(p).toContain("5909Joao Acai");
    expect(p).toContain("6009Sao Paulo");
    expect(p).toContain("540510.00");
  });
});
