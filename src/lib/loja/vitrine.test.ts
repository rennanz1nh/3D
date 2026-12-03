import { describe, expect, it } from "vitest";
import {
  categoriasDe,
  colecoesDe,
  descontoPct,
  disponivel,
  emPromocao,
  filtrarProdutos,
  ofertas,
  opcoesValidas,
  pesoTexto,
  relacionados,
  slugify,
  textoProducao,
  type ProdutoVitrine,
} from "./vitrine";

function prod(over: Partial<ProdutoVitrine>): ProdutoVitrine {
  return {
    id: "x",
    slug: "x",
    name: "Thing",
    subtitle: null,
    description: null,
    highlights: [],
    price: 19.99,
    sale_price: null,
    stock: 0,
    made_to_order: true,
    production_days: 3,
    sku: null,
    category: null,
    collections: [],
    tags: [],
    hashtags: [],
    images: [],
    video_url: null,
    model_url: null,
    featured: false,
    size_label: null,
    width_mm: null,
    depth_mm: null,
    height_mm: null,
    weight_g: null,
    material: null,
    colors: [],
    finish: null,
    print_time_min: null,
    options: [],
    seo_title: null,
    seo_description: null,
    created_at: "2026-11-01T00:00:00Z",
    ...over,
  };
}

const dragao = prod({ id: "1", slug: "dragon", name: "Crystal Dragon", category: "Figures", collections: ["Fantasy", "Best Sellers"], featured: true, images: ["a.jpg"] });
const busto = prod({ id: "2", slug: "bust", name: "Roman Bust", category: "Busts", collections: ["Classics"], price: 49.99, sale_price: 39.99, created_at: "2026-11-20T00:00:00Z" });
const presepio = prod({ id: "3", slug: "nativity", name: "Nativity Set", category: "Nativity Sets", collections: ["Fantasy"], price: 89.99, tags: ["christmas"] });
const todos = [dragao, busto, presepio];

describe("slugify", () => {
  it("makes url-safe slugs", () => {
    expect(slugify("Nativity Sets & Gifts!")).toBe("nativity-sets-and-gifts");
    expect(slugify("  Café Décor ")).toBe("cafe-decor");
  });
});

describe("groups", () => {
  it("counts collections and categories", () => {
    const c = colecoesDe(todos);
    expect(c[0]).toMatchObject({ slug: "fantasy", total: 2, imagem: "a.jpg" });
    expect(categoriasDe(todos).map((g) => g.slug)).toEqual(["busts", "figures", "nativity-sets"]);
  });
});

describe("sale", () => {
  it("detects sale and discount", () => {
    expect(emPromocao(busto)).toBe(true);
    expect(descontoPct(busto)).toBe(20);
    expect(emPromocao(dragao)).toBe(false);
    expect(ofertas(todos)).toEqual([busto]);
  });
});

describe("filter & sort", () => {
  it("filters by search, category, collection and sale", () => {
    expect(filtrarProdutos(todos, { q: "dragon" }).map((p) => p.id)).toEqual(["1"]);
    expect(filtrarProdutos(todos, { q: "christmas" }).map((p) => p.id)).toEqual(["3"]);
    expect(filtrarProdutos(todos, { categoria: "busts" }).map((p) => p.id)).toEqual(["2"]);
    expect(filtrarProdutos(todos, { colecao: "fantasy" }).map((p) => p.id)).toEqual(["1", "3"]);
    expect(filtrarProdutos(todos, { soPromocao: true }).map((p) => p.id)).toEqual(["2"]);
  });

  it("sorts", () => {
    expect(filtrarProdutos(todos, { ordem: "price-asc" }).map((p) => p.id)).toEqual(["1", "2", "3"]);
    expect(filtrarProdutos(todos, { ordem: "price-desc" }).map((p) => p.id)).toEqual(["3", "2", "1"]);
    expect(filtrarProdutos(todos, { ordem: "newest" })[0].id).toBe("2");
    expect(filtrarProdutos(todos, { ordem: "featured" })[0].id).toBe("1");
  });

  it("finds related products", () => {
    expect(relacionados(dragao, todos)[0].id).toBe("3");
  });
});

describe("labels", () => {
  it("describes production", () => {
    expect(textoProducao({ made_to_order: true, production_days: 3, stock: 0 }).titulo).toBe("Made to order");
    expect(textoProducao({ made_to_order: false, production_days: 3, stock: 2 }).titulo).toBe("In stock");
    expect(textoProducao({ made_to_order: false, production_days: 3, stock: 0 }).titulo).toBe("Sold out");
    expect(disponivel(prod({ made_to_order: false, stock: 0 }))).toBe(false);
    expect(disponivel(prod({ price: null }))).toBe(false);
  });

  it("formats weight and options", () => {
    expect(pesoTexto(125)).toBe("125 g (4.4 oz)");
    expect(pesoTexto(null)).toBeNull();
    expect(opcoesValidas(prod({ options: [{ name: "Color", values: ["Red"] }, { name: "", values: ["x"] }, { name: "Size", values: [] }] }))).toHaveLength(1);
    expect(opcoesValidas(prod({ colors: ["Black", "Gold"] }))).toEqual([{ name: "Color", values: ["Black", "Gold"] }]);
    expect(opcoesValidas(prod({ colors: ["Black"] }))).toEqual([]);
    expect(opcoesValidas(prod({ colors: ["Black", "Gold"], options: [{ name: "Colors", values: ["Red"] }] }))).toHaveLength(1);
  });
});
