/** Pictures for the calls that are not plays: a kick over the real field, or a flag. */
import { memo } from "react";
import type { PlayPlan } from "../sim/plan/types";
import { Football, INK, PlayArt, RUN, TURF, YELLOW, type OnField } from "./PlayArt";

export type DecisionPicture =
  | { kind: "play"; plan: PlayPlan; on?: OnField }
  /** From `from` yards off your own goal line to `to`. `goal` draws the posts. */
  | { kind: "kick"; from: number; to: number; goal?: boolean; short?: boolean }
  | { kind: "flag" }
  | { kind: "stand"; at?: number };

const CHALK = "#F4F6F1";
const W = 90;
const H = 50;

export const DecisionArt = memo(function DecisionArt({ picture: p, live }: { picture: DecisionPicture; live?: boolean }) {
  if (p.kind === "play") return <PlayArt plan={p.plan} on={p.on} animate={live} />;
  // A long view, left to right. A kick shows 75 yards of field; the rest shows a close-up of the spot.
  const wide = p.kind === "kick" && !p.short;
  const span = wide ? 80 : 26;
  const start = p.kind === "kick" ? p.from - (wide ? 9 : 6) : (p.kind === "stand" ? (p.at ?? 40) : 40) - span / 2;
  const x = (y: number) => ((y - start) / span) * W;
  const lines = [];
  for (let y = Math.ceil(start / (wide ? 10 : 5)) * (wide ? 10 : 5); y <= start + span; y += wide ? 10 : 5) if (y >= 0 && y <= 100) lines.push(y);
  const a = p.kind === "kick" ? x(p.from) : 0;
  const b = p.kind === "kick" ? x(Math.min(p.to, 111)) : 0;
  // The ball sits on its own arc.
  const rise = p.kind === "kick" ? (p.short ? 27 : p.goal ? 12 : 7) * 2 - 36 : 0;
  const u = 0.62;
  const landY = p.kind === "kick" && p.goal ? 17 : 36;
  const flyY = (1 - u) ** 2 * 36 + 2 * u * (1 - u) * rise + u * u * landY;
  return (
    <svg className="gp-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={W} height={H} fill={TURF} />
      {lines.map((y) => (
        <g key={y}>
          <path d={`M${x(y)} 0V${H}`} stroke={CHALK} strokeOpacity={y === 0 || y === 100 ? 0.95 : 0.34} strokeWidth={y === 0 || y === 100 ? 0.9 : 0.35} />
          {y % 10 === 0 && y > 0 && y < 100 && <text x={x(y)} y={H - 10} textAnchor="middle" className="gp-yard is-long">{y > 50 ? 100 - y : y}</text>}
        </g>
      ))}
      {start + span > 100 && <rect x={x(100)} width={W - x(100)} height={H} fill={INK} opacity={0.35} />}
      {p.kind === "kick" && (
        <g fill="none" strokeLinecap="round">
          <path d={`M${a} 6V${H - 12}`} stroke={CHALK} strokeWidth={0.8} />
          {p.goal && <g stroke={CHALK} strokeWidth={1.3}><path d={`M${x(110)} 38V27`} /><path d={`M${x(110) - 4} 8V24L${x(110) + 4} 28V12`} strokeWidth={1.1} /></g>}
          <path d={`M${a} 36Q${(a + b) / 2} ${rise} ${b} ${landY}`} stroke={CHALK} strokeWidth={1.1} strokeDasharray="0.1 2.2" />
          <g transform={`translate(${p.short ? b - 3 : a + (b - a) * u} ${p.short ? 34 : flyY}) rotate(-20)`}><Football r={2.6} /></g>
          {!p.goal && <path d={`M${b - 2.4} 33.6L${b} 36l2.4-2.4`} stroke={CHALK} strokeWidth={0.9} />}
          <ellipse cx={a} cy={37} rx={2.6} ry={0.9} fill={INK} opacity={0.4} />
        </g>
      )}
      {p.kind === "flag" && <g transform="translate(45 24) rotate(-14)"><path d="M-9 -8Q-2 -13 4 -7T14 -6Q11 1 14 8Q6 11 0 7T-10 8Q-6 0 -9 -8Z" fill={RUN} stroke="#fff" strokeWidth={0.9} strokeLinejoin="round" /><circle cx={-8.6} cy={0} r={2.2} fill="#fff" /></g>}
      {p.kind === "stand" && <g><path d={`M${W / 2} 6V${H - 12}`} stroke={CHALK} strokeWidth={0.9} /><g transform={`translate(${W / 2 + 13} 24)`}><path d="M0 -14V14" stroke={YELLOW} strokeWidth={0.9} /></g><g transform={`translate(${W / 2} 24) rotate(-25)`}><Football r={3.4} /></g></g>}
    </svg>
  );
});
