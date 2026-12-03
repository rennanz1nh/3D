/* Measures a downloaded model in the browser: bounding box of an STL or 3MF, plus what a Bambu
   Studio 3MF says about the print (plates, filament types/colours, and time/grams when sliced).
   Pure: takes the file bytes. */

import { strFromU8, unzipSync } from "fflate";

export type Caixa = { min: [number, number, number]; max: [number, number, number] };
export type Medicao = {
  /** Size (mm) of everything in the file: X, Y, Z. */
  tamanho: [number, number, number];
  /** Size (mm) of the biggest single object (3MF with several items on several plates). */
  maiorObjeto: [number, number, number];
  objetos: number;
  triangulos: number;
  placas: number | null;
  tempoMin: number | null;
  filamentoG: number | null;
  materiais: string[];
  cores: string[];
};

const vazia = (): Caixa => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
const valida = (c: Caixa) => c.min.every(Number.isFinite) && c.max.every(Number.isFinite);
const tamanhoDe = (c: Caixa): [number, number, number] => (valida(c) ? ([0, 1, 2].map((i) => Math.round((c.max[i] - c.min[i]) * 100) / 100) as [number, number, number]) : [0, 0, 0]);

function incluir(c: Caixa, x: number, y: number, z: number) {
  if (x < c.min[0]) c.min[0] = x;
  if (y < c.min[1]) c.min[1] = y;
  if (z < c.min[2]) c.min[2] = z;
  if (x > c.max[0]) c.max[0] = x;
  if (y > c.max[1]) c.max[1] = y;
  if (z > c.max[2]) c.max[2] = z;
}

function unir(a: Caixa, b: Caixa) {
  if (!valida(b)) return;
  incluir(a, b.min[0], b.min[1], b.min[2]);
  incluir(a, b.max[0], b.max[1], b.max[2]);
}

const volume = (t: [number, number, number]) => t[0] * t[1] * t[2];

/** Binary or ASCII STL. */
export function medirSTL(bytes: Uint8Array): Medicao {
  const c = vazia();
  let tri = 0;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = bytes.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  const binario = bytes.byteLength >= 84 && 84 + n * 50 === bytes.byteLength;
  if (binario) {
    for (let i = 0; i < n; i++) {
      const o = 84 + i * 50 + 12;
      for (let v = 0; v < 3; v++) incluir(c, dv.getFloat32(o + v * 12, true), dv.getFloat32(o + v * 12 + 4, true), dv.getFloat32(o + v * 12 + 8, true));
    }
    tri = n;
  } else {
    const txt = strFromU8(bytes);
    for (const m of txt.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) incluir(c, Number(m[1]), Number(m[2]), Number(m[3]));
    tri = (txt.match(/endfacet/g) ?? []).length;
  }
  const t = tamanhoDe(c);
  return { tamanho: t, maiorObjeto: t, objetos: 1, triangulos: tri, placas: null, tempoMin: null, filamentoG: null, materiais: [], cores: [] };
}

type Matriz = number[]; // 12 numbers, 3MF row-vector order (m00 m01 m02 m10 … m30 m31 m32)
const IDENTIDADE: Matriz = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const lerMatriz = (s: string | undefined): Matriz => {
  const v = (s ?? "").trim().split(/\s+/).map(Number);
  return v.length === 12 && v.every(Number.isFinite) ? v : IDENTIDADE;
};
const aplicar = (m: Matriz, x: number, y: number, z: number): [number, number, number] => [
  x * m[0] + y * m[3] + z * m[6] + m[9],
  x * m[1] + y * m[4] + z * m[7] + m[10],
  x * m[2] + y * m[5] + z * m[8] + m[11],
];
function transformar(c: Caixa, m: Matriz): Caixa {
  const r = vazia();
  if (!valida(c)) return r;
  for (const x of [c.min[0], c.max[0]]) for (const y of [c.min[1], c.max[1]]) for (const z of [c.min[2], c.max[2]]) incluir(r, ...aplicar(m, x, y, z));
  return r;
}

const atributos = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1].replace(/^p:/, ""), m[2]]));

type Objeto3MF = { caixa: Caixa | null; componentes: { arquivo: string; id: string; m: Matriz }[]; triangulos: number };

