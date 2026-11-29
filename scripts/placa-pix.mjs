#!/usr/bin/env node
// Gera uma placa Pix pronta para o AMS a partir da chave do cliente.
//
//   npm run placa-pix -- --chave "loja@exemplo.com" --nome "Maria Silva" --cidade "Sao Paulo" --loja "Doceria da Maria"
//
// Opções: --valor 10.00 (QR com valor fixo)  --titulo "PAGUE COM PIX"  --saida pasta
// Saída (padrão pedidos/<data>-<loja>/): qr-dados.scad, base.stl, detalhes.stl, preview.png e pix.txt.
// A pasta pedidos/ fica fora do git porque tem dados do cliente.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import QRCode from "qrcode";
import { brCode, limpar } from "./lib/pix.mjs";
import { compactarStl } from "./lib/stl.mjs";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const MODELO = path.join(RAIZ, "catalogo/produtos/placa-pix/arquivos/placa-pix.scad");

function args() {
  const a = process.argv.slice(2);
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith("--")) {
      const k = a[i].slice(2);
      o[k] = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true;
    }
  }
  return o;
}

export function qrMatriz(texto) {
  // Nível M aguenta pequenas falhas de impressão sem deixar o QR grande demais.
  const qr = QRCode.create(texto, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const linhas = [];
  for (let y = 0; y < n; y++) {
    const l = [];
    for (let x = 0; x < n; x++) l.push(qr.modules.get(y, x) ? 1 : 0);
    linhas.push(l);
  }
  return linhas;
}

const scadStr = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** Font size that keeps a line inside the plate (OpenSCAD 2021 cannot measure text).
 *  `fator` ≈ average glyph width / size for Liberation Sans Bold. */
export function tamanhoQueCabe(texto, maximo, larguraUtil = 84, fator = 0.68) {
  const porTamanho = String(texto).length * fator;
  return Math.round(Math.min(maximo, larguraUtil / Math.max(1, porTamanho)) * 10) / 10;
}

export function dadosScad({ matriz, titulo, loja, chaveTexto }) {
  return [
    "// Gerado por scripts/placa-pix.mjs — não edite à mão.",
    `tam_titulo = ${tamanhoQueCabe(titulo, 8.5, 80, 0.78)};`,
    `tam_loja = ${tamanhoQueCabe(loja, 6.5, 82, 0.72)};`,
    `tam_chave = ${Math.max(2.8, tamanhoQueCabe(chaveTexto, 4.2, 84, 0.74))};`,
    `titulo = ${scadStr(titulo)};`,
    `loja = ${scadStr(loja)};`,
    `chave_texto = ${scadStr(chaveTexto)};`,
    "qr = [",
    matriz.map((l) => `  [${l.join(",")}]`).join(",\n"),
    "];",
    "",
  ].join("\n");
}

function temOpenscad() {
  try {
    execFileSync("openscad", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const o = args();
  if (!o.chave || !o.nome || !o.cidade) {
    console.error('Uso: npm run placa-pix -- --chave "chave" --nome "Recebedor" --cidade "Cidade" [--loja "Nome exibido"] [--valor 10] [--saida pasta]');
    process.exit(1);
  }
  const payload = brCode({ chave: o.chave, nome: o.nome, cidade: o.cidade, valor: o.valor });
  const loja = limpar(o.loja || o.nome);
  const titulo = limpar(o.titulo || "PAGUE COM PIX");
  const chave = String(o.chave).trim();
  // Long keys (random EVP keys have 36 chars) drop the prefix so the text stays printable.
  const chaveTexto = chave.length > 24 ? chave : `Chave: ${chave}`;
  const slug = loja.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "placa";
  const saida = path.resolve(o.saida || path.join(RAIZ, "pedidos", `${new Date().toISOString().slice(0, 10)}-${slug}`));
  fs.mkdirSync(saida, { recursive: true });

  const matriz = qrMatriz(payload);
  fs.writeFileSync(path.join(saida, "qr-dados.scad"), dadosScad({ matriz, titulo, loja, chaveTexto }));
  fs.writeFileSync(path.join(saida, "pix.txt"), payload + "\n");
  fs.copyFileSync(MODELO, path.join(saida, "placa-pix.scad"));
  console.log(`QR ${matriz.length}×${matriz.length} módulos (${(72 / matriz.length).toFixed(2)} mm cada)`);
  console.log(`Pix copia e cola: ${payload}`);

  if (!temOpenscad()) {
    console.log(`\nOpenSCAD não encontrado: abra ${path.join(saida, "placa-pix.scad")} no OpenSCAD e exporte as partes "base" e "detalhes".`);
    return;
  }
  const scad = path.join(saida, "placa-pix.scad");
  for (const parte of ["base", "detalhes"]) {
    const stl = path.join(saida, `${parte}.stl`);
    execFileSync("openscad", ["-D", `parte="${parte}"`, "-o", stl, scad], { stdio: "ignore" });
    compactarStl(stl);
  }
  try {
    const cmd = process.platform === "linux" && !process.env.DISPLAY ? ["xvfb-run", ["-a", "openscad"]] : ["openscad", []];
    execFileSync(cmd[0], [...cmd[1], "--preview", "--imgsize=1000,1300", "--viewall", "--autocenter", "--camera=0,0,0,0,0,0,0", "--colorscheme=Tomorrow", "-o", path.join(saida, "preview.png"), scad], { stdio: "ignore" });
  } catch {
    // The preview is optional (needs a display or xvfb).
  }
  console.log(`\nPronto em ${path.relative(RAIZ, saida)}/ → base.stl (branco) + detalhes.stl (preto)`);
  console.log("Teste o QR com o app do banco ANTES de imprimir (abra preview.png na tela).");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
