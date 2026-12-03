import type { Metadata } from "next";
import { Gift, Layers, Palette, Ruler } from "lucide-react";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { FormContato } from "@/components/loja/FormContato";

export const metadata: Metadata = {
  title: "Custom 3D printing orders",
  description: "Request a custom 3D print: figures, logo signs, cake toppers, gifts, replacement parts and more — printed in Florida and shipped across the US.",
  alternates: { canonical: "/custom-orders" },
};

const BENEFICIOS = [
  { icone: Palette, titulo: "Your colors", texto: "Up to 4 colors in one print with our AMS, or painted-look single colors in PLA or PETG." },
  { icone: Ruler, titulo: "Your size", texto: "From keychains to statement pieces — single parts up to about 10 × 10 × 10 in, bigger in sections." },
  { icone: Gift, titulo: "Gifts & events", texto: "Names, dates and logos on toppers, ornaments, party favors and team gifts." },
  { icone: Layers, titulo: "Bring a model", texto: "Send a link to a model you love (with a license that allows printing) or a photo and we design it." },
];

const PASSOS = ["Send the idea with a reference", "Get a quote & timeline in 1–2 business days", "Approve and pay a secure invoice", "We print, check and ship it"];

export default function EncomendaPagina() {
  return (
    <>
      <CabecalhoPagina amarelo titulo="Custom orders" sobretitulo="Your idea · our printer" texto="Got something in mind that isn't in the shop? Tell us about it and we'll quote it — no obligation." trilha={[{ nome: "Custom orders" }]} />
      <div className="mx-auto max-w-[1400px] px-4 py-12 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFICIOS.map(({ icone: I, titulo, texto }) => (
            <div key={titulo} className="rounded-3xl border-2 border-loja-line bg-loja-card p-6">
              <I className="text-loja-yellow" size={26} />
              <p className="mt-4 text-lg font-extrabold uppercase tracking-tight">{titulo}</p>
              <p className="mt-1 text-sm leading-relaxed text-loja-muted">{texto}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[360px_1fr]">
          <div>
            <h2 className="titulo-loja text-4xl md:text-5xl">How it works</h2>
            <ol className="mt-6 space-y-4">
              {PASSOS.map((p, i) => (
                <li key={p} className="flex items-center gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-loja-yellow text-base font-extrabold text-loja-black">{i + 1}</span>
                  <span className="text-sm font-bold">{p}</span>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-xs leading-relaxed text-loja-muted">
              We only print designs you own or that are licensed for it. We can&apos;t reproduce trademarked logos or characters without permission, weapons or weapon parts.
            </p>
          </div>
          <div id="request">
            <FormContato tipo="custom_order" />
          </div>
        </div>
      </div>
    </>
  );
}
