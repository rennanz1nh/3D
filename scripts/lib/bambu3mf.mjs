// Reads what Bambu Studio stores inside a .3mf: the slice result (time and grams per filament,
// per plate) and the full print settings. Only "sliced" files carry slice_info: in Bambu Studio
// slice the plate, then File → Export → "Export plate sliced file" (or save the project after
// slicing).
import { unzipSync, strFromU8 } from "fflate";

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

export function lerSliceInfo(xml) {
  const placas = [];
  for (const m of xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const corpo = m[1];
    const meta = {};
    for (const t of corpo.matchAll(/<metadata\s[^>]*\/>/g)) {
      const a = attrs(t[0]);
      if (a.key) meta[a.key] = a.value;
    }
    const filamentos = [...corpo.matchAll(/<filament\s[^>]*\/>/g)].map((t) => {
      const a = attrs(t[0]);
      return { id: Number(a.id), tipo: a.type, cor: (a.color || "").slice(0, 7).toUpperCase(), usadoG: Number(a.used_g) || 0, usadoM: Number(a.used_m) || 0 };
    });
    placas.push({ indice: Number(meta.index) || placas.length + 1, tempoS: Number(meta.prediction) || 0, pesoG: Number(meta.weight) || 0, filamentos, meta });
  }
  return placas;
}

const um = (v) => (Array.isArray(v) ? v[0] : v);

/** The settings worth recording, from Metadata/project_settings.config (all values are strings there). */
export function resumirConfig(c) {
  if (!c) return null;
  return {
    impressora: um(c.printer_settings_id) ?? null,
    processo: um(c.print_settings_id) ?? null,
    filamentos: c.filament_settings_id ?? [],
    tiposFilamento: c.filament_type ?? [],
    coresFilamento: (c.filament_colour ?? []).map((x) => String(x).slice(0, 7).toUpperCase()),
    bico: um(c.nozzle_diameter) ?? null,
    placa: um(c.curr_bed_type) ?? null,
    alturaCamada: um(c.layer_height) ?? null,
    primeiraCamada: um(c.initial_layer_print_height) ?? null,
    paredes: um(c.wall_loops) ?? null,
    camadasTopo: um(c.top_shell_layers) ?? null,
    camadasBase: um(c.bottom_shell_layers) ?? null,
    preenchimento: um(c.sparse_infill_density) ?? null,
    padraoPreenchimento: um(c.sparse_infill_pattern) ?? null,
    suportes: um(c.enable_support) === "1" ? um(c.support_type) ?? "sim" : "nenhum",
    brim: um(c.brim_type) ?? null,
    torrePurga: um(c.enable_prime_tower) === "1" ? "ligada" : um(c.enable_prime_tower) === "0" ? "desligada" : null,
    ironing: um(c.ironing_type) ?? null,
  };
}

export function lerBambu3mf(buffer) {
  const zip = unzipSync(new Uint8Array(buffer), {
    filter: (f) => /^Metadata\/(slice_info\.config|project_settings\.config|plate_\d+\.json)$/.test(f.name),
  });
  const sliceXml = zip["Metadata/slice_info.config"] ? strFromU8(zip["Metadata/slice_info.config"]) : null;
  let config = null;
  if (zip["Metadata/project_settings.config"]) {
    try {
      config = JSON.parse(strFromU8(zip["Metadata/project_settings.config"]));
    } catch {
      config = null;
    }
  }
  return { fatiado: !!sliceXml, placas: sliceXml ? lerSliceInfo(sliceXml) : [], config: resumirConfig(config), configCompleta: config };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
/** Catalog filament closest in colour (and same material when possible). */
export function filamentoMaisProximo(cor, tipo, catalogo) {
  const alvo = rgb(cor);
  const dist = (f) => rgb(f.hex).reduce((s, v, i) => s + (v - alvo[i]) ** 2, 0) + (tipo && f.material !== tipo ? 50000 : 0);
  return [...catalogo].sort((a, b) => dist(a) - dist(b))[0] ?? null;
}
