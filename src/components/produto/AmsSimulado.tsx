import { Carretel } from "@/components/filamentos/Carretel";
import { cn, formatGramas } from "@/lib/utils";

export type SlotAms = { slot: number; nome: string; parte: string; hex: string; gramas?: number };

const SLOTS = [1, 2, 3, 4];

/** AMS 2 Pro (4 slots) drawn above the 3D view: which roll goes in which slot for this product. */
export function AmsSimulado({ slots }: { slots: SlotAms[] }) {
  const porSlot = new Map(slots.map((s) => [s.slot, s]));
  const extras = slots.filter((s) => s.slot > 4);
  return (
    <div className="overflow-hidden rounded-t-xl border border-b-0 border-line bg-[#171717] text-[#F5F2EA]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2">
        <span className="v2-mono text-[10.5px] uppercase tracking-[0.18em] text-[#FFC400]">AMS 2 Pro · carregue assim</span>
        <span className="text-[11px] text-white/55">{slots.length} de 4 slots usados</span>
      </div>
      <div className="grid grid-cols-4 gap-2 px-3 pt-3">
        {SLOTS.map((n) => {
          const s = porSlot.get(n);
          return (
            <div key={n} className={cn("flex flex-col items-center rounded-lg px-1.5 pb-2 pt-2 text-center", s ? "bg-white/[0.06]" : "border border-dashed border-white/15")}>
              <span className={cn("v2-mono mb-1 rounded px-1.5 text-[10px] font-bold", s ? "bg-[#FFC400] text-[#141414]" : "bg-white/10 text-white/50")}>A{n}</span>
              {s ? (
                <>
                  <Carretel hex={s.hex} className="h-12 w-12 sm:h-14 sm:w-14" />
                  <span className="mt-1 line-clamp-1 text-[11.5px] font-bold leading-tight">{s.nome}</span>
                  <span className="line-clamp-1 text-[10.5px] text-white/60">{s.parte}</span>
                  {s.gramas != null && <span className="v2-mono text-[10px] text-white/45">{formatGramas(s.gramas)}</span>}
                </>
              ) : (
                <>
                  <span className="flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14">
                    <span className="h-9 w-9 rounded-full border-2 border-dashed border-white/15" />
                  </span>
                  <span className="mt-1 text-[11px] text-white/40">vazio</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      {/* PTFE tubes from each used slot down to the printer */}
      <svg viewBox="0 0 400 34" preserveAspectRatio="none" className="block h-7 w-full" aria-hidden>
        {SLOTS.map((n) => {
          const s = porSlot.get(n);
          const x = 50 + (n - 1) * 100;
          const d = `M${x} 0 C ${x} 20, 200 14, 200 34`;
          return (
            <g key={n}>
              {s && <path d={d} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth={5} strokeLinecap="round" />}
              <path d={d} fill="none" stroke={s ? s.hex : "rgba(255,255,255,.08)"} strokeWidth={s ? 3 : 1.5} strokeLinecap="round" />
            </g>
          );
        })}
      </svg>
      {extras.length > 0 && <p className="px-3.5 pb-2 text-[11px] text-[#FEC84B]">Este produto usa mais de 4 cores: precisa de um segundo AMS ({extras.map((e) => `slot ${e.slot}`).join(", ")}).</p>}
    </div>
  );
}
