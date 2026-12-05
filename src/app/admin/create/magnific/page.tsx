import { Suspense } from "react";
import type { Metadata } from "next";
import { Magnific } from "@/components/admin/create/Magnific";

export const metadata: Metadata = { title: "Create · Magnific" };

export default function MagnificPage() {
  return (
    <Suspense fallback={null}>
      <Magnific />
    </Suspense>
  );
}
