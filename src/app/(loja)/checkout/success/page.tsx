import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Package, Truck } from "lucide-react";
import { LimparCarrinho } from "@/components/loja/LimparCarrinho";
import { stripeServidor } from "@/lib/loja/stripe";
import { formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Thank you for your order", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ session_id?: string | string[] }> };

type Resumo = {
  nome: string | null;
  email: string | null;
  numero: string;
  itens: { nome: string; qtd: number; total: number }[];
  subtotal: number;
  frete: number;
  imposto: number;
  total: number;
  endereco: string[];
};

async function lerSessao(id: string): Promise<Resumo | null> {
  const stripe = stripeServidor();
  if (!stripe || !/^cs_[A-Za-z0-9_]+$/.test(id)) return null;
  try {
    const s = await stripe.checkout.sessions.retrieve(id, { expand: ["line_items"] });
    if (s.payment_status === "unpaid" && s.status !== "complete") return null;
    const envio = s.collected_information?.shipping_details ?? null;
    const a = envio?.address ?? s.customer_details?.address ?? null;
    return {
      nome: envio?.name ?? s.customer_details?.name ?? null,
      email: s.customer_details?.email ?? null,
      numero: id.slice(-8).toUpperCase(),
      itens: (s.line_items?.data ?? []).map((li) => ({ nome: li.description ?? "Item", qtd: li.quantity ?? 1, total: (li.amount_total ?? 0) / 100 })),
      subtotal: (s.amount_subtotal ?? 0) / 100,
      frete: (s.shipping_cost?.amount_total ?? 0) / 100,
      imposto: (s.total_details?.amount_tax ?? 0) / 100,
      total: (s.amount_total ?? 0) / 100,
      endereco: a ? [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(", ")].filter((x): x is string => !!x) : [],
    };
  } catch {
    return null;
  }
}

export default async function SucessoPagina({ searchParams }: Props) {
  const { session_id } = await searchParams;
  const id = Array.isArray(session_id) ? session_id[0] : session_id;
  const pedido = id ? await lerSessao(id) : null;
  const primeiroNome = pedido?.nome?.split(" ")[0];

  return (
    <>
      {id && <LimparCarrinho />}
      <section className="grade-mesa border-b border-loja-line">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center md:py-20">
          <CheckCircle2 size={56} className="mx-auto text-loja-yellow" strokeWidth={2.2} />
          <h1 className="titulo-loja mt-5 text-5xl md:text-7xl">Thank you{primeiroNome ? `, ${primeiroNome}` : ""}!</h1>
          <p className="mt-4 text-base text-loja-muted">
            Your order is in and the printer is next. {pedido?.email ? `A receipt is on its way to ${pedido.email}.` : "A receipt is on its way to your inbox."}
          </p>
          {pedido && (
            <p className="mt-2 text-sm text-loja-muted">
              Order reference <span className="font-extrabold text-loja-ink">#{pedido.numero}</span>
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-12">
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            { icone: Clock, t: "Printing", d: "Your pieces go on the plate in the next business days." },
            { icone: Package, t: "Finishing", d: "Cleaned, checked by hand and packed tight." },
            { icone: Truck, t: "Shipped", d: "You get a tracking number by email." },
          ].map(({ icone: I, t, d }, i) => (
            <li key={t} className="rounded-2xl border-2 border-loja-line bg-loja-card p-4">
              <p className="flex items-center gap-2 text-sm font-extrabold uppercase">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-loja-yellow text-xs text-loja-black">{i + 1}</span>
                {t}
              </p>
              <p className="mt-2 flex gap-2 text-xs text-loja-muted">
                <I size={14} className="mt-0.5 shrink-0 text-loja-yellow" /> {d}
              </p>
            </li>
          ))}
        </ol>

        {pedido && pedido.itens.length > 0 && (
          <div className="mt-8 rounded-3xl border-2 border-loja-line bg-loja-card p-6">
            <h2 className="text-sm font-extrabold uppercase tracking-[0.2em]">Order summary</h2>
            <ul className="mt-4 divide-y divide-loja-line text-sm">
              {pedido.itens.map((it, i) => (
                <li key={i} className="flex justify-between gap-4 py-2.5">
                  <span>
                    {it.qtd} × {it.nome}
                  </span>
                  <span className="font-bold tabular-nums">{formatUSD(it.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-loja-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-loja-muted">Subtotal</dt>
                <dd className="tabular-nums">{formatUSD(pedido.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-loja-muted">Shipping</dt>
                <dd className="tabular-nums">{pedido.frete ? formatUSD(pedido.frete) : "Free"}</dd>
              </div>
              {pedido.imposto > 0 && (
                <div className="flex justify-between">
                  <dt className="text-loja-muted">Sales tax</dt>
                  <dd className="tabular-nums">{formatUSD(pedido.imposto)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-extrabold">
                <dt>Total paid</dt>
                <dd className="tabular-nums">{formatUSD(pedido.total)}</dd>
              </div>
            </dl>
            {pedido.endereco.length > 0 && (
              <div className="mt-5 border-t border-loja-line pt-4 text-sm">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-loja-muted">Shipping to</p>
                {pedido.nome && <p className="mt-1">{pedido.nome}</p>}
                {pedido.endereco.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/products" className="rounded-full bg-loja-yellow px-7 py-3.5 text-sm font-extrabold uppercase text-loja-black">
            Keep browsing
          </Link>
          <Link href="/contact-us" className="rounded-full border-2 border-loja-ink px-7 py-3.5 text-sm font-extrabold uppercase">
            Questions? Contact us
          </Link>
        </div>
      </div>
    </>
  );
}
