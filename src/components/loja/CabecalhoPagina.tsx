import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Bold page title band with breadcrumbs (Cosmetic's PageBanner, typographic). */
export function CabecalhoPagina({
  titulo,
  sobretitulo,
  texto,
  trilha = [],
  amarelo = false,
  children,
}: {
  titulo: string;
  sobretitulo?: string;
  texto?: string | null;
  trilha?: { nome: string; href?: string }[];
  amarelo?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className={cn("border-b", amarelo ? "camadas border-loja-black bg-loja-yellow text-loja-black" : "grade-mesa border-loja-line")}>
      <div className="mx-auto max-w-[1600px] px-4 pt-6 pb-10 md:pt-8 md:pb-14 lg:px-8">
        <nav aria-label="Breadcrumb" className={cn("flex flex-wrap items-center gap-1 text-xs font-semibold", amarelo ? "text-loja-black/70" : "text-loja-muted")}>
          <Link href="/" className="hover:underline">
            Home
          </Link>
          {trilha.map((t) => (
            <span key={t.nome} className="flex items-center gap-1">
              <ChevronRight size={12} />
              {t.href ? (
                <Link href={t.href} className="hover:underline">
                  {t.nome}
                </Link>
              ) : (
                <span aria-current="page">{t.nome}</span>
              )}
            </span>
          ))}
        </nav>
        {sobretitulo && <p className={cn("mt-6 text-xs font-extrabold uppercase tracking-[0.3em]", amarelo ? "" : "text-loja-yellow")}>{sobretitulo}</p>}
        <h1 className={cn("titulo-loja text-4xl break-words sm:text-5xl md:text-7xl xl:text-8xl", sobretitulo ? "mt-2" : "mt-6")}>{titulo}</h1>
        {texto && <p className={cn("mt-4 max-w-2xl text-sm leading-relaxed md:text-base", amarelo ? "font-medium" : "text-loja-muted")}>{texto}</p>}
        {children}
      </div>
    </section>
  );
}
