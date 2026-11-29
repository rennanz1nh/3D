import { cn } from "@/lib/utils";

/** Prophecy Studio mark: a faceted prism (a print layer stack seen from above). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("h-8 w-8 shrink-0", className)}>
      <rect x=".5" y=".5" width="31" height="31" rx="7.5" fill="#141414" stroke="var(--v2-border)" />
      <path d="M16 5.5 26 23H6Z" fill="none" stroke="var(--v2-flag)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 5.5v17.5M9.6 17.4h12.8M12.4 12.5h7.2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity=".85" />
      <circle cx="16" cy="23" r="1.6" fill="var(--v2-flag)" />
    </svg>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <LogoMark />
      {!compact && (
        <span className="min-w-0 leading-none">
          <span className="block truncate text-[15px] font-extrabold tracking-tight">Prophecy</span>
          <span className="v2-mono block text-[9.5px] uppercase tracking-[0.32em] text-accent">Studio 3D</span>
        </span>
      )}
    </span>
  );
}
