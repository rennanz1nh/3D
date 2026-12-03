import type { Metadata } from "next";
import { ListaProjetos } from "@/components/admin/create/ListaProjetos";

export const metadata: Metadata = { title: "Create · Projetos" };

export default function ProjetosPage() {
  return <ListaProjetos />;
}
