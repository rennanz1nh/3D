import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { filamentoMaisProximo, lerBambu3mf } from "./lib/bambu3mf.mjs";

const sliceInfo = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header><header_item key="X-BBL-Client-Type" value="slicer"/></header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="prediction" value="5085"/>
    <metadata key="weight" value="37.42"/>
    <filament id="1" tray_info_idx="GFA00" type="PLA" color="#000000FF" used_m="1.52" used_g="4.61"/>
    <filament id="2" tray_info_idx="GFA00" type="PLA" color="#FFFFFF" used_m="10.80" used_g="32.81"/>
  </plate>
</config>`;

const settings = {
  printer_settings_id: "Bambu Lab P1S 0.4 nozzle",
  print_settings_id: "0.20mm Standard @BBL X1C",
  layer_height: "0.2",
  wall_loops: "3",
  top_shell_layers: "5",
  bottom_shell_layers: "3",
  sparse_infill_density: "15%",
  sparse_infill_pattern: "gyroid",
  enable_support: "0",
  brim_type: "auto_brim",
  enable_prime_tower: "1",
  nozzle_diameter: ["0.4"],
  filament_type: ["PLA", "PLA"],
  filament_colour: ["#000000", "#FFFFFF"],
  curr_bed_type: "Textured PEI Plate",
};

const zip = zipSync({
  "Metadata/slice_info.config": strToU8(sliceInfo),
  "Metadata/project_settings.config": strToU8(JSON.stringify(settings)),
  "3D/3dmodel.model": strToU8("<model/>"),
});

describe("leitura de 3MF do Bambu Studio", () => {
  it("lê tempo, peso e gramas por filamento", () => {
    const r = lerBambu3mf(zip);
    expect(r.fatiado).toBe(true);
    expect(r.placas).toHaveLength(1);
    expect(r.placas[0]).toMatchObject({ indice: 1, tempoS: 5085, pesoG: 37.42 });
    expect(r.placas[0].filamentos).toEqual([
      { id: 1, tipo: "PLA", cor: "#000000", usadoG: 4.61, usadoM: 1.52 },
      { id: 2, tipo: "PLA", cor: "#FFFFFF", usadoG: 32.81, usadoM: 10.8 },
    ]);
  });

  it("resume a configuração de impressão", () => {
    const c = lerBambu3mf(zip).config;
    expect(c).toMatchObject({ processo: "0.20mm Standard @BBL X1C", paredes: "3", preenchimento: "15%", suportes: "nenhum", torrePurga: "ligada", bico: "0.4" });
  });

  it("avisa quando o arquivo não foi fatiado", () => {
    const r = lerBambu3mf(zipSync({ "3D/3dmodel.model": strToU8("<model/>") }));
    expect(r.fatiado).toBe(false);
    expect(r.config).toBeNull();
  });

  it("acha o filamento do catálogo pela cor", () => {
    const cat = [
      { id: "preto", hex: "#1A1A1A", material: "PLA" },
      { id: "branco", hex: "#F4F4F0", material: "PLA" },
      { id: "petg-preto", hex: "#000000", material: "PETG" },
    ];
    expect(filamentoMaisProximo("#000000", "PLA", cat).id).toBe("preto");
    expect(filamentoMaisProximo("#FFFFFF", "PLA", cat).id).toBe("branco");
  });
});
