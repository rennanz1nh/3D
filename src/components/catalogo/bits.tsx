import Link from "next/link";
import { Clock, Layers, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatUSD, formatDuracao, formatGramas } from "@/lib/utils";
import { ORIGEM_LABEL, STATUS_LABEL, type Filamento, type Produto } from "@/lib/schema";

const STATUS_VARIANT = { ideia: "muted", prototipo: "warn", testado: "default", "a-venda": "good", pausado: "outline" } as const;

export function StatusBadge({ status }: { status: Produto["status"] }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function OrigemBadge({ origem }: { origem: Produto["impressao"]["origem"] }) {
  return (
    <Badge variant={origem === "estimado" ? "warn" : "good"} title={origem === "estimado" ? "Troque pelos números do Bambu Studio" : undefined}>
      {ORIGEM_LABEL[origem]}
    </Badge>
  );
}

export function Swatch({ hex, className, title }: { hex: string; className?: string; title?: string }) {
  return <span title={title} className={cn("inline-block h-4 w-4 shrink-0 rounded-full border border-[rgba(128,128,128,.5)]", className)} style={{ background: hex }} />;
}

export function ProdutoCard({ produto, filamentos, custo, preco }: { produto: Produto & { fotos: string[] }; filamentos: Filamento[]; custo: number; preco: number | null }) {
  const byId = new Map(filamentos.map((f) => [f.id, f]));
  const foto = produto.fotos[0];
  return (
    <Link href={`/admin/modelos/${produto.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-shadow hover:shadow-[0_0_0_1px_var(--v2-flag)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={produto.nome} className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Package className="h-10 w-10" strokeWidth={1.4} />
          </div>
        )}
        <span className="absolute left-3 top-3">
          <StatusBadge status={produto.status} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div>
          <p className="v2-mono text-[10px] uppercase tracking-[0.16em] text-muted">{produto.categoria}</p>
          <h3 className="mt-0.5 text-[15px] font-bold leading-snug">{produto.nome}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatDuracao(produto.impressao.tempoMin / produto.impressao.unidadesPorMesa)}/un
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" />
            {formatGramas(produto.impressao.ams.reduce((s, a) => s + a.gramas, 0) / produto.impressao.unidadesPorMesa)}/un
          </span>
          <span className="flex -space-x-1">
            {produto.impressao.ams.map((a) => {
              const f = byId.get(a.filamento);
              return f ? <Swatch key={a.slot} hex={f.hex} title={`${f.cor} — ${a.parte}`} /> : null;
            })}
          </span>
        </div>
        <div className="mt-auto flex items-end justify-between border-t border-line pt-3">
          <span>
            <span className="block text-[11px] text-muted">Custo/un</span>
            <span className="text-[14px] font-bold">{formatUSD(custo)}</span>
          </span>
          <span className="text-right">
            <span className="block text-[11px] text-muted">Sugerido (direto)</span>
            <span className="text-[16px] font-extrabold text-accent">{preco ? formatUSD(preco) : "—"}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

export function Vazio({ titulo, children, icon: Icon = Package }: { titulo: string; children?: React.ReactNode; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }> }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-muted" strokeWidth={1.4} />
      <p className="text-[14px] font-bold">{titulo}</p>
      {children && <div className="max-w-md text-[13px] text-muted">{children}</div>}
    </div>
  );
}

/** Profile tweak values: booleans read as "sim"/"não". */
export function valorAjuste(v: string | number | boolean) {
  return typeof v === "boolean" ? (v ? "sim" : "não") : String(v);
}

export function Kv({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-0">
      <span className="text-[12.5px] text-muted">{label}</span>
      <span className={cn("text-right text-[13px] font-semibold", mono && "v2-mono")}>{children}</span>
    </div>
  );
}
