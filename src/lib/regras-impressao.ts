/* Regras de impressão FDM medidas na malha (STL, mm, Z para cima), ajustadas para a P2S com
   bico 0,4 e PLA.

   Adaptado do text-to-cad (https://github.com/earthtojake/text-to-cad), licença MIT,
   © 2026 Thompson Labs LLC: skills/cad/references/manufacturing-printing.md (números dos guias
   de projeto da Protolabs Network/Hubs, Protolabs e Xometry). Veja docs/creditos.md. */

import { niveisDeTopo } from "./analise-malha";

export const REGRAS = {
  /** Bico da P2S. */
  bicoMm: 0.4,
  /** Parede em pé: duas linhas do bico. */
  paredeMinMm: 0.8,
  /** Abaixo de uma linha do bico a parede pode nem sair. */
  paredeCriticaMm: 0.4,
  /** Piso ou topo deitado: pelo menos 2 camadas de 0,2 mm. */
  camadaMm: 0.2,
  camadasMinPiso: 2,
  /** Teto plano atravessa no máximo 5 mm sem suporte (ponte). */
  ponteMaxMm: 5,
  /** Aresta com menos de 45° de material imprime arredondada (quina "faca"). */
  anguloFacaGraus: 45,
  /** Folga comum para encaixe entre peças impressas separadas. */
  folgaEncaixeMm: 0.3,
  /** Estimativa de suporte: densidade média do suporte em árvore e do PLA. */
  densidadeSuporte: 0.15,
  densidadePla: 1.24,
  /** Até onde procurar a outra face ao medir paredes. */
  alcanceMm: 2.5,
  amostras: 1500,
} as const;

type Vec = [number, number, number];

export type Paredes = {
  amostras: number;
  /** Paredes em pé (medidas na horizontal). */
  emPe: { medidas: number; minMm: number | null; finas: number; criticas: number; ponto: Vec | null };
  /** Pisos e topos (medidos na vertical): número de camadas. */
  deitadas: { medidas: number; minMm: number | null; finas: number; ponto: Vec | null };
};
export type Pontes = { quantidade: number; maiorVaoMm: number; longas: number; areaCurtasMm2: number };
export type Facas = { arestas: number; comprimentoMm: number; ponto: Vec | null };
export type RegrasMalha = { paredes: Paredes; pontes: Pontes; facas: Facas; suporteCm3: number };

const chave = (x: number, y: number, z: number) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
const nivel = (z: number) => Math.round(z * 100);

/** Deterministic PRNG (mulberry32): the same file always gives the same result. */
function aleatorio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Malha = {
  n: number;
  v: ArrayLike<number>;
  /** Unit normals (outward), 3 per triangle. */
  nrm: Float64Array;
  area: Float64Array;
  min: Vec;
  max: Vec;
};

function prepararMalha(v: ArrayLike<number>): Malha {
  const n = Math.floor(v.length / 9);
  const nrm = new Float64Array(n * 3);
  const area = new Float64Array(n);
  const min: Vec = [Infinity, Infinity, Infinity];
  const max: Vec = [-Infinity, -Infinity, -Infinity];
  let volume = 0;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    for (let k = 0; k < 9; k++) {
      const e = k % 3;
      if (v[o + k] < min[e]) min[e] = v[o + k];
      if (v[o + k] > max[e]) max[e] = v[o + k];
    }
    const ux = v[o + 3] - v[o], uy = v[o + 4] - v[o + 1], uz = v[o + 5] - v[o + 2];
    const wx = v[o + 6] - v[o], wy = v[o + 7] - v[o + 1], wz = v[o + 8] - v[o + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const d = Math.hypot(nx, ny, nz);
    area[t] = d / 2;
    if (d > 1e-12) {
      nrm[t * 3] = nx / d;
      nrm[t * 3 + 1] = ny / d;
      nrm[t * 3 + 2] = nz / d;
    }
    volume += (v[o] * (v[o + 4] * v[o + 8] - v[o + 5] * v[o + 7]) - v[o + 1] * (v[o + 3] * v[o + 8] - v[o + 5] * v[o + 6]) + v[o + 2] * (v[o + 3] * v[o + 7] - v[o + 4] * v[o + 6])) / 6;
  }
  // Faces pointing inwards: flip so the normals point out of the material.
  if (volume < 0) for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i];
  return { n, v, nrm, area, min, max };
}

