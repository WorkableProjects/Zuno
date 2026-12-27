import { useId } from "react";
import type { Metal } from "../../lib/customTrophies";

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

/** Zuno's own trophy: a cup cut by the Z of the mark. Platinum holds a jewel. */
export function TrophyIcon({ tier, size = 48 }: { tier: Metal; size?: number }) {
  const id = useId();
  const [hi, mid, lo] = METAL[tier];
  return (
    <svg className="trophy" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset=".45" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      <path d="M13 8H6.5c0 8 2.6 13 9 14M35 8h6.5c0 8-2.6 13-9 14" fill="none" stroke={`url(#${id})`} strokeWidth="3" strokeLinecap="round" />
      <path d="M12 4h24v11c0 9-4.5 14.5-9.5 16.5V37h-5v-5.5C16.5 29.5 12 24 12 15z" fill={`url(#${id})`} />
      <path d="M15 40.5c0-2 1.5-3.5 3.5-3.5h11c2 0 3.5 1.5 3.5 3.5V44H15z" fill={`url(#${id})`} />
      <path d="M18 10h12v3.2L23 20h7v3.2H18V20l7-6.8h-7z" fill={lo} opacity=".75" />
      {tier === "platinum" && <circle cx="24" cy="4" r="4" fill="#7fd4ff" stroke={hi} strokeWidth="1.2" />}
    </svg>
  );
}
