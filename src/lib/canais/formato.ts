/* Date/time display for the admin (US order, store time zone). */
const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" });
const fmtDia = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric" });

/** "12/03/2026, 4:05 PM" (New York) or "—". */
export const dataHora = (iso: string | null | undefined) => (iso ? fmt.format(new Date(iso)) : "—");
export const dataCurta = (iso: string | null | undefined) => (iso ? fmtDia.format(new Date(iso)) : "—");

/** "há 5 min", "há 3 h", "há 2 dias". */
export function haQuanto(iso: string | null | undefined, agora = Date.now()) {
  if (!iso) return "nunca";
  const min = Math.round((agora - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dias`;
}

/** ISO instant `dias` days ago (server pages). */
export const diasAtras = (dias: number) => new Date(Date.now() - dias * 86400_000).toISOString();
