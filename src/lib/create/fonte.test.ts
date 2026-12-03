import { describe, expect, it } from "vitest";
import { camposLidos, dadosMakerWorld, dadosPrintables, decodificar, lerJsonApi, lerPagina, limparTitulo, metaTags, paginaBloqueada, textoDoHtml } from "./fonte";

const designMW = {
  id: 99,
  title: "Articulated Dragon",
  summary: "<p>Print in place. Size: 150 x 40 x 60 mm</p>",
  coverUrl: "https://cdn/x.jpg",
  license: "Standard Digital File License",
  tags: ["dragon", "flexi"],
  designCreator: { name: "Maker Ana" },
  defaultInstanceId: 2,
  instances: [
    { id: 1, prediction: 600, weight: 5 },
    { id: 2, prediction: 7380, weight: 52.4, plates: [{}, {}], instanceFilaments: [{ type: "PLA", color: "#FFC400FF", usedG: 40 }, { type: "pla", color: "#000000", usedG: 12 }] },
  ],
};

describe("páginas de origem", () => {
  it("lê o JSON do MakerWorld", () => {
    const r = dadosMakerWorld({ props: { pageProps: { design: designMW } } })!;
    expect(r).toMatchObject({ nome: "Articulated Dragon", autor: "Maker Ana", licenca: "Standard Digital File License", tempoMin: 123, filamentoG: 52.4, material: "PLA", cores: ["#FFC400", "#000000"], placas: 2 });
    expect(r.descricaoFonte).toContain("Print in place");
  });
  it("API do MakerWorld com medidas no resumo", () => {
    const r = lerJsonApi(designMW, "https://makerworld.com/en/models/99")!;
    expect(r).toMatchObject({ site: "makerworld", larguraMm: 150, profundidadeMm: 40, alturaMm: 60 });
  });
  it("ignora design vazio da API", () => {
    expect(dadosMakerWorld({ id: 0, title: "", designCreator: { name: "" }, instances: null })).toBeNull();
  });
  it("lê o GraphQL do Printables", () => {
    const r = dadosPrintables({ data: { print: { name: "Benchy", summary: "Boat", user: { publicUsername: "creative" }, license: { name: "CC BY 4.0" }, printDuration: 1.5, image: { filePath: "media/x.png" } } } })!;
    expect(r).toMatchObject({ nome: "Benchy", autor: "creative", licenca: "CC BY 4.0", tempoMin: 90, imagemFonte: "https://media.printables.com/media/x.png" });
  });
  it("lê meta tags, JSON-LD e __NEXT_DATA__ do HTML", () => {
    const html = `<html><head><title>Ignored</title>
      <meta property="og:title" content="Cool Vase | MakerWorld">
      <meta name="description" content="A vase &amp; more. 10 x 10 x 20 cm">
      <meta property="og:image" content="https://img/v.jpg">
      <script type="application/ld+json">{"@type":"Product","name":"Cool Vase","author":{"name":"Bob"},"license":"CC BY 4.0"}</script>
      </head><body><p>Hello</p><script>var x=1</script></body></html>`;
    const { dados, texto } = lerPagina(html, "https://makerworld.com/en/models/5");
    expect(dados).toMatchObject({ nome: "Cool Vase", autor: "Bob", licenca: "CC BY 4.0", imagemFonte: "https://img/v.jpg", larguraMm: 100, alturaMm: 200 });
    expect(texto).toContain("Hello");
    expect(texto).not.toContain("var x");
    expect(camposLidos(dados)).toContain("autor");
  });
  it("utilitários", () => {
    expect(paginaBloqueada(200, "<title>Just a moment...</title>")).toBe(true);
    expect(paginaBloqueada(200, "<title>Model</title>")).toBe(false);
    expect(paginaBloqueada(403, "")).toBe(true);
    expect(decodificar("a&amp;b &#39;c&#x27; &times;")).toBe("a&b 'c' ×");
    expect(limparTitulo("Cool Vase - Printables.com")).toBe("Cool Vase");
    expect(metaTags('<meta content="X" property="og:title">')["og:title"]).toBe("X");
    expect(textoDoHtml("<p>a</p><p>b</p>")).toBe("a\nb");
  });
});