/** Uniform grid of triangles, to find the faces near a short ray quickly. */
function criarGrade(m: Malha) {
  const tam = Math.max(m.max[0] - m.min[0], m.max[1] - m.min[1], m.max[2] - m.min[2], 1);
  const h = Math.max(0.5, tam / 128);
  const dim = [0, 1, 2].map((e) => Math.max(1, Math.ceil((m.max[e] - m.min[e]) / h) + 1));
  const celulas = new Map<number, number[]>();
  const idx = (i: number, j: number, k: number) => (i * dim[1] + j) * dim[2] + k;
  const cel = (x: number, e: number) => Math.min(dim[e] - 1, Math.max(0, Math.floor((x - m.min[e]) / h)));
  const { v } = m;
  for (let t = 0; t < m.n; t++) {
    const o = t * 9;
    const lo = [0, 1, 2].map((e) => cel(Math.min(v[o + e], v[o + 3 + e], v[o + 6 + e]), e));
    const hi = [0, 1, 2].map((e) => cel(Math.max(v[o + e], v[o + 3 + e], v[o + 6 + e]), e));
    for (let i = lo[0]; i <= hi[0]; i++)
      for (let j = lo[1]; j <= hi[1]; j++)
        for (let k = lo[2]; k <= hi[2]; k++) {
          const c = idx(i, j, k);
          const l = celulas.get(c);
          if (l) l.push(t);
          else celulas.set(c, [t]);
        }
  }
  /** Calls `f` once for each triangle whose cell touches the box. */
  const perto = (a: Vec, b: Vec, marca: Int32Array, selo: number, f: (t: number) => void) => {
    const lo = [0, 1, 2].map((e) => cel(Math.min(a[e], b[e]), e));
    const hi = [0, 1, 2].map((e) => cel(Math.max(a[e], b[e]), e));
    for (let i = lo[0]; i <= hi[0]; i++)
      for (let j = lo[1]; j <= hi[1]; j++)
        for (let k = lo[2]; k <= hi[2]; k++) {
          const l = celulas.get(idx(i, j, k));
          if (!l) continue;
          for (const t of l) {
            if (marca[t] === selo) continue;
            marca[t] = selo;
            f(t);
          }
        }
  };
  return { perto };
}

/** Ray–triangle distance (Möller–Trumbore), or -1. */
function raio(v: ArrayLike<number>, t: number, o: Vec, d: Vec) {
  const i = t * 9;
  const e1x = v[i + 3] - v[i], e1y = v[i + 4] - v[i + 1], e1z = v[i + 5] - v[i + 2];
  const e2x = v[i + 6] - v[i], e2y = v[i + 7] - v[i + 1], e2z = v[i + 8] - v[i + 2];
  const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return -1;
  const inv = 1 / det;
  const sx = o[0] - v[i], sy = o[1] - v[i + 1], sz = o[2] - v[i + 2];
  const u = (sx * px + sy * py + sz * pz) * inv;
  if (u < -1e-9 || u > 1 + 1e-9) return -1;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
  const w = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
  if (w < -1e-9 || u + w > 1 + 1e-9) return -1;
  return (e2x * qx + e2y * qy + e2z * qz) * inv;
}

/**
 * Wall thickness by sampling: random points on the surface (weighted by area), a ray straight
 * into the material, and the distance to where it comes out. Standing walls are judged against
 * two nozzle lines, floors and tops against two layers.
 */
