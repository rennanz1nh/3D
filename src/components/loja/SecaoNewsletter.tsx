import Image from "next/image";
import { FormNewsletter } from "./FormNewsletter";

/** Big yellow sign-up block (Cosmetic's NewsletterSection). */
export function SecaoNewsletter() {
  return (
    <section className="px-4 py-14 md:py-20" aria-labelledby="newsletter-titulo">
      <div className="camadas relative mx-auto max-w-[1600px] overflow-hidden rounded-[2rem] bg-loja-yellow px-6 py-12 text-loja-black md:px-14 md:py-16">
        <Image
          src="/marca/cheetah-preto-512.png"
          alt=""
          width={512}
          height={512}
          className="pointer-events-none absolute -right-16 -bottom-20 h-72 w-72 opacity-15 md:right-6 md:-bottom-10 md:h-[26rem] md:w-[26rem] md:opacity-25"
        />
        <div className="relative max-w-2xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.3em]">The drop list</p>
          <h2 id="newsletter-titulo" className="titulo-loja mt-3 text-5xl md:text-7xl">
            Be first
            <br />
            off the plate.
          </h2>
          <p className="mt-4 max-w-md text-sm font-medium md:text-base">
            New prints, limited colorways and studio-only deals — straight to your inbox. No spam, unsubscribe anytime.
          </p>
          <FormNewsletter origem="home" tema="amarelo" className="mt-6 max-w-md" />
        </div>
      </div>
    </section>
  );
}
