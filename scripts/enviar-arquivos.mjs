#!/usr/bin/env node
// Envia as fotos e os arquivos de cada produto (catalogo/produtos/<slug>/{fotos,arquivos})
// para o Supabase Storage (bucket prophecy-3d, pasta produtos/<slug>/). É de lá que o site
// mostra e baixa os arquivos.
//
//   P3D_SENHA='senha do estúdio' npm run enviar-arquivos            (só o que mudou de tamanho)
//   P3D_SENHA='senha do estúdio' npm run enviar-arquivos -- --tudo  (reenvia tudo)
//   P3D_SENHA='senha do estúdio' npm run enviar-arquivos -- placa-qr  (só um produto)
//
// A senha nunca vai para o repositório: passe pela variável de ambiente.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const URL_SUPABASE = process.env.SUPABASE_URL ?? "https://wlynwymobvcwxjpozkqi.supabase.co";
const CHAVE = process.env.SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_p00YODSRjdxePN09B3TBOQ_o6uNpsMd";
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEM = path.join(RAIZ, "catalogo/produtos");
const TIPOS = { stl: "model/stl", "3mf": "model/3mf", scad: "text/plain", txt: "text/plain", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", zip: "application/zip", gcode: "text/plain" };

const args = process.argv.slice(2);
const tudo = args.includes("--tudo");
const so = args.filter((a) => !a.startsWith("--"));
const senha = process.env.P3D_SENHA;
if (!senha) {
  console.error("Defina a senha do estúdio: P3D_SENHA='...' npm run enviar-arquivos");
  process.exit(1);
}

async function chamar(caminho, corpo) {
  const r = await fetch(`${URL_SUPABASE}${caminho}`, {
    method: "POST",
    headers: { apikey: CHAVE, "Content-Type": "application/json", "Content-Profile": "prophecy_3d" },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? j.message ?? `HTTP ${r.status}`);
  return j;
}

const noBanco = new Map(
  (await chamar("/rest/v1/rpc/p3d_listar_arquivos", {})).map((a) => [`${a.produto}/${a.caminho}`, a.bytes]),
);

let enviados = 0;
let iguais = 0;
for (const slug of fs.readdirSync(ORIGEM)) {
  if (so.length && !so.includes(slug)) continue;
  for (const sub of ["fotos", "arquivos"]) {
    const dir = path.join(ORIGEM, slug, sub);
    if (!fs.existsSync(dir)) continue;
    for (const rel of fs.readdirSync(dir, { recursive: true })) {
      const abs = path.join(dir, rel);
      if (!fs.statSync(abs).isFile() || path.basename(abs).startsWith(".")) continue;
      const caminho = `${sub}/${rel.split(path.sep).join("/")}`;
      const bytes = fs.statSync(abs).size;
      if (!tudo && noBanco.get(`${slug}/${caminho}`) === bytes) {
        iguais++;
        continue;
      }
      const { url } = await chamar("/functions/v1/p3d-arquivos", { acao: "assinar", senha, produto: slug, caminho });
      const ext = path.extname(abs).slice(1).toLowerCase();
      const r = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": TIPOS[ext] ?? "application/octet-stream", "x-upsert": "true" },
        body: fs.readFileSync(abs),
      });
      if (!r.ok) throw new Error(`${slug}/${caminho}: ${r.status} ${await r.text()}`);
      console.log(`↑ ${slug}/${caminho} (${(bytes / 1024).toFixed(0)} KB)`);
      enviados++;
    }
  }
}
console.log(`Pronto: ${enviados} enviado(s), ${iguais} já estavam iguais no Supabase.`);
