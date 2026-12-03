import { describe, expect, it } from "vitest";
import { avisosTags, casaBusca, gerarSku, iniciais, lerHashtags, lerLista, lerNumero, mmParaPol, paraCsv, slugUnico, slugify } from "./texto";

describe("slugify / slugUnico", () => {
  it("removes accents and symbols", () => {
    expect(slugify("Dragão Articulado 3D!")).toBe("dragao-articulado-3d");
    expect(slugify("  --Vaso   Low-Poly--  ")).toBe("vaso-low-poly");
  });
  it("adds a number when taken", () => {
    expect(slugUnico("Vaso", [])).toBe("vaso");
    expect(slugUnico("Vaso", ["vaso", "vaso-2"])).toBe("vaso-3");
    expect(slugUnico("!!!", [])).toBe("produto");
  });
});

describe("gerarSku", () => {
  it("uses up to 3 meaningful words and the size", () => {
    expect(gerarSku("Articulated Dragon Keychain", "Large", [])).toBe("PS-ARTI-DRAG-KEYC-L");
    expect(gerarSku("The 3D Printed Vase", null, [])).toBe("PS-VASE");
    expect(gerarSku("Vaso de Planta", "x-large", [])).toBe("PS-VASO-PLAN-XL");
  });
  it("is unique ignoring case", () => {
    expect(gerarSku("Vase", "", ["ps-vase"])).toBe("PS-VASE-2");
    expect(gerarSku("", "", [])).toBe("PS-ITEM");
  });
});

describe("lists", () => {
  it("splits and dedupes", () => {
    expect(lerLista("dragon, Dragon\n fidget toy ,, gift")).toEqual(["dragon", "fidget toy", "gift"]);
  });
  it("normalises hashtags", () => {
    expect(lerHashtags("#3D printing, dragon #Dragon #ação")).toEqual(["#3Dprinting", "#dragon", "#acao"]);
  });
  it("warns about Etsy limits", () => {
    const tags = Array.from({ length: 14 }, (_, i) => `t${i}`);
    expect(avisosTags(tags)[0]).toMatch(/13 tags/);
    expect(avisosTags(["a very very long tag over twenty"])[0]).toMatch(/20 caracteres/);
    expect(avisosTags(["ok"])).toEqual([]);
  });
});

describe("numbers", () => {
  it("reads US and decimal-comma numbers", () => {
    expect(lerNumero("12,5")).toBe(12.5);
    expect(lerNumero("$1,234.50")).toBe(1234.5);
    expect(lerNumero("")).toBeNull();
    expect(lerNumero("abc")).toBeNull();
    expect(lerNumero(3)).toBe(3);
  });
  it("converts mm to inches", () => {
    expect(mmParaPol(120)).toBe(4.7);
    expect(mmParaPol(25.4)).toBe(1);
  });
});

describe("misc", () => {
  it("initials", () => {
    expect(iniciais("Maria da Silva")).toBe("MS");
    expect(iniciais("")).toBe("?");
  });
  it("csv escapes quotes, commas and line breaks", () => {
    expect(paraCsv([["a", 'b "c"', "d,e"], [1, null, "x\ny"]])).toBe('a,"b ""c""","d,e"\r\n1,,"x\ny"');
  });
  it("search matches every word ignoring accents", () => {
    expect(casaBusca("drag ação", ["Dragon", "Ação de graças"])).toBe(true);
    expect(casaBusca("drag xyz", ["Dragon"])).toBe(false);
    expect(casaBusca("", [])).toBe(true);
  });
});
