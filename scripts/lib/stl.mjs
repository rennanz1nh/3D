// Small STL helpers: OpenSCAD 2021 only writes ASCII STL (4–5× bigger than binary).
import fs from "node:fs";

/** Parses an ASCII STL into a flat Float32Array of triangle vertices (9 floats per triangle). */
export function lerStlAscii(texto) {
  const nums = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  let m;
  while ((m = re.exec(texto))) nums.push(+m[1], +m[2], +m[3]);
  return new Float32Array(nums);
}

export function lerStl(arquivo) {
  const buf = fs.readFileSync(arquivo);
  const cabeca = buf.subarray(0, 5).toString("ascii");
  if (cabeca === "solid" && buf.includes("facet")) return lerStlAscii(buf.toString("utf8"));
  const n = buf.readUInt32LE(80);
  const v = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    for (let k = 0; k < 9; k++) v[i * 9 + k] = buf.readFloatLE(o + k * 4);
  }
  return v;
}

export function escreverStlBinario(arquivo, v, nome = "Prophecy Studio") {
  const n = v.length / 9;
  const buf = Buffer.alloc(84 + n * 50);
  buf.write(nome.slice(0, 79), 0, "ascii");
  buf.writeUInt32LE(n, 80);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50;
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = v.subarray(i * 9, i * 9 + 9);
    // Normal = (b − a) × (c − a), normalized
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz].forEach((f, k) => buf.writeFloatLE(f, o + k * 4));
  }
  fs.writeFileSync(arquivo, buf);
}

/** Converts an ASCII STL to binary in place. */
export function compactarStl(arquivo) {
  escreverStlBinario(arquivo, lerStl(arquivo));
}

/** Volume (cm³) and bounding box (mm) of a closed mesh. */
export function medirStl(v) {
  let vol = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = v.subarray(i, i + 9);
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    for (let k = 0; k < 9; k++) {
      const e = k % 3;
      if (v[i + k] < min[e]) min[e] = v[i + k];
      if (v[i + k] > max[e]) max[e] = v[i + k];
    }
  }
  return { volumeCm3: Math.abs(vol) / 1000, tamanhoMm: max.map((m, i) => Math.round((m - min[i]) * 10) / 10) };
}
