import Image from "next/image";
import Link from "next/link";
import { FormNewsletter } from "./FormNewsletter";

/** Polished empty state while the shop has no products (or Supabase is unreachable). */
export function VazioLoja({ titulo = "First drop coming soon", texto, origem = "coming-soon" }: { titulo?: string; texto?: string; origem?: string }) {
  return (
    <div className="grade-mesa relative overflow-hidden rounded-[2rem] border-2 border-loja-line px-6 py-14 text-center md:py-20">
      <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-loja-yellow md:h-28 md:w-28">
        <Image src="/marca/cheetah-preto-512.png" alt="" width={96} height={96} className="h-16 w-16 md:h-20 md:w-20" />
      </div>
      <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">The printers are warming up</p>
      <h2 className="titulo-loja mx-auto mt-3 max-w-3xl text-5xl md:text-7xl">{titulo}</h2>
      <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-loja-muted md:text-base">
        {texto ?? "Figures, busts, decor, nativity sets and keychains — printed to order in Florida. Join the drop list and get first dibs when the shop opens."}
      </p>
      <FormNewsletter origem={origem} className="mx-auto mt-7 max-w-md" />
      <p className="mt-6 text-sm text-loja-muted">
        Can&apos;t wait?{" "}
        <Link href="/custom-orders" className="font-bold text-loja-yellow hover:underline">
          Request a custom print
        </Link>
      </p>
    </div>
  );
}
