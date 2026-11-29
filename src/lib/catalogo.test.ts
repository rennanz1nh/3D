import { describe, expect, it } from "vitest";
import { getCanais, getConfig, getFilamentos, getPerfis, getProdutos } from "./catalogo";
import { custoDoProduto } from "./calculo";

// `npm run validar` runs this file: it fails with a clear message when any JSON under
// catalogo/ is wrong (missing field, typo in a filament id, file listed but missing…).
describe("catálogo", () => {
  it("config, canais, filamentos e perfis são válidos", () => {
    expect(getConfig().impressora.nome).toBeTruthy();
    expect(getCanais().length).toBeGreaterThan(0);
    expect(getFilamentos().length).toBeGreaterThan(0);
    expect(getPerfis().length).toBeGreaterThan(0);
  });

  it("todos os produtos são válidos e apontam para filamentos/perfis existentes", () => {
    const produtos = getProdutos();
    expect(produtos.length).toBeGreaterThan(0);
    const config = getConfig();
    const filamentos = getFilamentos();
    for (const p of produtos) {
      expect(custoDoProduto(p, filamentos, config).total, p.slug).toBeGreaterThan(0);
    }
  });

  it("os produtos usam filamentos que existem no catálogo (seed)", () => {
    const ids = new Set(getFilamentos().map((f) => f.id));
    const faltando = getProdutos().flatMap((p) => p.impressao.ams.filter((a) => !ids.has(a.filamento)).map((a) => `${p.slug}: ${a.filamento}`));
    expect(faltando).toEqual([]);
  });

  it("todo arquivo listado existe na pasta do produto", () => {
    const faltando = getProdutos().flatMap((p) => p.arquivosDisco.filter((a) => !a.existe).map((a) => `${p.slug}/${a.caminho}`));
    expect(faltando).toEqual([]);
  });
});
