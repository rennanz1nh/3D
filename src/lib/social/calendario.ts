/* Month grid and local date/time maths for the Instagram calendar. Pure (uses the runtime's local time zone). */

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** "2026-12-03" for a local date. */
export function chaveDia(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Weeks (Sunday first) covering the whole month; days of other months fill the edges. */
export function semanasDoMes(ano: number, mes: number): Date[][] {
  const d = new Date(ano, mes, 1 - new Date(ano, mes, 1).getDay());
  const ultimo = new Date(ano, mes + 1, 0);
  const semanas: Date[][] = [];
  while (d <= ultimo) {
    const semana: Date[] = [];
    for (let i = 0; i < 7; i++) {
      semana.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    semanas.push(semana);
  }
  return semanas;
}

/** Local "2026-12-03" + "18:30" → ISO (UTC). Null when invalid. */
export function paraISO(data: string, hora: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  const h = /^(\d{1,2}):(\d{2})$/.exec(hora || "00:00");
  if (!m || !h) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(h[1]), Number(h[2]));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** ISO → local { data: "2026-12-03", hora: "18:30" }. */
export function deISO(iso: string | null | undefined): { data: string; hora: string } {
  if (!iso) return { data: "", hora: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { data: "", hora: "" };
  return { data: chaveDia(d), hora: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` };
}

/** Date shown for a post on the calendar: published date, else scheduled date. */
export const dataDoPost = (p: { scheduled_at: string | null; published_at: string | null }) => p.published_at ?? p.scheduled_at;

/** Posts grouped by local day key, sorted by time. */
export function agruparPorDia<T extends { scheduled_at: string | null; published_at: string | null }>(posts: T[]) {
  const mapa = new Map<string, T[]>();
  for (const p of posts) {
    const iso = dataDoPost(p);
    if (!iso) continue;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const k = chaveDia(d);
    mapa.set(k, [...(mapa.get(k) ?? []), p]);
  }
  for (const [k, l] of mapa) mapa.set(k, [...l].sort((a, b) => Date.parse(dataDoPost(a)!) - Date.parse(dataDoPost(b)!)));
  return mapa;
}

/** "12/03/2026 6:30 PM" (US style). */
export function dataHoraUS(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", { month: "2-digit", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" });
}