/** Reads every <object> of a .model file. */
function lerModelo(xml: string, arquivo: string, objetos: Map<string, Objeto3MF>) {
  for (const m of xml.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
    const a = atributos(m[1]);
    if (!a.id) continue;
    const corpo = m[2];
    const obj: Objeto3MF = { caixa: null, componentes: [], triangulos: 0 };
    if (/<mesh\b/.test(corpo)) {
      const c = vazia();
      for (const v of corpo.matchAll(/<vertex\b([^>]*)\/?>/g)) {
        const p = atributos(v[1]);
        incluir(c, Number(p.x), Number(p.y), Number(p.z));
      }
      obj.caixa = c;
      obj.triangulos = (corpo.match(/<triangle\b/g) ?? []).length;
    }
    for (const comp of corpo.matchAll(/<component\b([^>]*)\/?>/g)) {
      const p = atributos(comp[1]);
      if (p.objectid) obj.componentes.push({ arquivo: (p.path ?? "").replace(/^\//, "") || arquivo, id: p.objectid, m: lerMatriz(p.transform) });
    }
    objetos.set(`${arquivo}#${a.id}`, obj);
  }
}

function caixaDoObjeto(chave: string, objetos: Map<string, Objeto3MF>, profundidade = 0): { caixa: Caixa; triangulos: number } {
  const o = objetos.get(chave);
  const r = vazia();
  if (!o || profundidade > 8) return { caixa: r, triangulos: 0 };
  let tri = o.triangulos;
  if (o.caixa) unir(r, o.caixa);
  for (const c of o.componentes) {
    const filho = caixaDoObjeto(`${c.arquivo}#${c.id}`, objetos, profundidade + 1);
    unir(r, transformar(filho.caixa, c.m));
    tri += filho.triangulos;
  }
  return { caixa: r, triangulos: tri };
}

/** Bambu Studio slice_info.config → plates with prediction (s) and weight (g). */
export function lerSliceInfo(xml: string) {
  const placas: { tempoS: number; pesoG: number; filamentos: { tipo: string; cor: string; g: number }[] }[] = [];
  for (const m of xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const meta: Record<string, string> = {};
    for (const t of m[1].matchAll(/<metadata\s[^>]*\/>/g)) {
      const a = atributos(t[0]);
      if (a.key) meta[a.key] = a.value;
    }
    const filamentos = [...m[1].matchAll(/<filament\s[^>]*\/>/g)].map((t) => {
      const a = atributos(t[0]);
      return { tipo: a.type ?? "", cor: (a.color ?? "").slice(0, 7).toUpperCase(), g: Number(a.used_g) || 0 };
    });
    placas.push({ tempoS: Number(meta.prediction) || 0, pesoG: Number(meta.weight) || 0, filamentos });
  }
  return placas;
}

export function medir3MF(bytes: Uint8Array): Medicao {
  const zip = unzipSync(bytes, { filter: (f) => /\.model$/i.test(f.name) || /^Metadata\/(slice_info\.config|project_settings\.config|model_settings\.config|plate_\d+\.json)$/i.test(f.name) });
  const objetos = new Map<string, Objeto3MF>();
  const nomes = Object.keys(zip);
  for (const nome of nomes) if (/\.model$/i.test(nome)) lerModelo(strFromU8(zip[nome]), nome, objetos);

  const raiz = nomes.find((n) => /^3D\/3dmodel\.model$/i.test(n)) ?? nomes.find((n) => /\.model$/i.test(n));
  const total = vazia();
  let maior: [number, number, number] = [0, 0, 0];
  let qtd = 0;
  let tri = 0;
  if (raiz) {
    const xml = strFromU8(zip[raiz]);
    const itens = [...xml.matchAll(/<item\b([^>]*)\/?>/g)].map((m) => atributos(m[1]));
    const lista = itens.length ? itens : [...objetos.keys()].filter((k) => k.startsWith(`${raiz}#`)).map((k) => ({ objectid: k.split("#")[1] }));
    for (const it of lista) {
      if (!it.objectid) continue;
      const { caixa, triangulos } = caixaDoObjeto(`${raiz}#${it.objectid}`, objetos);
      const c = transformar(caixa, lerMatriz((it as Record<string, string>).transform));
      if (!valida(c)) continue;
      qtd++;
      tri += triangulos;
      unir(total, c);
      const t = tamanhoDe(c);
      if (volume(t) > volume(maior)) maior = t;
    }
  }

  let placas: number | null = null;
  let tempoMin: number | null = null;
  let filamentoG: number | null = null;
  const materiais = new Set<string>();
  const cores = new Set<string>();
  const slice = Object.entries(zip).find(([n]) => /slice_info\.config$/i.test(n));
  if (slice) {
    const info = lerSliceInfo(strFromU8(slice[1]));
    if (info.length) {
      placas = info.length;
      tempoMin = Math.round(info.reduce((s, p) => s + p.tempoS, 0) / 60) || null;
      filamentoG = Math.round(info.reduce((s, p) => s + p.pesoG, 0) * 10) / 10 || null;
      for (const p of info)
        for (const f of p.filamentos) {
          if (f.tipo) materiais.add(f.tipo.toUpperCase());
          if (/^#[0-9A-F]{6}$/.test(f.cor)) cores.add(f.cor);
        }
    }
  }
  const proj = Object.entries(zip).find(([n]) => /project_settings\.config$/i.test(n));
  if (proj && !materiais.size) {
    try {
      const cfg = JSON.parse(strFromU8(proj[1])) as Record<string, unknown>;
      const tipos = Array.isArray(cfg.filament_type) ? (cfg.filament_type as unknown[]) : [];
      const cs = Array.isArray(cfg.filament_colour) ? (cfg.filament_colour as unknown[]) : [];
      for (const t of tipos) if (typeof t === "string" && t) materiais.add(t.toUpperCase());
      for (const c of cs) if (typeof c === "string" && /^#[0-9a-f]{6}/i.test(c)) cores.add(c.slice(0, 7).toUpperCase());
    } catch {
      // not JSON
    }
  }
  if (placas == null) {
    const jsons = nomes.filter((n) => /^Metadata\/plate_\d+\.json$/i.test(n)).length;
    if (jsons) placas = jsons;
    else {
      const ms = Object.entries(zip).find(([n]) => /model_settings\.config$/i.test(n));
      const n = ms ? (strFromU8(ms[1]).match(/<plate>/g) ?? []).length : 0;
      if (n) placas = n;
    }
  }
  return { tamanho: tamanhoDe(total), maiorObjeto: maior, objetos: qtd, triangulos: tri, placas, tempoMin, filamentoG, materiais: [...materiais], cores: [...cores] };
}

/** Picks the reader by extension. Throws on other formats. */
export function medirArquivo(nome: string, bytes: Uint8Array): Medicao {
  if (/\.stl$/i.test(nome)) return medirSTL(bytes);
  if (/\.3mf$/i.test(nome)) return medir3MF(bytes);
  throw new Error("Envie um arquivo .stl ou .3mf");
}
