import type { Metadata } from "next";
import { Newsletter } from "@/components/admin/clientes/Newsletter";

export const metadata: Metadata = { title: "Newsletter" };

export default function NewsletterPage() {
  return <Newsletter />;
}
