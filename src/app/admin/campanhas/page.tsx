import type { Metadata } from "next";
import { Campanhas } from "@/components/admin/campanhas/Campanhas";

export const metadata: Metadata = { title: "Campanhas" };

export default function CampanhasPage() {
  return <Campanhas />;
}
