/// <reference lib="webworker" />
/* Compiles OpenSCAD code to triangles in the browser, off the main thread.
   OpenSCAD for WebAssembly (npm openscad-wasm, GPL-2.0, unmodified) is served from
   /openscad/openscad.js (scripts/preparar-openscad.mjs); fonts from /fonts (Liberation, OFL). */

type Instancia = { renderToStl(code: string): Promise<string>; getInstance(): { FS: { mkdir(p: string): void; writeFile(p: string, d: string | Uint8Array): void } } };
type Criar = (o?: Record<string, unknown>) => Promise<Instancia>;
export type PedidoCompilar = { id: number; scad: string; partes: string[] };
export type RespostaCompilar =
  | { id: number; ok: true; partes: { id: string; vertices: Float32Array }[]; avisos: string[]; ms: number }
  | { id: number; ok: false; erro: string; log: string[] };

const FONTES = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf"];
let criar: Promise<Criar> | null = null;
let fontes: Promise<[string, Uint8Array][]> | null = null;

const carregarCriar = () =>
  (criar ??= import(/* turbopackIgnore: true */ /* webpackIgnore: true */ `${self.location.origin}/openscad/openscad.js`).then((m) => m.createOpenSCAD as Criar));
const carregarFontes = () =>
  (fontes ??= Promise.all(FONTES.map(async (f) => [f, new Uint8Array(await (await fetch(`/fonts/${f}`)).arrayBuffer())] as [string, Uint8Array])));

/** ASCII STL → flat triangle vertices. */
function lerStl(txt: string) {
  const nums: number[] = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(txt))) nums.push(+m[1], +m[2], +m[3]);
  return new Float32Array(nums);
}

async function compilarParte(scad: string, parte: string) {
  const log: string[] = [];
  const os = await (await carregarCriar())({ print: (s: string) => log.push(s), printErr: (s: string) => log.push(s) });
  const fs = os.getInstance().FS;
  fs.mkdir("/fonts");
  for (const [nome, dados] of await carregarFontes()) fs.writeFile(`/fonts/${nome}`, dados);
  fs.writeFile("/fonts/fonts.conf", `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>/fonts</dir><cachedir>/tmp/fontcache</cachedir></fontconfig>`);
  // The last assignment wins in OpenSCAD, so this picks the part (same as `-D parte="..."`).
  const codigo = `${scad}\nparte = "${parte}";\n`;
  let stl = "";
  try {
    stl = await os.renderToStl(codigo);
  } catch {
    stl = "";
  }
  return { vertices: stl ? lerStl(stl) : new Float32Array(), log };
}

self.onmessage = async (ev: MessageEvent<PedidoCompilar>) => {
  const { id, scad, partes } = ev.data;
  const t0 = performance.now();
  const resultado: { id: string; vertices: Float32Array }[] = [];
  const avisos: string[] = [];
  try {
    for (const parte of partes) {
      const { vertices, log } = await compilarParte(scad, parte);
      const importantes = log.filter((l) => /error|warning|parser|undefined|ignoring/i.test(l) && !/fontconfig|font cache|"parte" was assigned/i.test(l));
      if (!vertices.length) {
        const msg = importantes.length ? importantes.slice(0, 8).join("\n") : `A parte "${parte}" ficou vazia (nenhuma geometria com parte == "${parte}").`;
        (self as DedicatedWorkerGlobalScope).postMessage({ id, ok: false, erro: msg, log: log.slice(-30) } satisfies RespostaCompilar);
        return;
      }
      avisos.push(...importantes.map((l) => `${parte}: ${l}`));
      resultado.push({ id: parte, vertices });
    }
    const msg: RespostaCompilar = { id, ok: true, partes: resultado, avisos: avisos.slice(0, 20), ms: Math.round(performance.now() - t0) };
    (self as DedicatedWorkerGlobalScope).postMessage(msg, resultado.map((p) => p.vertices.buffer));
  } catch (e) {
    (self as DedicatedWorkerGlobalScope).postMessage({ id, ok: false, erro: `O OpenSCAD não carregou: ${(e as Error).message}`, log: [] } satisfies RespostaCompilar);
  }
};
