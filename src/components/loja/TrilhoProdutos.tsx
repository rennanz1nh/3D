"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { NotaProduto, ProdutoVitrine } from "@/lib/loja/vitrine";
import { CartaoProduto } from "./CartaoProduto";

/** Horizontal product rail with arrows (Cosmetic's ClearanceCarousel). */
export function TrilhoProdutos({
  titulo,
  sobretitulo,
  produtos,
  notas = {},
  verTudo,
}: {
  titulo: string;
  sobretitulo?: string;
  produtos: ProdutoVitrine[];
  notas?: Record<string, NotaProduto>;
  verTudo?: { href: string; texto: string };
}) {
  const trilho = useRef<HTMLDivElement>(null);
  if (!produtos.length) return null;
  const rolar = (dir: 1 | -1) => trilho.current?.scrollBy({ left: dir * Math.max(280, trilho.current.clientWidth * 0.8), behavior: "smooth" });

  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto max-w-[1600px] px-4 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            {sobretitulo && <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">{sobretitulo}</p>}
            <h2 className="titulo-loja mt-2 text-4xl md:text-6xl">{titulo}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {verTudo && (
              <Link href={verTudo.href} className="mr-2 hidden items-center gap-1.5 text-sm font-bold text-loja-yellow hover:underline sm:inline-flex">
                {verTudo.texto} <ArrowRight size={15} />
              </Link>
            )}
            <button type="button" onClick={() => rolar(-1)} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-loja-line hover:border-loja-yellow hover:text-loja-yellow" aria-label="Scroll left">
              <ChevronLeft size={20} />
            </button>
            <button type="button" onClick={() => rolar(1)} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-loja-line hover:border-loja-yellow hover:text-loja-yellow" aria-label="Scroll right">
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div ref={trilho} className="sem-barra -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:gap-5">
          {produtos.map((p) => (
            <CartaoProduto key={p.id} produto={p} nota={notas[p.id]} className="w-[62vw] max-w-[260px] shrink-0 snap-start sm:w-[240px]" />
          ))}
        </div>
        {verTudo && (
          <Link href={verTudo.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-loja-yellow sm:hidden">
            {verTudo.texto} <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </section>
  );
}
