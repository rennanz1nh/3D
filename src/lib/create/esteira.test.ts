import { describe, expect, it } from "vitest";
import { ARTES, ARTES_ESTEIRA } from "./artes";
import {
  briefDoJson,
  briefVazio,
  copyComBrief,
  dadosComBrief,
  familiaDoBrief,
  MOTORES_IA,
  pendenciasDoBrief,
  pessoaDoBrief,
  planoDoSlot,
  planosDaEsteira,
  SLOTS,
  SLOTS_EXTRA,
  TODOS_SLOTS,
  TOTAL_SLOTS,
  usosDoBrief,
  type BriefEsteira,
} from "./esteira";

const brief = (p: Partial<BriefEsteira> = {}): BriefEsteira => ({
  ...briefVazio(),
  nome: "Articulated Crystal Dragon",
  tipoPeca: "Figurine",
  material: "PLA Silk",
  cores: ["Black", "Silk Gold"],
  tamanho: "Medium",
  larguraMm: 120,
  alturaMm: 45,
  destaques: ["Prints in one piece", "Made to order", "Reinforced walls"],
  usos: ["Holds two controllers", "Mounts on the desk edge"],
  selos: ["Made in USA"],
  slogan: "Meet your new desk buddy",
  presente: "The perfect gift for dragon lovers",
  preco: 24.99,
  handle: "@prophecystudio",
  ...p,
});

describe("SLOTS", () => {
  it("são as 7 do anúncio e combinam com os templates das artes", () => {
    expect(TOTAL_SLOTS).toBe(7);
    expect(SLOTS.map((s) => s.tipo)).toEqual(ARTES_ESTEIRA.map((a) => a.tipo));
    expect(SLOTS[0].tipo).toBe("capa");
    expect(new Set(TODOS_SLOTS.map((s) => s.n)).size).toBe(TODOS_SLOTS.length);
    expect(TODOS_SLOTS.map((s) => s.tipo).sort()).toEqual(ARTES.map((a) => a.tipo).sort());
    for (const s of TODOS_SLOTS) expect(s.motores.length, s.tipo).toBeGreaterThan(0);
  });

  it("preço, post e story ficam fora do carrossel do marketplace", () => {
    expect(SLOTS_EXTRA.map((s) => s.tipo)).toEqual(["oferta", "instagram", "story"]);
    expect(SLOTS.map((s) => s.tipo)).not.toContain("oferta");
  });
});

describe("tipo da peça", () => {
  it("entende um porta-controles e traz os controles para a cena", () => {
    const b = brief({ nome: "Controller Stand", tipoPeca: "Controller Holder", usos: [] });
    expect(familiaDoBrief(b).companhia).toContain("game controllers");
    expect(usosDoBrief(b).join(" ")).toContain("controller");
    expect(planoDoSlot("uso", b).prompt).toContain("controllers");
    expect(planoDoSlot("casos", b).prompt).toContain("panel 1:");
  });

  it("cada tipo tem a sua cena, e o que o dono escreveu vence", () => {
    expect(usosDoBrief(brief({ tipoPeca: "Planter", usos: [] })).join(" ")).toContain("succulent");
    expect(usosDoBrief(brief())).toEqual(["Holds two controllers", "Mounts on the desk edge"]);
    expect(usosDoBrief(brief({ tipoPeca: "", nome: "", usos: [] })).length).toBe(4);
  });
});

describe("planoDoSlot", () => {
  it("manda a IA preservar a peça e pede a proporção certa", () => {
    const capa = planoDoSlot("capa", brief());
    expect(capa.prompt).toContain("Keep the product exactly as it is");
    expect(capa.prompt).toContain("Square 1:1");
    expect(capa.prompt).toContain("Articulated Crystal Dragon");
    expect(capa.negativo).toContain("do not redesign the product");
    expect(capa.negativo).toContain("no price");
    expect(planoDoSlot("story", brief()).prompt).toContain("Vertical 9:16");
  });

  it("usa a escala real quando há medidas", () => {
    expect(planoDoSlot("capa", brief()).prompt).toContain("12 cm");
    expect(planoDoSlot("capa", brief({ larguraMm: null, alturaMm: null })).prompt).not.toContain("at its largest");
  });

  it("mostra as cores cadastradas na arte de cores", () => {
    const p = planoDoSlot("cores", brief());
    expect(p.prompt).toContain("Black, Silk Gold");
    expect(p.textos).toContain("Black");
    expect(p.notas.join(" ")).not.toContain("Cadastre as cores");
  });

  it("a capa é só a peça no fundo branco, sem texto e sem logo", () => {
    const capa = planoDoSlot("capa", brief());
    expect(capa.prompt).toContain("pure white seamless background");
    expect(capa.prompt).toContain("no logo");
    expect(capa.textos).toEqual([]);
    expect(capa.notas.join(" ")).toContain("sem texto e sem logo");
  });

  it("avisa que a arte de preço não vai para o marketplace", () => {
    expect(planoDoSlot("oferta", brief()).notas.join(" ")).toContain("NÃO vai para o marketplace");
  });

  it("avisa o que falta em cada slot", () => {
    expect(planoDoSlot("medidas", brief({ larguraMm: null })).notas.join(" ")).toContain("Preencha largura e altura");
    expect(planoDoSlot("cores", brief({ cores: [] })).notas.join(" ")).toContain("Cadastre as cores");
    expect(planoDoSlot("presente", brief({ selos: [] })).notas.join(" ")).toContain("Sem selos");
    expect(planoDoSlot("oferta", brief({ preco: null })).notas.join(" ")).toContain("Sem preço");
  });

  it("gera os 7 planos de uma vez", () => {
    const planos = planosDaEsteira(brief());
    expect(planos).toHaveLength(7);
    for (const p of planos) expect(p.prompt.length).toBeGreaterThan(80);
  });
});

