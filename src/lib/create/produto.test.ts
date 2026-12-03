import { describe, expect, it } from "vitest";
import { dadosVazios } from "./campos";
import { copyVazio } from "./copy";
import { linhaDoProjeto, promptCena, slugLivre } from "./produto";

describe("produto a partir do projeto", () => {
  it("monta a linha de store_products como rascunho", () => {
    const d = { ...dadosVazios("https://makerworld.com/en/models/1-x"), nome: "Flexi Dragon", autor: "Ana", licenca: "CC BY", alturaMm: 60.04, preco: 24.99, precoPromo: 19.99, cores: ["#FFC400"], tamanho: "Medium" };
    const c = { ...copyVazio(), titulo: "Flexi Dragon Fidget", descricao: "A dragon.", bullets: ["Moves"], tags: ["dragon"], hashtags: ["3dprinting"], slogan: "Meet your desk buddy" };
    const l = linhaDoProjeto(d, c, ["u1", "u2"]);
    expect(l).toMatchObject({
      slug: "flexi-dragon", name: "Flexi Dragon", subtitle: "Meet your desk buddy", price: 24.99, sale_price: 19.99, height_mm: 60, images: ["u1", "u2"],
      source_site: "MakerWorld", source_author: "Ana", status: "draft", store_visible: false, seo_title: "Flexi Dragon Fidget", made_to_order: true,
    });
    expect(l.description).toBe("A dragon.\n\n• Moves");
  });
  it("promo maior que o preço é ignorada", () => {
    expect(linhaDoProjeto({ ...dadosVazios(), nome: "A", preco: 10, precoPromo: 12 }, copyVazio(), []).sale_price).toBeNull();
  });
  it("slug livre", () => {
    expect(slugLivre("a", ["a", "a-2"])).toBe("a-3");
    expect(slugLivre("b", ["a"])).toBe("b");
  });
  it("prompt de cena mantém o produto", () => {
    const p = promptCena("mesa", { nome: "Vase", larguraMm: 100, alturaMm: 200, material: "PLA" });
    expect(p).toContain("Keep the product exactly");
    expect(p).toContain("20 cm");
  });
});
