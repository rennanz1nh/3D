#!/usr/bin/env node
// Gera uma placa de balcão com QR Code (2 cores no AMS): pagamento, avaliação no Google,
// Instagram, cardápio… qualquer link.
//
//   npm run placa-qr -- --venmo sweet-treats --nome "Sweet Treats"
//   npm run placa-qr -- --cashapp sweettreats --nome "Sweet Treats"
//   npm run placa-qr -- --paypal sweettreats --nome "Sweet Treats"
//   npm run placa-qr -- --link "https://g.page/r/XXXX/review" --titulo "LEAVE US A REVIEW" --nome "Joe's Pizza"
//
// Opções: --titulo (padrão "SCAN TO PAY")  --rodape (texto pequeno embaixo; padrão = @usuário ou o link)
//         --saida pasta (padrão pedidos/<data>-<nome>/)
// Saída: qr-dados.scad, base.stl (cor clara), detalhes.stl (cor escura), preview.png e link.txt.
// A pasta pedidos/ fica fora do git porque tem dados do cliente.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import QRCode from "qrcode";
import { compactarStl } from "./lib/stl.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODELO = path.join(RAIZ, "catalogo/produtos/placa-qr/arquivos/placa-qr.scad");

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

/** Turns the shortcut options into the link inside the QR and the small footer text. */
export function resolverLink(o) {
  const user = (s) => String(s).trim().replace(/^[@$]/, "");
  if (o.venmo) return { link: `https://venmo.com/u/${user(o.venmo)}`, rodape: `Venmo @${user(o.venmo)}` };
  if (o.cashapp) return { link: `https://cash.app/$${user(o.cashapp)}`, rodape: `Cash App $${user(o.cashapp)}` };
  if (o.paypal) return { link: `https://paypal.me/${user(o.paypal)}`, rodape: `PayPal ${user(o.paypal)}` };
  if (o.link) return { link: String(o.link).trim(), rodape: String(o.link).trim().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") };
  return null;
}

/** Only printable ASCII: the OpenSCAD fonts don't have every glyph. */
export const limpar = (txt) =>
  String(txt)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();

export function qrMatriz(texto) {
  // Level M survives small print defects without making the code too dense.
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

export function dadosScad({ matriz, titulo, nome, rodape }) {
  return [
    "// Gerado por scripts/placa-qr.mjs — não edite à mão.",
    `tam_titulo = ${tamanhoQueCabe(titulo, 8.5, 80, 0.78)};`,
    `tam_nome = ${tamanhoQueCabe(nome, 6.5, 82, 0.72)};`,
    `tam_rodape = ${Math.max(2.8, tamanhoQueCabe(rodape, 4.2, 84, 0.74))};`,
    `titulo = ${scadStr(titulo)};`,
    `nome = ${scadStr(nome)};`,
    `rodape = ${scadStr(rodape)};`,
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
  const alvo = resolverLink(o);
  if (!alvo || !o.nome) {
    console.error('Uso: npm run placa-qr -- (--venmo user | --cashapp tag | --paypal user | --link URL) --nome "Nome exibido" [--titulo "SCAN TO PAY"] [--rodape texto] [--saida pasta]');
    process.exit(1);
  }
  const nome = limpar(o.nome);
  const titulo = limpar(o.titulo || "SCAN TO PAY");
  const rodape = limpar(o.rodape || alvo.rodape);
  const slug = nome.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "placa";
  const saida = path.resolve(o.saida || path.join(RAIZ, "pedidos", `${new Date().toISOString().slice(0, 10)}-${slug}`));
  fs.mkdirSync(saida, { recursive: true });

  const matriz = qrMatriz(alvo.link);
  fs.writeFileSync(path.join(saida, "qr-dados.scad"), dadosScad({ matriz, titulo, nome, rodape }));
  fs.writeFileSync(path.join(saida, "link.txt"), alvo.link + "\n");
  fs.copyFileSync(MODELO, path.join(saida, "placa-qr.scad"));
  console.log(`QR ${matriz.length}×${matriz.length} módulos (${(64 / matriz.length).toFixed(2)} mm cada) → ${alvo.link}`);

  if (!temOpenscad()) {
    console.log(`\nOpenSCAD não encontrado: abra ${path.join(saida, "placa-qr.scad")} no OpenSCAD e exporte as partes "base" e "detalhes".`);
    return;
  }
  const scad = path.join(saida, "placa-qr.scad");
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
  console.log(`\nPronto em ${path.relative(RAIZ, saida)}/ → base.stl (cor clara) + detalhes.stl (cor escura)`);
  console.log("Aponte a câmera do celular para o preview.png na tela ANTES de imprimir.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
