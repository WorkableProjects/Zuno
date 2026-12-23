/**
 * The mark for an ability. Takeovers and abilities never share a shape or a colour: a takeover is a gold hexagon on fire, an
 * ability is an ice blue square, a trait is a small grey outline. The picture inside says what part of his game it helps.
 */
import type { ReactNode } from "react";
import { abilityOf } from "../sim/abilities/defs";
import { badgeOf, type Badge } from "../gmStars";
import "./abilityIcon.css";

/** Drawn in a 24 by 24 box. */
const ART: Record<Badge, ReactNode> = {
  arm: <><path d="M20.5 3.5c-5-1-9.6.6-11.8 3.4s-2 6.200 0 8.400 5.900 2.200 8.700 0S21.500 8.500 20.500 3.500z" /><path d="M3 21l4-4M2 16l3-2.500M8 22l2.500-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>,
  speed: <path d="M13.800 1.500L4.500 13.300h6l-1.300 9.200L19.500 10h-6.300z" />,
  hands: <><path d="M6.200 22c-3-2-4-5.500-3.700-9.500M17.800 22c3-2 4-5.500 3.700-9.500M8.800 18.500c-1.400-1.500-1.800-3.500-1.600-6M15.200 18.500c1.400-1.500 1.800-3.500 1.600-6" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /><ellipse cx="12" cy="7" rx="3.600" ry="5.300" /></>,
  wall: <path d="M12 1.500l8.500 3v7.200c0 5-3.400 8.800-8.500 10.800-5.100-2-8.500-5.800-8.500-10.800V4.500z" />,
  hit: <path d="M12 1l2.500 5.800L20 3.700l-1.500 6L23.500 12l-5 2.300 1.500 6-5.500-3.100L12 23l-2.500-5.800L4 20.300l1.500-6L.5 12l5-2.300L4 3.700l5.500 3.100z" />,
  eyes: <path d="M12 4.500C6.700 4.500 2.700 8 .8 12c1.900 4 5.900 7.500 11.200 7.500S21.300 16 23.200 12C21.300 8 17.300 4.500 12 4.500zm0 12.200a4.700 4.700 0 110-9.400 4.700 4.700 0 010 9.400zm0-2.500a2.200 2.200 0 100-4.400 2.200 2.200 0 000 4.400z" fillRule="evenodd" />,
  moves: <path d="M7 22v-6.500l9-4V6M11.500 7.800L16 2.500l4.500 5.300" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  boot: <path d="M4 2h7l.8 10.200 8.200 3.300c1.300.5 2 1.500 2 3V21H4z" />,
};
export function AbilityIcon({ id, size = 24 }: { id: string; size?: number }) {
  const a = abilityOf(id);
  if (!a) return null;
  return (
    <svg className={`ab-i is-${a.tier}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {a.tier === "takeover" ? <><path className="ab-fire" d="M24 0c2 5 6 5 6 9 3-1 4-3 4-6 5 5 8 9 9 15l-1 18-18 11L6 36 5 18c1-6 4-10 9-15 0 3 1 5 4 6 0-4 4-4 6-9z" /><path className="ab-face" d="M24 8l14 8v16l-14 9-14-9V16z" /></> : a.tier === "ability" ? <rect className="ab-face" x="4" y="4" width="40" height="40" rx="7" /> : <circle className="ab-face" cx="24" cy="24" r="19" />}
      <g transform={a.tier === "takeover" ? "translate(14.500 15) scale(0.790)" : "translate(11.500 11.500) scale(1.040)"} fill="currentColor">{ART[badgeOf(a)]}</g>
    </svg>
  );
}
