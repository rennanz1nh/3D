"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only value with a copy button (redirect URLs, ntfy topic, listing texts). */
export function Copiar({ valor, className, multilinha }: { valor: string; className?: string; multilinha?: boolean }) {
  const [ok, setOk] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setOk(true);
      setTimeout(() => setOk(false), 1500);
    } catch {
      // Clipboard blocked: the text is selectable anyway.
    }
  };
  return (
    <div className={cn("flex min-w-0 items-start gap-1.5 rounded-md border border-line bg-surface-2 py-1.5 pl-2.5 pr-1.5", className)}>
      <code className={cn("v2-mono min-w-0 flex-1 select-all text-[12px] leading-5", multilinha ? "whitespace-pre-wrap break-words" : "truncate")}>{valor}</code>
      <button type="button" onClick={copiar} aria-label="Copiar" className="shrink-0 rounded p-1 text-muted hover:bg-surface hover:text-ink">
        {ok ? <Check className="h-3.5 w-3.5 text-good" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
