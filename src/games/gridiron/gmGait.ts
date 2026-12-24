/** How a man moves: his running, his hands and, for a kicker, his leg. Everybody has his own; his coach can shape it. */
import { rngFor } from "./gmRandom";
import type { Player, Pos } from "./gmTypes";

/** Every dial runs from 0 to 100, 50 is ordinary. */
export interface Gait {
  arms: number; knees: number; lean: number; sway: number; heel: number; ball: number;
  reach: number; flash: number; basket: number;
  punch: number; sit: number;
  leg: number; hop: number; balance: number; back: number;
}
export type GaitKey = keyof Gait;
export type GaitPart = "run" | "catch" | "block" | "kick";
export const GAIT_DIALS: Record<GaitPart, { name: string; about: string; dials: Array<{ key: GaitKey; label: string; low: string; high: string }> }> = {
  run: { name: "Running", about: "With the ball and without it.", dials: [
    { key: "arms", label: "Arm swing", low: "Quiet", high: "Pumping" }, { key: "knees", label: "Knees", low: "Shuffle", high: "High" }, { key: "lean", label: "Lean", low: "Upright", high: "Low and forward" },
    { key: "sway", label: "Shoulders", low: "Still", high: "Rolling" }, { key: "heel", label: "Back kick", low: "Flat", high: "Heels to his seat" }, { key: "ball", label: "Carries the ball", low: "Loose and low", high: "High and tight" },
  ] },
  catch: { name: "Catching", about: "How he goes and gets it.", dials: [
    { key: "reach", label: "Hands", low: "Lets it come to him", high: "Snatches it early" }, { key: "flash", label: "Showman", low: "Always two hands", high: "Tries one-handers" }, { key: "basket", label: "Over the shoulder", low: "Hands up", high: "Basket" },
  ] },
  block: { name: "Blocking", about: "In the trenches and out in front.", dials: [
    { key: "punch", label: "Hands", low: "Catches him", high: "Strikes first" }, { key: "sit", label: "Hips", low: "Tall", high: "Sits deep" },
  ] },
  kick: { name: "Kicking", about: "The swing and what comes after it.", dials: [
    { key: "leg", label: "Follow-through", low: "Short", high: "Over his head" }, { key: "hop", label: "Hop", low: "Stays down", high: "Leaves his feet" }, { key: "balance", label: "Free arm", low: "Tucked", high: "Flung out" }, { key: "back", label: "Lean", low: "Over the ball", high: "Laid back" },
  ] },
};
export const GAIT_KEYS = Object.values(GAIT_DIALS).flatMap((d) => d.dials.map((x) => x.key));
const g = (...v: number[]): Gait => Object.fromEntries(GAIT_KEYS.map((k, i) => [k, v[i]])) as unknown as Gait;
export interface GaitPreset { id: string; name: string; about: string; gait: Gait; like: Pos[] }
//                                                                                    arms knees lean sway heel ball | reach flash basket | punch sit | leg hop balance back
export const GAITS: GaitPreset[] = [
  { id: "glider", name: "Glider", about: "Long, easy strides that eat up grass.", gait: g(45, 55, 40, 30, 70, 45, 60, 55, 70, 40, 40, 60, 40, 50, 50), like: ["WR", "FS", "CB", "QB"] },
  { id: "sprinter", name: "Sprinter", about: "Knees up, arms pumping, straight ahead.", gait: g(92, 90, 55, 35, 85, 60, 65, 50, 50, 45, 45, 70, 50, 60, 45), like: ["WR", "CB", "RB"] },
  { id: "bruiser", name: "Bruiser", about: "Low pads and short, heavy steps.", gait: g(60, 40, 92, 65, 25, 88, 35, 15, 35, 85, 80, 55, 25, 45, 40), like: ["RB", "FB", "MLB", "SS"] },
  { id: "dancer", name: "Dancer", about: "Loose shoulders, ball out where you can see it.", gait: g(75, 62, 38, 92, 60, 18, 70, 92, 75, 35, 45, 65, 70, 80, 55), like: ["WR", "RB", "CB", "QB"] },
  { id: "horse", name: "Workhorse", about: "Same stride in the fourth quarter as in the first.", gait: g(52, 50, 58, 45, 45, 80, 45, 25, 45, 60, 60, 55, 35, 50, 48), like: ["RB", "TE", "FB", "OLB", "QB"] },
  { id: "gazelle", name: "Gazelle", about: "Bounds more than he runs.", gait: g(65, 98, 28, 40, 95, 50, 72, 65, 62, 30, 35, 75, 80, 70, 58), like: ["WR", "FS", "TE"] },
  { id: "snatcher", name: "Snatcher", about: "Goes to meet the ball with his hands.", gait: g(58, 60, 48, 42, 58, 70, 96, 60, 30, 50, 50, 60, 45, 55, 50), like: ["WR", "TE", "SS"] },
  { id: "anchor", name: "Anchor", about: "Sits down and nobody moves him.", gait: g(30, 28, 62, 60, 15, 60, 30, 10, 30, 55, 95, 50, 20, 40, 40), like: ["OT", "OG", "C", "DT", "LS"] },
  { id: "mauler", name: "Mauler", about: "Hits first and keeps his feet going.", gait: g(48, 45, 80, 62, 25, 65, 35, 15, 30, 98, 72, 50, 30, 50, 42), like: ["OG", "DT", "DE", "FB", "OT"] },
  { id: "hunter", name: "Hunter", about: "Bent forward, eyes up, closing.", gait: g(70, 66, 76, 38, 62, 62, 52, 35, 45, 74, 58, 60, 45, 55, 45), like: ["DE", "OLB", "MLB", "SS", "FS"] },
  { id: "cannonleg", name: "Cannon leg", about: "The whole body goes after the ball.", gait: g(55, 58, 45, 40, 55, 50, 45, 30, 45, 40, 40, 96, 92, 90, 62), like: ["K", "P"] },
  { id: "pendulum", name: "Pendulum", about: "Smooth, quiet, the same every time.", gait: g(42, 45, 42, 25, 42, 55, 45, 20, 45, 40, 40, 45, 12, 35, 35), like: ["K", "P"] },
];
const clean = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : or);
type Who = Pick<Player, "id" | "pos"> & { gait?: Partial<Gait>; persona?: Player["persona"] };
/** The way he has always moved. */
export function ownGait(p: Who): { from: GaitPreset; gait: Gait } {
  const r = rngFor("gait", p.id), fit = GAITS.filter((x) => x.like.includes(p.pos)), list = fit.length ? fit : GAITS;
  const from = list[Math.floor(r() * list.length)];
  const gait = Object.fromEntries(GAIT_KEYS.map((k) => [k, clean(from.gait[k] + (r() - 0.5) * 30, 50)])) as unknown as Gait;
  if (p.persona?.includes("Showman")) gait.flash = Math.min(100, gait.flash + 30);
  if (p.persona?.includes("Quiet")) gait.flash = Math.max(0, gait.flash - 20);
  return { from, gait };
}
export function gaitOf(p: Who): Gait {
  const own = ownGait(p).gait;
  return p.gait ? (Object.fromEntries(GAIT_KEYS.map((k) => [k, clean(p.gait![k], own[k])])) as unknown as Gait) : own;
}
export const gaitPreset = (x: Gait): GaitPreset | undefined => GAITS.find((p) => GAIT_KEYS.every((k) => p.gait[k] === x[k]));
export const surpriseGait = (seed: number): Gait => { const r = rngFor("gaits", seed); return Object.fromEntries(GAIT_KEYS.map((k) => [k, Math.round(8 + r() * 86)])) as unknown as Gait; };
/** The parts worth showing for one position. */
export const partsFor = (pos: Pos): GaitPart[] => (pos === "K" || pos === "P" ? ["kick", "run"] : ["OT", "OG", "C", "LS", "DT", "DE"].includes(pos) ? ["block", "run"] : ["run", "catch", "block"]);
