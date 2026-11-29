/* Printability checks on a triangle mesh (STL), done in the browser after the file loads.
   Input: flat array of triangle vertices (9 numbers per triangle, mm, Z up — as in STL). */

/** Bambu Lab P2S build volume (mm). */
export const MESA_P2S = { x: 256, y: 256, z: 256 } as const;

export type AnaliseMalha = {
  triangulos: number;
  degenerados: number;
  min: [number, number, number];
  max: [number, number, number];
  tamanho: [number, number, number];
  volumeCm3: number;
  areaMm2: number;
  /** Edges used by only one triangle: holes in the surface. */
  bordasAbertas: number;
  /** Edges shared by more than two triangles. */
  arestasNaoManifold: number;
  /** Signed volume < 0 on a closed mesh: faces point inwards. */
  normaisInvertidas: boolean;
  /** Area of downward faces lying on the lowest Z (what touches the bed). */
  contatoMesaMm2: number;
  /** Downward faces steeper than 45° that are above the bed (need support). */
  balancoMm2: number;
};

const chaveVertice = (x: number, y: number, z: number) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;

const nivel = (z: number) => Math.round(z * 100);

/** Z levels (0.01 mm) of the flat upward faces of a part: other parts resting there are supported. */
export function niveisDeTopo(v: ArrayLike<number>): Set<number> {
  const s = new Set<number>();
  for (let o = 0; o + 8 < v.length; o += 9) {
    const az = v[o + 2], bz = v[o + 5], cz = v[o + 8];
    if (Math.abs(az - bz) > 0.01 || Math.abs(az - cz) > 0.01) continue;
    const ux = v[o + 3] - v[o], uy = v[o + 4] - v[o + 1], wx = v[o + 6] - v[o], wy = v[o + 7] - v[o + 1];
    if (ux * wy - uy * wx > 0) s.add(nivel(az));
  }
  return s;
}

/**
 * @param opts.zMesa  Z of the print bed (lowest point of the whole object); defaults to this mesh's lowest Z.
 * @param opts.apoios Z levels where other parts offer a flat top to rest on (see niveisDeTopo).
 */
export function analisarMalha(v: ArrayLike<number>, opts: { zMesa?: number; apoios?: Set<number> } = {}): AnaliseMalha {
  const n = Math.floor(v.length / 9);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 9; i++) {
    const e = i % 3;
    if (v[i] < min[e]) min[e] = v[i];
    if (v[i] > max[e]) max[e] = v[i];
  }
  if (!n) {
    min.fill(0);
    max.fill(0);
  }

  const ids = new Map<string, number>();
  const idDe = (x: number, y: number, z: number) => {
    const k = chaveVertice(x, y, z);
    let id = ids.get(k);
    if (id === undefined) ids.set(k, (id = ids.size));
    return id;
  };
  const arestas = new Map<string, number>();
  const somaAresta = (a: number, b: number) => {
    if (a === b) return;
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    arestas.set(k, (arestas.get(k) ?? 0) + 1);
  };

  let volume = 0;
  let area = 0;
  let degenerados = 0;
  let contato = 0;
  let balanco = 0;
  const mesa = opts.zMesa ?? min[2];
  const zMesa = mesa + 0.05;
  const cos45 = Math.SQRT1_2;

  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = v[o], ay = v[o + 1], az = v[o + 2];
    const bx = v[o + 3], by = v[o + 4], bz = v[o + 5];
    const cx = v[o + 6], cy = v[o + 7], cz = v[o + 8];
    // Normal from the winding order (STL normals are often wrong, so recompute)
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const wx = cx - ax, wy = cy - ay, wz = cz - az;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const dobro = Math.hypot(nx, ny, nz);
    const a = dobro / 2;
    if (a < 1e-9) {
      degenerados++;
      continue;
    }
    area += a;
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    const nzUnit = nz / dobro;
    const noChao = az <= zMesa && bz <= zMesa && cz <= zMesa;
    const plana = Math.abs(az - bz) < 0.01 && Math.abs(az - cz) < 0.01;
    const apoiada = plana && nzUnit < -0.9 && !!opts.apoios?.has(nivel(az));
    if (noChao && nzUnit < -0.9) contato += a;
    else if (!apoiada && nzUnit < -cos45 && (az + bz + cz) / 3 > mesa + 0.3) balanco += a;

    const ia = idDe(ax, ay, az), ib = idDe(bx, by, bz), ic = idDe(cx, cy, cz);
    somaAresta(ia, ib);
    somaAresta(ib, ic);
    somaAresta(ic, ia);
  }

  let abertas = 0;
  let naoManifold = 0;
  for (const c of arestas.values()) {
    if (c === 1) abertas++;
    else if (c > 2) naoManifold++;
  }

  return {
    triangulos: n,
    degenerados,
    min,
    max,
    tamanho: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    volumeCm3: Math.abs(volume) / 1000,
    areaMm2: area,
    bordasAbertas: abertas,
    arestasNaoManifold: naoManifold,
    normaisInvertidas: abertas === 0 && volume < 0,
    contatoMesaMm2: contato,
    balancoMm2: balanco,
  };
}

