import { Fragment } from "react";

/** Thin yellow announcement marquee at the very top (site_settings.announcement). */
export function BarraAnuncio({ textos }: { textos: string[] }) {
  const itens = textos.filter(Boolean);
  if (!itens.length) return null;
  // Repeat so one copy is always wider than the screen; the second copy makes the loop seamless.
  const faixa = Array.from({ length: Math.max(2, Math.ceil(8 / itens.length)) }, () => itens).flat();
  const copia = (oculto: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={oculto || undefined}>
      {faixa.map((t, i) => (
        <Fragment key={i}>
          <span className="px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap">{t}</span>
          <span className="text-[10px]" aria-hidden>
            ◆
          </span>
        </Fragment>
      ))}
    </div>
  );
  return (
    <div className="relative overflow-hidden bg-loja-yellow py-2 text-loja-black">
      <p className="sr-only">{itens.join(". ")}</p>
      <div className="flex w-max animate-loja-marquee hover:[animation-play-state:paused]" aria-hidden>
        {copia(false)}
        {copia(true)}
      </div>
    </div>
  );
}

/** Big bold ticker band (Cosmetic's MarqueeTicker) — huge words between the home sections. */
export function FaixaGigante({ palavras, invertida = false }: { palavras: string[]; invertida?: boolean }) {
  const faixa = [...palavras, ...palavras, ...palavras];
  const copia = (oculto: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={oculto || undefined}>
      {faixa.map((t, i) => (
        <Fragment key={i}>
          <span className={i % 2 ? "contorno" : ""}>{t}</span>
          <span className="mx-5 inline-block h-3 w-3 rotate-45 bg-current md:mx-8 md:h-4 md:w-4" aria-hidden />
        </Fragment>
      ))}
    </div>
  );
  return (
    <div
      className={
        invertida
          ? "-rotate-1 overflow-hidden border-y-4 border-loja-yellow bg-loja-bg py-3 text-loja-yellow md:py-4"
          : "rotate-1 overflow-hidden border-y-4 border-loja-black bg-loja-yellow py-3 text-loja-black md:py-4"
      }
    >
      <div className="titulo-loja flex w-max animate-loja-marquee-rapido text-4xl md:text-6xl" aria-hidden>
        {copia(false)}
        {copia(true)}
      </div>
    </div>
  );
}
