import { describe, expect, it } from "vitest";
import { diaNY, diaParaIso, diasEntre, fmtDataNY, intervaloAnterior, intervaloDo, noIntervalo, rotuloMes, somarDias } from "./datas";

describe("datas (America/New_York)", () => {
  it("uses the New York day", () => {
    // 02:00 UTC on Dec 4 is still Dec 3 in New York (EST, UTC−5).
    expect(diaNY("2026-12-04T02:00:00Z")).toBe("2026-12-03");
    expect(diaNY("2026-07-04T03:59:00Z")).toBe("2026-07-03");
    expect(diaNY("2026-07-04T04:01:00Z")).toBe("2026-07-04");
    expect(fmtDataNY("2026-12-04T02:00:00Z")).toBe("12/03/2026");
  });
  it("adds days across months and years", () => {
    expect(somarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(diasEntre("2026-12-01", "2026-12-31")).toBe(30);
  });
  it("builds ranges and the previous window", () => {
    expect(intervaloDo("7d", "2026-12-03")).toEqual({ de: "2026-11-27", ate: "2026-12-03" });
    expect(intervaloDo("mes", "2026-12-03")).toEqual({ de: "2026-12-01", ate: "2026-12-03" });
    expect(intervaloDo("tudo", "2026-12-03")).toEqual({ de: null, ate: null });
    expect(intervaloAnterior({ de: "2026-11-27", ate: "2026-12-03" })).toEqual({ de: "2026-11-20", ate: "2026-11-26" });
    expect(intervaloAnterior({ de: null, ate: null })).toBeNull();
    expect(noIntervalo("2026-12-01", { de: "2026-12-01", ate: "2026-12-03" })).toBe(true);
    expect(noIntervalo("2026-11-30", { de: "2026-12-01", ate: null })).toBe(false);
  });
  it("labels months in Portuguese", () => {
    expect(rotuloMes("2026-12")).toBe("dez/26");
  });
  it("turns a typed day into a timestamp on that New York day", () => {
    const agora = new Date("2026-12-03T15:00:00Z");
    expect(diaParaIso("2026-12-03", agora)).toBe(agora.toISOString());
    expect(diaNY(diaParaIso("2026-07-10", agora))).toBe("2026-07-10");
    expect(diaNY(diaParaIso("2026-01-10", agora))).toBe("2026-01-10");
  });
});
