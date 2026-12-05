import { describe, expect, it } from "vitest";
import { lerDescricao } from "./html-modelo";
import { medidaDupla, modeloDoProduto, montarHtmlProduto, pesoDuplo, type EntradaHtml } from "./html";
import { PALETA_PADRAO } from "./paleta";

const entrada = (p: Partial<EntradaHtml> = {}): EntradaHtml => ({
  nome: "Articulated Crystal Dragon",
  categoria: "Figures",
  descricao: "A faceted dragon printed in one piece.\nIt moves right off the plate, no assembly.",
  destaques: ["Print-in-place: Moves straight off the build plate", "Made to order in Florida"],
  tamanho: "Medium",
  larguraMm: 120,
  profundidadeMm: 80,
  alturaMm: 45,
  pesoG: 90,
  material: "PLA Silk",
  acabamento: "Silk",
  cores: ["Black", "Silk Gold"],
  tempoMin: 185,
  diasProducao: 3,
  feitoSobEncomenda: true,
  cuidados: "Wipe with a soft dry cloth.\nKeep out of hot cars.",
  perfeitoPara: ["Desk decor", "Gift for dragon lovers"],
  selos: ["Made in USA", "Made to Order"],
  diferenciais: ["Printed in the USA", "Custom colors"],
  fotoCapa: "https://exemplo/foto.jpg",
  ...p,
});

describe("lerDescricao", () => {
  it("separa as seções pelos títulos em inglês", () => {
    const m = lerDescricao(
      ["Overview", "A faceted planter.", "Key Features", "- Drainage hole", "- Matte finish", "Perfect For", "Succulents", "Care", "1. Wipe with a cloth", "2. Keep out of the sun", "Specifications", "Material: PLA", "Weight: 120 g"].join("\n")
    );
    expect(m.intro).toEqual(["A faceted planter."]);
    expect(m.beneficios.map((b) => b.texto)).toEqual(["Drainage hole", "Matte finish"]);
    expect(m.perfeitoPara).toEqual(["Succulents"]);
    expect(m.passos[0].passos).toEqual(["Wipe with a cloth", "Keep out of the sun"]);
    expect(m.specs).toEqual([{ label: "Material", valor: "PLA" }]);
    expect(m.dims.peso).toBe("120 g");
  });

  it("sem títulos, tudo vira introdução", () => {
    const m = lerDescricao("One line.\nAnother line.");
    expect(m.intro).toEqual(["One line.", "Another line."]);
    expect(m.beneficios).toEqual([]);
  });
});

describe("medidas", () => {
  it("mostra mm e polegadas", () => {
    expect(medidaDupla(120)).toBe("120 mm (4.7 in)");
    expect(medidaDupla(null)).toBe("");
    expect(pesoDuplo(90)).toBe("90 g (3.2 oz)");
  });
});

describe("modeloDoProduto", () => {
  it("usa os destaques do produto e monta as specs", () => {
    const { modelo, notas } = modeloDoProduto(entrada());
    expect(modelo.beneficios[0]).toEqual({ label: "Print-in-place", texto: "Moves straight off the build plate" });
    const porLabel = Object.fromEntries(modelo.specs.map((r) => [r.label, r.valor]));
    expect(porLabel["Dimensions (W &times; D &times; H)"]).toContain("120 mm (4.7 in)");
    expect(porLabel.Weight).toBe("90 g (3.2 oz)");
    expect(porLabel["Print time"]).toBe("3.1 h");
    expect(porLabel["Production time"]).toBe("3 business days");
    expect(notas).toEqual([]);
  });

  it("avisa o que falta", () => {
    const { notas } = modeloDoProduto(entrada({ descricao: "", destaques: [], cuidados: "", larguraMm: null, profundidadeMm: null, alturaMm: null }));
    expect(notas.join(" ")).toContain("Sem destaques");
    expect(notas.join(" ")).toContain("não tem descrição");
    expect(notas.join(" ")).toContain("Cuidados");
    expect(notas.join(" ")).toContain("Sem medidas");
  });
});

describe("montarHtmlProduto", () => {
  it("gera HTML com as seções, sem script e com as cores da paleta", () => {
    const r = montarHtmlProduto(entrada({ config: { palette: PALETA_PADRAO, includeCover: true } }));
    expect(r.html.startsWith("<div")).toBe(true);
    expect(r.html).not.toContain("<script");
    expect(r.html).toContain("Overview");
    expect(r.html).toContain("Key Features");
    expect(r.html).toContain("Perfect For");
    expect(r.html).toContain("Care &amp; Use");
    expect(r.html).toContain("Specifications");
    expect(r.html).toContain("Made to Order");
    expect(r.html).toContain(PALETA_PADRAO.accent);
    expect(r.html).toContain("https://exemplo/foto.jpg");
    expect(r.secoes.map((s) => s.key)).toContain("final");
  });

  it("escapa o que o dono escreveu", () => {
    const r = montarHtmlProduto(entrada({ descricao: "<img src=x onerror=alert(1)> & more" }));
    expect(r.html).not.toContain("<img src=x");
    expect(r.html).toContain("&lt;img src=x onerror=alert(1)&gt; &amp; more");
  });

  it("usa o título e o subtítulo da aparência quando existem", () => {
    const r = montarHtmlProduto(entrada({ config: { title: "Dragon Figure", subtitle: "Articulated" } }));
    expect(r.html).toContain("Dragon Figure");
    expect(r.html).toContain("Articulated");
  });

  it("avisa quando a licença é não comercial", () => {
    const r = montarHtmlProduto(entrada({ licenca: "CC BY-NC 4.0" }));
    expect(r.notas.join(" ")).toContain("não comercial");
  });

  it("sem foto de capa o hero fica centralizado", () => {
    const r = montarHtmlProduto(entrada({ fotoCapa: "" }));
    expect(r.html).toContain("text-align:center");
  });
});
