import { cn } from "@/lib/utils";

/** A filament spool drawn in the filament's colour; the wound part shrinks with the stock left. */
export function Carretel({ hex, restante = 1, className }: { hex: string; restante?: number; className?: string }) {
  const r = Math.max(0, Math.min(1, Number.isFinite(restante) ? restante : 1));
  const raioFio = 18 + 22 * r; // between the hub (18) and full spool (40)
  return (
    <svg viewBox="0 0 100 100" className={cn("shrink-0", className)} aria-hidden>
      <circle cx="50" cy="50" r="47" fill="var(--v2-surface)" stroke="var(--v2-border)" strokeWidth="2" />
      {r > 0 && <circle cx="50" cy="50" r={raioFio} fill={hex} />}
      {r > 0 &&
        [0.35, 0.6, 0.85].map((k) => (
          <circle key={k} cx="50" cy="50" r={18 + (raioFio - 18) * k} fill="none" stroke="rgba(0,0,0,.12)" strokeWidth="0.8" />
        ))}
      <circle cx="50" cy="50" r="18" fill="var(--v2-surface-2)" stroke="rgba(128,128,128,.45)" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="7" fill="var(--v2-bg)" stroke="rgba(128,128,128,.45)" strokeWidth="1.5" />
      {[0, 120, 240].map((a) => (
        <circle key={a} cx={50 + 12 * Math.cos((a * Math.PI) / 180)} cy={50 + 12 * Math.sin((a * Math.PI) / 180)} r="2.6" fill="var(--v2-bg)" />
      ))}
    </svg>
  );
}
