/* Pure helpers of the daily summary push (tested): New York day boundaries and totals. */
import { formatUSD } from "@/lib/utils";

const FUSO = "America/New_York";

/** Offset of New York from UTC (minutes, e.g. -300 in winter) at a given instant. */
function offsetNY(instante: Date): number {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(instante);
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value);
  const comoUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return Math.round((comoUtc - instante.getTime()) / 60_000);
}

/** Local hour in New York (0–23). */
export const horaNY = (agora = new Date()) => Number(new Intl.DateTimeFormat("en-US", { timeZone: FUSO, hour: "numeric", hourCycle: "h23" }).format(agora));

/** "2026-12-03" in New York. */
export const diaNY = (agora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);

/** UTC instant of 00:00 in New York on that day ("YYYY-MM-DD"). */
export function inicioDiaNY(dia: string): Date {
  const [a, m, d] = dia.split("-").map(Number);
  const palpite = new Date(Date.UTC(a, m - 1, d, 12));
  const off = offsetNY(palpite);
  return new Date(Date.UTC(a, m - 1, d) - off * 60_000);
}

/** Today and yesterday in New York as [start, end) UTC ranges. */
export function diasResumo(agora = new Date()) {
  const hoje = diaNY(agora);
  const inicioHoje = inicioDiaNY(hoje);
  const ontem = diaNY(new Date(inicioHoje.getTime() - 12 * 3600_000));
  const inicioOntem = inicioDiaNY(ontem);
  return { hoje: { dia: hoje, de: inicioHoje, ate: agora }, ontem: { dia: ontem, de: inicioOntem, ate: inicioHoje } };
}

type Linha = { total: number | string | null; status: string; placed_at: string };

/** Revenue and order count of a range (cancelled/refunded orders left out). */
export function somar(pedidos: Linha[], de: Date, ate: Date) {
  const validos = pedidos.filter((p) => {
    const t = new Date(p.placed_at).getTime();
    return t >= de.getTime() && t < ate.getTime() && p.status !== "cancelado" && p.status !== "reembolsado";
  });
  return { receita: validos.reduce((s, p) => s + Number(p.total ?? 0), 0), pedidos: validos.length };
}

/** Variables of the daily_report template ({revenue}, {orders} plus the detailed ones). */
export function varsResumo(pedidos: Linha[], agora = new Date()) {
  const { hoje, ontem } = diasResumo(agora);
  const h = somar(pedidos, hoje.de, hoje.ate);
  const o = somar(pedidos, ontem.de, ontem.ate);
  return {
    revenue: `${formatUSD(h.receita)} hoje (ontem ${formatUSD(o.receita)})`,
    orders: `${h.pedidos} hoje (ontem ${o.pedidos})`,
    hoje_receita: formatUSD(h.receita),
    hoje_pedidos: h.pedidos,
    ontem_receita: formatUSD(o.receita),
    ontem_pedidos: o.pedidos,
  };
}
