import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = { title: "Checkout canceled", robots: { index: false, follow: false } };

export default function CheckoutCanceladoPagina() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">No charge made</p>
      <h1 className="titulo-loja mt-3 text-5xl md:text-7xl">Checkout canceled</h1>
      <p className="mt-4 text-sm text-loja-muted">Your cart is still saved. Questions about sizes, colors or shipping? We&apos;re happy to help.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/cart" className="inline-flex items-center gap-2 rounded-full bg-loja-yellow px-6 py-3 text-sm font-extrabold uppercase text-loja-black">
          <ArrowLeft size={16} strokeWidth={3} /> Back to cart
        </Link>
        <Link href="/contact-us" className="rounded-full border-2 border-loja-ink px-6 py-3 text-sm font-extrabold uppercase">
          Ask a question
        </Link>
      </div>
    </div>
  );
}
