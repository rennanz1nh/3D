#!/usr/bin/env node
// Copies each product's photos and files into public/catalogo/<slug>/ so the site can show
// and download them. Runs before `dev` and `build`; public/catalogo is not committed.
import fs from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ORIGEM = path.join(RAIZ, "catalogo/produtos");
const DESTINO = path.join(RAIZ, "public/catalogo");

fs.rmSync(DESTINO, { recursive: true, force: true });
let n = 0;
for (const slug of fs.existsSync(ORIGEM) ? fs.readdirSync(ORIGEM) : []) {
  for (const sub of ["fotos", "arquivos"]) {
    const de = path.join(ORIGEM, slug, sub);
    if (!fs.existsSync(de)) continue;
    fs.cpSync(de, path.join(DESTINO, slug, sub), { recursive: true });
    n++;
  }
  // One zip with everything needed to print the product ("Baixar tudo" on the product page).
  const arquivos = path.join(ORIGEM, slug, "arquivos");
  if (fs.existsSync(arquivos)) {
    const entradas = {};
    for (const rel of fs.readdirSync(arquivos, { recursive: true })) {
      const abs = path.join(arquivos, rel);
      if (fs.statSync(abs).isFile()) entradas[`${slug}/${rel.split(path.sep).join("/")}`] = fs.readFileSync(abs);
    }
    if (Object.keys(entradas).length) fs.writeFileSync(path.join(DESTINO, slug, `${slug}-arquivos.zip`), zipSync(entradas, { level: 9 }));
  }
}
console.log(`catalogo → public/catalogo (${n} pastas)`);
