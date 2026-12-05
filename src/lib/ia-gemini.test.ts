import { describe, expect, it } from "vitest";
import { z } from "zod";
import { limparSchema, pensa, schemaGemini } from "./ia-gemini";

describe("limparSchema", () => {
  it("tira as chaves que o Gemini não aceita", () => {
    const limpo = limparSchema({ $schema: "x", type: "object", additionalProperties: false, properties: { a: { type: "string", pattern: "^a", maxLength: 3 } }, required: ["a"] }) as Record<string, unknown>;
    expect(limpo).toEqual({ type: "object", properties: { a: { type: "string" } }, required: ["a"] });
  });

  it("transforma anyOf com null em nullable", () => {
    const limpo = limparSchema({ anyOf: [{ type: "number" }, { type: "null" }], description: "medida" }) as Record<string, unknown>;
    expect(limpo).toEqual({ type: "number", nullable: true, description: "medida" });
  });

  it("transforma const em enum", () => {
    expect(limparSchema({ const: "capa" })).toEqual({ enum: ["capa"], type: "string" });
  });
});

describe("schemaGemini", () => {
  const schema = z.object({
    nome: z.string().max(80).describe("Product name in English"),
    tags: z.array(z.string()).max(13),
    alturaMm: z.number().nullable(),
    tipo: z.enum(["figure", "decor"]),
    opcional: z.string().optional(),
  });

  it("devolve um objeto com as propriedades e os obrigatórios", () => {
    const s = schemaGemini(schema) as { type: string; properties: Record<string, { type?: string; description?: string; enum?: string[]; nullable?: boolean; items?: unknown }>; required: string[] };
    expect(s.type).toBe("object");
    expect(Object.keys(s.properties).sort()).toEqual(["alturaMm", "nome", "opcional", "tags", "tipo"]);
    expect(s.properties.nome.description).toBeDefined();
    expect(s.properties.tags.items).toEqual({ type: "string" });
    expect(s.properties.alturaMm.nullable).toBe(true);
    expect(s.properties.tipo.enum).toEqual(["figure", "decor"]);
    expect(s.required).toEqual(expect.arrayContaining(["nome", "tags", "tipo"]));
    expect(s.required).not.toContain("opcional");
  });

  it("não deixa nenhuma chave estranha no JSON final", () => {
    const texto = JSON.stringify(schemaGemini(schema));
    for (const proibida of ["$schema", "additionalProperties", "maxLength", "exclusiveMinimum", "default"]) expect(texto).not.toContain(proibida);
  });
});

describe("pensa", () => {
  it("só manda desligar o raciocínio nos modelos que o têm", () => {
    expect(pensa("gemini-2.5-flash")).toBe(true);
    expect(pensa("gemini-3-pro-preview")).toBe(true);
    expect(pensa("gemini-2.0-flash")).toBe(false);
    expect(pensa("gemini-1.5-pro")).toBe(false);
  });
});
