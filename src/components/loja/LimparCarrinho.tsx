"use client";

import { useEffect } from "react";
import { esvaziarCarrinho } from "@/lib/loja/carrinho-local";

/** Empties the cart once the order is paid (success page). */
export function LimparCarrinho() {
  useEffect(() => {
    esvaziarCarrinho();
  }, []);
  return null;
}
