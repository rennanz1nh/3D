import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// The studio sells in the US: money in dollars, numbers in US format (1,234.56).
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUSD = (n: number) => usd.format(Number.isFinite(n) ? n : 0);
export const formatNum = (n: number, digits = 1) => (Number.isFinite(n) ? n : 0).toLocaleString("en-US", { maximumFractionDigits: digits });

export const formatPct = (n: number, digits = 1) =>
  `${(Number.isFinite(n) ? n * 100 : 0).toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 })}%`;

/** 135 → "2h 15min" */
export function formatDuracao(min: number) {
  if (!Number.isFinite(min) || min <= 0) return "—";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m}min`;
  return m ? `${h}h ${m}min` : `${h}h`;
}

/** "2026-11-29" → "11/29/2026" (US date order). */
export const fmtData = (iso: string) => {
  const [a, m, d] = iso.split("-");
  return `${m}/${d}/${a}`;
};

export const formatGramas = (g: number) => `${formatNum(g)} g`;
