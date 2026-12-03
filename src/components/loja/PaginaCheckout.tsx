"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Lock, Mail } from "lucide-react";
import { useCarrinho, useNoNavegador } from "@/lib/loja/carrinho-local";
import { resumoCarrinho, textoOpcoes } from "@/lib/loja/carrinho";
import { formatUSD } from "@/lib/utils";
import { BarraFreteGratis } from "./GavetaCarrinho";
import { ImagemLoja } from "./ImagemLoja";
import { CarrinhoVazio } from "./PaginaCarrinho";
import { useLoja } from "./ProvedorLoja";

type Erro = { tipo: "fechado" | "erro"; texto: string };

/** Order review + "Pay securely" → POST /api/checkout → redirect to Stripe Checkout. */
export function PaginaCheckout() {
  const linhas = useCarrinho();
  const pronto = useNoNavegador();
  const loja = useLoja();
  const r = resumoCarrinho(linhas, loja);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<Erro | null>(null);

  async function pagar() {
    setEnviando(true);
    setErro(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: linhas.map((l) => ({ id: l.id, quantity: l.quantity, options: l.options })) }),
      });
      const dados = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
      if (res.status === 503 || dados.code === "checkout_unavailable") {
        setErro({ tipo: "fechado", texto: "Online checkout opens soon." });
        setEnviando(false);
        return;
      }
      if (!res.ok || !dados.url) throw new Error(dados.error || "We couldn't start the checkout. Please try again.");
      window.location.assign(dados.url);
    } catch (e) {
      setErro({ tipo: "erro", texto: e instanceof Error ? e.message : "We couldn't start the checkout. Please try again." });
      setEnviando(false);
    }
  }

  if (!pronto) return <div className="mx-auto h-[60vh] max-w-[1600px] animate-pulse px-4" aria-busy="true" />;
  if (!linhas.length) return <CarrinhoVazio titulo="Nothing to check out" />;

  const maiorPrazo = linhas.reduce((m, l) => Math.max(m, l.madeToOrder ? l.productionDays || 3 : 1), 1);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 md:py-12 lg:px-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">Step 1 of 2 · Review</p>
      <h1 className="titulo-loja mt-2 text-5xl md:text-7xl">Checkout</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div>
          <ul className="divide-y divide-loja-line rounded-3xl border-2 border-loja-line px-4 md:px-6">
            {linhas.map((l) => (
              <li key={l.key} className="flex items-center gap-4 py-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-loja-paper">{l.image && <ImagemLoja src={l.image} alt="" sizes="64px" className="object-cover" />}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{l.name}</p>
                  <p className="text-xs text-loja-muted">
                    {l.quantity} × {formatUSD(l.price)}
                    {textoOpcoes(l.options) ? ` · ${textoOpcoes(l.options)}` : ""}
                  </p>
                </div>
                <p className="text-sm font-extrabold tabular-nums">{formatUSD(l.price * l.quantity)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-loja-muted">
            Made-to-order pieces are printed in about {maiorPrazo}–{maiorPrazo + 2} business days, then shipped with tracking.{" "}
            <Link href="/cart" className="font-bold text-loja-yellow hover:underline">
              Edit cart
            </Link>
          </p>
        </div>

        <aside className="h-fit rounded-3xl border-2 border-loja-line bg-loja-card p-6 lg:sticky lg:top-24">
          {r.temFreteGratis && <BarraFreteGratis falta={r.falta} progresso={r.progresso} />}
          <dl className="mt-5 space-y-2 text-sm">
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
              <dd className="text-loja-muted">Calculated by Stripe</dd>
            </div>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-loja-line pt-4">
            <span className="font-extrabold uppercase">Total</span>
            <span className="text-3xl font-extrabold tabular-nums">{formatUSD(r.total)}</span>
          </div>

          {erro?.tipo === "fechado" ? (
            <div className="mt-6 rounded-2xl border-2 border-loja-yellow bg-loja-bg p-4 text-sm">
              <p className="font-extrabold text-loja-yellow">Checkout opens soon — contact us</p>
              <p className="mt-1 text-loja-muted">Online payments aren&apos;t switched on yet. Send us your cart and we&apos;ll send you a secure invoice today.</p>
              <Link href="/contact-us?subject=Order%20request" className="mt-3 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-5 py-2.5 text-xs font-extrabold uppercase text-loja-black">
                <Mail size={14} /> Contact us to order
              </Link>
            </div>
          ) : (
            <>
              {erro && (
                <p role="alert" className="mt-5 flex gap-2 text-sm font-semibold text-loja-sale">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {erro.texto}
                </p>
              )}
              <button
                type="button"
                onClick={pagar}
                disabled={enviando}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-loja-yellow py-4 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2 disabled:opacity-60"
              >
                {enviando ? <Loader2 size={17} className="animate-spin" /> : <Lock size={15} strokeWidth={3} />}
                {enviando ? "Opening secure checkout…" : "Pay securely"}
              </button>
              <p className="mt-3 text-center text-xs text-loja-muted">You&apos;ll enter your US shipping address and payment on Stripe&apos;s secure page. Prices are confirmed there.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
