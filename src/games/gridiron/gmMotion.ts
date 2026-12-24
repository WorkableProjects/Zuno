/** How a quarterback stands and throws. Every one of them is given a motion of his own; his coach can pick another or build one. Looks only: ratings still decide the throw. */
import { rngFor } from "./gmRandom";
import type { Player } from "./gmTypes";
import type { ThrowHow } from "./sim/log/playlog";

/** Every dial runs from 0 to 100. In most of them 50 is the middle of the road. */
export interface QbMotion {
  squat: number; width: number; stagger: number; lean: number; hands: number; bounce: number;
  high: number; out: number; crouch: number; side: number; feet: number;
  slot: number; windup: number; dip: number; stride: number; hips: number; follow: number; leg: number; tilt: number;
  /** Throws he makes differently from his ordinary one. What is left out follows from that one. */
  kinds?: Partial<Record<SpecialThrow, ThrowDials>>;
}
export type MotionKey = Exclude<keyof QbMotion, "kinds">;
export type SpecialThrow = Exclude<ThrowHow, "pocket">;
export type ThrowKey = "slot" | "windup" | "dip" | "stride" | "hips" | "follow" | "leg" | "tilt";
export type ThrowDials = Record<ThrowKey, number>;
export type MotionPart = "stance" | "pocket" | "throw";
export const DIALS: Record<MotionPart, { name: string; about: string; dials: Array<{ key: MotionKey; label: string; low: string; high: string }> }> = {
  stance: { name: "Stance", about: "Waiting for the snap in the shotgun.", dials: [
    { key: "squat", label: "Squat", low: "Upright", high: "Deep squat" }, { key: "width", label: "Feet", low: "Together", high: "Wide" }, { key: "stagger", label: "Stagger", low: "Left foot back", high: "Right foot back" },
    { key: "lean", label: "Lean", low: "Straight back", high: "Over his toes" }, { key: "hands", label: "Hands", low: "On his thighs", high: "Up at his chest" }, { key: "bounce", label: "Bounce", low: "Still", high: "Restless" },
  ] },
  pocket: { name: "In the pocket", about: "Holding the ball while he looks.", dials: [
    { key: "high", label: "Ball height", low: "At his belt", high: "By his ear" }, { key: "out", label: "Ball distance", low: "Tight to his pads", high: "Out in front" }, { key: "crouch", label: "Knees", low: "Tall", high: "Low" },
    { key: "side", label: "Shoulders", low: "Square", high: "Side-on" }, { key: "feet", label: "Feet", low: "Quiet", high: "Busy" },
  ] },
  throw: { name: "Throw", about: "From the moment his arm goes back.", dials: [
    { key: "slot", label: "Arm slot", low: "Sidearm", high: "Over the top" }, { key: "windup", label: "Windup", low: "Flick", high: "Long" }, { key: "dip", label: "Ball dip", low: "None", high: "Drops to his hip" },
    { key: "stride", label: "Stride", low: "All arm", high: "Big step" }, { key: "hips", label: "Hips", low: "Quiet", high: "Violent" }, { key: "follow", label: "Follow-through", low: "Short", high: "Across his body" }, { key: "leg", label: "Back leg", low: "Planted", high: "Kicks up" }, { key: "tilt", label: "Body lean", low: "Away from his arm", high: "Toward his arm" },
  ] },
};
export const MOTION_KEYS = Object.values(DIALS).flatMap((d) => d.dials.map((x) => x.key));

