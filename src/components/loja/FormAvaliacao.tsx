"use client";

import { useState, useTransition } from "react";
import { Loader2, Star } from "lucide-react";
import { enviarAvaliacao } from "@/app/(loja)/acoes";
import { cn } from "@/lib/utils";

const ROTULOS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Review form: tap a star, then the fields open. Reviews are saved unapproved and published by the studio. */
export function FormAvaliacao({ productId }: { productId: string }) {
  const [nota, setNota] = useState(0);
  const [sobre, setSobre] = useState(0);
  const [nome, setNome] = useState("");
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [site, setSite] = useState("");
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState(false);
  const [enviando, iniciar] = useTransition();
  const aberto = nota > 0;
  const mostrada = sobre || nota;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    iniciar(async () => {
      const r = await enviarAvaliacao({ productId, rating: nota, name: nome, title: titulo, body: texto, website: site });
      if (r.ok) setFeito(true);
      else setErro(r.erro);
    });
  }

  if (feito) {
    return (
      <div className="rounded-2xl border-2 border-loja-yellow bg-loja-card p-5 text-sm">
        <p className="font-extrabold">Thanks for the review!</p>
        <p className="mt-1 text-loja-muted">It will show up here as soon as the studio approves it.</p>
      </div>
    );
  }

  const campo = "mt-1 w-full rounded-xl border-2 border-loja-line bg-loja-card px-3 py-2.5 text-sm text-loja-ink outline-none focus:border-loja-yellow";

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div>
        <p className="mb-2 text-sm font-bold">{aberto ? "Your rating" : "Tap a star to review this piece"}</p>
        <div className="flex items-center gap-1" onMouseLeave={() => setSobre(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setNota(n)}
              onMouseEnter={() => setSobre(n)}
              onFocus={() => setSobre(n)}
              onBlur={() => setSobre(0)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              aria-pressed={nota === n}
              className={cn("transition-transform hover:scale-110", n <= mostrada ? "text-loja-yellow" : "text-white/15")}
            >
              <Star size={32} fill="currentColor" strokeWidth={0} />
            </button>
          ))}
          {aberto && <span className="ml-2 text-sm text-loja-muted">{ROTULOS[nota]}</span>}
        </div>
      </div>

      <div className={cn("grid transition-[grid-template-rows,opacity] duration-300", aberto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} inert={!aberto} aria-hidden={!aberto}>
        <div className="overflow-hidden">
          <div className="space-y-4 pt-1">
            <label className="block text-sm font-semibold">
              Name
              <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} required autoComplete="given-name" />
            </label>
            <label className="block text-sm font-semibold">
              Title <span className="font-normal text-loja-muted">(optional)</span>
              <input className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} />
            </label>
            <label className="block text-sm font-semibold">
              Your review
              <textarea className={cn(campo, "min-h-[110px]")} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} required />
            </label>
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={site} onChange={(e) => setSite(e.target.value)} name="website" />
            {erro && (
              <p role="alert" className="text-sm font-semibold text-loja-sale">
                {erro}
              </p>
            )}
            <button type="submit" disabled={enviando} className="inline-flex items-center gap-2 rounded-full bg-loja-yellow px-7 py-3 text-sm font-extrabold uppercase text-loja-black hover:bg-loja-yellow-2 disabled:opacity-60">
              {enviando && <Loader2 size={16} className="animate-spin" />} Submit review
            </button>
            <p className="text-xs text-loja-muted">Reviews are checked before they are published. Links are not allowed.</p>
          </div>
        </div>
      </div>
    </form>
  );
}
