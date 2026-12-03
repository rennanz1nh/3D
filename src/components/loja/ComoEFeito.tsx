import Link from "next/link";
import { ArrowRight } from "lucide-react";

const PASSOS = [
  { n: "01", titulo: "You order", texto: "Pick a piece, size and color. Nothing sits on a shelf — your order starts the job." },
  { n: "02", titulo: "We slice & print", texto: "Printed on our Bambu Lab P2S with a 0.4 mm hardened-steel nozzle and up to 4 colors from the AMS." },
  { n: "03", titulo: "Finish & check", texto: "Supports off, edges cleaned, every layer inspected by hand before it is packed." },
  { n: "04", titulo: "Shipped to you", texto: "Wrapped tight and shipped with tracking from Florida to anywhere in the US." },
];

/** "How it's made" (Cosmetic's LearnMoreSection). */
export function ComoEFeito() {
  return (
    <section className="relative overflow-hidden border-y border-loja-line bg-loja-card py-16 md:py-24" aria-labelledby="como-titulo">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 lg:grid-cols-[1fr_1.6fr] lg:px-8">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">How it&apos;s made</p>
          <h2 id="como-titulo" className="titulo-loja mt-3 text-5xl md:text-7xl">
            Layer
            <br />
            by <span className="text-loja-yellow">layer.</span>
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-loja-muted md:text-base">
            Every Prophecy piece is printed to order in our Florida studio. That means less waste, colors you choose, and a real person checking your print before it ships.
          </p>
          <Link href="/custom-orders" className="mt-7 inline-flex items-center gap-2 rounded-full bg-loja-yellow px-6 py-3.5 text-sm font-extrabold uppercase text-loja-black hover:bg-loja-yellow-2">
            Print my idea <ArrowRight size={16} strokeWidth={3} />
          </Link>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2">
          {PASSOS.map((p, i) => (
            <li key={p.n} className={i % 2 ? "sm:translate-y-10" : ""}>
              <div className="h-full rounded-3xl border-2 border-loja-line bg-loja-bg p-6 transition-colors hover:border-loja-yellow md:p-8">
                <span className="titulo-loja contorno block text-6xl text-loja-yellow md:text-7xl">{p.n}</span>
                <p className="mt-5 text-xl font-extrabold uppercase tracking-tight">{p.titulo}</p>
                <p className="mt-2 text-sm leading-relaxed text-loja-muted">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
