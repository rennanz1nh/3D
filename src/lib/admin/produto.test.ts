import { describe, expect, it } from "vitest";
import type { Canal, Config, Filamento, Produto } from "@/lib/schema";
import { doRascunho, licencaNaoComercial, margemDe, modeloImportavel, paraRascunho, rascunhoDoModelo, rascunhoVazio, siteDaUrl, validarRascunho } from "./produto";

describe("rascunho ↔ linha", () => {
  it("converts typed text to the row", () => {
    const r = {
      ...rascunhoVazio(),
      name: " Dragão Articulado ",
      price: "24,99",
      sale_price: "",
      width_mm: "120",
      tags: ["dragon", "Dragon", " fidget "],
      hashtags: ["3d printing", "#dragon"],
      highlights: "Prints in one piece\n\nFlexible joints",
      options: [
        { name: "Color", values: ["Red", "Blue"] },
        { name: "", values: ["x"] },
      ],
      channel_ids: { etsy: "123", ebay: " " },
      sku: "ps-drag",
    };
    const l = doRascunho(r);
    expect(l.name).toBe("Dragão Articulado");
    expect(l.slug).toBe("dragao-articulado");
    expect(l.price).toBe(24.99);
    expect(l.sale_price).toBeNull();
    expect(l.width_mm).toBe(120);
    expect(l.tags).toEqual(["dragon", "fidget"]);
    expect(l.hashtags).toEqual(["#3dprinting", "#dragon"]);
    expect(l.highlights).toEqual(["Prints in one piece", "Flexible joints"]);
    expect(l.options).toEqual([{ name: "Color", values: ["Red", "Blue"] }]);
    expect(l.channel_ids).toEqual({ etsy: "123" });
    expect(l.sku).toBe("PS-DRAG");
  });
  it("round-trips a row", () => {
    const l = doRascunho({ ...rascunhoVazio(), name: "Vase", price: "19.99", cost: "4.1", stock: "5", made_to_order: false });
    const row = { ...l, id: "x", created_at: "", updated_at: "" };
    expect(doRascunho(paraRascunho(row))).toEqual(l);
  });
});

describe("validarRascunho", () => {
  it("requires name and price to publish", () => {
    const v = validarRascunho({ ...rascunhoVazio(), store_visible: true, status: "active" });
    expect(v.erros).toContain("Dê um nome ao produto.");
    expect(v.erros).toContain("Para enviar para a loja, preencha o preço.");
  });
  it("flags bad numbers and warns about sale price, cost and licence", () => {
    const v = validarRascunho({ ...rascunhoVazio(), name: "X", price: "10", sale_price: "12", cost: "11", weight_g: "abc", source_license: "CC BY-NC (não comercial)" });
    expect(v.erros.some((e) => e.startsWith("Peso"))).toBe(true);
    expect(v.avisos.length).toBeGreaterThanOrEqual(3);
  });
  it("margin", () => {
    expect(margemDe(20, 5)).toBe(0.75);
    expect(margemDe(null, 5)).toBeNull();
    expect(licencaNaoComercial("CC BY-NC")).toBe(true);
    expect(licencaNaoComercial("CC BY")).toBe(false);
  });
});

describe("Importar de um Modelo 3D", () => {
  const config = {
    impressora: { nome: "P2S", valor: 649, vidaUtilHoras: 6000, manutencaoPorHora: 0.04, consumoMedioW: 200 },
    energia: { tarifaKwh: 0.16 },
    maoDeObra: { valorHora: 20 },
    falhaPct: 0.1,
    impostoPct: 0,
    margemAlvoPct: 0.4,
    embalagemPadrao: 0.75,
  } as Config;
  const filamentos = [{ id: "pla-preto", cor: "Preto", material: "PLA", precoKg: 20, hex: "#000000" }] as unknown as Filamento[];
  const canal = { id: "venda-direta", nome: "Direto", faixas: [{ ate: null, pct: 0, fixo: 0 }] } as Canal;
  const produto = {
    slug: "chaveiro-nome",
    nome: "Chaveiro com nome",
    categoria: "Chaveiros",
    status: "a-venda",
    resumo: "Chaveiro personalizado.",
    tags: ["keychain", "name"],
    licenca: { tipo: "propria" },
    dimensoesMm: { x: 60, y: 20, z: 4 },
    arquivos: [],
    personalizacao: [],
    impressao: { perfil: "pla", unidadesPorMesa: 4, tempoMin: 120, ams: [{ slot: 1, filamento: "pla-preto", parte: "base", gramas: 20 }], purgaG: 0, origem: "estimado" },
    venda: { maoDeObraMin: 2, extras: [], precos: {} },
    impressoes: [],
    fotos: ["https://x.supabase.co/storage/v1/object/public/prophecy-3d/produtos/chaveiro-nome/fotos/a.jpg", "/catalogo/chaveiro-nome/fotos/b.jpg"],
  } as unknown as Produto & { fotos: string[] };

  it("summarises the model with cost and suggested price", () => {
    const m = modeloImportavel(produto, filamentos, config, canal);
    expect(m.gramas).toBe(5);
    expect(m.minutos).toBe(30);
    expect(m.cores).toEqual(["Preto"]);
    expect(m.material).toBe("PLA");
    expect(m.custo).toBeGreaterThan(0);
    expect(String(m.precoSugerido)).toMatch(/\.99$/);
  });

  it("pre-fills a new store product", () => {
    const m = modeloImportavel(produto, filamentos, config, canal);
    const r = rascunhoDoModelo(m);
    expect(r.name).toBe("Chaveiro com nome");
    expect(r.slug).toBe("chaveiro-com-nome");
    expect(r.studio_slug).toBe("chaveiro-nome");
    expect(r.images).toHaveLength(1);
    expect(r.width_mm).toBe("60");
    expect(r.height_mm).toBe("4");
    expect(r.filament_g).toBe("5");
    expect(r.weight_g).toBe("5");
    expect(r.print_time_min).toBe("30");
    expect(r.cost).toBe(String(m.custo));
    expect(r.price).toBe(String(m.precoSugerido));
    expect(r.source_license).toBe("Própria");
    expect(r.tags).toEqual(["keychain", "name"]);
  });

  it("keeps what the admin typed", () => {
    const m = modeloImportavel(produto, filamentos, config, canal);
    const r = rascunhoDoModelo(m, { ...rascunhoVazio(), price: "29.99", slug: "meu-slug" });
    expect(r.price).toBe("29.99");
    expect(r.slug).toBe("meu-slug");
  });

  it("detects the model site", () => {
    expect(siteDaUrl("https://makerworld.com/en/models/123")).toBe("MakerWorld");
    expect(siteDaUrl("https://www.printables.com/model/1")).toBe("Printables");
    expect(siteDaUrl("nope")).toBeNull();
  });
});