export const THROW_KEYS = DIALS.throw.dials.map((d) => d.key) as ThrowKey[];
export const THROW_KINDS: ReadonlyArray<{ id: ThrowHow; name: string; about: string }> = [
  { id: "pocket", name: "In the pocket", about: "Feet set, time to throw. The other throws follow from this one until you change them." },
  { id: "pressure", name: "Under pressure", about: "A rusher is on him. Shorter, quicker, no step." },
  { id: "run", name: "On the run", about: "Outside the pocket, throwing off whichever foot is down." },
  { id: "sidearm", name: "Sidearm", about: "Around a man with his hands up." },
  { id: "jump", name: "Jump throw", about: "Over the hands of the rush." },
  { id: "dive", name: "Diving throw", about: "Hit or falling, and he flings it anyway." },
];
/** How each throw comes out of his ordinary one: dial by dial, how much of it he keeps and what it leans to. */
const FROM: Record<SpecialThrow, Partial<Record<ThrowKey, [keep: number, plus: number]>>> = {
  pressure: { windup: [0.45, 2], dip: [0.35, 0], stride: [0.3, 0], hips: [0.8, 5], follow: [0.7, 0], leg: [0.5, 5], tilt: [0.7, 8] },
  run: { windup: [0.6, 6], dip: [0.5, 0], stride: [0.2, 0], hips: [0.6, 38], follow: [0.7, 28], leg: [0.4, 48], tilt: [0.5, 36] },
  sidearm: { slot: [0.08, 0], windup: [0.6, 6], dip: [0.4, 8], stride: [0.6, 8], hips: [0.6, 36], follow: [0.6, 36], tilt: [0.3, 58] },
  jump: { slot: [0.4, 56], windup: [0.5, 8], dip: [0.2, 0], stride: [0, 0], hips: [0.6, 30], follow: [0.7, 20], leg: [0.3, 60] },
  dive: { slot: [0.5, 12], windup: [0.25, 0], dip: [0.1, 0], stride: [0, 0], hips: [0.4, 40], follow: [0.3, 65], leg: [0.2, 78], tilt: [0.2, 74] },
};
const m = (stance: number[], pocket: number[], thrown: number[]): QbMotion => Object.fromEntries(MOTION_KEYS.map((k, i) => [k, [...stance, ...pocket, ...thrown][i]])) as unknown as QbMotion;
type Preset = { id: string; name: string; about: string; motion: QbMotion };
//                                                          squat width stagger lean hands bounce | high out crouch side feet | slot windup dip stride hips follow leg tilt
export const PRESETS: Preset[] = [
  { id: "textbook", name: "Textbook", about: "Feet under him, ball at the shoulder, over the top.", motion: m([18, 50, 62, 45, 70, 25], [55, 45, 45, 60, 45], [72, 45, 25, 55, 55, 55, 45, 50]) },
  { id: "powerlifter", name: "Powerlifter", about: "Sits deep in a squat before the snap, then drives through it.", motion: m([92, 72, 50, 55, 30, 10], [45, 40, 70, 45, 35], [58, 40, 30, 60, 70, 55, 40, 50]) },
  { id: "gunslinger", name: "Gunslinger", about: "Loose, off his back foot, from wherever his arm is.", motion: m([30, 60, 75, 30, 45, 55], [40, 60, 45, 40, 70], [34, 60, 60, 35, 85, 85, 80, 50]) },
  { id: "sidewinder", name: "Sidewinder", about: "The ball comes round, not over.", motion: m([35, 55, 60, 50, 50, 40], [38, 50, 50, 55, 55], [6, 40, 35, 45, 75, 80, 45, 50]) },
  { id: "statue", name: "Statue", about: "Tall, quiet and sure of his line.", motion: m([4, 38, 55, 35, 75, 4], [66, 40, 12, 70, 12], [90, 50, 15, 45, 35, 45, 15, 50]) },
  { id: "flick", name: "Quick flick", about: "Gone before anybody sees it.", motion: m([28, 48, 60, 50, 80, 45], [70, 35, 40, 50, 60], [62, 4, 0, 20, 45, 25, 15, 50]) },
  { id: "cannon", name: "Cannon", about: "All the way back, all the way through.", motion: m([22, 62, 70, 40, 60, 20], [58, 50, 45, 85, 40], [80, 96, 45, 92, 92, 95, 92, 50]) },
  { id: "longdip", name: "Long dip", about: "The ball swings past his hip on the way up.", motion: m([25, 52, 40, 45, 55, 30], [42, 60, 40, 60, 45], [66, 85, 98, 65, 60, 70, 55, 50]) },
  { id: "dancer", name: "Dancer", about: "Never still, always on his toes.", motion: m([40, 45, 50, 55, 60, 96], [52, 48, 42, 45, 98], [55, 35, 25, 40, 65, 65, 65, 50]) },
  { id: "boxer", name: "Boxer", about: "Ball by his ear, knees bent, ready to be hit.", motion: m([48, 66, 78, 70, 92, 50], [92, 30, 82, 75, 60], [76, 25, 5, 50, 60, 50, 30, 50]) },
  { id: "sprinter", name: "Sprinter", about: "One foot back, ready to run.", motion: m([52, 52, 96, 82, 35, 35], [40, 40, 65, 30, 75], [48, 28, 20, 40, 70, 60, 55, 50]) },
  { id: "oldschool", name: "Old school", about: "Stands straight, steps into it, finishes long.", motion: m([8, 34, 35, 25, 85, 8], [60, 65, 20, 90, 25], [96, 70, 40, 85, 45, 85, 60, 50]) },
];
const cleanDial = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : or);

