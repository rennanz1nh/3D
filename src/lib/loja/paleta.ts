/** Colours of the product HTML, taken from the product photo so the page matches the printed piece.
 *  Ported from the Cosmetic Marketplace (src/lib/palette.ts). Pure, except `extrairPaleta` (browser). */

export type Paleta = { dark: string; mid: string; tint: string; accent: string };

/** Prophecy black and yellow: the fallback when a photo cannot be read. */
export const PALETA_PADRAO: Paleta = { dark: "#141414", mid: "#3A3A3A", tint: "#FFFBEF", accent: "#FFC400" };

type RGB = [number, number, number];

const hex = (c: RGB) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

function rgbParaHsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h / 6, s, l];
}

function hslParaRgb(h: number, s: number, l: number): RGB {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    const x = (t + 1) % 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

const canal = (v: number) => {
  const x = v / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const luminancia = (c: RGB) => 0.2126 * canal(c[0]) + 0.7152 * canal(c[1]) + 0.0722 * canal(c[2]);
/** WCAG contrast ratio against white. */
export const contrasteNoBranco = (c: RGB) => 1.05 / (luminancia(c) + 0.05);

/** Light tones (a white background, a shiny highlight) cover many pixels without being the piece's colour. */
const pesoDaClaridade = (l: number) => (l > 0.18 && l < 0.65 ? 1 : l <= 0.18 ? 0.5 : l < 0.8 ? 0.45 : 0.12);

type Grupo = { n: number; rgb: RGB };

/** `data` are RGBA pixels (canvas ImageData). */
export function paletaDosPixels(data: ArrayLike<number>): Paleta {
  const baldes = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (a < 200 || (mx > 228 && mx - mn < 28) || mx < 30) continue;
    const chave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = baldes.get(chave);
    if (e) { e.n++; e.r += r; e.g += g; e.b += b; } else baldes.set(chave, { n: 1, r, g, b });
  }
  const ordenados = [...baldes.values()].sort((a, b) => b.n - a.n);
  const grupos: Grupo[] = [];
  for (const e of ordenados) {
    const rgb: RGB = [e.r / e.n, e.g / e.n, e.b / e.n];
    const perto = grupos.find((c) => Math.hypot(c.rgb[0] - rgb[0], c.rgb[1] - rgb[1], c.rgb[2] - rgb[2]) < 48);
    if (perto) {
      const total = perto.n + e.n;
      perto.rgb = [0, 1, 2].map((k) => (perto.rgb[k] * perto.n + rgb[k] * e.n) / total) as RGB;
      perto.n = total;
    } else grupos.push({ n: e.n, rgb });
  }
  if (grupos.length === 0) return PALETA_PADRAO;

  const total = grupos.reduce((s, c) => s + c.n, 0);
  const notas = grupos
    .map((c) => ({ ...c, hsl: rgbParaHsl(c.rgb) }))
    .map((c) => ({ ...c, nota: (c.n / total) * (0.25 + c.hsl[1]) * pesoDaClaridade(c.hsl[2]) }))
    .sort((a, b) => b.nota - a.nota);
  const principal = notas[0];
  const [ph, ps, pl] = principal.hsl;

  const grupoDestaque = notas.slice(1).find((c) => {
    const dh = Math.abs(c.hsl[0] - ph);
    return Math.min(dh, 1 - dh) > 0.06 && c.hsl[1] > 0.18 && c.hsl[2] > 0.25 && c.hsl[2] < 0.85;
  });

  let dark = hslParaRgb(ph, Math.min(Math.max(ps, 0.25), 0.75), Math.min(pl, 0.26));
  for (let guarda = 0; guarda < 20 && contrasteNoBranco(dark) < 4.5; guarda++) {
    const [h, s, l] = rgbParaHsl(dark);
    dark = hslParaRgb(h, s, Math.max(l - 0.03, 0.05));
  }
  const mid = hslParaRgb(ph, Math.min(Math.max(ps, 0.3), 0.8), pl > 0.4 ? 0.4 : pl + 0.08);
  const tint = hslParaRgb(ph, Math.min(ps, 0.5), 0.95);
  const accent = grupoDestaque ? grupoDestaque.rgb : hslParaRgb((ph + 0.5) % 1, 0.45, 0.55);
  return { dark: hex(dark), mid: hex(mid), tint: hex(tint), accent: hex(accent) };
}

export const paletaDoJson = (bruto: unknown): Paleta | null => {
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  const cor = (k: string) => (typeof o[k] === "string" && /^#[0-9a-f]{3,8}$/i.test(o[k] as string) ? (o[k] as string) : null);
  const d = cor("dark"), m = cor("mid"), t = cor("tint"), a = cor("accent");
  return d && m && t && a ? { dark: d, mid: m, tint: t, accent: a } : null;
};

/** Browser only. Reads the photo through a small canvas; falls back to the brand palette. */
export async function extrairPaleta(url: string): Promise<Paleta> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image load failed"));
      el.src = url;
    });
    const escala = 110 / Math.max(img.naturalWidth, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * escala));
    const h = Math.max(1, Math.round(img.naturalHeight * escala));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return PALETA_PADRAO;
    ctx.drawImage(img, 0, 0, w, h);
    return paletaDosPixels(ctx.getImageData(0, 0, w, h).data);
  } catch {
    return PALETA_PADRAO;
  }
}
