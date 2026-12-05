#!/usr/bin/env node
/**
 * Sobe o site para o ÚNICO endereço de desenvolvimento do projeto:
 *
 *     https://prophecy-studio-dev.vercel.app
 *
 * Faz um deploy de prévia na Vercel com o que está na pasta agora (não precisa de commit nem de
 * push) e aponta esse endereço fixo para ele. O endereço nunca muda: é sempre o mesmo link para
 * abrir, testar e mandar para alguém.
 *
 *     npm run subir-dev
 *
 * Nada aqui toca a produção (prophecy-studio.vercel.app): para produção é `vercel deploy --prod`,
 * e isso só com o OK do dono. Também não cria branch nenhuma.
 */

import { execFileSync, spawnSync } from "node:child_process";

const ALIAS = process.env.P3D_DEV_ALIAS?.trim() || "prophecy-studio-dev.vercel.app";

const vercel = (args, opcoes = {}) =>
  spawnSync("npx", ["--yes", "vercel", ...args], { encoding: "utf8", shell: true, ...opcoes });

function erro(msg, detalhe) {
  console.error(`\n✖ ${msg}`);
  if (detalhe?.trim()) console.error(detalhe.trim().split("\n").slice(-12).join("\n"));
  process.exit(1);
}

// Quem está logado (sem isso o deploy falha com uma mensagem confusa).
const quem = vercel(["whoami"]);
if (quem.status !== 0) erro("Faça login na Vercel primeiro: npx vercel login", quem.stderr || quem.stdout);
console.log(`Conta da Vercel: ${(quem.stdout || "").trim().split("\n").pop()}`);

console.log("Subindo a prévia (o build roda na Vercel; pode levar alguns minutos)…");
const deploy = vercel(["deploy", "--archive=tgz", "--yes"], { stdio: ["ignore", "pipe", "inherit"] });
if (deploy.status !== 0) erro("O deploy falhou.", deploy.stdout);

// O CLI escreve a URL do deploy na saída padrão; o resto (progresso) vai para a de erro.
const url = (deploy.stdout.match(/https:\/\/[^\s"]+\.vercel\.app/g) ?? []).pop();
if (!url) erro("O deploy terminou mas não achei a URL na saída do Vercel CLI.", deploy.stdout);
console.log(`Deploy pronto: ${url}`);

const apelido = vercel(["alias", "set", url, ALIAS]);
if (apelido.status !== 0) erro(`Não consegui apontar ${ALIAS} para o deploy.`, apelido.stderr || apelido.stdout);

console.log(`\n✔ Dev no ar: https://${ALIAS}`);
console.log("   (mesmo endereço de sempre — é só recarregar a página)");

// Pequeno aviso quando a árvore tem mudanças não commitadas: o que subiu é o que está na pasta.
try {
  const sujo = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
  if (sujo) console.log("\nNota: subiu o que está na pasta agora, incluindo mudanças ainda não commitadas.");
} catch {
  // sem git aqui: tudo bem
}
