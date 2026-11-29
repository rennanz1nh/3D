import { strToU8, zipSync } from "fflate";
import { MESA_P2S } from "./analise-malha";

/* Writes what the editor produces:
   - a 3MF (core spec) with one object per copy, made of one component per colour part, already
     placed on the P2S plate; Bambu Studio's Metadata/model_settings.config assigns each part to
     its AMS slot (extruder);
   - binary STLs, one per colour, as a plain fallback.
   Vertices come in plate-centred mm (0,0 = middle of the plate), 9 floats per triangle. */

export type ParteExport = { nome: string; slot: number; vertices: Float32Array };
export type ObjetoExport = { nome: string; partes: ParteExport[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => (Math.round(v * 1e4) / 1e4).toString();

function malhaXml(v: Float32Array, dx: number, dy: number) {
  const ids = new Map<string, number>();
  const verts: string[] = [];
  const tris: string[] = [];
  const id = (i: number) => {
    const x = v[i] + dx, y = v[i + 1] + dy, z = v[i + 2];
    const k = `${n(x)},${n(y)},${n(z)}`;
    let r = ids.get(k);
    if (r === undefined) {
      r = ids.size;
      ids.set(k, r);
      verts.push(`<vertex x="${n(x)}" y="${n(y)}" z="${n(z)}"/>`);
    }
    return r;
  };
  for (let t = 0; t + 8 < v.length; t += 9) {
    const a = id(t), b = id(t + 3), c = id(t + 6);
    if (a !== b && b !== c && a !== c) tris.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  }
  return `<mesh><vertices>${verts.join("")}</vertices><triangles>${tris.join("")}</triangles></mesh>`;
}

export function gerar3MF(objetos: ObjetoExport[], titulo: string): Uint8Array {
  // 3MF/Bambu plate coordinates start at the front-left corner
  const dx = MESA_P2S.x / 2;
  const dy = MESA_P2S.y / 2;
  let proximo = 1;
  const recursos: string[] = [];
  const itens: string[] = [];
  const config: string[] = [];
  for (const obj of objetos) {
    const componentes: string[] = [];
    const partesCfg: string[] = [];
    for (const p of obj.partes) {
      const idMalha = proximo++;
      recursos.push(`<object id="${idMalha}" type="model" name="${esc(p.nome)}">${malhaXml(p.vertices, dx, dy)}</object>`);
      componentes.push(`<component objectid="${idMalha}"/>`);
      partesCfg.push(`<part id="${idMalha}" subtype="normal_part"><metadata key="name" value="${esc(p.nome)}"/><metadata key="extruder" value="${p.slot}"/></part>`);
    }
    const idObj = proximo++;
    recursos.push(`<object id="${idObj}" type="model" name="${esc(obj.nome)}"><components>${componentes.join("")}</components></object>`);
    itens.push(`<item objectid="${idObj}" printable="1"/>`);
    config.push(`<object id="${idObj}"><metadata key="name" value="${esc(obj.nome)}"/><metadata key="extruder" value="${obj.partes[0]?.slot ?? 1}"/>${partesCfg.join("")}</object>`);
  }
  const modelo =
    `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">` +
    `<metadata name="Title">${esc(titulo)}</metadata><metadata name="Application">Prophecy Studios</metadata>` +
    `<resources>${recursos.join("")}</resources><build>${itens.join("")}</build></model>`;
  return zipSync(
    {
      "[Content_Types].xml": strToU8(
        `<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`
      ),
      "_rels/.rels": strToU8(
        `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`
      ),
      "3D/3dmodel.model": strToU8(modelo),
      "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<config>${config.join("")}</config>`),
    },
    { level: 6 }
  );
}

/** Binary STL of a set of triangles. */
export function gerarSTL(v: Float32Array, nome = "Prophecy Studios"): Uint8Array {
  const tri = Math.floor(v.length / 9);
  const buf = new ArrayBuffer(84 + tri * 50);
  const dv = new DataView(buf);
  const cab = new TextEncoder().encode(nome.slice(0, 79));
  new Uint8Array(buf, 0, cab.length).set(cab);
  dv.setUint32(80, tri, true);
  for (let i = 0; i < tri; i++) {
    const o = 84 + i * 50;
    const k = i * 9;
    const ux = v[k + 3] - v[k], uy = v[k + 4] - v[k + 1], uz = v[k + 5] - v[k + 2];
    const wx = v[k + 6] - v[k], wy = v[k + 7] - v[k + 1], wz = v[k + 8] - v[k + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    [nx, ny, nz, ...v.subarray(k, k + 9)].forEach((f, j) => dv.setFloat32(o + j * 4, f, true));
  }
  return new Uint8Array(buf);
}

/** Zip with one STL per colour (all copies merged), named by AMS slot. */
export function gerarZipSTL(porCor: { arquivo: string; vertices: Float32Array }[]): Uint8Array {
  return zipSync(Object.fromEntries(porCor.map((c) => [c.arquivo, gerarSTL(c.vertices, c.arquivo)])), { level: 6 });
}
