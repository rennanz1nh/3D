"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { enviarContato } from "@/app/(loja)/acoes";
import { cn } from "@/lib/utils";

/** Contact / custom-order form → prophecy_3d.contact_messages (kind 'contact' | 'custom_order'). */
export function FormContato({ tipo, assuntoInicial = "" }: { tipo: "contact" | "custom_order"; assuntoInicial?: string }) {
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const encomenda = tipo === "custom_order";

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    const detalhes = encomenda
      ? [v("size") && `Size: ${v("size")}`, v("colors") && `Colors: ${v("colors")}`, v("quantity") && `Quantity: ${v("quantity")}`, v("deadline") && `Needed by: ${v("deadline")}`, v("budget") && `Budget: ${v("budget")}`]
          .filter(Boolean)
          .join("\n")
      : "";
    setErro(null);
    iniciar(async () => {
      const r = await enviarContato({
        kind: tipo,
        name: v("name"),
        email: v("email"),
        phone: v("phone"),
        subject: encomenda ? v("subject") || "Custom print request" : v("subject"),
        message: detalhes ? `${v("message")}\n\n${detalhes}` : v("message"),
        reference_url: v("reference_url"),
        website: v("website"),
      });
      if (r.ok) setFeito(true);
      else setErro(r.erro);
    });
  }

  if (feito) {
    return (
      <div className="rounded-3xl border-2 border-loja-yellow bg-loja-card p-8 text-center">
        <CheckCircle2 size={44} className="mx-auto text-loja-yellow" />
        <p className="titulo-loja mt-4 text-3xl">{encomenda ? "Request received!" : "Message sent!"}</p>
        <p className="mt-2 text-sm text-loja-muted">
          {encomenda ? "We'll review your idea and reply with a quote and timeline within 1–2 business days." : "Thanks for reaching out — we usually reply within one business day."}
        </p>
      </div>
    );
  }

  const rotulo = "mb-1.5 block text-xs font-extrabold uppercase tracking-[0.15em]";
  const campo = "w-full rounded-xl border-2 border-loja-line bg-loja-card px-4 py-3 text-sm text-loja-ink outline-none placeholder:text-loja-muted focus:border-loja-yellow";

  return (
    <form onSubmit={enviar} className="space-y-4">
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-nome" className={rotulo}>
            Name *
          </label>
          <input id="c-nome" name="name" required maxLength={120} autoComplete="name" className={campo} />
        </div>
        <div>
          <label htmlFor="c-email" className={rotulo}>
            Email *
          </label>
          <input id="c-email" name="email" type="email" required maxLength={200} autoComplete="email" className={campo} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-tel" className={rotulo}>
            Phone <span className="font-semibold normal-case tracking-normal text-loja-muted">(optional)</span>
          </label>
          <input id="c-tel" name="phone" type="tel" maxLength={40} autoComplete="tel" className={campo} />
        </div>
        <div>
          <label htmlFor="c-assunto" className={rotulo}>
            {encomenda ? "What should we print?" : "Subject"}
          </label>
          <input id="c-assunto" name="subject" maxLength={200} defaultValue={assuntoInicial} placeholder={encomenda ? "e.g. Cake topper, logo sign, D&D mini" : "Order question, wholesale…"} className={campo} />
        </div>
      </div>
      {encomenda && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="c-tam" className={rotulo}>
              Approx. size
            </label>
            <input id="c-tam" name="size" maxLength={80} placeholder='e.g. 6" tall' className={campo} />
          </div>
          <div>
            <label htmlFor="c-cores" className={rotulo}>
              Colors
            </label>
            <input id="c-cores" name="colors" maxLength={120} placeholder="Up to 4 per print" className={campo} />
          </div>
          <div>
            <label htmlFor="c-qtd" className={rotulo}>
              Quantity
            </label>
            <input id="c-qtd" name="quantity" type="number" min={1} max={10000} placeholder="1" className={campo} />
          </div>
          <div>
            <label htmlFor="c-prazo" className={rotulo}>
              Needed by
            </label>
            <input id="c-prazo" name="deadline" maxLength={40} placeholder="MM/DD/YYYY" className={campo} />
          </div>
          <div>
            <label htmlFor="c-orc" className={rotulo}>
              Budget
            </label>
            <input id="c-orc" name="budget" maxLength={40} placeholder="$" className={campo} />
          </div>
        </div>
      )}
      <div>
        <label htmlFor="c-link" className={rotulo}>
          {encomenda ? "Reference link" : "Link"} <span className="font-semibold normal-case tracking-normal text-loja-muted">(optional)</span>
        </label>
        <input
          id="c-link"
          name="reference_url"
          type="url"
          maxLength={1000}
          placeholder={encomenda ? "https:// — a photo, Pinterest board, Printables/Thingiverse model…" : "https://"}
          className={campo}
        />
      </div>
      <div>
        <label htmlFor="c-msg" className={rotulo}>
          {encomenda ? "Tell us about it *" : "Message *"}
        </label>
        <textarea
          id="c-msg"
          name="message"
          required
          rows={6}
          maxLength={5000}
          placeholder={encomenda ? "What is it for, details that matter, text or names to add…" : ""}
          className={cn(campo, "resize-y")}
        />
      </div>
      {erro && (
        <p role="alert" className="text-sm font-semibold text-loja-sale">
          {erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className="inline-flex items-center gap-2 rounded-full bg-loja-yellow px-8 py-4 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2 disabled:opacity-60">
        {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.6} />}
        {encomenda ? "Send my request" : "Send message"}
      </button>
    </form>
  );
}
