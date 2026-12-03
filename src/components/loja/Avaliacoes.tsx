import type { Avaliacao } from "@/lib/loja/tipos";
import type { NotaProduto } from "@/lib/loja/vitrine";
import { fmtData } from "@/lib/utils";
import { Estrelas } from "./Estrelas";
import { FormAvaliacao } from "./FormAvaliacao";

/** Approved reviews + the review form (Cosmetic's ReviewsSection). */
export function Avaliacoes({ productId, avaliacoes, nota }: { productId: string; avaliacoes: Avaliacao[]; nota: NotaProduto | null }) {
  const barras = [5, 4, 3, 2, 1].map((n) => ({ n, total: avaliacoes.filter((a) => a.rating === n).length }));
  return (
    <section id="reviews" className="mx-auto max-w-[1600px] scroll-mt-24 px-4 py-14 lg:px-8" aria-labelledby="reviews-titulo">
      <div className="grid gap-10 border-t-2 border-loja-line pt-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <h2 id="reviews-titulo" className="titulo-loja text-4xl md:text-5xl">
            Reviews
          </h2>
          {nota ? (
            <div className="mt-5">
              <div className="flex items-center gap-4">
                <span className="text-6xl font-extrabold tabular-nums">{nota.media.toFixed(1)}</span>
                <div>
                  <Estrelas valor={nota.media} tamanho={20} />
                  <p className="mt-1 text-xs text-loja-muted">
                    Based on {nota.total} review{nota.total === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <div className="mt-5 max-w-xs space-y-1.5">
                {barras.map((b) => (
                  <div key={b.n} className="flex items-center gap-2 text-xs">
                    <span className="w-3 font-bold">{b.n}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-loja-card-2">
                      <div className="h-full rounded-full bg-loja-yellow" style={{ width: `${avaliacoes.length ? (b.total / avaliacoes.length) * 100 : 0}%` }} />
                    </div>
                    <span className="w-6 text-right text-loja-muted tabular-nums">{b.total}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-loja-muted">No reviews yet. Got this piece? Be the first to tell everyone how it turned out.</p>
          )}
          <div className="mt-8">
            <FormAvaliacao productId={productId} />
          </div>
        </div>
        <div>
          {avaliacoes.length > 0 && (
            <ul className="space-y-4">
              {avaliacoes.map((a) => (
                <li key={a.id} className="rounded-2xl border border-loja-line bg-loja-card p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Estrelas valor={a.rating} tamanho={14} />
                    {a.title && <span className="text-sm font-extrabold">{a.title}</span>}
                  </div>
                  {a.body && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-loja-ink/85">{a.body}</p>}
                  <p className="mt-3 text-xs text-loja-muted">
                    {a.author_name} · {fmtData(a.created_at.slice(0, 10))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
