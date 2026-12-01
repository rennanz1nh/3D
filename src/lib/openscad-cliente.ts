"use client";

import type { PedidoCompilar, RespostaCompilar } from "./openscad.worker";

/* Talks to the OpenSCAD worker (src/lib/openscad.worker.ts): one worker for the page, one
   compile at a time, each part compiled separately (one STL per AMS colour). */

export type ResultadoCompilacao = Omit<Extract<RespostaCompilar, { ok: true }>, "id"> | Omit<Extract<RespostaCompilar, { ok: false }>, "id">;

let worker: Worker | null = null;
let seq = 0;
const pendentes = new Map<number, (r: ResultadoCompilacao) => void>();

function obterWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./openscad.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (ev: MessageEvent<RespostaCompilar>) => {
    const { id, ...resto } = ev.data;
    pendentes.get(id)?.(resto as ResultadoCompilacao);
    pendentes.delete(id);
  };
  worker.onerror = (ev) => {
    for (const [, resolver] of pendentes) resolver({ ok: false, erro: `O compilador travou: ${ev.message || "erro desconhecido"}`, log: [] });
    pendentes.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** Compiles `scad` once per part (the code picks the part from the `parte` variable). */
export function compilarScad(scad: string, partes: string[], limiteMs = 120_000): Promise<ResultadoCompilacao> {
  const id = ++seq;
  const w = obterWorker();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pendentes.delete(id);
      worker?.terminate();
      worker = null;
      resolve({ ok: false, erro: "Demorou demais para compilar (mais de 2 minutos). Peça um modelo mais simples.", log: [] });
    }, limiteMs);
    pendentes.set(id, (r) => {
      clearTimeout(timer);
      resolve(r);
    });
    w.postMessage({ id, scad, partes } satisfies PedidoCompilar);
  });
}
