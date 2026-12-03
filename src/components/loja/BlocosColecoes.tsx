import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CATEGORIAS_PADRAO, type Grupo } from "@/lib/loja/vitrine";
import { cn } from "@/lib/utils";
import { ImagemLoja } from "./ImagemLoja";

type Bloco = { nome: string; href: string; imagem: string | null; texto?: string; total?: number };

/** "Shop by collection" tiles (Cosmetic's CategoryTiles). Uses the shop's own collections, then
    categories; before there are products, the default 3D categories as typographic tiles. */
export function BlocosColecoes({
  colecoes,
  categorias,
  titulo = "Shop by collection",
  limite = 6,
}: {
  colecoes: Grupo[];
  categorias: Grupo[];
  titulo?: string;
  limite?: number;
}) {
  let blocos: Bloco[] = colecoes.map((c) => ({ nome: c.nome, href: `/collections/${c.slug}`, imagem: c.imagem, total: c.total }));
  if (blocos.length < 3) blocos = [...blocos, ...categorias.map((c) => ({ nome: c.nome, href: `/products?category=${c.slug}`, imagem: c.imagem, total: c.total }))];
  if (blocos.length < 3) blocos = CATEGORIAS_PADRAO.map((c) => ({ nome: c.nome, href: `/products?category=${c.slug}`, imagem: null, texto: c.texto }));
  blocos = blocos.slice(0, limite);

  return (
    <section className="mx-auto max-w-[1600px] px-4 py-14 md:py-20 lg:px-8" aria-labelledby="colecoes-titulo">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">Find your thing</p>
          <h2 id="colecoes-titulo" className="titulo-loja mt-2 text-4xl md:text-6xl">
            {titulo}
          </h2>
        </div>
        <Link href="/collections" className="hidden shrink-0 text-sm font-bold text-loja-yellow hover:underline sm:inline">
          All collections →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {blocos.map((b, i) => {
          const amarelo = i % 3 === 0;
          return (
            <Link
              key={b.href}
              href={b.href}
              className={cn(
                "group relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-3xl p-4 md:aspect-[5/4] md:p-6",
                b.imagem ? "bg-loja-card" : amarelo ? "camadas bg-loja-yellow text-loja-black" : "border-2 border-loja-line bg-loja-card text-loja-ink",
              )}
            >
              {b.imagem && (
                <>
                  <ImagemLoja src={b.imagem} alt="" sizes="(max-width: 768px) 50vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                </>
              )}
              <span className={cn("relative text-5xl font-extrabold tabular-nums opacity-30 md:text-7xl", b.imagem && "text-loja-ink")}>{String(i + 1).padStart(2, "0")}</span>
              <span className="relative flex items-end justify-between gap-2">
                <span>
                  <span className={cn("titulo-loja block text-2xl md:text-4xl", b.imagem && "text-loja-ink")}>{b.nome}</span>
                  {(b.texto || b.total) && (
                    <span className={cn("mt-1 block text-xs font-semibold md:text-sm", b.imagem ? "text-loja-ink/80" : "opacity-70")}>
                      {b.texto ?? `${b.total} piece${b.total === 1 ? "" : "s"}`}
                    </span>
                  )}
                </span>
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform group-hover:rotate-45 md:h-12 md:w-12", amarelo && !b.imagem ? "bg-loja-black text-loja-yellow" : "bg-loja-yellow text-loja-black")}>
                  <ArrowUpRight size={20} strokeWidth={2.6} />
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
