import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PenTool } from "lucide-react";
import type { Banner } from "@/lib/loja/tipos";
import { HeroCarrossel } from "./HeroCarrossel";

/** Home hero: the admin's "hero" banners when there are any, otherwise the bold default with a
    CSS-only 3D print spinning on the bed (no WebGL, so it costs nothing on phones). */
export function Hero({ banners, tagline }: { banners: Banner[]; tagline: string | null }) {
  const comImagem = banners.filter((b) => b.image_url);
  if (comImagem.length) return <HeroCarrossel banners={comImagem} />;

  return (
    <section className="grade-mesa relative overflow-hidden border-b border-loja-line">
      <div className="pointer-events-none absolute -top-40 -right-40 h-[32rem] w-[32rem] rounded-full bg-loja-yellow/10 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-[1600px] items-center gap-6 px-4 pt-10 pb-14 lg:grid-cols-[1.25fr_1fr] md:pt-16 md:pb-20 lg:px-8">
        <div className="entrar">
          <p className="inline-flex items-center gap-2 rounded-full border border-loja-line bg-loja-card px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-loja-yellow">
            <span className="h-2 w-2 animate-pulse rounded-full bg-loja-yellow" /> Printing now in Florida
          </p>
          <h1 className="titulo-loja mt-5 text-[11vw] sm:text-7xl md:text-8xl lg:text-[4.5rem] xl:text-[5.5rem] 2xl:text-[7rem]">
            <span className="contorno block">Printed</span>
            <span className="block text-loja-yellow">bold.</span>
            <span className="block">Made yours.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-loja-muted md:text-lg">
            {tagline && tagline.length > 60 ? tagline : "3D printed figures, busts, decor and gifts — printed to order in Florida and shipped across the US."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-loja-yellow px-7 py-4 text-sm font-extrabold uppercase tracking-wide text-loja-black shadow-[0_8px_0_0_#8a6a00] transition-transform hover:translate-y-0.5 hover:shadow-[0_5px_0_0_#8a6a00]">
              Shop the drop <ArrowRight size={18} strokeWidth={3} />
            </Link>
            <Link href="/custom-orders" className="inline-flex items-center gap-2 rounded-full border-2 border-loja-ink px-7 py-4 text-sm font-extrabold uppercase tracking-wide hover:bg-loja-ink hover:text-loja-black">
              <PenTool size={16} strokeWidth={2.6} /> Custom print
            </Link>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3 border-t border-loja-line pt-6">
            {[
              ["0.4 mm", "nozzle precision"],
              ["4", "colors per print"],
              ["50", "states we ship to"],
            ].map(([n, t]) => (
              <div key={t}>
                <dt className="sr-only">{t}</dt>
                <dd className="text-2xl font-extrabold text-loja-ink md:text-3xl">{n}</dd>
                <dd className="text-[11px] font-semibold uppercase tracking-wide text-loja-muted">{t}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="cena-3d relative flex h-[300px] items-center justify-center sm:h-[380px] md:h-[460px]" aria-hidden>
          {/* gantry + nozzle */}
          <div className="absolute top-4 left-1/2 h-2 w-[260px] -translate-x-1/2 rounded-full bg-loja-card-2 md:top-2 md:w-[340px]" />
          <div className="bico absolute top-4 left-1/2 -ml-5 flex flex-col items-center md:top-2">
            <div className="h-9 w-10 rounded-md border-2 border-loja-black bg-loja-ink" />
            <div className="h-3 w-3 bg-loja-yellow [clip-path:polygon(0_0,100%_0,50%_100%)]" />
          </div>
          <div className="flutuar mt-10 [--lado:150px] sm:[--lado:190px] md:[--lado:230px]">
            <div className="peca-3d">
              {["f1", "f2", "f3", "f4", "f5", "f6"].map((f) => (
                <div key={f} className={`face ${f}`}>
                  {(f === "f1" || f === "f2") && <Image src="/marca/cheetah-preto-512.png" alt="" width={160} height={160} className="h-3/4 w-3/4 object-contain" priority={f === "f1"} />}
                </div>
              ))}
            </div>
          </div>
          {/* print bed */}
          <div className="absolute bottom-6 left-1/2 h-4 w-[280px] -translate-x-1/2 rounded-md bg-gradient-to-b from-loja-card-2 to-loja-card shadow-[0_20px_40px_-10px_rgba(255,196,0,0.35)] md:w-[360px]" />
          <div className="sombra-peca absolute bottom-10 left-1/2 h-3 w-40 -translate-x-1/2 rounded-full bg-black/60 blur-md" />
        </div>
      </div>
    </section>
  );
}
