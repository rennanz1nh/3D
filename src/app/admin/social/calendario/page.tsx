import type { Metadata } from "next";
import { CalendarioPosts } from "@/components/admin/social/CalendarioPosts";
import { zernioConfigurado } from "@/lib/social/zernio";

// The post editor opened from the calendar calls the AI and Zernio (Server Actions).
export const maxDuration = 300;

export const metadata: Metadata = { title: "Social Media · Calendário" };

export default function CalendarioPage() {
  return <CalendarioPosts zernio={zernioConfigurado()} />;
}
