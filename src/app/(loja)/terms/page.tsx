import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/loja/PaginaLegal";

export const metadata: Metadata = { title: "Terms & conditions", description: "Terms for buying 3D printed products and custom prints from Prophecy Studio.", alternates: { canonical: "/terms" } };

export default function TermosPagina() {
  return (
    <PaginaLegal
      titulo="Terms & conditions"
      atualizado="12/03/2026"
      resumo="By using this site and placing an order you agree to these terms."
      secoes={[
        { titulo: "Who we are", corpo: ["Prophecy Studio is a 3D printing studio based in Florida, USA, selling made-to-order printed products online to customers in the United States."] },
        {
          titulo: "Products",
          corpo: [
            "Our products are printed in plastic (mainly PLA and PETG) layer by layer. Photos and 3D previews are representative; small variations in color, layer texture and finish are normal and part of each piece's character. Measurements are approximate (±2 mm).",
            "Printed items are decorative unless stated otherwise. They are not toys for children under 3 (small parts), are not food-safe, and PLA can soften in high heat (for example a car dashboard in summer).",
          ],
        },
        {
          titulo: "Prices & payment",
          corpo: [
            "Prices are in US dollars. Shipping is shown before payment and sales tax, where applicable, is calculated at checkout. Payment is processed by Stripe. We may cancel and fully refund an order if a price was clearly wrong or an item can't be made.",
          ],
        },
        {
          titulo: "Custom orders",
          corpo: [
            "For custom work you confirm that you have the rights to any file, photo, logo or text you send us, and that it can be legally reproduced. We may decline any request. Custom quotes are valid for 14 days.",
          ],
        },
        {
          titulo: "Shipping, returns & refunds",
          corpo: [
            <>
              See our <Link href="/shipping-policy" className="font-bold text-loja-yellow underline">shipping policy</Link> and{" "}
              <Link href="/refund-policy" className="font-bold text-loja-yellow underline">refund policy</Link>.
            </>,
          ],
        },
        {
          titulo: "Reviews & content",
          corpo: ["Reviews you submit may be published on the site after moderation. Don't post anything unlawful, offensive or that isn't about your own experience."],
        },
        {
          titulo: "Intellectual property",
          corpo: ["Site content, photos and our original designs belong to Prophecy Studio. Third-party designs are printed under their creators' licenses and credited where required."],
        },
        {
          titulo: "Liability",
          corpo: ["To the extent allowed by law, our liability for any order is limited to the amount you paid for it. Nothing in these terms limits rights you have under consumer protection laws."],
        },
        { titulo: "Governing law", corpo: ["These terms are governed by the laws of the State of Florida and applicable US federal law."] },
        { titulo: "Changes", corpo: ["We may update these terms. The version in effect when you place an order applies to that order."] },
      ]}
    />
  );
}
