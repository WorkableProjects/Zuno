import { useId } from "react";
import type { Metal, TrophyShown } from "../../lib/customTrophies";
import { CUSTOM_EMBLEMS, EMBLEMS } from "./trophyEmblems";
import { METAL } from "./TrophyIcon";
import "./trophyArt.css";

/** The dark each emblem is cut in. */
const INK: Record<Metal, string> = { god: "#4a1f7a", platinum: "#1b3357", gold: "#4a2c02", silver: "#262c36", bronze: "#42200f", secret: "#d8cbce" };
const BOWL = "M13 5h38v15c0 13-7.5 20.5-19 22.5C20.5 40.5 13 33 13 20z";
const ARMS = "M13 10H5.5c0 10.5 3 17 11.5 18.5M51 10h7.5c0 10.5-3 17-11.5 18.5";

/** One trophy's own cup: its metal, with its own emblem cut in the bowl. `blank` is the bare outline, for the layers behind that give a turning cup its thickness. */
export function TrophyCup({ def, blank = false }: { def: Pick<TrophyShown, "id" | "tier" | "emblem">; blank?: boolean }) {
  const id = useId();
  const [hi, mid, lo] = METAL[def.tier], Emblem = EMBLEMS[def.id] ?? CUSTOM_EMBLEMS[def.emblem ?? ""] ?? CUSTOM_EMBLEMS.star;
  const metal = blank ? lo : `url(#${id})`;
  return (
    <svg className="tcup" viewBox="0 0 64 64" aria-hidden="true">
      {!blank && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={hi} />
            <stop offset=".5" stopColor={mid} />
            <stop offset="1" stopColor={lo} />
          </linearGradient>
        </defs>
      )}
      <path d={ARMS} fill="none" stroke={metal} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M28.5 40h7v10h-7z" fill={blank ? lo : mid} />
      <path d={BOWL} fill={metal} />
      <path d="M19 53c0-2.5 1.800-4 4-4h18c2.200 0 4 1.5 4 4v6H19z" fill={metal} />
      {!blank && <path d="M15.5 7.5h4c0 14 1.5 22 6 29-7-3.5-10-9-10-17z" fill="#fff" opacity=".4" />}
      {!blank && Emblem && <Emblem x={21} y={9} width={22} height={22} color={INK[def.tier]} strokeWidth={2.4} />}
      {!blank && (def.tier === "platinum" || def.tier === "god") && <path className="tcup-jewel" d="M32 0l4.5 4.5L32 10l-4.5-5.5z" fill="#7fd4ff" stroke="#fff" strokeWidth="1" />}
    </svg>
  );
}

/** A cup with thickness, for turning around. */
export function TrophyCup3D({ def, layers = 7 }: { def: Pick<TrophyShown, "id" | "tier" | "emblem">; layers?: number }) {
  return (
    <span className="tcup-3d">
      {Array.from({ length: layers }, (_, i) => <span key={i} style={{ "--z": i - (layers - 1) / 2 } as React.CSSProperties}><TrophyCup def={def} blank={i > 0 && i < layers - 1} /></span>)}
    </span>
  );
}

/** The framed picture of a trophy: its cup in the light of its metal. */
export function TrophyArt({ def, solid = false }: { def: Pick<TrophyShown, "id" | "tier" | "emblem">; /** A cup that can turn. */ solid?: boolean }) {
  return (
    <span className="tart" data-tier={def.tier} aria-hidden="true">
      {solid ? <TrophyCup3D def={def} layers={5} /> : <TrophyCup def={def} />}
    </span>
  );
}
