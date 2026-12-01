import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { respostaCriarSchema } from "./produto-ia";

// The product creator schema must convert to Claude's structured-output format (ANTHROPIC_API_KEY path in src/lib/ia.ts).
describe("formato de saída do Claude", () => {
  it("aceita o schema do criador de produtos e lê uma resposta", () => {
    const f = betaZodOutputFormat(respostaCriarSchema);
    expect(JSON.stringify(f)).toContain("scad");
    const exemplo = {
      resposta: "ok",
      produto: { nome: "A", slug: "a", categoria: "Casa", resumo: "r", tags: [], orientacao: "deitado", personalizacao: [], notas: "" },
      partes: [{ id: "base", nome: "Base", filamento: "pla-insignia-matte-preto" }],
      scad: 'parte = "tudo";\nif (parte == "base" || parte == "tudo") cube(10);',
      unidadesPorMesa: 4,
      maoDeObraMin: 2,
    };
    expect(f.parse(JSON.stringify(exemplo))).toEqual(exemplo);
  });
});
