"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type Aba = { title: string; url: string; exact?: boolean };

/** Tabs at the top of a section (same look as the Admin V2 sub-pages of the Cosmetic Marketplace). */
export function Abas({ abas, className }: { abas: Aba[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav className={cn("v2-noscrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-line px-1", className)}>
      {abas.map((a) => {
        const on = a.exact ? pathname === a.url : pathname === a.url || pathname.startsWith(a.url + "/");
        return (
          <Link
            key={a.url}
            href={a.url}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative shrink-0 whitespace-nowrap px-3 pb-2.5 pt-1 text-[13px] transition-colors",
              on ? "font-bold text-ink" : "font-semibold text-muted hover:text-ink"
            )}
          >
            {a.title}
            <span className={cn("absolute inset-x-2 -bottom-px h-[2px] rounded-full", on ? "bg-flag" : "bg-transparent")} />
          </Link>
        );
      })}
    </nav>
  );
}
