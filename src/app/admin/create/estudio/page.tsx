import type { Metadata } from "next";
import { EstudioLivre } from "@/components/admin/create/EstudioLivre";

export const metadata: Metadata = { title: "Create Post Social Media" };

export default function EstudioPage() {
  return <EstudioLivre />;
}
