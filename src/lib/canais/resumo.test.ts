import { describe, expect, it } from "vitest";
import { diasResumo, horaNY, inicioDiaNY, varsResumo } from "./resumo";

describe("resumo diário", () => {
  it("meia-noite de Nova York no inverno e no verão", () => {
    expect(inicioDiaNY("2026-12-03").toISOString()).toBe("2026-12-03T05:00:00.000Z");
    expect(inicioDiaNY("2026-07-04").toISOString()).toBe("2026-07-04T04:00:00.000Z");
  });
  it("hoje e ontem às 20h de NY", () => {
    const agora = new Date("2026-12-04T01:00:00Z"); // 8 pm EST on Dec 3
    expect(horaNY(agora)).toBe(20);
    const d = diasResumo(agora);
    expect(d.hoje.dia).toBe("2026-12-03");
    expect(d.ontem.dia).toBe("2026-12-02");
    expect(d.ontem.de.toISOString()).toBe("2026-12-02T05:00:00.000Z");
  });
  it("soma receita sem cancelados", () => {
    const agora = new Date("2026-12-04T01:00:00Z");
    const v = varsResumo(
      [
        { total: 20, status: "novo", placed_at: "2026-12-03T15:00:00Z" },
        { total: "10.5", status: "enviado", placed_at: "2026-12-03T23:00:00Z" },
        { total: 99, status: "cancelado", placed_at: "2026-12-03T16:00:00Z" },
        { total: 7, status: "novo", placed_at: "2026-12-02T12:00:00Z" },
      ],
      agora
    );
    expect(v.hoje_receita).toBe("$30.50");
    expect(v.hoje_pedidos).toBe(2);
    expect(v.ontem_pedidos).toBe(1);
    expect(v.revenue).toBe("$30.50 hoje (ontem $7.00)");
  });
});