/** The motion he grew up with: one of the presets, bent his own way. */
export function ownMotion(p: Pick<Player, "id">): { from: Preset; motion: QbMotion } {
  const r = rngFor("motion", p.id);
  const from = PRESETS[Math.floor(r() * PRESETS.length)];
  return { from, motion: Object.fromEntries(MOTION_KEYS.map((k) => [k, cleanDial(from.motion[k] + (r() - 0.5) * 26, 50)])) as unknown as QbMotion };
}
/** What he does now: his own motion, unless his coach gave him another. */
export function motionOf(p: Pick<Player, "id" | "motion">): QbMotion {
  const own = ownMotion(p).motion;
  if (!p.motion) return own;
  const out = Object.fromEntries(MOTION_KEYS.map((k) => [k, cleanDial(p.motion![k], own[k])])) as unknown as QbMotion;
  for (const { id } of THROW_KINDS) if (id !== "pocket" && p.motion.kinds?.[id]) {
    const given = p.motion.kinds[id]!, base = follows(out, id);
    (out.kinds ??= {})[id] = Object.fromEntries(THROW_KEYS.map((k) => [k, cleanDial(given[k], base[k])])) as ThrowDials;
  }
  return out;
}
/** A throw as it comes out of his ordinary one, when nobody has changed it. */
export const follows = (q: QbMotion, how: SpecialThrow): ThrowDials => Object.fromEntries(THROW_KEYS.map((k) => { const [keep, plus] = FROM[how][k] ?? [1, 0]; return [k, cleanDial(q[k] * keep + plus, 50)]; })) as ThrowDials;
/** The eight throwing dials for one kind of throw. */
export const throwOf = (q: QbMotion, how: ThrowHow): ThrowDials => (how === "pocket" ? (Object.fromEntries(THROW_KEYS.map((k) => [k, q[k]])) as ThrowDials) : q.kinds?.[how] ?? follows(q, how));
/** The whole man for one play: his stance and his pocket, and the throw he makes in it. */
export const motionFor = (q: QbMotion, how: ThrowHow = "pocket"): QbMotion => ({ ...q, ...throwOf(q, how) });
export const presetOf = (q: QbMotion): Preset | undefined => (q.kinds && Object.keys(q.kinds).length ? undefined : PRESETS.find((x) => MOTION_KEYS.every((k) => x.motion[k] === q[k])));
export const surprise = (seed: number): QbMotion => { const r = rngFor("motions", seed); const a = PRESETS[Math.floor(r() * PRESETS.length)], b = PRESETS[Math.floor(r() * PRESETS.length)]; return Object.fromEntries(MOTION_KEYS.map((k) => { const u = r(); return [k, cleanDial(a.motion[k] * u + b.motion[k] * (1 - u) + (r() - 0.5) * 20, 50)]; })) as unknown as QbMotion; };
/** One line a coach can paste to another: the man himself, then a piece for each throw he makes differently. */
const pack = (v: number[]) => v.map((x) => cleanDial(x, 50).toString(36).padStart(2, "0")).join("");
const unpack = (text: string, n: number): number[] | null => { if (text.length !== n * 2) return null; const v = Array.from({ length: n }, (_, i) => parseInt(text.slice(i * 2, i * 2 + 2), 36)); return v.every((x) => x >= 0 && x <= 100) ? v : null; };
export const motionCode = (q: QbMotion): string => [`QB1-${pack(MOTION_KEYS.map((k) => q[k]))}`, ...THROW_KINDS.flatMap(({ id }, i) => (id !== "pocket" && q.kinds?.[id] ? [`${i}${pack(THROW_KEYS.map((k) => q.kinds![id]![k]))}`] : []))].join("-");
export function readCode(text: string): QbMotion | null {
  const [mark, base, ...rest] = text.trim().toLowerCase().split("-");
  const v = mark === "qb1" && base ? unpack(base, MOTION_KEYS.length) : null;
  if (!v) return null;
  const out = Object.fromEntries(MOTION_KEYS.map((k, i) => [k, v[i]])) as unknown as QbMotion;
  for (const piece of rest) {
    const kind = THROW_KINDS[Number(piece[0])]?.id, dials = unpack(piece.slice(1), THROW_KEYS.length);
    if (!kind || kind === "pocket" || !dials) return null;
    (out.kinds ??= {})[kind] = Object.fromEntries(THROW_KEYS.map((k, i) => [k, dials[i]])) as ThrowDials;
  }
  return out;
}
