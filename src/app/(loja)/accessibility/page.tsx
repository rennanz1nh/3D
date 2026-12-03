import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/loja/PaginaLegal";

export const metadata: Metadata = { title: "Accessibility statement", description: "Prophecy Studio's commitment to an accessible online store.", alternates: { canonical: "/accessibility" } };

export default function AcessibilidadePagina() {
  return (
    <PaginaLegal
      titulo="Accessibility"
      atualizado="12/03/2026"
      resumo="We want everyone to be able to browse and buy from Prophecy Studio."
      secoes={[
        {
          titulo: "Our goal",
          corpo: ["We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 level AA. The site uses high-contrast colors, real text instead of text in images, keyboard-reachable menus and buttons, labelled form fields and a skip-to-content link."],
        },
        {
          titulo: "Motion",
          corpo: ["Animations (the scrolling bars and the spinning 3D print) are turned off automatically if your device is set to reduce motion. The interactive 3D preview is optional — every product also has photos and a written description."],
        },
        {
          titulo: "Known limits",
          corpo: ["Some product photos come from our studio and may have short alt text. Payment happens on Stripe's checkout page, which follows Stripe's own accessibility standards."],
        },
        {
          titulo: "Need help?",
          corpo: [
            <>
              If anything on the site is hard to use, tell us through the <Link href="/contact-us" className="font-bold text-loja-yellow underline">contact page</Link> — we&apos;ll help you place your order directly and fix the problem.
            </>,
          ],
        },
      ]}
    />
  );
}
