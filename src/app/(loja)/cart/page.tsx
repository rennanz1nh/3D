import type { Metadata } from "next";
import { PaginaCarrinho } from "@/components/loja/PaginaCarrinho";

export const metadata: Metadata = { title: "Your cart", robots: { index: false, follow: true } };

export default function CarrinhoPagina() {
  return <PaginaCarrinho />;
}
