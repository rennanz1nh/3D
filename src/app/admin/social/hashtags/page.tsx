import type { Metadata } from "next";
import { GruposHashtags } from "@/components/admin/social/GruposHashtags";

export const metadata: Metadata = { title: "Social Media · Hashtags" };

export default function HashtagsPage() {
  return <GruposHashtags />;
}
