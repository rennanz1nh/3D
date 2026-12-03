import type { Metadata } from "next";
import { ListaPosts } from "@/components/admin/social/ListaPosts";
import { zernioConfigurado } from "@/lib/social/zernio";

// AI captions and Zernio publishing run as Server Actions on this page.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Social Media · Posts" };

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const { post } = await searchParams;
  const id = typeof post === "string" && /^[0-9a-f-]{36}$/i.test(post) ? post : null;
  return <ListaPosts key={id ?? "lista"} zernio={zernioConfigurado()} postInicial={id} />;
}