export function medirParedes(v: ArrayLike<number>, amostras: number = REGRAS.amostras, semente = 1): Paredes {
  const m = prepararMalha(v);
  const vazio: Paredes = { amostras: 0, emPe: { medidas: 0, minMm: null, finas: 0, criticas: 0, ponto: null }, deitadas: { medidas: 0, minMm: null, finas: 0, ponto: null } };
  if (!m.n) return vazio;
  const acum = new Float64Array(m.n);
  let soma = 0;
  for (let t = 0; t < m.n; t++) acum[t] = soma += m.area[t];
  if (soma <= 0) return vazio;
  const grade = criarGrade(m);
  const marca = new Int32Array(m.n);
  const rnd = aleatorio(semente);
  const r = { ...vazio, amostras, emPe: { ...vazio.emPe }, deitadas: { ...vazio.deitadas } };
  const minPiso = REGRAS.camadaMm * REGRAS.camadasMinPiso - 1e-6;

  for (let s = 0; s < amostras; s++) {
    // triangle by area (binary search), then a uniform point inside it
    const alvo = rnd() * soma;
    let a = 0, b = m.n - 1;
    while (a < b) {
      const c = (a + b) >> 1;
      if (acum[c] < alvo) a = c + 1;
      else b = c;
    }
    const t = a;
    let p1 = rnd(), p2 = rnd();
    if (p1 + p2 > 1) [p1, p2] = [1 - p1, 1 - p2];
    const i = t * 9;
    const pt: Vec = [0, 1, 2].map((e) => v[i + e] + p1 * (v[i + 3 + e] - v[i + e]) + p2 * (v[i + 6 + e] - v[i + e])) as Vec;
    const n: Vec = [m.nrm[t * 3], m.nrm[t * 3 + 1], m.nrm[t * 3 + 2]];
    if (!n[0] && !n[1] && !n[2]) continue;
    const d: Vec = [-n[0], -n[1], -n[2]];
    const o: Vec = [pt[0] + d[0] * 1e-4, pt[1] + d[1] * 1e-4, pt[2] + d[2] * 1e-4];
    const fim: Vec = [o[0] + d[0] * REGRAS.alcanceMm, o[1] + d[1] * REGRAS.alcanceMm, o[2] + d[2] * REGRAS.alcanceMm];
    let melhor = Infinity;
    grade.perto(o, fim, marca, s + 1, (u) => {
      if (u === t) return;
      // the ray leaves the material through the back of an outward face
      if (m.nrm[u * 3] * d[0] + m.nrm[u * 3 + 1] * d[1] + m.nrm[u * 3 + 2] * d[2] <= 0) return;
      const dist = raio(v, u, o, d);
      if (dist > 1e-6 && dist < melhor) melhor = dist;
    });
    const deitada = Math.abs(n[2]) > 0.7;
    const grupo = deitada ? r.deitadas : r.emPe;
    grupo.medidas++;
    if (melhor > REGRAS.alcanceMm) continue;
    if (grupo.minMm === null || melhor < grupo.minMm) {
      grupo.minMm = melhor;
      grupo.ponto = pt;
    }
    if (deitada) {
      if (melhor < minPiso) r.deitadas.finas++;
    } else {
      if (melhor < REGRAS.paredeMinMm - 1e-6) r.emPe.finas++;
      if (melhor < REGRAS.paredeCriticaMm - 1e-6) r.emPe.criticas++;
    }
  }
  return r;
}

/**
 * Bridges, knife edges and support volume.
 * @param opts.zMesa  bed Z (lowest point of the whole object)
 * @param opts.apoios Z levels where other parts offer a flat top (see niveisDeTopo)
 */
