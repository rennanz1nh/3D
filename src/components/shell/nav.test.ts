import { describe, expect, it } from "vitest";
import { SECTIONS, TOPO, itemActive, ramoActive, type NavItem } from "./nav";

const secao = (id: string) => SECTIONS.find((s) => s.id === id)!;
const titulos = (itens: NavItem[]) => itens.map((i) => i.title);
const todos = (itens: NavItem[]): NavItem[] => itens.flatMap((i) => [i, ...todos(i.filhos ?? [])]);
const tudo = [...SECTIONS.flatMap((s) => todos(s.items)), ...TOPO];

describe("menu do admin", () => {
  it("dá um id único a cada grupo, para lembrar quais ficaram recolhidos", () => {
    const ids = SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(Boolean)).toBe(true);
  });

  it("não repete nenhum endereço", () => {
    const urls = tudo.map((i) => i.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("deixa Marketing como último grupo", () => {
    expect(SECTIONS.at(-1)!.id).toBe("marketing");
  });

  it("põe o Create no Estúdio 3D, logo acima do Estúdio", () => {
    expect(titulos(secao("estudio").items).slice(0, 2)).toEqual(["Create", "Estúdio"]);
    expect(titulos(secao("principal").items)).not.toContain("Create");
  });

  it("põe Perfis dentro da Calculadora", () => {
    const calculadora = secao("estudio").items.find((i) => i.url === "/admin/calculadora")!;
    expect(titulos(calculadora.filhos ?? [])).toEqual(["Perfis"]);
    expect(SECTIONS.flatMap((s) => s.items).some((i) => i.url === "/admin/perfis")).toBe(false);
  });

  it("tira Configurações e Loja online do menu lateral e põe no topo", () => {
    expect(TOPO.map((i) => i.url)).toEqual(["/admin/loja", "/admin/configuracoes"]);
    const lateral = SECTIONS.flatMap((s) => todos(s.items)).map((i) => i.url);
    expect(lateral).not.toContain("/admin/configuracoes");
    expect(lateral).not.toContain("/admin/loja");
  });

  it("marca o grupo da Calculadora como ativo quando a página aberta é Perfis", () => {
    const calculadora = secao("estudio").items.find((i) => i.url === "/admin/calculadora")!;
    expect(itemActive("/admin/perfis", calculadora)).toBe(false);
    expect(ramoActive("/admin/perfis", calculadora)).toBe(true);
    expect(ramoActive("/admin/calculadora", calculadora)).toBe(true);
    expect(ramoActive("/admin/modelos", calculadora)).toBe(false);
  });

  it("só acende o Dashboard na página dele", () => {
    const dashboard = secao("principal").items[0];
    expect(itemActive("/admin", dashboard)).toBe(true);
    expect(itemActive("/admin/pedidos", dashboard)).toBe(false);
  });
});
