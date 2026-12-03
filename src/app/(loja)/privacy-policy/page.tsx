import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/loja/PaginaLegal";

export const metadata: Metadata = { title: "Privacy policy", description: "How Prophecy Studio collects, uses and protects your personal information.", alternates: { canonical: "/privacy-policy" } };

export default function PrivacidadePagina() {
  return (
    <PaginaLegal
      titulo="Privacy policy"
      atualizado="12/03/2026"
      resumo="We collect only what we need to make and ship your order. We don't sell your data and we don't run ad trackers on this site."
      secoes={[
        {
          titulo: "What we collect",
          corpo: [
            "Order details: your name, email, phone number, shipping address and the items you buy. Payment card details are entered directly on Stripe's secure checkout page — we never see or store your full card number.",
            "Messages and requests you send us (contact and custom-order forms), reviews you submit, and your email if you join our newsletter.",
            "Your cart is saved only in your own browser (local storage) so it survives a page refresh.",
          ],
        },
        {
          titulo: "How we use it",
          corpo: [
            "To print, ship and support your order; to answer your messages and quotes; to send the newsletter if you subscribed; and to prevent fraud. We may use your approximate city and state (from your connection) to understand where orders come from.",
          ],
        },
        {
          titulo: "Who we share it with",
          corpo: [
            "Only the service providers that make the shop work: Stripe (payments), our hosting and database providers, and the shipping carrier that delivers your package. They may use your data only to provide their service to us. We never sell or rent your personal information.",
          ],
        },
        {
          titulo: "Cookies & analytics",
          corpo: [
            "The storefront doesn't use advertising or tracking cookies. Stripe may set cookies on its checkout page to process the payment and prevent fraud.",
          ],
        },
        {
          titulo: "Your choices",
          corpo: [
            "You can unsubscribe from the newsletter at any time with the link in any email. You can ask us to access, correct or delete your personal information; we'll keep only what the law requires for tax and accounting records. California residents have the rights described in the CCPA/CPRA, and we honor them for all US customers.",
          ],
        },
        {
          titulo: "Data retention & security",
          corpo: [
            "Order records are kept for as long as needed for accounting and warranty purposes. Data is stored with access controls and encrypted connections.",
          ],
        },
        {
          titulo: "Children",
          corpo: ["The shop is not directed to children under 13 and we don't knowingly collect their information."],
        },
        {
          titulo: "Contact",
          corpo: [
            <>
              Questions or requests about your data? Reach us through the <Link href="/contact-us" className="font-bold text-loja-yellow underline">contact page</Link>.
            </>,
          ],
        },
      ]}
    />
  );
}
