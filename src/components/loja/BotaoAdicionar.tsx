"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { adicionarAoCarrinho } from "@/lib/loja/carrinho-local";
import { precoFinal } from "@/lib/loja/tipos";
import { disponivel, opcoesValidas, type ProdutoVitrine } from "@/lib/loja/vitrine";
import { cn } from "@/lib/utils";

/** Quick add from a product card. Products with options send the shopper to the page to choose. */
export function BotaoAdicionar({ produto, className }: { produto: ProdutoVitrine; className?: string }) {
  const [ok, setOk] = useState(false);
  const base = "flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold uppercase tracking-wide transition-colors";

  if (!disponivel(produto)) {
    return (
      <Link href={`/products/${produto.slug}`} className={cn(base, "border border-loja-line text-loja-muted hover:border-loja-ink hover:text-loja-ink", className)}>
        {precoFinal(produto) > 0 ? "Sold out — see details" : "Coming soon"}
      </Link>
    );
  }
  if (opcoesValidas(produto).length > 0) {
    return (
      <Link href={`/products/${produto.slug}`} className={cn(base, "border-2 border-loja-ink/80 text-loja-ink hover:border-loja-yellow hover:bg-loja-yellow hover:text-loja-black", className)}>
        Choose options
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        adicionarAoCarrinho({
          id: produto.id,
          slug: produto.slug,
          name: produto.name,
          price: precoFinal(produto),
          image: produto.images[0] ?? null,
          options: {},
          madeToOrder: produto.made_to_order,
          productionDays: produto.production_days,
        });
        setOk(true);
        setTimeout(() => setOk(false), 1600);
      }}
      className={cn(base, "bg-loja-yellow text-loja-black hover:bg-loja-yellow-2", className)}
    >
      {ok ? <Check size={14} strokeWidth={3} /> : <Plus size={14} strokeWidth={3} />}
      {ok ? "Added" : "Add to cart"}
    </button>
  );
}
