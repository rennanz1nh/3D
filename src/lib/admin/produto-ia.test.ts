import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { schemaGemini } from "@/lib/ia-gemini";
import { analiseSchema, aplicarAnalise, normalizarAnalise, promptAnalise, type AnaliseProduto } from "./produto-ia";
import { rascunhoVazio, type RascunhoProduto } from "./produto";

const analise = (p: Partial<AnaliseProduto> = {}): AnaliseProduto => ({
  oQueE: "Um dragão articulado impresso em PLA silk dourado.",
  nome: "Articulated Crystal Dragon",
  subtitulo: "Print-in-place fidget figure",
  descricao: "A faceted dragon.\n\nPrinted to order.",
  destaques: ["Print-in-place: moves right off the plate", "Made to order in Florida"],
  categoria: "Figures",
  colecoes: ["New Arrivals", "Gifts", "Fantasy", "Holiday"],
  tags: ["Dragon", "dragon", "articulated dragon figure that is too long", "fidget"],
  hashtags: ["3dprint", "#dragon"],
  palavrasChave: "articulated dragon fidget desk toy",
  cores: ["Silk Gold"],
  material: "PLA Silk",
  acabamento: "Silk",
  tipoPeca: "Figurine",
  tema: "Dragons",
  estilo: "Fantasy",
  publico: "Unisex",
  ocasioes: ["Birthday", "Christmas"],
  ambientes: ["Home Office"],
  perfeitoPara: ["Desk decor", "Gift for dragon lovers"],
  selos: ["Made in USA", "Made to Order"],
  diferenciais: ["Printed in the USA", "Custom colors"],
  slogan: "Meet your new desk buddy",
  presente: "The perfect gift for dragon lovers",
  legenda: "Our articulated dragon just landed.",
  seoTitulo: "Articulated Crystal Dragon Figure",
  seoDescricao: "A print-in-place articulated dragon, made to order in Florida.",
  cuidados: "Wipe with a soft cloth.\nKeep out of hot cars.",
  articulado: true,
  precisaMontar: false,
  observacoes: "Não dá para medir pela foto: confira largura, profundidade e altura.",
  confianca: "alta",
  ...p,
});

describe("schema da análise", () => {
  it("converte para o formato do Gemini e para o do Claude", () => {
    const g = schemaGemini(analiseSchema) as { properties: Record<string, unknown> };
    expect(Object.keys(g.properties)).toContain("tipoPeca");
    expect(JSON.stringify(g)).not.toContain("$schema");
    expect(JSON.stringify(betaZodOutputFormat(analiseSchema))).toContain("destaques");
  });

  it("aceita a resposta de exemplo", () => {
    expect(analiseSchema.safeParse(analise()).success).toBe(true);
  });
});

describe("promptAnalise", () => {
  it("diz para não inventar medidas quando não temos nenhuma", () => {
    expect(promptAnalise()).toContain("do not guess any measurement");
  });

  it("passa as medidas já tiradas como escala", () => {
    const p = promptAnalise({ larguraMm: "120", alturaMm: "45", nome: "Dragon" });
    expect(p).toContain("width 120 mm");
    expect(p).toContain("never change them");
    expect(p).toContain('"Dragon"');
  });
});

describe("normalizarAnalise", () => {
  it("corta limites, tira tags repetidas e arruma hashtags", () => {
    const a = normalizarAnalise(analise());
    expect(a.tags).toEqual(["dragon", "fidget"]);
    expect(a.hashtags).toEqual(["#3dprint", "#dragon"]);
    expect(a.seoDescricao.length).toBeLessThanOrEqual(160);
  });

  it("troca material desconhecido por PLA", () => {
    expect(normalizarAnalise(analise({ material: "Madeira" })).material).toBe("PLA");
  });
});

describe("aplicarAnalise", () => {
  const cheio = (): RascunhoProduto => ({ ...rascunhoVazio(), name: "Meu nome", description: "Minha descrição", tags: ["minha-tag"] });

  it("preenche o que está vazio e não mexe no que o dono escreveu", () => {
    const { rascunho, preenchidos } = aplicarAnalise(cheio(), analise());
    expect(rascunho.name).toBe("Meu nome");
    expect(rascunho.description).toBe("Minha descrição");
    expect(rascunho.tags).toEqual(["minha-tag"]);
    expect(rascunho.subtitle).toBe("Print-in-place fidget figure");
    expect(rascunho.highlights.split("\n")).toHaveLength(2);
    expect(rascunho.category).toBe("Figures");
    expect(rascunho.collections).toEqual(["New Arrivals", "Gifts", "Fantasy"]);
    expect(rascunho.seo_title).toBe("Articulated Crystal Dragon Figure");
    expect(preenchidos).toContain("subtítulo");
    expect(preenchidos).not.toContain("nome");
  });

  it("nunca preenche medidas, preço nem licença", () => {
    const { rascunho } = aplicarAnalise(rascunhoVazio(), analise());
    expect(rascunho.width_mm).toBe("");
    expect(rascunho.depth_mm).toBe("");
    expect(rascunho.height_mm).toBe("");
    expect(rascunho.weight_g).toBe("");
    expect(rascunho.price).toBe("");
    expect(rascunho.source_license).toBe("");
  });

  it("grava as especificações em marketplace_specs.valores", () => {
    const { rascunho } = aplicarAnalise(rascunhoVazio(), analise());
    const valores = (rascunho.marketplace_specs as { valores: Record<string, unknown> }).valores;
    expect(valores.item_type).toBe("Figurine");
    expect(valores.style).toBe("Fantasy");
    expect(valores.audience).toBe("Unisex");
    expect(valores.occasion).toEqual(["Birthday", "Christmas"]);
    expect(valores.seals).toEqual(["Made in USA", "Made to Order"]);
    expect(valores.articulated).toBe("Yes");
    expect(valores.assembly).toBe("No");
    expect(valores.slogan).toBe("Meet your new desk buddy");
    expect(String(valores.care)).toContain("soft cloth");
  });

  it("cria o slug a partir do nome quando está vazio", () => {
    const { rascunho } = aplicarAnalise(rascunhoVazio(), analise());
    expect(rascunho.slug).toBe("articulated-crystal-dragon");
  });

  it("com forcar, sobrescreve o que já estava preenchido", () => {
    const { rascunho } = aplicarAnalise(cheio(), analise(), { forcar: true });
    expect(rascunho.name).toBe("Articulated Crystal Dragon");
    expect(rascunho.tags).toEqual(["dragon", "fidget"]);
  });
});
