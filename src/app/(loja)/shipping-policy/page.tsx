import type { Metadata } from "next";
import { PaginaLegal } from "@/components/loja/PaginaLegal";
import { configLoja } from "@/lib/loja/consultas";
import { formatUSD } from "@/lib/utils";

export const revalidate = 60;
export const metadata: Metadata = { title: "Shipping policy", description: "Production times and US shipping for made-to-order 3D prints from Prophecy Studio.", alternates: { canonical: "/shipping-policy" } };

export default async function EnvioPagina() {
  const c = await configLoja();
  return (
    <PaginaLegal
      titulo="Shipping policy"
      atualizado="12/03/2026"
      resumo="Your order is printed in our Florida studio, then shipped with tracking anywhere in the United States."
      secoes={[
        {
          titulo: "Production time",
          corpo: [
            "Most pieces are made to order. Each product page shows its production time — typically 2–5 business days before the order ships. In-stock items ship in 1–2 business days.",
            "Custom orders follow the timeline in your quote. Large or multi-part prints may take longer; we'll email you if anything changes.",
          ],
        },
        {
          titulo: "Rates",
          corpo: [
            `Standard US shipping is a flat ${formatUSD(c.flat_shipping)} per order${c.free_shipping_over ? `, and free on orders of ${formatUSD(c.free_shipping_over)} or more (before tax)` : ""}. The exact amount is shown in your cart and at checkout before you pay.`,
          ],
        },
        {
          titulo: "Delivery time",
          corpo: [
            "After your order leaves the studio, delivery usually takes 2–5 business days with USPS or UPS. Delivery estimates from carriers are not guaranteed, especially around holidays.",
          ],
        },
        {
          titulo: "Where we ship",
          corpo: [
            "We ship to addresses in all 50 US states, including P.O. boxes and APO/FPO/DPO addresses (these can take longer). We don't ship internationally yet — contact us and we'll let you know when we do.",
          ],
        },
        {
          titulo: "Tracking",
          corpo: ["You'll receive a tracking number by email as soon as your order ships. Please double-check your shipping address at checkout; we can't change it once the package is with the carrier."],
        },
        {
          titulo: "Lost or damaged packages",
          corpo: [
            "If tracking shows no movement for 7 days, or your package arrives damaged, contact us. Damaged items are reprinted and reshipped for free (see the refund policy). If a package is marked delivered but you can't find it, check with neighbors and your local post office first, then contact us and we'll help with a carrier claim.",
          ],
        },
        {
          titulo: "Sales tax",
          corpo: ["Sales tax, where it applies, is calculated at checkout based on your shipping address and paid by the customer."],
        },
      ]}
    />
  );
}
