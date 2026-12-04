#!/usr/bin/env node
// Copies the OpenSCAD WebAssembly build (npm package openscad-wasm, GPL-2.0, unmodified) to
// public/openscad/ so the "Criar produto com IA" window can compile models in the browser
// without the bundler touching a 14 MB file. Runs before `dev` and `build`; public/openscad is
// not committed. Source code of OpenSCAD: https://github.com/openscad/openscad
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEM = path.join(RAIZ, "node_modules/openscad-wasm/openscad.js");
const DESTINO = path.join(RAIZ, "public/openscad");

if (!fs.existsSync(ORIGEM)) {
  console.warn("openscad-wasm não instalado: rode npm install. O criador de produtos não vai compilar.");
  process.exit(0);
}
fs.mkdirSync(DESTINO, { recursive: true });
fs.copyFileSync(ORIGEM, path.join(DESTINO, "openscad.js"));
fs.writeFileSync(
  path.join(DESTINO, "LEIA-ME.txt"),
  "OpenSCAD compilado para WebAssembly (pacote npm openscad-wasm 0.0.4), sem modificações.\nLicença GPL-2.0. Código-fonte: https://github.com/openscad/openscad e https://github.com/openscad/openscad-wasm\n"
);
console.log("openscad-wasm → public/openscad");
