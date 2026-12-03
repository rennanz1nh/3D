import type { ReactNode } from "react";
import { CabecalhoPagina } from "./CabecalhoPagina";

export type SecaoLegal = { titulo: string; corpo: ReactNode[] };

/** Policy page layout (Cosmetic's LegalPageLayout): heading column + text column. */
export function PaginaLegal({ titulo, atualizado, resumo, secoes }: { titulo: string; atualizado: string; resumo?: string; secoes: SecaoLegal[] }) {
  return (
    <>
      <CabecalhoPagina titulo={titulo} sobretitulo={`Last updated ${atualizado}`} texto={resumo} trilha={[{ nome: titulo }]} />
      <div className="mx-auto max-w-5xl px-4 py-12 md:py-16">
        <div className="space-y-10">
          {secoes.map((s) => (
            <section key={s.titulo} className="grid gap-3 border-b border-loja-line pb-10 last:border-0 md:grid-cols-[240px_1fr] md:gap-10">
              <h2 className="text-base font-extrabold uppercase tracking-tight text-loja-yellow">{s.titulo}</h2>
              <div className="texto-longo text-sm leading-relaxed text-loja-ink/85">
                {s.corpo.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
