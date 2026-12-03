import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/loja/PaginaLegal";

export const metadata: Metadata = { title: "Refund policy", description: "Returns, refunds and replacements for made-to-order 3D prints from Prophecy Studio.", alternates: { canonical: "/refund-policy" } };

export default function ReembolsoPagina() {
  return (
    <PaginaLegal
      titulo="Refund policy"
      atualizado="12/03/2026"
      resumo="Every piece is printed to order for you. Here is exactly what we can and can't refund — in plain English."
      secoes={[
        {
          titulo: "Damaged in transit",
          corpo: [
            "If your order arrives broken, cracked or crushed, we will reprint and reship it for free, or refund it in full if you prefer. Email us within 7 days of delivery with your order reference and a photo of the item and the box.",
            "You don't need to send the damaged piece back unless we ask.",
          ],
        },
        {
          titulo: "Misprints & wrong items",
          corpo: [
            "If the print has a defect (failed layers, missing parts, a color different from the one you chose) or we sent the wrong item, contact us within 14 days of delivery. We'll replace it free of charge or refund it in full.",
          ],
        },
        {
          titulo: "Standard shop items",
          corpo: [
            "Non-personalized items from the shop can be returned within 14 days of delivery if they are unused and in their original packaging. Once we receive the item we refund the product price to your original payment method. Original shipping and the return shipping cost are not refundable.",
          ],
        },
        {
          titulo: "Not refundable",
          corpo: [
            "Custom orders and personalized items (names, text, logos, custom sizes or color combinations, designs made from your files or photos) are made only for you, so they can't be returned or refunded for change of mind — only for damage or defects as described above.",
            "Normal characteristics of 3D printing are not defects: fine layer lines, small seams where layers start, slight color variation between filament batches, and minor marks where supports were removed.",
          ],
        },
        {
          titulo: "Cancellations",
          corpo: [
            "You can cancel for a full refund until we start printing your order — usually within 24 hours of purchase. After printing starts, standard shop items follow the 14-day return rule and custom items can't be canceled.",
          ],
        },
        {
          titulo: "How refunds are paid",
          corpo: [
            "Approved refunds go back to the original payment method within 5–10 business days, depending on your bank. Sales tax charged on refunded items is refunded too.",
            <>
              To start a claim, use our <Link href="/contact-us" className="font-bold text-loja-yellow underline">contact form</Link> with your order reference.
            </>,
          ],
        },
      ]}
    />
  );
}