export function analisarRegras(v: ArrayLike<number>, opts: { zMesa?: number; apoios?: Set<number>; amostras?: number } = {}): RegrasMalha {
  const m = prepararMalha(v);
  const zMesa = opts.zMesa ?? m.min[2];
  const ids = new Map<string, number>();
  const id = (o: number) => {
    const k = chave(v[o], v[o + 1], v[o + 2]);
    let x = ids.get(k);
    if (x === undefined) ids.set(k, (x = ids.size));
    return x;
  };
  const vid = new Int32Array(m.n * 3);
  for (let t = 0; t < m.n; t++) for (let c = 0; c < 3; c++) vid[t * 3 + c] = id(t * 9 + c * 3);
  const arestas = new Map<string, number[]>();
  for (let t = 0; t < m.n; t++)
    for (let c = 0; c < 3; c++) {
      const a = vid[t * 3 + c], b = vid[t * 3 + ((c + 1) % 3)];
      if (a === b) continue;
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      const l = arestas.get(k);
      if (l) l.push(t);
      else arestas.set(k, [t]);
    }

  const cz = (t: number) => (v[t * 9 + 2] + v[t * 9 + 5] + v[t * 9 + 8]) / 3;
  const plana = (t: number) => Math.abs(v[t * 9 + 2] - v[t * 9 + 5]) < 0.01 && Math.abs(v[t * 9 + 2] - v[t * 9 + 8]) < 0.01;
  const apoiada = (t: number) => plana(t) && m.nrm[t * 3 + 2] < -0.9 && !!opts.apoios?.has(nivel(v[t * 9 + 2]));
  const noAr = (t: number) => cz(t) > zMesa + 0.3 && !apoiada(t);

  // ── bridges: flat ceilings, grouped by shared edges; span = shorter side of the group ──
  const teto = new Uint8Array(m.n);
  for (let t = 0; t < m.n; t++) if (m.area[t] > 1e-9 && m.nrm[t * 3 + 2] < -0.95 && noAr(t)) teto[t] = 1;
  const pai = new Int32Array(m.n).map((_, i) => i);
  const raiz = (x: number): number => (pai[x] === x ? x : (pai[x] = raiz(pai[x])));
  for (const l of arestas.values()) if (l.length === 2 && teto[l[0]] && teto[l[1]]) pai[raiz(l[0])] = raiz(l[1]);
  const grupos = new Map<number, { lo: [number, number]; hi: [number, number]; area: number }>();
  for (let t = 0; t < m.n; t++) {
    if (!teto[t]) continue;
    const g = raiz(t);
    let G = grupos.get(g);
    if (!G) grupos.set(g, (G = { lo: [Infinity, Infinity], hi: [-Infinity, -Infinity], area: 0 }));
    for (let c = 0; c < 3; c++)
      for (let e = 0; e < 2; e++) {
        const x = v[t * 9 + c * 3 + e];
        if (x < G.lo[e]) G.lo[e] = x;
        if (x > G.hi[e]) G.hi[e] = x;
      }
    G.area += m.area[t];
  }
  const pontes: Pontes = { quantidade: grupos.size, maiorVaoMm: 0, longas: 0, areaCurtasMm2: 0 };
  const curto = new Set<number>();
  for (const [g, G] of grupos) {
    const vao = Math.min(G.hi[0] - G.lo[0], G.hi[1] - G.lo[1]);
    if (vao > pontes.maiorVaoMm) pontes.maiorVaoMm = vao;
    if (vao > REGRAS.ponteMaxMm) pontes.longas++;
    else {
      pontes.areaCurtasMm2 += G.area;
      curto.add(g);
    }
  }

  // ── knife edges: convex edges with less than 45° of material ──
  const cosFaca = -Math.cos((REGRAS.anguloFacaGraus * Math.PI) / 180);
  const facas: Facas = { arestas: 0, comprimentoMm: 0, ponto: null };
  for (const [k, l] of arestas) {
    if (l.length !== 2) continue;
    const [t1, t2] = l;
    const cos = m.nrm[t1 * 3] * m.nrm[t2 * 3] + m.nrm[t1 * 3 + 1] * m.nrm[t2 * 3 + 1] + m.nrm[t1 * 3 + 2] * m.nrm[t2 * 3 + 2];
    if (cos >= cosFaca) continue;
    const [a, b] = k.split("_").map(Number);
    // third vertex of t2 behind the plane of t1 = convex edge
    let c = 0;
    while (c < 3 && (vid[t2 * 3 + c] === a || vid[t2 * 3 + c] === b)) c++;
    if (c === 3) continue;
    const o1 = t1 * 9, o2 = t2 * 9 + c * 3;
    const lado = m.nrm[t1 * 3] * (v[o2] - v[o1]) + m.nrm[t1 * 3 + 1] * (v[o2 + 1] - v[o1 + 1]) + m.nrm[t1 * 3 + 2] * (v[o2 + 2] - v[o1 + 2]);
    if (lado >= -1e-6) continue;
    // edge length from t1's vertices with ids a and b
    let pa: Vec | null = null, pb: Vec | null = null;
    for (let q = 0; q < 3; q++) {
      const p: Vec = [v[o1 + q * 3], v[o1 + q * 3 + 1], v[o1 + q * 3 + 2]];
      if (vid[t1 * 3 + q] === a) pa = p;
      else if (vid[t1 * 3 + q] === b) pb = p;
    }
    if (!pa || !pb) continue;
    facas.arestas++;
    facas.comprimentoMm += Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
    facas.ponto ??= pa;
  }

  // ── support: column from each overhang down to the bed (upper bound, as in text-to-cad) ──
  const cos45 = Math.SQRT1_2;
  let suporte = 0;
  for (let t = 0; t < m.n; t++) {
    const nz = m.nrm[t * 3 + 2];
    if (nz >= -cos45 || !noAr(t) || (teto[t] && curto.has(raiz(t)))) continue;
    suporte += m.area[t] * -nz * (cz(t) - zMesa);
  }

  return { paredes: medirParedes(v, opts.amostras), pontes, facas, suporteCm3: suporte / 1000 };
}

