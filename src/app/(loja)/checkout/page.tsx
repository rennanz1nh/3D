import type { Metadata } from "next";
import { PaginaCheckout } from "@/components/loja/PaginaCheckout";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutPagina() {
  return <PaginaCheckout />;
}
