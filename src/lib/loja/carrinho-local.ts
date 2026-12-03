/* Browser cart: localStorage key "prophecy-cart" + window events so the header, drawer and cart page
   stay in sync. Every storage call is wrapped: private mode or blocked storage just means an
   in-memory cart for this tab. */
import { useSyncExternalStore } from "react";
import {
  adicionarLinha,
  mudarQuantidade,
  removerLinha,
  sanitizarCarrinho,
  type LinhaCarrinho,
} from "./carrinho";

export const CHAVE_CARRINHO = "prophecy-cart";
export const EVENTO_CARRINHO = "prophecy-cart-updated";
export const EVENTO_ABRIR_CARRINHO = "prophecy-cart-open";

let memoria: LinhaCarrinho[] = [];
let cacheBruto: string | null | undefined;
let cacheLinhas: LinhaCarrinho[] = [];
const VAZIO: LinhaCarrinho[] = [];

function lerBruto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_CARRINHO);
  } catch {
    return null;
  }
}

export function lerCarrinho(): LinhaCarrinho[] {
  if (typeof window === "undefined") return VAZIO;
  const bruto = lerBruto();
  if (bruto === cacheBruto) return cacheLinhas;
  cacheBruto = bruto;
  if (bruto == null) {
    cacheLinhas = memoria;
    return cacheLinhas;
  }
  try {
    cacheLinhas = sanitizarCarrinho(JSON.parse(bruto));
  } catch {
    cacheLinhas = VAZIO;
  }
  return cacheLinhas;
}

export function salvarCarrinho(linhas: LinhaCarrinho[]) {
  memoria = linhas;
  try {
    window.localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(linhas));
  } catch {
    // storage blocked: keep the in-memory copy
    cacheBruto = undefined;
  }
  window.dispatchEvent(new Event(EVENTO_CARRINHO));
}

export function adicionarAoCarrinho(item: Omit<LinhaCarrinho, "key" | "quantity">, quantidade = 1, abrirGaveta = true) {
  salvarCarrinho(adicionarLinha(lerCarrinho(), item, quantidade));
  if (abrirGaveta) window.dispatchEvent(new Event(EVENTO_ABRIR_CARRINHO));
}

export const alterarQtd = (key: string, quantidade: number) => salvarCarrinho(mudarQuantidade(lerCarrinho(), key, quantidade));
export const tirarDoCarrinho = (key: string) => salvarCarrinho(removerLinha(lerCarrinho(), key));
export const esvaziarCarrinho = () => salvarCarrinho([]);
export const abrirCarrinho = () => window.dispatchEvent(new Event(EVENTO_ABRIR_CARRINHO));

function assinar(avisar: () => void) {
  const aoArmazenar = (e: StorageEvent) => {
    if (e.key === CHAVE_CARRINHO || e.key === null) avisar();
  };
  window.addEventListener(EVENTO_CARRINHO, avisar);
  window.addEventListener("storage", aoArmazenar);
  return () => {
    window.removeEventListener(EVENTO_CARRINHO, avisar);
    window.removeEventListener("storage", aoArmazenar);
  };
}

/** Live cart lines (empty during server render and the first hydration pass). */
export function useCarrinho() {
  return useSyncExternalStore(assinar, lerCarrinho, () => VAZIO);
}

const assinarNada = () => () => {};
/** false on the server / first render, true once hydrated in the browser. */
export function useNoNavegador() {
  return useSyncExternalStore(assinarNada, () => true, () => false);
}
