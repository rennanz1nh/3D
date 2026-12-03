import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only stars; fractional values (4.3) clip a filled layer. */
export function Estrelas({ valor, tamanho = 16, className }: { valor: number; tamanho?: number; className?: string }) {
  const v = Math.max(0, Math.min(5, valor));
  const estrelas = Array.from({ length: 5 }, (_, i) => <Star key={i} size={tamanho} fill="currentColor" strokeWidth={0} className="shrink-0" />);
  return (
    <span className={cn("relative inline-block align-middle leading-none", className)} role="img" aria-label={`${v.toFixed(1)} out of 5 stars`}>
      <span className="flex text-white/15">{estrelas}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden text-loja-yellow" style={{ width: `${(v / 5) * 100}%` }}>
        {estrelas}
      </span>
    </span>
  );
}
