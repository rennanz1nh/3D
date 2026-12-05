import { describe, expect, it } from "vitest";
import { MODELO_MAGNIFIC_PADRAO, MODELOS_MAGNIFIC, modeloMagnific, proporcaoDe, resolucaoDe } from "./catalogo";

describe("catálogo do Magnific", () => {
  it("tem o padrão na lista e cai nele quando o id não existe", () => {
    expect(MODELOS_MAGNIFIC.some((m) => m.id === MODELO_MAGNIFIC_PADRAO)).toBe(true);
    expect(modeloMagnific("nao-existe").id).toBe(MODELO_MAGNIFIC_PADRAO);
    expect(modeloMagnific(MODELOS_MAGNIFIC[0].id).rotulo).toBe(MODELOS_MAGNIFIC[0].rotulo);
  });

  it("traduz o formato da arte para a proporção do modelo", () => {
    const m = modeloMagnific(MODELO_MAGNIFIC_PADRAO);
    expect(proporcaoDe(m, "listing")).toBe("1:1");
    expect(proporcaoDe(m, "ig")).toBe("1:1");
    expect(proporcaoDe(m, "story")).toBe("9:16");
  });

  it("só pede qualidade nos modelos que têm", () => {
    expect(resolucaoDe(modeloMagnific(MODELO_MAGNIFIC_PADRAO), "2k")).toBe("2k");
    const sem = MODELOS_MAGNIFIC.find((m) => !m.resolucoes);
    if (sem) expect(resolucaoDe(sem, "2k")).toBeUndefined();
  });
});