/** Merges the analysis of the parts of one object (e.g. one STL per AMS colour). */
export function juntarAnalises(partes: AnaliseMalha[]): AnaliseMalha {
  const min: [number, number, number] = [0, 1, 2].map((i) => Math.min(...partes.map((p) => p.min[i]))) as [number, number, number];
  const max: [number, number, number] = [0, 1, 2].map((i) => Math.max(...partes.map((p) => p.max[i]))) as [number, number, number];
  const soma = (k: keyof AnaliseMalha) => partes.reduce((s, p) => s + (p[k] as number), 0);
  return {
    triangulos: soma("triangulos"),
    degenerados: soma("degenerados"),
    min,
    max,
    tamanho: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    volumeCm3: soma("volumeCm3"),
    areaMm2: soma("areaMm2"),
    bordasAbertas: soma("bordasAbertas"),
    arestasNaoManifold: soma("arestasNaoManifold"),
    normaisInvertidas: partes.some((p) => p.normaisInvertidas),
    // Only parts that start at the lowest Z touch the bed.
    contatoMesaMm2: partes.filter((p) => p.min[2] <= min[2] + 0.05).reduce((s, p) => s + p.contatoMesaMm2, 0),
    balancoMm2: soma("balancoMm2"),
  };
}

export type Nivel = "ok" | "atencao" | "erro";
export type Checagem = { titulo: string; detalhe: string; nivel: Nivel };

const mm = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

export function checagens(a: AnaliseMalha): Checagem[] {
  const [sx, sy, sz] = a.tamanho;
  const base = Math.max(1, sx * sy);
  const contatoPct = a.contatoMesaMm2 / base;
  const balancoPct = a.balancoMm2 / Math.max(1, a.areaMm2);
  const cabe = sx <= MESA_P2S.x && sy <= MESA_P2S.y && sz <= MESA_P2S.z;
  return [
    a.bordasAbertas === 0
      ? { titulo: "Malha fechada", detalhe: "Sem buracos na superfície.", nivel: "ok" }
      : { titulo: "Malha com buracos", detalhe: `${a.bordasAbertas} bordas abertas. Use "Consertar modelo" no Bambu Studio antes de fatiar.`, nivel: "erro" },
    a.arestasNaoManifold === 0
      ? { titulo: "Geometria limpa", detalhe: "Nenhuma aresta compartilhada por mais de duas faces.", nivel: "ok" }
      : { titulo: "Arestas problemáticas", detalhe: `${a.arestasNaoManifold} arestas não-manifold. O Bambu Studio costuma consertar sozinho; confira o fatiamento.`, nivel: "atencao" },
    a.normaisInvertidas
      ? { titulo: "Faces invertidas", detalhe: "As faces apontam para dentro. Conserte o modelo no Bambu Studio.", nivel: "erro" }
      : { titulo: "Faces na direção certa", detalhe: "Normais apontam para fora.", nivel: "ok" },
    cabe
      ? { titulo: "Cabe na mesa da P2S", detalhe: `${mm(sx)} × ${mm(sy)} × ${mm(sz)} mm (mesa 256 × 256 × 256).`, nivel: "ok" }
      : { titulo: "Não cabe na mesa", detalhe: `${mm(sx)} × ${mm(sy)} × ${mm(sz)} mm passa de 256 mm. Diminua a escala ou divida a peça.`, nivel: "erro" },
    contatoPct >= 0.3
      ? { titulo: "Boa base na mesa", detalhe: `${mm(a.contatoMesaMm2)} mm² encostados na mesa (${Math.round(contatoPct * 100)}% da base).`, nivel: "ok" }
      : a.contatoMesaMm2 > 0
        ? { titulo: "Pouco apoio na mesa", detalhe: `Só ${mm(a.contatoMesaMm2)} mm² encostam na mesa. Use brim ou deite a peça na face maior.`, nivel: "atencao" }
        : { titulo: "Sem face plana embaixo", detalhe: "Nada encosta reto na mesa. Gire a peça para uma face plana ou use suportes.", nivel: "erro" },
    balancoPct < 0.02
      ? { titulo: "Sem balanços", detalhe: "Nenhuma parte pendurada acima de 45°: dispensa suporte.", nivel: "ok" }
      : { titulo: "Tem partes no ar", detalhe: `${Math.round(balancoPct * 100)}% da superfície fica pendurada acima de 45°. Ative suporte (árvore) ou mude a orientação.`, nivel: "atencao" },
  ];
}