/** Joins the rules of the parts of one object (one STL per colour). */
export function juntarRegras(partes: RegrasMalha[]): RegrasMalha {
  const menor = (xs: (number | null)[]) => {
    const ok = xs.filter((x): x is number => x !== null);
    return ok.length ? Math.min(...ok) : null;
  };
  const pontoDoMenor = (xs: { minMm: number | null; ponto: Vec | null }[]) => xs.filter((x) => x.minMm !== null).sort((a, b) => a.minMm! - b.minMm!)[0]?.ponto ?? null;
  const emPe = partes.map((p) => p.paredes.emPe);
  const deit = partes.map((p) => p.paredes.deitadas);
  const soma = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
  return {
    paredes: {
      amostras: soma(partes.map((p) => p.paredes.amostras)),
      emPe: { medidas: soma(emPe.map((x) => x.medidas)), minMm: menor(emPe.map((x) => x.minMm)), finas: soma(emPe.map((x) => x.finas)), criticas: soma(emPe.map((x) => x.criticas)), ponto: pontoDoMenor(emPe) },
      deitadas: { medidas: soma(deit.map((x) => x.medidas)), minMm: menor(deit.map((x) => x.minMm)), finas: soma(deit.map((x) => x.finas)), ponto: pontoDoMenor(deit) },
    },
    pontes: {
      quantidade: soma(partes.map((p) => p.pontes.quantidade)),
      maiorVaoMm: Math.max(0, ...partes.map((p) => p.pontes.maiorVaoMm)),
      longas: soma(partes.map((p) => p.pontes.longas)),
      areaCurtasMm2: soma(partes.map((p) => p.pontes.areaCurtasMm2)),
    },
    facas: { arestas: soma(partes.map((p) => p.facas.arestas)), comprimentoMm: soma(partes.map((p) => p.facas.comprimentoMm)), ponto: partes.find((p) => p.facas.ponto)?.facas.ponto ?? null },
    suporteCm3: soma(partes.map((p) => p.suporteCm3)),
  };
}

/** Grams of filament the supports would take (rough, upper bound). */
export const gramasSuporte = (cm3: number) => cm3 * REGRAS.densidadeSuporte * REGRAS.densidadePla;

// ── best position on the plate (text-to-cad's `--candidates`) ──

/** Rotation applied by the editor: first Y, then X (then Z, which does not change what touches the bed). */
export type Rotacao = { x: number; y: number };

