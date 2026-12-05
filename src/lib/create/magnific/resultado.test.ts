import { describe, expect, it } from "vitest";
import { ErroMagnific, lerCusto, lerEstado, lerIdentificadores, lerPayload, lerReferencia, lerSaldo, lerUrl, pastaPorNome } from "./resultado";

describe("respostas do MCP do Magnific", () => {
  it("lê JSON, TOON e texto solto, e reclama quando a ferramenta falha", () => {
    expect(lerPayload({ content: [{ type: "text", text: '{"credits":{"available":7}}' }] })).toEqual({ credits: { available: 7 } });
    expect(lerPayload({ structuredContent: { a: 1 }, content: [{ type: "text", text: "ignorado" }] })).toEqual({ a: 1 });
    expect(lerPayload({ content: [] })).toEqual({});
    expect(lerPayload({ content: [{ type: "text", text: "nada de json" }] })).toBe("nada de json");
    expect(() => lerPayload({ isError: true, content: [{ type: "text", text: "sem créditos" }] })).toThrow(ErroMagnific);
  });

  it("lê o saldo e o custo", () => {
    expect(lerSaldo({ credits: { available: 120, totalPlan: 500, spent: 380 }, plan: { productName: "Pro" } })).toEqual({
      disponivel: 120,
      total: 500,
      gasto: 380,
      plano: "Pro",
    });
    expect(() => lerSaldo({})).toThrow(ErroMagnific);
    expect(lerCusto({ credits: 4, certainty: "exact" })).toEqual({ creditos: 4, exato: true });
    expect(lerCusto({ credits: 4 }).exato).toBe(false);
    expect(() => lerCusto({})).toThrow(ErroMagnific);
  });

  it("acha os identificadores da criação em qualquer ninho", () => {
    expect(lerIdentificadores({ items: [{ identifier: "a" }, { creationIdentifier: "b" }], extra: { identifiers: ["c", "a"] } }).sort()).toEqual(["a", "b", "c"]);
    expect(lerIdentificadores({})).toEqual([]);
  });

  it("acha a pasta pelo nome e a referência de um upload", () => {
    expect(pastaPorNome({ items: [{ name: "Outra", reference: "r1" }, { name: "Prophecy Studios 3D", reference: "r2" }] }, "Prophecy Studios 3D")).toBe("r2");
    expect(pastaPorNome({ items: [] }, "Prophecy Studios 3D")).toBeUndefined();
    expect(lerReferencia({ folder: { reference: "r9" } })).toBe("r9");
    expect(lerReferencia({ nada: 1 })).toBeUndefined();
  });

  it("traduz o estado e acha a URL pronta", () => {
    expect(lerEstado("COMPLETED")).toBe("pronta");
    expect(lerEstado("failed")).toBe("falhou");
    expect(lerEstado("in_progress")).toBe("fazendo");
    expect(lerEstado(undefined)).toBe("fazendo");
    expect(lerUrl({ results: { url: "https://x/y.png" } })).toBe("https://x/y.png");
    expect(lerUrl({ url: "https://x/z.png" })).toBe("https://x/z.png");
    expect(lerUrl({})).toBeUndefined();
  });
});
