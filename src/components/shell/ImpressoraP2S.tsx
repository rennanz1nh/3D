import { cn } from "@/lib/utils";

/** Bambu Lab P2S Combo drawn in SVG: enclosed printer with the AMS 2 Pro on top and the 5" screen.
 *  The spools use the colours loaded in our AMS (passed in, slot order). */
export function ImpressoraP2S({ cores = ["#1A1A1A", "#F4F4F0", "#F4C430", "#C8102E"], className }: { cores?: string[]; className?: string }) {
  const slots = [0, 1, 2, 3].map((i) => cores[i] ?? "#6B7280");
  return (
    <svg viewBox="0 0 64 64" className={cn("shrink-0", className)} role="img" aria-label="Bambu Lab P2S Combo">
      {/* AMS */}
      <rect x="11" y="3" width="42" height="16" rx="2.5" fill="#2B2B2B" />
      <rect x="13" y="5" width="38" height="10" rx="1.5" fill="#9CA3AF" opacity=".35" />
      {slots.map((c, i) => (
        <g key={i}>
          <circle cx={18.5 + i * 9} cy="10" r="3.6" fill={c} stroke="rgba(0,0,0,.45)" strokeWidth=".6" />
          <circle cx={18.5 + i * 9} cy="10" r="1.2" fill="#1F1F1F" />
        </g>
      ))}
      <rect x="11" y="16" width="42" height="3" rx="1" fill="#1F1F1F" />
      {/* printer body */}
      <rect x="7" y="20" width="50" height="41" rx="3" fill="#1C1C1C" />
      {/* glass door */}
      <rect x="11" y="23" width="42" height="29" rx="1.5" fill="#4B5563" opacity=".55" />
      <path d="M14 25 l7 0 l-6 9" fill="none" stroke="#FFFFFF" strokeOpacity=".25" strokeWidth="1.2" strokeLinecap="round" />
      {/* gantry + toolhead */}
      <rect x="13" y="27" width="38" height="1.6" rx=".8" fill="#9CA3AF" opacity=".8" />
      <rect x="29" y="26" width="7" height="6" rx="1" fill="#E5E7EB" />
      <rect x="31.5" y="32" width="2" height="2" fill="#F59E0B" />
      {/* build plate + part */}
      <rect x="15" y="47" width="34" height="2" rx="1" fill="#D1D5DB" opacity=".85" />
      <rect x="27" y="42" width="10" height="5" rx="1" fill="#FFC400" />
      {/* front panel: screen + light strip */}
      <rect x="11" y="54.5" width="9" height="4" rx="1" fill="#0EA5E9" opacity=".85" />
      <rect x="44" y="56" width="9" height="1.3" rx=".6" fill="#4B5563" />
    </svg>
  );
}
