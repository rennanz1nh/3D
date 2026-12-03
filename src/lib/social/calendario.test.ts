import { describe, expect, it } from "vitest";
import { agruparPorDia, chaveDia, deISO, paraISO, semanasDoMes } from "./calendario";

describe("calendário", () => {
  it("semanas do mês começam no domingo e cobrem o mês", () => {
    const s = semanasDoMes(2026, 11); // December 2026 starts on a Tuesday
    expect(s[0][0].getDay()).toBe(0);
    expect(chaveDia(s[0][2])).toBe("2026-12-01");
    expect(s.every((w) => w.length === 7)).toBe(true);
    expect(s.flat().some((d) => chaveDia(d) === "2026-12-31")).toBe(true);
    expect(s.length).toBe(5);
    expect(semanasDoMes(2026, 1).length).toBe(4); // Feb 2026: Sunday 1 to Saturday 28
  });
  it("data/hora local ida e volta", () => {
    const iso = paraISO("2026-12-03", "18:30")!;
    expect(deISO(iso)).toEqual({ data: "2026-12-03", hora: "18:30" });
    expect(paraISO("x", "1:00")).toBeNull();
    expect(deISO(null)).toEqual({ data: "", hora: "" });
  });
  it("agrupa por dia", () => {
    const a = { id: 1, scheduled_at: paraISO("2026-12-03", "20:00"), published_at: null };
    const b = { id: 2, scheduled_at: null, published_at: paraISO("2026-12-03", "08:00") };
    const c = { id: 3, scheduled_at: null, published_at: null };
    const m = agruparPorDia([a, b, c]);
    expect(m.get("2026-12-03")!.map((p) => p.id)).toEqual([2, 1]);
    expect(m.size).toBe(1);
  });
});
