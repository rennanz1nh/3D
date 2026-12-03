import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, PenTool } from "lucide-react";
import { CabecalhoPagina } from "@/components/loja/CabecalhoPagina";
import { FormContato } from "@/components/loja/FormContato";
import { configLoja } from "@/lib/loja/consultas";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about an order, sizes, colors or wholesale? Contact Prophecy Studio — 3D printing studio in Florida.",
  alternates: { canonical: "/contact-us" },
};

type Props = { searchParams: Promise<{ subject?: string | string[] }> };

export default async function ContatoPagina({ searchParams }: Props) {
  const [{ subject }, config] = await Promise.all([searchParams, configLoja()]);
  const assunto = (Array.isArray(subject) ? subject[0] : subject)?.slice(0, 200) ?? "";
  return (
    <>
      <CabecalhoPagina titulo="Contact us" sobretitulo="We read every message" texto="Order questions, size or color help, bulk orders — drop us a line." trilha={[{ nome: "Contact" }]} />
      <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-12 lg:grid-cols-[1fr_360px] lg:px-8">
        <FormContato tipo="contact" assuntoInicial={assunto} />
        <aside className="space-y-4">
          {config.contact_email && (
            <a href={`mailto:${config.contact_email}`} className="flex gap-3 rounded-2xl border-2 border-loja-line bg-loja-card p-5 hover:border-loja-yellow">
              <Mail className="shrink-0 text-loja-yellow" />
              <span>
                <span className="block text-sm font-extrabold uppercase">Email</span>
                <span className="text-sm break-all text-loja-muted">{config.contact_email}</span>
              </span>
            </a>
          )}
          <div className="flex gap-3 rounded-2xl border-2 border-loja-line bg-loja-card p-5">
            <Clock className="shrink-0 text-loja-yellow" />
            <span>
              <span className="block text-sm font-extrabold uppercase">Reply time</span>
              <span className="text-sm text-loja-muted">Usually within 1 business day (Mon–Fri, Eastern Time).</span>
            </span>
          </div>
          <div className="flex gap-3 rounded-2xl border-2 border-loja-line bg-loja-card p-5">
            <MapPin className="shrink-0 text-loja-yellow" />
            <span>
              <span className="block text-sm font-extrabold uppercase">Studio</span>
              <span className="text-sm text-loja-muted">Florida, USA · online orders only, shipping to all 50 states.</span>
            </span>
          </div>
          <Link href="/custom-orders" className="flex gap-3 rounded-2xl bg-loja-yellow p-5 text-loja-black">
            <PenTool className="shrink-0" />
            <span>
              <span className="block text-sm font-extrabold uppercase">Want something custom?</span>
              <span className="text-sm font-medium">Use the custom order form for a quote →</span>
            </span>
          </Link>
        </aside>
      </div>
    </>
  );
}
