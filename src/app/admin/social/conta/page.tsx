import type { Metadata } from "next";
import { ContaInstagram } from "@/components/admin/social/ContaInstagram";
import { zernioConfigurado } from "@/lib/social/zernio";

// Lists the Instagram accounts connected on Zernio (Server Action).
export const maxDuration = 60;

export const metadata: Metadata = { title: "Social Media · Conta" };

export default function ContaPage() {
  return <ContaInstagram zernio={zernioConfigurado()} />;
}
