import { useId } from "react";
import type { Metal, TierColors } from "../../lib/customTrophies";
import { SHAPES_OF } from "./metalShapes";

/** [light, body, shade] of each metal. */
export const METAL: Record<Metal, [string, string, string]> = {
  platinum: ["#f3f9ff", "#a9c6e8", "#5d7ba6"],
  gold: ["#ffe9a8", "#e2ac3c", "#8f5f14"],
  silver: ["#f2f4f7", "#aab2bd", "#646c78"],
  bronze: ["#f7c7a8", "#c07a55", "#713e25"],
  god: ["#fffdf4", "#ffdf8e", "#a878f0"],
  // Netherite.
  secret: ["#918488", "#51474a", "#231d1f"],
};

/** The trophy of a metal, without a picture on it: smooth, with soft light from the top left. `blank` is one flat tone, for the thickness of a turning one. `colors` pours it in its own colours instead of its metal's. */
export function MetalTrophy({ tier, blank = false, colors }: { tier: Metal; blank?: boolean; colors?: TierColors }) {
  const id = useId(), [hi, mid, lo] = colors ? [colors.hi, colors.mid, colors.lo] as const : METAL[tier], s = SHAPES_OF[tier];
  const fill = (shade: 0 | 1 | 2) => (blank ? lo : `url(#${id}${shade})`);
  return (
    <>
      {!blank && (
        <defs>
          {([[hi, hi, mid], [hi, mid, lo], [mid, lo, lo]] as const).map(([a, b, c], i) => (
            <linearGradient key={i} id={`${id}${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".48" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
          ))}
        </defs>
      )}
      {s.lines.map((d) => <path key={d} d={d} fill="none" stroke={blank ? lo : mid} strokeWidth="4" strokeLinecap="round" />)}
      {s.parts.map((p) => <path key={p.d} d={p.d} fill={fill(p.shade)} />)}
      {!blank && <path d={s.shine} fill="#fff" opacity=".45" />}
    </>
  );
}

/** One of the metals, wherever there is a count or a name. */
export function TrophyIcon({ tier, size = 48, colors }: { tier: Metal; size?: number; colors?: TierColors }) {
  return <svg className="trophy" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><MetalTrophy tier={tier} colors={colors} /></svg>;
}
