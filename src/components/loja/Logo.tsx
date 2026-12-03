import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Cheetah square + "PROPHECY STUDIO" wordmark. */
export function Logo({ className, compacto = false, onClick }: { className?: string; compacto?: boolean; onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Prophecy Studio — home">
      <Image
        src="/marca/logo-quadrado-512.png"
        alt=""
        width={44}
        height={44}
        priority
        className="h-9 w-9 shrink-0 transition-transform duration-300 group-hover:-rotate-6 md:h-11 md:w-11"
      />
      {!compacto && (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-extrabold uppercase tracking-[-0.02em] text-loja-ink md:text-xl">Prophecy</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.42em] text-loja-yellow md:text-[11px]">Studio</span>
        </span>
      )}
    </Link>
  );
}