export const POSICOES: { rot: Rotacao; nome: string }[] = [
  { rot: { x: 0, y: 0 }, nome: "Como está (base original na mesa)" },
  { rot: { x: 180, y: 0 }, nome: "De cabeça para baixo (topo na mesa)" },
  { rot: { x: 90, y: 0 }, nome: "Em pé, frente na mesa" },
  { rot: { x: 270, y: 0 }, nome: "Em pé, costas na mesa" },
  { rot: { x: 0, y: 90 }, nome: "Deitada no lado direito" },
  { rot: { x: 0, y: 270 }, nome: "Deitada no lado esquerdo" },
];

const COS = { 0: 1, 90: 0, 180: -1, 270: 0 } as Record<number, number>;
const SIN = { 0: 0, 90: 1, 180: 0, 270: -1 } as Record<number, number>;

/** Same rotation as the editor's matrix (Rx · Ry), in exact 90° steps. */
export function girar(v: ArrayLike<number>, r: Rotacao): Float32Array {
  const cy = COS[r.y], sy = SIN[r.y], cx = COS[r.x], sx = SIN[r.x];
  const out = new Float32Array(v.length);
  for (let i = 0; i + 2 < v.length; i += 3) {
    const x = v[i], y = v[i + 1], z = v[i + 2];
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    out[i] = x1;
    out[i + 1] = y * cx - z1 * sx;
    out[i + 2] = y * sx + z1 * cx;
  }
  return out;
}

export type Posicao = { rot: Rotacao; nome: string; alturaMm: number; contatoMm2: number; balancoMm2: number; suporteCm3: number; suporteG: number };

