import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Banner } from "@/lib/loja/tipos";
import { ImagemLoja } from "./ImagemLoja";

/** Banner between product rows (placement "mid"); defaults to the custom-order pitch. */
export function BannerMeio({ banner }: { banner?: Banner | null }) {
  if (banner?.image_url) {
    const conteudo = (
      <div className="relative flex min-h-[180px] items-center overflow-hidden rounded-3xl bg-loja-card md:min-h-[240px]">
        <ImagemLoja src={banner.image_url} alt={banner.title ?? ""} sizes="(max-width: 1600px) 100vw, 1600px" className="object-cover" />
        <span className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent" />
        <div className="relative max-w-xl p-6 md:p-10">
          {banner.title && <p className="titulo-loja text-3xl text-loja-ink md:text-5xl">{banner.title}</p>}
          {banner.subtitle && <p className="mt-2 text-sm text-loja-ink/85">{banner.subtitle}</p>}
          {banner.link_url && (
            <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-5 py-2.5 text-xs font-extrabold uppercase text-loja-black">
              {banner.cta || "Shop now"} <ArrowRight size={14} strokeWidth={3} />
            </span>
          )}
        </div>
      </div>
    );
    return banner.link_url ? <Link href={banner.link_url}>{conteudo}</Link> : conteudo;
  }
  return (
    <Link href="/custom-orders" className="camadas group flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl bg-loja-yellow p-6 text-loja-black md:flex-row md:items-center md:p-10">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.3em]">Custom orders</p>
        <p className="titulo-loja mt-2 text-4xl md:text-6xl">Your idea. Our printer.</p>
        <p className="mt-2 max-w-lg text-sm font-medium">Send a sketch, a photo or a link to a model — we quote it, print it and ship it.</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-loja-black px-6 py-3.5 text-sm font-extrabold uppercase text-loja-yellow transition-transform group-hover:translate-x-1">
        Get a quote <ArrowRight size={16} strokeWidth={3} />
      </span>
    </Link>
  );
}
