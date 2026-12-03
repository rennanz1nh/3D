"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { assinarNewsletter } from "@/app/(loja)/acoes";
import { cn } from "@/lib/utils";

/** E-mail sign-up used by the big newsletter block, the footer, the empty states and the popup. */
export function FormNewsletter({
  origem,
  tema = "escuro",
  className,
  textoBotao = "Join the drop list",
}: {
  origem: string;
  tema?: "escuro" | "amarelo";
  className?: string;
  textoBotao?: string;
}) {
  const [email, setEmail] = useState("");
  const [site, setSite] = useState("");
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const amarelo = tema === "amarelo";

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const r = await assinarNewsletter({ email, source: origem, website: site });
      if (r.ok) setFeito(true);
      else setErro(r.erro);
    });
  }

  if (feito) {
    return (
      <p role="status" className={cn("flex items-center gap-2 text-sm font-semibold", amarelo ? "text-loja-black" : "text-loja-yellow", className)}>
        <Check size={18} strokeWidth={3} /> You&apos;re on the list. First dibs on every drop.
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className={cn("w-full", className)} noValidate>
      <div
        className={cn(
          "flex w-full items-stretch overflow-hidden rounded-full border-2 p-1",
          amarelo ? "border-loja-black bg-loja-yellow" : "border-loja-line bg-loja-card focus-within:border-loja-yellow",
        )}
      >
        <label className="sr-only" htmlFor={`news-${origem}`}>
          Email address
        </label>
        <input
          id={`news-${origem}`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className={cn(
            "min-w-0 flex-1 bg-transparent px-4 text-sm outline-none focus-visible:outline-none",
            amarelo ? "text-loja-black placeholder:text-loja-black/55" : "text-loja-ink placeholder:text-loja-muted",
          )}
        />
        <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={site} onChange={(e) => setSite(e.target.value)} className="hidden" name="website" />
        <button
          type="submit"
          disabled={enviando}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide transition-colors disabled:opacity-60 sm:px-5",
            amarelo ? "bg-loja-black text-loja-yellow hover:bg-black" : "bg-loja-yellow text-loja-black hover:bg-loja-yellow-2",
          )}
        >
          {enviando ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} strokeWidth={3} />}
          <span className="hidden sm:inline">{textoBotao}</span>
          <span className="sm:hidden">Join</span>
        </button>
      </div>
      {erro && (
        <p role="alert" className={cn("mt-2 text-xs font-medium", amarelo ? "text-loja-black" : "text-loja-sale")}>
          {erro}
        </p>
      )}
    </form>
  );
}
