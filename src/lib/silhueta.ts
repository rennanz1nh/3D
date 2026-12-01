/* Image → 2D silhouette for OpenSCAD (logos, drawings, shapes for keychains and signs).
   The picture is reduced to at most `maxPx` pixels across, split into ink and background with
   Otsu's threshold, and stored as horizontal runs of ink. OpenSCAD draws one thin square per run
   (`module desenho()`); at ~0.25 mm per pixel the steps are finer than the 0.4 mm nozzle.
   Pure functions: the browser gives the pixels (canvas ImageData). */

export type Pixels = { width: number; height: number; data: ArrayLike<number> };

export type Silhueta = {
  /** [row, firstCol, lastCol + 1], row 0 = bottom of the drawing. */
  runs: [number, number, number][];
  larguraPx: number;
  alturaPx: number;
  /** mm per pixel. */
  mmPorPx: number;
  larguraMm: number;
  alturaMm: number;
  /** Share of the drawing's box that is ink (0–1). */
  cobertura: number;
};

/** Start and end of the generated block in the .scad (kept out of what is sent to the AI). */
export const MARCA_DESENHO = "// ==== DESENHO DA IMAGEM (gerado pelo site, não edite) ====";

/** Luminance 0–255 per pixel; transparent pixels count as white. */
export function tonsDeCinza(p: Pixels) {
  const n = p.width * p.height;
  const g = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = p.data[i * 4 + 3] / 255;
    const l = 0.299 * p.data[i * 4] + 0.587 * p.data[i * 4 + 1] + 0.114 * p.data[i * 4 + 2];
    g[i] = Math.round(l * a + 255 * (1 - a));
  }
  return g;
}

/** Otsu's threshold: the grey level that best separates two groups. */
export function limiarOtsu(g: ArrayLike<number>) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < g.length; i++) hist[g[i]]++;
  const total = g.length;
  let soma = 0;
  for (let i = 0; i < 256; i++) soma += i * hist[i];
  let somaB = 0, pesoB = 0, melhor = 0, limiar = 128;
  for (let t = 0; t < 256; t++) {
    pesoB += hist[t];
    if (!pesoB) continue;
    const pesoF = total - pesoB;
    if (!pesoF) break;
    somaB += t * hist[t];
    const mB = somaB / pesoB, mF = (soma - somaB) / pesoF;
    const v = pesoB * pesoF * (mB - mF) * (mB - mF);
    if (v > melhor) {
      melhor = v;
      limiar = t;
    }
  }
  return limiar;
}

/**
 * @param opts.larguraMm width of the result in mm (height follows the picture)
 * @param opts.inverter  swap ink and background (default: the background is the colour of the border)
 */
export function tracarSilhueta(p: Pixels, opts: { larguraMm?: number; inverter?: boolean } = {}): Silhueta | null {
  const g = tonsDeCinza(p);
  const lim = limiarOtsu(g);
  const { width: w, height: h } = p;
  // Background = the side of the threshold most of the border falls on.
  let bordaClara = 0, borda = 0;
  const contar = (i: number) => {
    borda++;
    if (g[i] > lim) bordaClara++;
  };
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) contar(y * w + x);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) contar(y * w + x);
  let tintaEscura = bordaClara >= borda / 2;
  if (opts.inverter) tintaEscura = !tintaEscura;
  const tinta = (i: number) => (tintaEscura ? g[i] <= lim : g[i] > lim);

  // Crop to the ink.
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (tinta(y * w + x)) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
  const runs: [number, number, number][] = [];
  let tintaTotal = 0;
  for (let y = y0; y <= y1; y++) {
    const linha = y1 - y; // row 0 = bottom (OpenSCAD Y goes up)
    let x = x0;
    while (x <= x1) {
      while (x <= x1 && !tinta(y * w + x)) x++;
      if (x > x1) break;
      const ini = x;
      while (x <= x1 && tinta(y * w + x)) x++;
      // Specks of a single pixel are noise from the photo.
      if (x - ini >= 2 || (y > y0 && tinta((y - 1) * w + ini)) || (y < y1 && tinta((y + 1) * w + ini))) {
        runs.push([linha, ini - x0, x - x0]);
        tintaTotal += x - ini;
      }
    }
  }
  if (!runs.length) return null;
  const larguraMm = opts.larguraMm ?? 50;
  const mmPorPx = larguraMm / lw;
  return { runs, larguraPx: lw, alturaPx: lh, mmPorPx, larguraMm, alturaMm: lh * mmPorPx, cobertura: tintaTotal / (lw * lh) };
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** OpenSCAD block with `module desenho()`: the silhouette in 2D, centred on the origin. */
export function moduloDesenho(s: Silhueta) {
  const dados = s.runs.map((r) => `[${r[0]},${r[1]},${r[2]}]`).join(",");
  return `${MARCA_DESENHO}
// Silhueta da imagem enviada: ${r3(s.larguraMm)} × ${r3(s.alturaMm)} mm, 2D, centrada na origem.
DESENHO_PX = ${r3(s.mmPorPx)};
DESENHO_L = ${s.larguraPx};
DESENHO_A = ${s.alturaPx};
DESENHO_LINHAS = [${dados}];
module desenho() {
  translate([-DESENHO_L * DESENHO_PX / 2, -DESENHO_A * DESENHO_PX / 2])
    for (r = DESENHO_LINHAS) translate([r[1] * DESENHO_PX, r[0] * DESENHO_PX]) square([(r[2] - r[1]) * DESENHO_PX, DESENHO_PX * 1.02]);
}
`;
}

/** The code without the generated block (what the AI sees and edits). */
export function semDesenho(scad: string) {
  const i = scad.indexOf(MARCA_DESENHO);
  return i < 0 ? scad : scad.slice(0, i).trimEnd();
}

/** Adds the block when the code calls desenho() (replacing an old one). */
export function comDesenho(scad: string, s: Silhueta | null) {
  const base = semDesenho(scad);
  if (!s || !/\bdesenho\s*\(/.test(base) || /module\s+desenho\s*\(/.test(base)) return base;
  return `${base}\n\n${moduloDesenho(s)}`;
}
