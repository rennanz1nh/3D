"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { alterarQtd, EVENTO_ABRIR_CARRINHO, tirarDoCarrinho, useCarrinho } from "@/lib/loja/carrinho-local";
import { QTD_MAXIMA, resumoCarrinho, textoOpcoes, type LinhaCarrinho } from "@/lib/loja/carrinho";
import { cn, formatUSD } from "@/lib/utils";
import { useLoja } from "./ProvedorLoja";
import { ImagemLoja } from "./ImagemLoja";

/** Free-shipping progress line, shared by the drawer and the cart page. */
export function BarraFreteGratis({ falta, progresso }: { falta: number | null; progresso: number }) {
  return (
    <div className="rounded-2xl border border-loja-line bg-loja-card p-3">
      <p className="flex items-center gap-2 text-xs font-bold text-loja-ink">
        <Truck size={15} className="text-loja-yellow" />
        {falta != null ? (
          <span>
            Add <span className="text-loja-yellow">{formatUSD(falta)}</span> for free US shipping
          </span>
        ) : (
          <span>Free US shipping unlocked</span>
        )}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-loja-card-2">
        <div className="h-full rounded-full bg-loja-yellow transition-[width] duration-500" style={{ width: `${Math.round(progresso * 100)}%` }} />
      </div>
    </div>
  );
}

export function LinhaItem({ linha, aoNavegar, compacta = false }: { linha: LinhaCarrinho; aoNavegar?: () => void; compacta?: boolean }) {
  const opcoes = textoOpcoes(linha.options);
  return (
    <div className="flex gap-3 py-4">
      <Link href={`/products/${linha.slug}`} onClick={aoNavegar} className={cn("relative shrink-0 overflow-hidden rounded-xl bg-loja-paper", compacta ? "h-20 w-20" : "h-24 w-24 md:h-28 md:w-28")}>
        {linha.image ? (
          <ImagemLoja src={linha.image} alt={linha.name} sizes="112px" className="object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-loja-black/30">
            <ShoppingBag size={26} />
          </span>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/products/${linha.slug}`} onClick={aoNavegar} className="line-clamp-2 text-sm font-bold text-loja-ink hover:text-loja-yellow">
            {linha.name}
          </Link>
          <button type="button" onClick={() => tirarDoCarrinho(linha.key)} className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-loja-muted hover:bg-loja-card-2 hover:text-loja-sale" aria-label={`Remove ${linha.name}`}>
            <Trash2 size={15} />
          </button>
        </div>
        {opcoes && <p className="mt-0.5 text-xs text-loja-muted">{opcoes}</p>}
        {linha.madeToOrder && <p className="mt-0.5 text-[11px] font-semibold text-loja-yellow/90">Made to order</p>}
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="inline-flex items-center rounded-full border border-loja-line">
            <button type="button" onClick={() => alterarQtd(linha.key, linha.quantity - 1)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-loja-card-2" aria-label={`Decrease quantity of ${linha.name}`}>
              <Minus size={13} />
            </button>
            <span className="w-7 text-center text-sm font-bold tabular-nums" aria-live="polite">
              {linha.quantity}
            </span>
            <button
              type="button"
              onClick={() => alterarQtd(linha.key, linha.quantity + 1)}
              disabled={linha.quantity >= QTD_MAXIMA}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-loja-card-2 disabled:opacity-30"
              aria-label={`Increase quantity of ${linha.name}`}
            >
              <Plus size={13} />
            </button>
          </div>
          <p className="text-sm font-extrabold tabular-nums">{formatUSD(linha.price * linha.quantity)}</p>
        </div>
      </div>
    </div>
  );
}

export function GavetaCarrinho() {
  const [aberta, setAberta] = useState(false);
  const linhas = useCarrinho();
  const loja = useLoja();
  const r = resumoCarrinho(linhas, loja);

  useEffect(() => {
    const abrir = () => setAberta(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberta(false);
    };
    window.addEventListener(EVENTO_ABRIR_CARRINHO, abrir);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener(EVENTO_ABRIR_CARRINHO, abrir);
      window.removeEventListener("keydown", esc);
    };
  }, []);

  useEffect(() => {
    if (!aberta) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [aberta]);

  const fechar = () => setAberta(false);

  return (
    <div className={cn("fixed inset-0 z-[90]", !aberta && "pointer-events-none")} aria-hidden={!aberta}>
      <div className={cn("absolute inset-0 bg-black/70 transition-opacity duration-300", aberta ? "opacity-100" : "opacity-0")} onClick={fechar} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        inert={!aberta}
        className={cn(
          "absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-loja-line bg-loja-bg shadow-2xl transition-transform duration-300 ease-out",
          aberta ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-loja-line px-5 py-4">
          <h2 className="titulo-loja text-2xl">
            Your cart <span className="text-loja-yellow">({r.itens})</span>
          </h2>
          <button type="button" onClick={fechar} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-loja-card" aria-label="Close cart">
            <X size={20} />
          </button>
        </div>

        {linhas.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-loja-yellow text-loja-black">
              <ShoppingBag size={34} strokeWidth={2.2} />
            </div>
            <p className="titulo-loja text-3xl">Nothing here yet</p>
            <p className="mt-2 text-sm text-loja-muted">Every piece is printed to order — pick one and we fire up the printer.</p>
            <Link href="/products" onClick={fechar} className="mt-6 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-6 py-3 text-sm font-extrabold uppercase text-loja-black">
              Shop the drop <ArrowRight size={16} strokeWidth={3} />
            </Link>
          </div>
        ) : (
          <>
            {r.temFreteGratis && (
              <div className="px-5 pt-4">
                <BarraFreteGratis falta={r.falta} progresso={r.progresso} />
              </div>
            )}
            <div className="flex-1 divide-y divide-loja-line overflow-y-auto px-5">
              {linhas.map((l) => (
                <LinhaItem key={l.key} linha={l} aoNavegar={fechar} compacta />
              ))}
            </div>
            <div className="border-t border-loja-line bg-loja-card px-5 pt-4 pb-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-loja-muted">Subtotal</span>
                  <span className="font-bold tabular-nums">{formatUSD(r.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-loja-muted">Shipping (US)</span>
                  <span className="font-bold tabular-nums">{r.frete === 0 ? "Free" : formatUSD(r.frete)}</span>
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-loja-line pt-3">
                <span className="text-sm font-extrabold uppercase">Total</span>
                <span className="text-2xl font-extrabold tabular-nums">{formatUSD(r.total)}</span>
              </div>
              <p className="mt-1 text-[11px] text-loja-muted">Sales tax, if any, is added at checkout.</p>
              <Link href="/checkout" onClick={fechar} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-loja-yellow py-3.5 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2">
                Checkout <ArrowRight size={16} strokeWidth={3} />
              </Link>
              <Link href="/cart" onClick={fechar} className="mt-2 block text-center text-xs font-semibold text-loja-muted underline underline-offset-4 hover:text-loja-ink">
                View full cart
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
