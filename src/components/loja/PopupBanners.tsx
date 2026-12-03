"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import type { Banner } from "@/lib/loja/tipos";
import { ImagemLoja } from "./ImagemLoja";
import { FormNewsletter } from "./FormNewsletter";

const chave = (id: string) => `prophecy-popup-dismissed:${id}`;
const PAGINAS_SEM_POPUP = ["/checkout", "/cart"];

function dispensado(id: string) {
  try {
    return window.sessionStorage.getItem(chave(id)) === "1";
  } catch {
    return false;
  }
}

/** Shows the first active "popup" banner once per browser session (a few seconds after landing).
    A banner without a link becomes a newsletter sign-up. */
export function PopupBanners({ banners }: { banners: Banner[] }) {
  const caminho = usePathname();
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    if (!banners.length || PAGINAS_SEM_POPUP.some((p) => caminho.startsWith(p))) return;
    const t = setTimeout(() => setBanner(banners.find((b) => !dispensado(b.id)) ?? null), 4000);
    return () => clearTimeout(t);
  }, [banners, caminho]);

  useEffect(() => {
    if (!banner) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") fecharBanner(banner, setBanner);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [banner]);

  if (!banner) return null;
  const fechar = () => fecharBanner(banner, setBanner);

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/75" onClick={fechar} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={banner.title ?? "Offer"} className="subir relative grid w-full max-w-3xl overflow-hidden rounded-3xl border-2 border-loja-yellow bg-loja-bg shadow-2xl sm:grid-cols-[1.1fr_1fr]">
        <button type="button" onClick={fechar} className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-loja-black/80 text-loja-ink hover:bg-loja-black" aria-label="Close">
          <X size={18} />
        </button>
        <div className="camadas relative aspect-[4/3] bg-loja-yellow sm:aspect-auto sm:min-h-[340px]">
          {banner.image_url ? (
            <ImagemLoja src={banner.image_url} alt={banner.title ?? ""} sizes="(max-width: 640px) 100vw, 420px" className="object-cover" />
          ) : (
            <span className="titulo-loja absolute inset-0 flex items-center justify-center p-6 text-center text-6xl text-loja-black">Fresh off the printer</span>
          )}
        </div>
        <div className="flex flex-col justify-center gap-3 p-6 sm:p-8">
          {banner.title && <p className="titulo-loja text-3xl sm:text-4xl">{banner.title}</p>}
          {banner.subtitle && <p className="text-sm leading-relaxed text-loja-muted">{banner.subtitle}</p>}
          {banner.link_url ? (
            <Link href={banner.link_url} onClick={fechar} className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-loja-yellow px-6 py-3 text-sm font-extrabold uppercase text-loja-black hover:bg-loja-yellow-2">
              {banner.cta || "Shop now"} <ArrowRight size={16} strokeWidth={3} />
            </Link>
          ) : (
            <FormNewsletter origem="popup" className="mt-2" textoBotao={banner.cta || "Join"} />
          )}
        </div>
      </div>
    </div>
  );
}

function fecharBanner(b: Banner, set: (v: Banner | null) => void) {
  try {
    window.sessionStorage.setItem(chave(b.id), "1");
  } catch {
    // storage blocked: it just closes for now
  }
  set(null);
}
