import { Palette, Printer, ShieldCheck, Truck } from "lucide-react";

const ITENS = [
  { icone: Printer, titulo: "Made to order in Florida", texto: "Every piece is printed for you on our Bambu Lab P2S — no warehouse shelves." },
  { icone: ShieldCheck, titulo: "PLA & PETG, built to last", texto: "Tough, plant-based PLA for detail; PETG when it needs to take a hit." },
  { icone: Palette, titulo: "Custom colors", texto: "Pick a color option or ask for your own palette — multi-color prints welcome." },
  { icone: Truck, titulo: "Ships across the US", texto: "Packed with care and tracked to your door, anywhere in the 50 states." },
];

/** "Why us" strip (the Cosmetic "Trusted by" band, adapted to 3D printing). */
export function PorQueNos() {
  return (
    <section className="border-y border-loja-line bg-loja-card" aria-labelledby="por-que-nos">
      <h2 id="por-que-nos" className="sr-only">
        Why Prophecy Studio
      </h2>
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-px bg-loja-line sm:grid-cols-2 lg:grid-cols-4">
        {ITENS.map(({ icone: Icone, titulo, texto }) => (
          <div key={titulo} className="flex gap-4 bg-loja-card px-5 py-6 md:px-8 md:py-8">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-loja-yellow text-loja-black">
              <Icone size={22} strokeWidth={2.4} />
            </span>
            <div>
              <p className="text-sm font-extrabold uppercase tracking-tight">{titulo}</p>
              <p className="mt-1 text-sm leading-relaxed text-loja-muted">{texto}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
