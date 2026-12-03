/* Simple background removal for product photos taken on a plain background (paper, table, sweep):
   flood-fills from the borders over pixels close to the border colour and makes them transparent.
   Pure: works on RGBA bytes (ImageData.data). Not a substitute for a real segmenter, but good for
   a print on a sheet of paper. */

export type RGBA = Uint8ClampedArray | Uint8Array;

/** Median colour of the image border (robust to a few objects touching the edge). */
export function corDaBorda(px: RGBA, w: number, h: number): [number, number, number] {
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  const add = (x: number, y: number) => {
    const o = (y * w + x) * 4;
    r.push(px[o]);
    g.push(px[o + 1]);
    b.push(px[o + 2]);
  };
  const passo = Math.max(1, Math.floor((w + h) / 400));
  for (let x = 0; x < w; x += passo) {
    add(x, 0);
    add(x, h - 1);
  }
  for (let y = 0; y < h; y += passo) {
    add(0, y);
    add(w - 1, y);
  }
  const med = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
  return [med(r), med(g), med(b)];
}

/**
 * Alpha mask (0–255 per pixel): 0 where the background was found.
 * @param tolerancia colour distance (0–255) still counted as background.
 */
export function mascaraFundo(px: RGBA, w: number, h: number, tolerancia = 40): Uint8Array {
  const n = w * h;
  const alfa = new Uint8Array(n).fill(255);
  if (!n) return alfa;
  const [br, bg, bb] = corDaBorda(px, w, h);
  const lim = tolerancia * tolerancia * 3;
  const visto = new Uint8Array(n);
  const fila = new Int32Array(n);
  let ini = 0;
  let fim = 0;
  const pareceFundo = (i: number) => {
    const o = i * 4;
    const dr = px[o] - br, dg = px[o + 1] - bg, db = px[o + 2] - bb;
    return dr * dr + dg * dg + db * db <= lim;
  };
  const semente = (i: number) => {
    if (!visto[i] && pareceFundo(i)) {
      visto[i] = 1;
      fila[fim++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    semente(x);
    semente((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    semente(y * w);
    semente(y * w + w - 1);
  }
  while (ini < fim) {
    const i = fila[ini++];
    alfa[i] = 0;
    const x = i % w;
    if (x > 0) semente(i - 1);
    if (x < w - 1) semente(i + 1);
    if (i >= w) semente(i - w);
    if (i < n - w) semente(i + w);
  }
  // Soften the edge: pixels next to the background become half transparent.
  const borda: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!alfa[i]) continue;
    const x = i % w;
    if ((x > 0 && !alfa[i - 1]) || (x < w - 1 && !alfa[i + 1]) || (i >= w && !alfa[i - w]) || (i < n - w && !alfa[i + w])) borda.push(i);
  }
  for (const i of borda) alfa[i] = 128;
  return alfa;
}

/** Share of pixels removed (to warn when almost everything — or nothing — was taken out). */
export const fracaoRemovida = (alfa: Uint8Array) => (alfa.length ? alfa.reduce((s, a) => s + (a === 0 ? 1 : 0), 0) / alfa.length : 0);

/** Tight box around the visible pixels (alpha > limiar). Null when nothing is visible. */
export function caixaVisivel(alfa: Uint8Array, w: number, h: number, limiar = 10) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (alfa[y * w + x] > limiar) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
