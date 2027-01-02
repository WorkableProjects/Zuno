import type { SVGProps } from "react";
import type { LucideProps } from "lucide-react";
import { isDrawing } from "../../lib/trophyShow";
import type { Metal, TrophyShown } from "../../lib/customTrophies";
import { ACHIEVEMENTS, RETIRED } from "../../lib/achievements";
import { SCENES } from "../../games/scenes/stage/table";
import { CUSTOM_EMBLEMS, EMBLEMS } from "./trophyEmblems";
import { SHAPES_OF } from "./metalShapes";
import { METAL, MetalTrophy } from "./TrophyIcon";
import "./trophyArt.css";

type Def = Pick<TrophyShown, "id" | "tier" | "emblem" | "art" | "colors">;
/** The dark each emblem is cut in. */
const INK: Record<Metal, string> = { god: "#4a1f7a", platinum: "#1b3357", gold: "#4a2c02", silver: "#262c36", bronze: "#42200f", secret: "#d8cbce" };
/** What a trophy is about: its own drawing or picture, or one of the emblems. */
export function Emblem({ def, ...p }: { def: Def } & SVGProps<SVGSVGElement>) {
  if (def.art) return isDrawing(def.art)
    ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" {...p} fillOpacity={0}><path d={def.art} /></svg>
    : <svg viewBox="0 0 24 24" {...p} fillOpacity={undefined}><image href={def.art} width="24" height="24" preserveAspectRatio="xMidYMid meet" /></svg>;
  const Icon = EMBLEMS[def.id] ?? CUSTOM_EMBLEMS[def.emblem ?? ""] ?? CUSTOM_EMBLEMS.star;
  return <Icon {...(p as LucideProps)} />;
}

/** One trophy's own cup: its metal, with its own emblem cut in the bowl. `blank` is the bare outline, for the layers behind that give a turning cup its thickness. */
export function TrophyCup({ def, blank = false }: { def: Def; blank?: boolean }) {
  const [x, y, s] = SHAPES_OF[def.tier].at;
  return (
    <svg className="tcup" viewBox="0 0 64 64" aria-hidden="true">
      <MetalTrophy tier={def.tier} blank={blank} colors={def.colors} />
      {!blank && <Emblem def={def} x={x - s / 2} y={y - s / 2} width={s} height={s} color={def.colors?.lo ?? INK[def.tier]} strokeWidth={2.5} />}
      {!blank && (def.tier === "platinum" || def.tier === "god") && <path className="tcup-jewel" d="M32 0l4.500 4.500L32 10l-4.500-5.500z" fill="#7fd4ff" stroke="#fff" strokeWidth="1" />}
    </svg>
  );
}

/** A cup with thickness, for turning around. */
export function TrophyCup3D({ def, layers = 7 }: { def: Def; layers?: number }) {
  return (
    <span className="tcup-3d">
      {Array.from({ length: layers }, (_, i) => <span key={i} style={{ "--z": i - (layers - 1) / 2 } as React.CSSProperties}><TrophyCup def={def} blank={i > 0 && i < layers - 1} /></span>)}
    </span>
  );
}

const gameOf = new Map([...ACHIEVEMENTS, ...RETIRED].map((a) => [a.id, a.gameType]));
/** Each trophy's own corner of its game's world: which picture, how close, and where. The same every time, and no two alike. */
export function sceneCrop(id: string): { file: string; zoom: number; x: number; y: number } | null {
  const game = gameOf.get(id);
  if (!game) return null;
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const own = Object.keys(SCENES).filter((k) => k === game || k.startsWith(`${game}-`)), part = (n: number, shift: number) => ((h >>> shift) % 1000) / 1000 * n;
  return { file: own[h % own.length], zoom: 230 + Math.round(part(170, 4)), x: Math.round(part(100, 11)), y: Math.round(part(100, 19)) };
}

/** The picture of a trophy: a place in its game, and in front of it what it is about, in the light of its metal. The metal itself stands small in the corner. */
export function TrophyArt({ def, solid = false }: { def: Def; /** What is in front has thickness and can turn. */ solid?: boolean }) {
  const crop = sceneCrop(def.id), [hi] = def.colors ? [def.colors.hi] as const : METAL[def.tier];
  return (
    <span className="tart" data-tier={def.tier} data-scene={crop ? "" : undefined} aria-hidden="true">
      {crop && <i className="tart-scene" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}scenes/${crop.file}.still.webp")`, backgroundSize: `${crop.zoom}% auto`, backgroundPosition: `${crop.x}% ${crop.y}%` }} />}
      <span className={`tart-front${solid ? " is-solid" : ""}`}>
        <Emblem def={def} className="tart-shade" color="#06080d" strokeWidth={4.6} />
        <Emblem def={def} className="tart-emblem" color={def.colors ? hi : def.tier === "secret" ? "#e9dcdf" : hi} fill="var(--glow)" fillOpacity={0.55} strokeWidth={2.2} />
      </span>
      <svg className="tart-metal" viewBox="0 0 64 64"><MetalTrophy tier={def.tier} colors={def.colors} /></svg>
    </span>
  );
}
