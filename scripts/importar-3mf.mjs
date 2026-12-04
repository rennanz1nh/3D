#!/usr/bin/env node
// Imports the real slice numbers from a Bambu Studio .3mf into a product.
//
//   npm run importar-3mf -- caminho/arquivo.3mf                      → só mostra o que tem no arquivo
//   npm run importar-3mf -- arquivo.3mf --produto placa-qr          → mostra o que mudaria
//   npm run importar-3mf -- arquivo.3mf --produto placa-qr --aplicar → grava no produto.json
//
// Opções: --placa 2 (qual placa do projeto, padrão 1)  --unidades 12 (peças na mesa)
// Com --aplicar o .3mf também é copiado para catalogo/produtos/<slug>/arquivos/, porque
// ele guarda a configuração EXATA (perfil, filamentos, posição das peças) para reimprimir igual.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filamentoMaisProximo, lerBambu3mf } from "./lib/bambu3mf.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const opt = (k) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] ?? true : undefined;
};
const arquivo = argv.find((a) => a.toLowerCase().endsWith(".3mf"));
if (!arquivo) {
  console.error("Uso: npm run importar-3mf -- arquivo.3mf [--produto slug] [--placa 1] [--unidades N] [--aplicar]");
  process.exit(1);
}

const info = lerBambu3mf(fs.readFileSync(arquivo));
const fmt = (s) => `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}min`;

if (info.config) {
  const c = Object.fromEntries(Object.entries(info.config).map(([k, v]) => [k, v ?? "—"]));
  console.log(`\nConfiguração: ${c.impressora ?? "?"} · ${c.processo ?? "?"}`);
  console.log(`  camada ${c.alturaCamada} · paredes ${c.paredes} · topo/base ${c.camadasTopo}/${c.camadasBase} · preenchimento ${c.preenchimento} ${c.padraoPreenchimento}`);
  console.log(`  placa ${c.placa} · suportes ${c.suportes} · brim ${c.brim}${c.torrePurga ? ` · torre de purga ${c.torrePurga}` : ""}`);
}
if (!info.fatiado) {
  console.log("\n⚠ Este 3MF não foi fatiado (não tem tempo nem gramas). No Bambu Studio: fatie a placa e use");
  console.log('  Arquivo → Exportar → "Exportar arquivo fatiado da placa", depois rode de novo com esse arquivo.');
  process.exit(info.config ? 0 : 1);
}

const nPlaca = Number(opt("placa") ?? 1);
const placa = info.placas.find((p) => p.indice === nPlaca) ?? info.placas[0];
console.log(`\nPlaca ${placa.indice}: ${fmt(placa.tempoS)} · ${placa.pesoG} g (já inclui purga/torre)`);
for (const f of placa.filamentos) console.log(`  filamento ${f.id}: ${f.tipo} ${f.cor} → ${f.usadoG} g`);

const slug = opt("produto");
if (!slug) process.exit(0);

const dir = path.join(RAIZ, "catalogo/produtos", slug);
const jsonPath = path.join(dir, "produto.json");
if (!fs.existsSync(jsonPath)) {
  console.error(`\nProduto "${slug}" não existe em catalogo/produtos/`);
  process.exit(1);
}
const produto = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const catalogo = fs
  .readdirSync(path.join(RAIZ, "catalogo/filamentos"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/filamentos", f), "utf8")));

// Keep the product's own slots/parts when the filament list lines up; otherwise match by colour.
const antigos = produto.impressao.ams ?? [];
const ams = placa.filamentos.map((f, i) => {
  const porSlot = antigos.find((a) => a.slot === f.id);
  const cat = catalogo.find((c) => c.id === porSlot?.filamento);
  const mesmo = cat && cat.hex.toUpperCase() === f.cor;
  const escolhido = mesmo ? cat : filamentoMaisProximo(f.cor, f.tipo, catalogo);
  return { slot: f.id, filamento: escolhido?.id ?? `filamento-${f.id}`, parte: porSlot?.parte ?? antigos[i]?.parte ?? "", gramas: Math.round(f.usadoG * 10) / 10 };
});

const novo = {
  ...produto.impressao,
  tempoMin: Math.round(placa.tempoS / 60),
  ams,
  purgaG: 0,
  origem: "fatiado",
  ...(opt("unidades") ? { unidadesPorMesa: Number(opt("unidades")) } : {}),
};
if (info.config) {
  const c = info.config;
  novo.ajustes = {
    ...(produto.impressao.ajustes ?? {}),
    "preset do processo (3MF)": c.processo ?? "",
    "camada / paredes (3MF)": `${c.alturaCamada} mm / ${c.paredes}`,
    "preenchimento (3MF)": `${c.preenchimento} ${c.padraoPreenchimento}`,
  };
}

console.log(`\n${slug}: tempo ${produto.impressao.tempoMin} → ${novo.tempoMin} min`);
for (const a of ams) {
  const antes = antigos.find((x) => x.slot === a.slot);
  console.log(`  slot ${a.slot} ${a.filamento}${a.parte ? ` (${a.parte})` : ""}: ${antes ? `${antes.gramas} → ` : ""}${a.gramas} g`);
}
console.log("  purga agora vem somada nas gramas de cada filamento (purgaG = 0)");

if (!opt("aplicar")) {
  console.log("\nNada foi gravado. Rode de novo com --aplicar para salvar no produto.json.");
  process.exit(0);
}

const destinoRel = `arquivos/${path.basename(arquivo)}`;
fs.mkdirSync(path.join(dir, "arquivos"), { recursive: true });
fs.copyFileSync(arquivo, path.join(dir, destinoRel));
produto.impressao = novo;
produto.arquivos = produto.arquivos ?? [];
if (!produto.arquivos.some((a) => a.caminho === destinoRel)) {
  produto.arquivos.unshift({ caminho: destinoRel, tipo: "3mf", descricao: `Projeto Bambu Studio fatiado (placa ${placa.indice}) — reimprimir igual` });
}
fs.writeFileSync(jsonPath, JSON.stringify(produto, null, 2) + "\n");
console.log(`\n✓ Gravado em catalogo/produtos/${slug}/produto.json e ${destinoRel}`);
console.log("  Confira os filamentos escolhidos por cor e rode `npm run validar`.");