/** Bed contact, overhang area and support column volume of an object (all its parts) as it stands. */
function medirPosicao(partes: ArrayLike<number>[]) {
  let zMesa = Infinity, zMax = -Infinity;
  for (const v of partes)
    for (let i = 2; i < v.length; i += 3) {
      if (v[i] < zMesa) zMesa = v[i];
      if (v[i] > zMax) zMax = v[i];
    }
  const topos = partes.map((v) => niveisDeTopo(v));
  let contato = 0, balanco = 0, suporte = 0;
  partes.forEach((v, p) => {
    const apoios = new Set<number>();
    topos.forEach((s, j) => j !== p && s.forEach((z) => apoios.add(z)));
    for (let o = 0; o + 8 < v.length; o += 9) {
      const ux = v[o + 3] - v[o], uy = v[o + 4] - v[o + 1], uz = v[o + 5] - v[o + 2];
      const wx = v[o + 6] - v[o], wy = v[o + 7] - v[o + 1], wz = v[o + 8] - v[o + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const d = Math.hypot(nx, ny, nz);
      if (d < 1e-12) continue;
      const a = d / 2, k = nz / d;
      const z = (v[o + 2] + v[o + 5] + v[o + 8]) / 3;
      const plana = Math.abs(v[o + 2] - v[o + 5]) < 0.01 && Math.abs(v[o + 2] - v[o + 8]) < 0.01;
      if (k < -0.9 && z <= zMesa + 0.05) contato += a;
      else if (k < -Math.SQRT1_2 && z > zMesa + 0.3 && !(plana && k < -0.9 && apoios.has(nivel(v[o + 2])))) {
        balanco += a;
        suporte += a * -k * (z - zMesa);
      }
    }
  });
  return { alturaMm: zMax - zMesa, contatoMm2: contato, balancoMm2: balanco, suporteCm3: suporte / 1000 };
}

/**
 * Ranks the six ways an object can lie on the plate: least support first, then the most area on
 * the bed, then the lowest height (faster, steadier). The first is the suggestion.
 */
export function melhoresPosicoes(partes: ArrayLike<number>[]): Posicao[] {
  const lista = POSICOES.map(({ rot, nome }) => {
    const r = medirPosicao(partes.map((v) => girar(v, rot)));
    return { rot, nome, ...r, suporteG: gramasSuporte(r.suporteCm3) };
  });
  const atual = lista[0];
  return lista.sort((a, b) => {
    const s = Math.round(a.suporteG * 2) - Math.round(b.suporteG * 2); // 0.5 g steps
    if (s) return s;
    const c = b.contatoMm2 - a.contatoMm2;
    if (Math.abs(c) > 0.05 * Math.max(a.contatoMm2, b.contatoMm2, 1)) return c;
    if (Math.abs(a.alturaMm - b.alturaMm) > 0.5) return a.alturaMm - b.alturaMm;
    return a === atual ? -1 : b === atual ? 1 : 0;
  });
}

// ── checks shown on the product page ──

/**
 * Thin walls worth a warning: at least 3% of the standing samples under 0.8 mm, or 1% under
 * 0.4 mm. A few isolated points are the tips of letters and sharp corners, which just print rounded.
 */
export function paredesFinas(r: RegrasMalha) {
  const { finas, criticas, medidas } = r.paredes.emPe;
  return finas / Math.max(1, medidas) >= 0.03 || (criticas >= 3 && criticas / Math.max(1, medidas) >= 0.01);
}

type Checagem = { titulo: string; detalhe: string; nivel: "ok" | "atencao" | "erro" };
const mm = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");
const pct = (a: number, b: number) => Math.round((a / Math.max(1, b)) * 100);

/** Rules from text-to-cad, as checks for the analysis card. */
export function checagensRegras(r: RegrasMalha): Checagem[] {
  const { emPe, deitadas } = r.paredes;
  const lista: Checagem[] = [];
  lista.push(
    emPe.finas === 0
      ? { titulo: "Paredes de 0,8 mm ou mais", detalhe: "Todas as paredes medidas têm pelo menos duas linhas do bico 0,4.", nivel: "ok" }
      : !paredesFinas(r)
        ? { titulo: "Pontos finos isolados", detalhe: `${emPe.finas} de ${emPe.medidas} pontos medidos têm menos de 0,8 mm (o mais fino: ${mm(emPe.minMm ?? 0)} mm). Normal em pontas de letras e cantos agudos: saem um pouco arredondados.`, nivel: "ok" }
        : {
            titulo: "Paredes finas",
            detalhe: `${pct(emPe.finas, emPe.medidas)}% das paredes medidas têm menos de 0,8 mm (duas linhas do bico 0,4); a mais fina tem ${mm(emPe.minMm ?? 0)} mm${emPe.criticas ? `, e ${emPe.criticas} pontos ficam abaixo de 0,4 mm e podem nem sair` : ""}. Engrosse o traço ou deixe o gerador de paredes Arachne ligado no Bambu Studio.`,
            nivel: "atencao",
          }
  );
  if (deitadas.finas > 0)
    lista.push({
      titulo: "Piso ou topo fino",
      detalhe: `Há camadas deitadas com ${mm(deitadas.minMm ?? 0)} mm: menos de 2 camadas de 0,2 mm. Com uma camada só ela pode nem ser impressa; engrosse para 0,4 mm ou use camada 0,12 mm.`,
      nivel: "atencao",
    });
  if (r.pontes.longas > 0)
    lista.push({ titulo: "Teto sem apoio", detalhe: `Um teto plano atravessa ${mm(r.pontes.maiorVaoMm)} mm no ar (sem suporte, o máximo é 5 mm). Ative suporte, gire a peça ou chanfre a 45°.`, nivel: "atencao" });
  else if (r.pontes.quantidade > 0)
    lista.push({ titulo: "Pontes curtas", detalhe: `${r.pontes.quantidade} ${r.pontes.quantidade > 1 ? "tetos atravessam" : "teto atravessa"} até ${mm(r.pontes.maiorVaoMm)} mm: imprime em ponte, sem suporte.`, nivel: "ok" });
  if (r.facas.comprimentoMm > 1)
    lista.push({ titulo: "Quinas muito finas", detalhe: `${mm(r.facas.comprimentoMm)} mm de aresta com menos de 45° de material: a ponta sai arredondada. Se precisar dela afiada, chanfre ou abra o ângulo no arquivo.`, nivel: "atencao" });
  return lista;
}
