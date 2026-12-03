"use client";

import { createContext, useContext } from "react";
import type { RegraFrete } from "@/lib/loja/carrinho";

export type DadosLoja = RegraFrete & { nome: string; email: string | null };

const Contexto = createContext<DadosLoja>({ nome: "Prophecy Studio", email: null, flat_shipping: 5.99, free_shipping_over: 50 });

/** Shares the few site settings client components need (shipping rule, contact e-mail). */
export function ProvedorLoja({ dados, children }: { dados: DadosLoja; children: React.ReactNode }) {
  return <Contexto.Provider value={dados}>{children}</Contexto.Provider>;
}

export const useLoja = () => useContext(Contexto);
