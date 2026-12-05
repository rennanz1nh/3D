import { describe, expect, it } from "vitest";
import {
  aplicarSugestoes, CAMPOS_SPEC, CAMPO_POR_KEY, campoBloqueado, campoFaltando, gravarCampo, lerCampo, lojasAtivas, MARCA, nomeNaLoja, PLATAFORMAS, plataformaAtiva,
  preenchido, prontidao, type AlvoSpecs, type ProdutoSpecs,
} from "./specs";

const produto = (p: Partial<ProdutoSpecs> = {}): ProdutoSpecs => ({
  name: "Articulated Crystal Dragon",
  sku: "P3D-DRAG-L",
  category: "Figures",
  description: "A faceted dragon printed in one piece.",
  highlights: "Prints in one piece\nMade to order in Florida",
  tags: ["dragon", "articulated"],
  hashtags: ["#3dprint"],
  colors: ["Black", "Silk Gold"],
  material: "PLA Silk",
  finish: "Silk / brilho",
  size_label: "Medium",
  width_mm: "120",
  depth_mm: "80",
  height_mm: "45",
  weight_g: "90",
  production_days: "3",
  made_to_order: true,
  price: "24.99",
  sale_price: "",
  seo_title: "",
  seo_description: "",
  source_license: "CC BY 4.0",
  source_url: "",
  source_author: "",
  commercial_name: "",
  ...p,
});

const alvo = (p: Partial<ProdutoSpecs> = {}, valores: Record<string, unknown> = {}): AlvoSpecs => ({ produto: produto(p), valores });

describe("catálogo de campos", () => {
  it("não repete key e todo campo tem ao menos uma loja", () => {
    const keys = CAMPOS_SPEC.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const f of CAMPOS_SPEC) expect(f.usos.length, f.key).toBeGreaterThan(0);
  });

  it("só usa ids de plataformas conhecidas", () => {
    const ids = new Set(PLATAFORMAS.map((p) => p.id));
    for (const f of CAMPOS_SPEC) for (const u of f.usos) expect(ids.has(u.id), `${f.key} → ${u.id}`).toBe(true);
  });
});

describe("lerCampo / gravarCampo", () => {
  it("lê e escreve o campo que mora numa coluna do produto", () => {
    const a = alvo();
    const f = CAMPO_POR_KEY.get("color")!;
    expect(lerCampo(a, f)).toEqual(["Black", "Silk Gold"]);
    expect(gravarCampo(a, f, ["White"])).toEqual({ produto: { colors: ["White"] } });
  });

  it("lê os destaques como lista e grava de volta uma por linha", () => {
    const a = alvo();
    const f = CAMPO_POR_KEY.get("features")!;
    expect(lerCampo(a, f)).toEqual(["Prints in one piece", "Made to order in Florida"]);
    expect(gravarCampo(a, f, ["A", "B"])).toEqual({ produto: { highlights: "A\nB" } });
  });

  it("guarda em marketplace_specs.valores o que não tem coluna", () => {
    const f = CAMPO_POR_KEY.get("upc")!;
    expect(gravarCampo(alvo(), f, "012345678905")).toEqual({ valores: { upc: "012345678905" } });
  });
});

describe("preenchido", () => {
  it("aceita No como resposta e recusa vazios", () => {
    expect(preenchido("No")).toBe(true);
    expect(preenchido("")).toBe(false);
    expect(preenchido([])).toBe(false);
    expect(preenchido([""])).toBe(false);
    expect(preenchido({ value: 0, unit: "lb" })).toBe(false);
    expect(preenchido({ value: 1.2, unit: "lb" })).toBe(true);
  });
});

