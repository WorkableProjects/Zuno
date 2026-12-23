/** Small drawn marks shared by the broadcast graphics. All original artwork. */
import type { Conditions, ThemeId } from "./themes";

/** The league mark: a Z cut out of a shield by two yard lines. */
export function LeagueMark({ size = 36, ink = "currentColor", cut = "none" }: { size?: number; ink?: string; cut?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="bc-mark">
      <path d="M4 3h32v21.5c0 7.2-7 11.3-16 13.5C11 35.8 4 31.7 4 24.500z" fill={ink} />
      <path d="M10.5 9.500h19v4.600L18.3 25.400h11.200v5H10.500v-4.600l11.2-11.300H10.500z" fill={cut === "none" ? "var(--bc-mark-cut, #E6E7E3)" : cut} />
      <path d="M4 17.500h8.500M27.5 21.500H36" stroke={cut === "none" ? "var(--bc-mark-cut, #E6E7E3)" : cut} strokeWidth="1.5" />
    </svg>
  );
}

export function Football({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 28 18" aria-hidden="true">
      <path d="M1 9C5 2.5 10 .8 14 .8S23 2.5 27 9c-4 6.5-9 8.2-13 8.200S5 15.5 1 9z" fill="#8A4B2A" />
      <path d="M9 9h10M11 6.800v4.400M14 6.800v4.400M17 6.800v4.4" stroke="#F4F5F1" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** The arrow points the way the wind blows, seen from above with the home side driving right in the first quarter. */
export function WindArrow({ wind }: { wind: NonNullable<Conditions["wind"]> }) {
  return (
    <svg className="bc-wind" viewBox="0 0 20 20" aria-hidden="true" style={{ transform: `rotate(${wind.deg}deg)` }}>
      <path d="M10 1.5 16 9h-4v9.500H8V9H4z" fill="currentColor" />
    </svg>
  );
}

/** The ornament a package hangs on its wipes and boards. */
export const ORNAMENT: Partial<Record<ThemeId, string>> = {
  // An oak leaf, a four-leaf clover, a snow crystal, a star: simple closed shapes in a 40 x 40 box.
  thanksgiving: "M20 2c3 3 2 6 5 7 3 0 4-2 7-1-1 4-3 5-2 8 1 3 5 3 6 6-4 2-6 1-8 3-2 3 0 6-2 8-3-1-4-3-5-3v8h-2v-8c-1 0-2 2-5 3-2-2 0-5-2-8-2-2-4-1-8-3 1-3 5-3 6-6 1-3-1-4-2-8 3-1 4 1 7 1 3-1 2-4 5-7z",
  stpatricks: "M20 19c-3-3-9-5-9-10 0-6 8-6 9-1 1-5 9-5 9 1 0 5-6 7-9 10zm1 1c3-3 5-9 10-9 6 0 6 8 1 9 5 1 5 9-1 9-5 0-7-6-10-9zm-2 0c-3 3-5 9-10 9-6 0-6-8-1-9-5-1-5-9 1-9 5 0 7 6 10 9zm1 1c3 3 9 5 9 10 0 6-8 6-9 1-1 5-9 5-9-1 0-5 6-7 9-10z",
  christmas: "M18.5 2h3v7l5-3.5 1.7 2.4-6.7 4.700v5l4.4-2.5.8-8.1 2.9.3-.6 6.1 6-3.5 1.5 2.6-6 3.5 5.5 2.5-1.2 2.7-7.5-3.3-4.3 2.5 4.3 2.5 7.5-3.3 1.2 2.7-5.5 2.5 6 3.5-1.5 2.6-6-3.5.6 6.1-2.9.3-.8-8.1-4.4-2.500v5l6.7 4.7-1.7 2.4-5-3.500v5h-3v-5l-5 3.5-1.7-2.4 6.7-4.700v-5l-4.4 2.5-.8 8.1-2.9-.3.6-6.1-6 3.5-1.5-2.6 6-3.5-5.5-2.5 1.2-2.7 7.5 3.3 4.3-2.5-4.3-2.5-7.5 3.300L4 18.100l5.5-2.5-6-3.500L5 9.5 11 13l-.6-6.1 2.9-.3.8 8.1 4.4 2.500v-5l-6.7-4.700L13.5 5l5 3.500z",
  halloween: "M20 9l2-4 1 3c3 0 7-3 15-3-4 3-4 7-4 10-3-2-6-1-7 1-2-1-4 0-7 4-3-4-5-5-7-4-1-2-4-3-7-1 0-3 0-7-4-10 8 0 12 3 15 3l1-3z",
  july4: "M20 2l5 12.500 13.500 1-10.300 8.700 3.300 13.300L20 30.200 8.500 37.500l3.300-13.300L1.500 15.500l13.500-1z",
  wildcard: "M20 2l5 12.5 13.5 1-10.3 8.7 3.3 13.300L20 30.2 8.5 37.500l3.3-13.300L1.5 15.500l13.5-1z",
  divisional: "M20 2l5 12.5 13.5 1-10.3 8.7 3.3 13.300L20 30.2 8.5 37.500l3.3-13.300L1.5 15.500l13.5-1z",
  conference: "M20 2l5 12.5 13.5 1-10.3 8.7 3.3 13.300L20 30.2 8.5 37.500l3.3-13.300L1.5 15.500l13.5-1z",
};

/** The Zuno Bowl trophy: a football standing on three curved blades. */
export function Trophy({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 320" aria-hidden="true">
      <g className="bc-trophy-ball">
        <path d="M100 8c34 22 46 52 46 78s-12 56-46 78c-34-22-46-52-46-78s12-56 46-78z" fill="#D9B65B" />
        <path d="M100 8c12 22 18 52 18 78s-6 56-18 78c-34-22-46-52-46-78s12-56 46-78z" fill="#F0D88F" />
        <path d="M54 86c0-26 12-56 46-78-22 24-30 52-30 78s8 54 30 78c-34-22-46-52-46-78z" fill="#A98434" />
        <path d="M100 52v68M90 62h20M90 76h20M90 90h20M90 104h20" stroke="#5E481A" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M94 160c-4 44-16 82-46 116h22c22-34 30-74 32-116z" fill="#A98434" />
      <path d="M106 160c4 44 16 82 46 116h-22c-22-34-30-74-32-116z" fill="#D9B65B" />
      <path d="M94 158h12l6 118H88z" fill="#F0D88F" />
      <path d="M36 276h128l10 18H26z" fill="#D9B65B" />
      <path d="M20 294h160v18H20z" fill="#2B2412" />
      <path d="M20 294h160v3H20z" fill="#F0D88F" />
    </svg>
  );
}
