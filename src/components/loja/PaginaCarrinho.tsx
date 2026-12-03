"use client";

import Link from "next/link";
import { ArrowRight, Lock, ShoppingBag } from "lucide-react";
import { useCarrinho, useNoNavegador } from "@/lib/loja/carrinho-local";
import { resumoCarrinho } from "@/lib/loja/carrinho";
import { formatUSD } from "@/lib/utils";
import { BarraFreteGratis, LinhaItem } from "./GavetaCarrinho";
import { useLoja } from "./ProvedorLoja";

export function CarrinhoVazio({ titulo = "Your cart is empty" }: { titulo?: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-loja-yellow text-loja-black">
        <ShoppingBag size={34} />
      </div>
      <h1 className="titulo-loja mt-6 text-5xl md:text-6xl">{titulo}</h1>
      <p className="mt-3 text-sm text-loja-muted">Find something bold — every piece is printed to order just for you.</p>
      <Link href="/products" className="mt-7 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-7 py-3.5 text-sm font-extrabold uppercase text-loja-black">
        Shop the drop <ArrowRight size={16} strokeWidth={3} />
      </Link>
    </div>
  );
}

export function PaginaCarrinho() {
  const linhas = useCarrinho();
  const pronto = useNoNavegador();
  const loja = useLoja();
  const r = resumoCarrinho(linhas, loja);

  if (!pronto) return <div className="mx-auto h-[60vh] max-w-[1600px] animate-pulse px-4" aria-busy="true" />;
  if (!linhas.length) return <CarrinhoVazio />;

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:py-12 lg:px-8">
      <h1 className="titulo-loja text-5xl md:text-7xl">
        Your cart <span className="text-loja-yellow">({r.itens})</span>
      </h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {r.temFreteGratis && <BarraFreteGratis falta={r.falta} progresso={r.progresso} />}
          <div className="mt-2 divide-y divide-loja-line">
            {linhas.map((l) => (
              <LinhaItem key={l.key} linha={l} />
            ))}
          </div>
          <Link href="/products" className="mt-4 inline-block text-sm font-bold text-loja-yellow hover:underline">
            ← Keep shopping
          </Link>
        </div>
        <aside className="h-fit rounded-3xl border-2 border-loja-line bg-loja-card p-6 lg:sticky lg:top-24">
          <h2 className="text-sm font-extrabold uppercase tracking-[0.2em]">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-loja-muted">Subtotal</dt>
              <dd className="font-bold tabular-nums">{formatUSD(r.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-loja-muted">US shipping</dt>
              <dd className="font-bold tabular-nums">{r.frete === 0 ? "Free" : formatUSD(r.frete)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-loja-muted">Sales tax</dt>
              <dd className="text-loja-muted">At checkout</dd>
            </div>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-loja-line pt-4">
            <span className="font-extrabold uppercase">Total</span>
            <span className="text-3xl font-extrabold tabular-nums">{formatUSD(r.total)}</span>
          </div>
          <Link href="/checkout" className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-loja-yellow py-4 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2">
            <Lock size={15} strokeWidth={3} /> Proceed to checkout
          </Link>
          <p className="mt-3 text-center text-xs text-loja-muted">Secure payment by Stripe · cards, Apple Pay &amp; Google Pay</p>
        </aside>
      </div>
    </div>
  );
}
