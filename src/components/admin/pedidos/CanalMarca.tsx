/* Sales channel marks (Cosmetic SalesChannelBadge / ChannelMark), drawn with CSS so no logo files are needed. */
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_VARIANT } from "@/lib/admin/pedidos";
import type { CanalPedido, StatusPedido } from "@/lib/loja/tipos";
import { cn } from "@/lib/utils";

/** Brand colour + short mark of each channel. */
export const CANAL_ESTILO: Record<CanalPedido, { cor: string; sigla: string }> = {
  Site: { cor: "#FFC400", sigla: "PS" },
  Etsy: { cor: "#F1641E", sigla: "Et" },
  eBay: { cor: "#0064D2", sigla: "eB" },
  Amazon: { cor: "#FF9900", sigla: "Am" },
  Walmart: { cor: "#0071DC", sigla: "Wm" },
  "TikTok Shop": { cor: "#111111", sigla: "TT" },
  Instagram: { cor: "#D62976", sigla: "IG" },
  Manual: { cor: "#6B7280", sigla: "M" },
};

export const corDoCanal = (c: string) => CANAL_ESTILO[c as CanalPedido]?.cor ?? "#6B7280";

/** Round coloured mark (dense rows) — with the name when `nome`. */
export function CanalMarca({ canal, nome = true, className }: { canal: string | null | undefined; nome?: boolean; className?: string }) {
  if (!canal) return null;
  const e = CANAL_ESTILO[canal as CanalPedido] ?? { cor: "#6B7280", sigla: canal.slice(0, 2) };
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)} title={canal}>
      <span
        className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[8.5px] font-black leading-none text-white ring-1 ring-black/10"
        style={{ background: e.cor, color: canal === "Site" ? "#141414" : "#fff" }}
        aria-hidden
      >
        {e.sigla}
      </span>
      {nome && <span className="truncate text-[12.5px] font-semibold">{canal}</span>}
    </span>
  );
}

export function StatusPedidoBadge({ status, className }: { status: StatusPedido; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} className={cn("whitespace-nowrap", className)}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
