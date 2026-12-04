#!/usr/bin/env node
// Gera chaveiros com nome (base + texto, 2 cores no AMS), um par de STLs por nome.
//
//   npm run chaveiro -- "Ana" "Bruno" "Carla"
//   npm run chaveiro -- "Ana" --saida pedidos/festa-ana
//
// No Bambu Studio importe base + texto de cada nome juntos (um objeto com 2 partes) e pinte
// base = cor 1, texto = cor 2. Dá para encher a mesa com vários nomes de uma vez.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { compactarStl, lerStl, medirStl } from "./lib/stl.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODELO = path.join(RAIZ, "catalogo/produtos/chaveiro-nome/arquivos/chaveiro-nome.scad");

const argv = process.argv.slice(2);
const iSaida = argv.indexOf("--saida");
const saida = path.resolve(iSaida >= 0 ? argv[iSaida + 1] : path.join(RAIZ, "pedidos", `${new Date().toISOString().slice(0, 10)}-chaveiros`));
const nomes = argv.filter((a, i) => !a.startsWith("--") && !(iSaida >= 0 && i === iSaida + 1));

if (!nomes.length) {
  console.error('Uso: npm run chaveiro -- "Nome 1" "Nome 2" [--saida pasta]');
  process.exit(1);
}
fs.mkdirSync(saida, { recursive: true });

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
for (const nome of nomes) {
  const slug = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nome";
  let tamanho = "";
  for (const parte of ["base", "texto"]) {
    const stl = path.join(saida, `${slug}-${parte}.stl`);
    execFileSync("openscad", ["-D", `nome="${esc(nome)}"`, "-D", `parte="${parte}"`, "-o", stl, MODELO], { stdio: "ignore" });
    compactarStl(stl);
    if (parte === "base") tamanho = medirStl(lerStl(stl)).tamanhoMm.join(" × ");
  }
  console.log(`✓ ${nome}  (${tamanho} mm)`);
}
console.log(`\nArquivos em ${path.relative(RAIZ, saida)}/`);
