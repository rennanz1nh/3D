/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/** Official mark: the cheetah in the yellow square (marca/logo-quadrado.png). */
export function LogoMark({ className }: { className?: string }) {
  return <img src="/marca/logo-quadrado-512.png" alt="Prophecy Studios" className={cn("h-9 w-9 shrink-0 object-contain", className)} />;
}

/** Mark + "PROPHECY STUDIOS" wordmark; the wordmark swaps colour with the theme. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <LogoMark />
      {!compact && (
        <>
          <img src="/marca/logo-texto-escuro-800.png" alt="Prophecy Studios" className="so-claro h-[30px] w-auto" />
          <img src="/marca/logo-texto-branco-800.png" alt="Prophecy Studios" className="so-escuro h-[30px] w-auto" />
        </>
      )}
    </span>
  );
}