describe("pendenciasDoBrief", () => {
  it("lista o que falta, em português", () => {
    expect(pendenciasDoBrief(brief())).toEqual([]);
    expect(pendenciasDoBrief(briefVazio())).toEqual([
      "nome do produto",
      "tipo de peça (Especificações)",
      "medidas (largura e altura)",
      "formas de uso (Especificações)",
      "cores",
      "destaques",
      "frase principal",
      "frase de presente",
    ]);
  });
});

describe("brief guardado no projeto do Create", () => {
  const dados = { nome: "", material: "PLA", cores: [] as string[], tamanho: "", larguraMm: null, alturaMm: null, preco: null, precoPromo: null, diasProducao: 0 };
  const copy = { titulo: "", slogan: "", presente: "", bullets: [] as string[] };

  it("lê o _brief de source_data e ignora o resto", () => {
    expect(briefDoJson(null)).toBeNull();
    expect(briefDoJson({ nome: "sem brief" })).toBeNull();
    expect(briefDoJson({ _brief: [] })).toBeNull();
    const b = briefDoJson({ _brief: { nome: "Dragão", preco: 34.99 } });
    expect(b?.nome).toBe("Dragão");
    expect(b?.preco).toBe(34.99);
    expect(b?.material).toBe("PLA"); // o resto vem do brief vazio
  });

  it("preenche os campos vazios da esteira com o brief", () => {
    const b = brief({ precoPromo: 29.99, diasProducao: 5 });
    const d = dadosComBrief(dados, b);
    expect(d.nome).toBe("Articulated Crystal Dragon");
    expect(d.cores).toEqual(["Black", "Silk Gold"]);
    expect(d.larguraMm).toBe(120);
    expect(d.preco).toBe(24.99);
    expect(d.precoPromo).toBe(29.99);
    expect(d.diasProducao).toBe(5);
    const c = copyComBrief(copy, b);
    expect(c.titulo).toBe("Articulated Crystal Dragon");
    expect(c.slogan).toBe("Meet your new desk buddy");
    expect(c.presente).toBe("The perfect gift for dragon lovers");
    expect(c.bullets).toEqual(["Prints in one piece", "Made to order", "Reinforced walls"]);
  });

  it("nunca sobrescreve o que a esteira já tem, e sem brief não mexe em nada", () => {
    const d = dadosComBrief({ ...dados, nome: "Meu nome", preco: 9.99, cores: ["Red"] }, brief());
    expect(d.nome).toBe("Meu nome");
    expect(d.preco).toBe(9.99);
    expect(d.cores).toEqual(["Red"]);
    expect(dadosComBrief(dados, null)).toBe(dados);
    expect(copyComBrief(copy, null)).toBe(copy);
  });
});

describe("pessoa nas artes", () => {
  it("põe gente onde vende e deixa de fora onde não faz sentido", () => {
    expect(pessoaDoBrief(brief({ tipoPeca: "Controller Holder" }))).toContain("game controller");
    expect(pessoaDoBrief(brief({ tipoPeca: "Planter" }))).toBe("");
    expect(pessoaDoBrief(brief({ tipoPeca: "Keychain" }))).toContain("keys");
  });

  it("o dono manda: sim força uma pessoa, não tira em qualquer peça", () => {
    expect(pessoaDoBrief(brief({ tipoPeca: "Planter", comPessoa: true }))).not.toBe("");
    expect(pessoaDoBrief(brief({ tipoPeca: "Controller Holder", comPessoa: false }))).toBe("");
  });

  it("capa, medidas, cores e detalhes nunca pedem gente", () => {
    const b = brief({ tipoPeca: "Controller Holder", comPessoa: true });
    for (const tipo of ["capa", "detalhes", "cores"] as const) {
      const p = planoDoSlot(tipo, b).prompt;
      expect(p, tipo).toContain("No people");
      expect(p, tipo).not.toContain("IMPORTANT — include a person");
    }
    expect(planoDoSlot("uso", b).prompt).toContain("IMPORTANT — include a person");
  });

  it("o Magnific vem antes do Gemini quando os dois estão ligados", () => {
    expect(MOTORES_IA).toEqual(["magnific", "ia"]);
    expect(SLOTS[0].motores).toEqual(["template", "magnific", "ia"]);
  });
});
