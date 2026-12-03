import { cn } from "@/lib/utils";

/** Brand chip of a channel (text mark in the channel's colours — no third-party image files). */
export function LogoCanal({ sigla, cor, corTexto, nome, className }: { sigla: string; cor: string; corTexto: string; nome: string; className?: string }) {
  return (
    <span
      aria-label={nome}
      title={nome}
      className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-[19px] font-black leading-none", className)}
      style={{ background: cor, color: corTexto }}
    >
      {sigla}
    </span>
  );
}
