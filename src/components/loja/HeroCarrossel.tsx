"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Banner } from "@/lib/loja/tipos";
import { cn } from "@/lib/utils";
import { ImagemLoja } from "./ImagemLoja";

/** Rotates the active "hero" banners (6 s each), same frame for every photo. */
export function HeroCarrossel({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  const n = banners.length;

  useEffect(() => {
    if (n <= 1 || pausado) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), 6000);
    return () => clearTimeout(t);
  }, [i, n, pausado]);

  return (
    <section
      className="relative overflow-hidden border-b border-loja-line bg-loja-black"
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      {!banners[0]?.title && <h1 className="sr-only">Prophecy Studio — 3D printed collectibles &amp; decor</h1>}
      <div className="relative h-[72vh] max-h-[720px] min-h-[440px] w-full">
        {banners.map((b, k) => (
          <div
            key={b.id}
            className={cn("absolute inset-0 transition-opacity duration-700", k === i ? "opacity-100" : "pointer-events-none opacity-0")}
            aria-hidden={k !== i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${k + 1} of ${n}`}
          >
            <ImagemLoja src={b.image_url!} alt={b.title ?? ""} sizes="100vw" priority={k === 0} className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10 md:bg-gradient-to-r md:from-black/90 md:via-black/40 md:to-transparent" />
            <div className="relative mx-auto flex h-full max-w-[1600px] flex-col justify-end px-4 pb-16 md:justify-center md:pb-0 lg:px-8">
              <div className="max-w-2xl">
                {b.title &&
                  (k === 0 ? (
                    <h1 className="titulo-loja text-5xl text-loja-ink md:text-8xl">{b.title}</h1>
                  ) : (
                    <p className="titulo-loja text-5xl text-loja-ink md:text-8xl">{b.title}</p>
                  ))}
                {b.subtitle && <p className="mt-4 max-w-lg text-base text-loja-ink/85 md:text-lg">{b.subtitle}</p>}
                {b.link_url && (
                  <Link href={b.link_url} tabIndex={k === i ? 0 : -1} className="mt-7 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-7 py-4 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2">
                    {b.cta || "Shop now"} <ArrowRight size={18} strokeWidth={3} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="absolute right-4 bottom-5 flex items-center gap-2 lg:right-8">
          <button type="button" onClick={() => setI((x) => (x - 1 + n) % n)} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-loja-ink hover:bg-loja-yellow hover:text-loja-black" aria-label="Previous slide">
            <ChevronLeft size={18} />
          </button>
          {banners.map((b, k) => (
            <button key={b.id} type="button" onClick={() => setI(k)} aria-label={`Show slide ${k + 1}`} aria-current={k === i} className={cn("h-2 rounded-full transition-all", k === i ? "w-8 bg-loja-yellow" : "w-2 bg-white/40 hover:bg-white/70")} />
          ))}
          <button type="button" onClick={() => setI((x) => (x + 1) % n)} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-loja-ink hover:bg-loja-yellow hover:text-loja-black" aria-label="Next slide">
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
