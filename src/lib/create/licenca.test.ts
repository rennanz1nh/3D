import { describe, expect, it } from "vitest";
import { avaliarLicenca, linhaCredito } from "./licenca";

describe("avaliarLicenca", () => {
  it("bloqueia licenças sem uso comercial", () => {
    expect(avaliarLicenca("Standard Digital File License").nivel).toBe("proibida");
    expect(avaliarLicenca("CC BY-NC-SA 4.0").nivel).toBe("proibida");
    expect(avaliarLicenca("Creative Commons — Attribution — Noncommercial").nivel).toBe("proibida");
    expect(avaliarLicenca("BY-NC").nivel).toBe("proibida");
  });
  it("libera com crédito", () => {
    const a = avaliarLicenca("CC BY 4.0");
    expect(a.nivel).toBe("credito");
    expect(a.exigeCredito).toBe(true);
    expect(avaliarLicenca("CC BY-SA").nivel).toBe("credito");
    expect(avaliarLicenca("CC BY-ND 4.0").titulo).toContain("ND");
  });
  it("comercial e domínio público", () => {
    expect(avaliarLicenca("CC0").nivel).toBe("comercial");
    expect(avaliarLicenca("Commercial License (sell prints)").nivel).toBe("comercial");
  });
  it("desconhecida", () => {
    expect(avaliarLicenca("").nivel).toBe("desconhecida");
    expect(avaliarLicenca("Weird custom terms").nivel).toBe("desconhecida");
  });
  it("linha de crédito", () => {
    expect(linhaCredito("Ana", "MakerWorld", "CC BY 4.0")).toBe("Design by Ana (MakerWorld), CC BY 4.0.");
    expect(linhaCredito("", "MakerWorld", "CC BY")).toBe("");
  });
});
