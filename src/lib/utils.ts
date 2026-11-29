import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (n: number) => brl.format(Number.isFinite(n) ? n : 0);

export const formatPct = (n: number, digits = 1) =>
  `${(Number.isFinite(n) ? n * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 })}%`;

/** 135 → "2h 15min" */
export function formatDuracao(min: number) {
  if (!Number.isFinite(min) || min <= 0) return "—";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m}min`;
  return m ? `${h}h ${m}min` : `${h}h`;
}

export const formatGramas = (g: number) => `${(Number.isFinite(g) ? g : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} g`;
