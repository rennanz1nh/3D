/* Dates of the admin. The studio is in Florida: "today" and the day of an order follow America/New_York.
   Days travel as "YYYY-MM-DD" strings so the math never depends on the browser's timezone. */

export const FUSO = "America/New_York";

const fmtDiaISO = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });

/** Day (YYYY-MM-DD, New York) of an ISO timestamp. */
export function diaNY(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return Number.isNaN(d.getTime()) ? "" : fmtDiaISO.format(d);
}

/** Today in New York. */
export const hojeNY = (agora: Date = new Date()) => diaNY(agora);

/** "2026-12-03" + 5 → "2026-12-08" */
export function somarDias(dia: string, n: number) {
  const [a, m, d] = dia.split("-").map(Number);
  const t = new Date(Date.UTC(a, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Whole days from `de` to `ate` (inclusive range length − 1). */
export function diasEntre(de: string, ate: string) {
  const p = (s: string) => {
    const [a, m, d] = s.split("-").map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((p(ate) - p(de)) / 86_400_000);
}

/** "2026-12-03" → "12/03/2026" (US order). */
export function fmtDia(dia: string) {
  if (!dia) return "—";
  const [a, m, d] = dia.split("-");
  return `${m}/${d}/${a}`;
}

/** ISO timestamp → "12/03/2026" in New York. */
export const fmtDataNY = (iso: string | null | undefined) => (iso ? fmtDia(diaNY(iso)) : "—");

/** ISO timestamp → "12/03/2026 2:15 PM" in New York. */
export function fmtDataHoraNY(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const hora = d.toLocaleTimeString("en-US", { timeZone: FUSO, hour: "numeric", minute: "2-digit" });
  return `${fmtDia(diaNY(d))} ${hora}`;
}

/** "2026-12-03" → "Dec 3" style short label in Portuguese order ("03/12" would confuse a US date). */
export function rotuloCurto(dia: string) {
  const [, m, d] = dia.split("-");
  return `${m}/${d}`;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "2026-12" → "dez/26" */
export function rotuloMes(mes: string) {
  const [a, m] = mes.split("-");
  return `${MESES[Number(m) - 1] ?? m}/${a.slice(2)}`;
}

/** A New York day + time of day → ISO timestamp (used when the admin types the order date). */
export function diaParaIso(dia: string, agora: Date = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return agora.toISOString();
  if (dia === diaNY(agora)) return agora.toISOString();
  // Noon in New York is 16:00 or 17:00 UTC; 17:00 UTC is the same NY day all year.
  return `${dia}T17:00:00.000Z`;
}

export type Periodo = "hoje" | "7d" | "30d" | "90d" | "mes" | "ano" | "tudo";

export const PERIODOS: { id: Periodo; rotulo: string }[] = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "7d", rotulo: "7 dias" },
  { id: "30d", rotulo: "30 dias" },
  { id: "90d", rotulo: "90 dias" },
  { id: "mes", rotulo: "Este mês" },
  { id: "ano", rotulo: "Este ano" },
  { id: "tudo", rotulo: "Tudo" },
];

export type Intervalo = { de: string | null; ate: string | null };

export function intervaloDo(p: Periodo, hoje: string): Intervalo {
  switch (p) {
    case "hoje":
      return { de: hoje, ate: hoje };
    case "7d":
      return { de: somarDias(hoje, -6), ate: hoje };
    case "30d":
      return { de: somarDias(hoje, -29), ate: hoje };
    case "90d":
      return { de: somarDias(hoje, -89), ate: hoje };
    case "mes":
      return { de: `${hoje.slice(0, 7)}-01`, ate: hoje };
    case "ano":
      return { de: `${hoje.slice(0, 4)}-01-01`, ate: hoje };
    default:
      return { de: null, ate: null };
  }
}

/** The window right before `i`, of the same length (null for "tudo"). */
export function intervaloAnterior(i: Intervalo): { de: string; ate: string } | null {
  if (!i.de || !i.ate) return null;
  const n = diasEntre(i.de, i.ate) + 1;
  const ate = somarDias(i.de, -1);
  return { de: somarDias(ate, -(n - 1)), ate };
}

export const noIntervalo = (dia: string, i: Intervalo) => (!i.de || dia >= i.de) && (!i.ate || dia <= i.ate);
