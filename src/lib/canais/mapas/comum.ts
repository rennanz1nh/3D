/* Small helpers shared by the pure order mappers (no I/O, tested). */
import type { Endereco, PedidoCanal } from "../tipos";

export const arred = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/** "12.34" | 12.34 | undefined → 12.34 (0 when missing). */
export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/** Trimmed text or null. */
export const txt = (v: unknown): string | null => {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v).trim();
  return s ? s : null;
};

export const emailLimpo = (v: unknown): string | null => {
  const s = txt(v)?.toLowerCase() ?? null;
  return s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
};

export const paisLimpo = (v: unknown): string | null => {
  const s = txt(v)?.toUpperCase() ?? null;
  if (!s) return null;
  if (s === "USA" || s === "UNITED STATES") return "US";
  return s;
};

/** Drops empty fields; null when nothing is left. */
export function endereco(e: Endereco): Endereco | null {
  const limpo: Endereco = {};
  for (const [k, v] of Object.entries(e) as [keyof Endereco, string | undefined][]) {
    const t = txt(v);
    if (t) limpo[k] = t;
  }
  return Object.keys(limpo).length ? limpo : null;
}

/** Client row from the order's buyer data; null when there is no name and no e-mail. */
export function clienteDe(p: PedidoCanal["pedido"]): PedidoCanal["cliente"] {
  const name = p.customer_name ?? p.customer_email;
  if (!name) return null;
  const a = p.shipping_address ?? {};
  return {
    name,
    email: p.customer_email,
    phone: p.customer_phone,
    address_line1: a.line1 ?? null,
    address_line2: a.line2 ?? null,
    city: a.city ?? null,
    state: a.state ?? null,
    zip: a.zip ?? null,
    country: a.country ?? p.country ?? null,
  };
}

/** Seconds or milliseconds since epoch, or an ISO string → ISO string. */
export function dataIso(v: unknown, fallback = new Date()): string {
  if (typeof v === "number" && Number.isFinite(v)) return new Date(v < 1e12 ? v * 1000 : v).toISOString();
  if (typeof v === "string" && v) {
    if (/^\d+$/.test(v)) return dataIso(Number(v), fallback);
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return fallback.toISOString();
}