describe("canais desconectados", () => {
  it("bloqueia o campo quando nenhuma loja dele está conectada", () => {
    const amazonOnly = CAMPO_POR_KEY.get("amazon_type")!;
    expect(campoBloqueado(amazonOnly, [])).toBe(true);
    expect(campoBloqueado(amazonOnly, ["amazon"])).toBe(false);
  });

  it("nunca bloqueia campo da nossa loja", () => {
    expect(campoBloqueado(CAMPO_POR_KEY.get("perfect_for")!, [])).toBe(false);
    expect(plataformaAtiva("site", [])).toBe(true);
    expect(plataformaAtiva("google", ["etsy"])).toBe(false);
  });

  it("campo obrigatório só de loja desconectada não conta como faltando", () => {
    const a = alvo();
    const f = CAMPO_POR_KEY.get("upc")!;
    expect(campoFaltando(a, f, [])).toBe(false);
    expect(campoFaltando(a, f, ["walmart"])).toBe(true);
  });

  it("lojasAtivas devolve só as conectadas (e a nossa)", () => {
    const f = CAMPO_POR_KEY.get("description")!;
    expect(lojasAtivas(f, ["etsy"]).map((u) => u.id).sort()).toEqual(["etsy", "site"]);
  });
});

describe("prontidao", () => {
  it("marca cada loja como ativa ou cinza e conta o que falta", () => {
    const r = prontidao(alvo(), ["etsy"]);
    const etsy = r.find((x) => x.plataforma.id === "etsy")!;
    const amazon = r.find((x) => x.plataforma.id === "amazon")!;
    expect(etsy.ativa).toBe(true);
    expect(amazon.ativa).toBe(false);
    expect(etsy.total).toBeGreaterThan(0);
    expect(etsy.preenchidos).toBeLessThan(etsy.total);
    expect(etsy.faltando.some((f) => f.key === "etsy_taxonomy")).toBe(true);
  });
});

describe("aplicarSugestoes", () => {
  it("preenche só os vazios e não mexe em loja desconectada", () => {
    const a = alvo();
    const { patch, preenchidos } = aplicarSugestoes(a, ["etsy"]);
    expect(preenchidos).toBeGreaterThan(3);
    // Etsy and our own store: preenchidos.
    expect(patch.valores?.handling_days).toBe(3);
    expect(patch.valores?.etsy_when).toBe("made_to_order");
    expect(patch.valores?.care).toContain("soft dry cloth");
    // Marca e condição só são pedidas por lojas desconectadas: ficam cinza e vazias.
    expect(patch.valores?.brand).toBeUndefined();
    expect(patch.valores?.condition).toBeUndefined();
    expect(patch.valores?.amazon_type).toBeUndefined();
    // What the owner already typed is never overwritten.
    expect(patch.produto?.material).toBe("PLA Silk");
  });

  it("com o Walmart conectado preenche marca, condição e garantia", () => {
    const { patch } = aplicarSugestoes(alvo(), ["walmart"]);
    expect(patch.valores?.brand).toBe(MARCA);
    expect(patch.valores?.condition).toBe("New");
    expect(patch.valores?.warranty).toBe("Yes - Warranty Text");
    expect(String(patch.valores?.warranty_text)).toContain("Prophecy Studios");
  });

  it("converte as medidas em mm para polegadas", () => {
    const { patch } = aplicarSugestoes(alvo(), ["amazon"]);
    expect(patch.valores?.item_width).toEqual({ value: 4.72, unit: "in" });
    expect(patch.valores?.item_weight).toEqual({ value: 0.198, unit: "lb" });
  });
});

describe("nomeNaLoja", () => {
  it("usa o nome comercial nos marketplaces e o da loja no site", () => {
    const a = alvo({ commercial_name: "Prophecy Articulated Dragon, 4.7 in" });
    expect(nomeNaLoja(a, {}, "etsy")).toBe("Prophecy Articulated Dragon, 4.7 in");
    expect(nomeNaLoja(a, {}, "site")).toBe("Articulated Crystal Dragon");
  });

  it("título próprio da loja ganha de tudo", () => {
    const a = alvo({ commercial_name: "X" }, { ebay_title: "Dragon Figure 3D Printed" });
    expect(nomeNaLoja(a, {}, "ebay")).toBe("Dragon Figure 3D Printed");
  });

  it("cai no nome da loja quando não há comercial", () => {
    expect(nomeNaLoja(alvo(), {}, "amazon")).toBe("Articulated Crystal Dragon");
  });
});
