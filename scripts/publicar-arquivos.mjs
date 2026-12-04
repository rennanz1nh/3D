#!/usr/bin/env node
// Copies each product's photos and files into public/catalogo/<slug>/. The site serves files from
// Supabase Storage (bucket prophecy-3d, see scripts/enviar-arquivos.mjs); this local copy is only the
// fallback when Supabase can't be reached. Runs before `dev` and `build`; public/catalogo is not committed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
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
}
console.log(`catalogo → public/catalogo (${n} pastas)`);
