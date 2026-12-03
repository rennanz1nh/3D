import { describe, expect, it } from "vitest";
import { extrairHashtags, GRUPOS_PADRAO, gruposDasConfiguracoes, hashtagsNaLegenda, legendaCompleta, limparHashtag, limparHashtags, somarGrupo } from "./hashtags";

describe("hashtags", () => {
  it("limpa e deduplica", () => {
    expect(limparHashtag("#3D Printing!")).toBe("3DPrinting");
    expect(limparHashtags(["#a", "A", "b c", "123", ""])).toEqual(["a", "bc"]);
    expect(limparHashtags(Array.from({ length: 40 }, (_, i) => `t${i}`))).toHaveLength(30);
  });
  it("extrai de texto livre e monta a legenda", () => {
    expect(extrairHashtags("#a #b, c\nd")).toEqual(["a", "b", "c", "d"]);
    expect(legendaCompleta("Hello", ["a", "#b"])).toBe("Hello\n\n#a #b");
    expect(legendaCompleta("", [])).toBe("");
    expect(hashtagsNaLegenda("hi #one and #two")).toBe(2);
  });
  it("grupos salvos ou padrão", () => {
    expect(gruposDasConfiguracoes({})).toBe(GRUPOS_PADRAO);
    expect(gruposDasConfiguracoes({ hashtag_groups: [{ nome: "X", tags: ["#a", "a", 3] }] })).toEqual([{ id: "grupo-1", nome: "X", tags: ["a"] }]);
    expect(gruposDasConfiguracoes({ hashtag_groups: [] })).toEqual([]);
    expect(somarGrupo(["a"], ["A", "b"])).toEqual(["a", "b"]);
  });
});
