/**
 * The moments of a play that people feel: who did what to whom, and how hard, from 0 to 1. Everything that reacts to a hit
 * reads this one list: the clock that catches for an instant, the camera, the turf, the stands, the graphics, the men
 * themselves and the momentum. Worked out from what the bodies did, so the same play always has the same moments.
 */
import { clamp, smooth } from "../math";
import type { MoveName, PlayLog, PlayLogEvent } from "./playlog";

export type ImpactKind = "hit" | "sack" | "strip" | "pick" | "truck" | "stiffarm" | "ankles" | "hurdle" | "pancake" | "grab" | "breakup" | "stand" | "tackle" | "decleat" | "jar" | "blind";
export interface Impact { t: number; kind: ImpactKind; /** 0 to 1. */ power: number; /** Who won it, 0 to 21, and the man it was done to. */ who: number; on?: number; move?: MoveName }
/** From here the picture itself reacts; from here it is one they show again. */
export const FELT = 0.5, CRUSHING = 0.82;

/** Two bodies meeting. A catch, a cut or a ball knocked away is worth noticing too, but nothing knocks the camera. */
const BODIES: ReadonlySet<ImpactKind> = new Set(["hit", "sack", "strip", "truck", "decleat", "jar", "blind"]);
type Spot = { x: number; z: number } | null | undefined;
/** What the camera should do about it: a knock of so much, and whether to go in for a closer look. Only for a hit that is there to be seen: the two of them together, at the ball. */
export function seen(x: Impact, by: Spot, on: Spot, ball: Spot): { knock: number; closer: boolean } {
  if (!BODIES.has(x.kind) || !by || !on || !ball || Math.sqrt((by.x - on.x) * (by.x - on.x) + (by.z - on.z) * (by.z - on.z)) > 1.9 || Math.sqrt((on.x - ball.x) * (on.x - ball.x) + (on.z - ball.z) * (on.z - ball.z)) > 5) return { knock: 0, closer: false };
  return { knock: x.power >= FELT ? x.power : 0, closer: x.power >= 0.72 };
}

const MOVES: Partial<Record<MoveName, [ImpactKind, number]>> = {
  truck: ["truck", 0.7], decleat: ["decleat", 0.96], shoestring: ["grab", 0.6], backshoulder: ["grab", 0.54], leapswat: ["breakup", 0.6], jarred: ["jar", 0.86], blindside: ["blind", 0.9], stiffarm: ["stiffarm", 0.42], juke: ["ankles", 0.4], jumpcut: ["ankles", 0.42], spin: ["ankles", 0.42], hesitate: ["ankles", 0.36], hurdle: ["hurdle", 0.64], vault: ["hurdle", 0.5], leap: ["hurdle", 0.52],
  pancakeblock: ["pancake", 0.6], onehand: ["grab", 0.6], divecatch: ["grab", 0.55], jumpcatch: ["grab", 0.5], toetap: ["grab", 0.46], swat: ["breakup", 0.48], batdown: ["breakup", 0.46], punchout: ["strip", 0.8], laststand: ["stand", 0.72],
};
/** Metres a second at the moment of contact, as a share of the hardest anybody hits. */
const hard = (v: number) => clamp((v - 4) / 8.5, 0, 1);
const known = new WeakMap<PlayLog, Impact[]>();

export function impactsOf(log: PlayLog): Impact[] {
  const have = known.get(log);
  if (have) return have;
  const raw: Impact[] = [];
  const ev = log.events, over = ev.find((e) => e.kind === "whistle" || e.kind === "touchdown" || e.kind === "incomplete" || e.kind === "out")?.t ?? 99;
  const holds = (e: PlayLogEvent, i: number | undefined) => i !== undefined && log.holder[clamp(Math.round(e.t * log.hz) - 1, 0, log.frames - 1)] === i;
  /** The hardest contact on him around then. */
  const blow = (i: number | undefined, t: number) => ev.reduce((m, e) => (e.kind === "contact" && (e.who === i || e.by === i) && Math.abs(e.t - t) < 0.5 ? Math.max(m, e.value ?? 0) : m), 0);
  const add = (t: number, kind: ImpactKind, power: number, who: number | undefined, on?: number, move?: MoveName) => { if (who !== undefined && who >= 0 && t <= over + 0.05) raw.push({ t, kind, power: clamp(power, 0, 1), who, on, move }); };
  for (const e of ev) {
    if (e.kind === "contact" && (e.value ?? 0) >= 4.6) {
      const c = holds(e, e.who) ? e.who : holds(e, e.by) ? e.by : undefined;
      if (c !== undefined) add(e.t, "tackle", 0.12 + 0.36 * hard(e.value!), c === e.who ? e.by : e.who, c);
    } else if (e.kind === "sack") add(Math.max(0, e.t - 0.25), "sack", 0.6 + 0.35 * hard(blow(e.who, e.t - 0.3)), e.by, e.who);
    else if (e.kind === "fumble") add(e.t, "strip", 0.84 + 0.14 * hard(e.value ?? 0), e.by, e.who);
    else if (e.kind === "interception") add(e.t, "pick", 0.86, e.who);
    else if (e.kind === "move" && e.clean) {
      if (e.move === "bighit") add(e.t, "hit", (e.value ?? 7) < 7 ? 0.44 : 0.6 + 0.4 * clamp(((e.value ?? 7) - 6) / 7, 0, 1) + (ev.some((x) => x.move === "helmetoff" && Math.abs(x.t - e.t) < 0.1) ? 0.2 : 0), e.who, e.by, e.move);
      else { const m = MOVES[e.move!]; if (m) add(e.t, m[0], m[1], e.who, e.by, e.move); }
    }
  }
  // Things that happen in the same instant are one moment: the bigger one tells it.
  const out: Impact[] = [];
  for (const x of raw.sort((a, b) => a.t - b.t)) {
    const last = out.at(-1);
    if (last && x.t - last.t < 0.4) { if (x.power > last.power) out[out.length - 1] = { ...x, power: Math.min(1, x.power + last.power * 0.08) }; } else out.push(x);
  }
  known.set(log, out);
  return out;
}

/** The ones that stop the clock for an instant: the two biggest of a play. */
export const felt = (list: Impact[]): Impact[] => list.filter((x) => x.power >= FELT).sort((a, b) => b.power - a.power).slice(0, 2).sort((a, b) => a.t - b.t);
/** Seconds of the play spent at the slowest, and coming back up to speed. */
const HOLD = 0.036, BACK = 0.18, SLOWEST = 0.1;
/** How fast time runs at a moment of the play. */
export function rateAt(list: Impact[], t: number): number {
  let r = 1;
  for (const x of list) {
    const d = t - x.t, k = 0.45 + 0.55 * clamp((x.power - FELT) / (1 - FELT), 0, 1), low = 1 - (1 - SLOWEST) * k;
    if (d >= 0 && d < HOLD) r = Math.min(r, low);
    else if (d >= HOLD && d < HOLD + BACK) r = Math.min(r, low + (1 - low) * smooth((d - HOLD) / BACK));
  }
  return r;
}
/** Moves the play on by `dt` seconds of real time. In small steps, so a slow device feels the same hit. */
export function advance(list: Impact[], t: number, dt: number, speed: number): number {
  if (!list.length || speed > 2) return t + dt * speed;
  let left = dt;
  while (left > 1e-6) { const step = Math.min(left, 0.0015); t += step * speed * rateAt(list, t); left -= step; }
  return t;
}

/** Real seconds from one moment of the play to a later one, the catches in between counted: `advance` the other way round, so that what is heard waits as long as what is seen. */
export function lasts(list: Impact[], from: number, to: number, speed: number): number {
  if (speed > 2 || !list.some((x) => x.t < to && x.t + HOLD + BACK > from)) return Math.max(0, to - from) / speed;
  let t = from, real = 0;
  while (t < to) { const go = 0.0015 * speed * rateAt(list, t), part = Math.min(1, (to - t) / go); t += go; real += 0.0015 * part; }
  return real;
}

const WORDS: Record<ImpactKind, [string, string]> = {
  hit: ["Big hit", "Crushing hit"], sack: ["Sack", "Buried him"], strip: ["Strip", "Knocked it loose"], pick: ["Picked off", "Picked off"], truck: ["Truck", "Ran him over"], stiffarm: ["Stiff-arm", "Stiff-arm"],
  ankles: ["Left him behind", "Left him behind"], hurdle: ["Hurdle", "Hurdle"], pancake: ["Pancake block", "Flattened him"], grab: ["What a catch", "What a catch"], breakup: ["Broken up", "Broken up"], stand: ["Touchdown-saving tackle", "Touchdown-saving tackle"], tackle: ["Tackle", "Tackle"], decleat: ["Off his feet", "Off his feet"], jar: ["Jarred loose", "Jarred loose"], blind: ["Blindside", "Blindside"],
};
export const impactWord = (x: Impact): string => WORDS[x.kind][x.power >= CRUSHING ? 1 : 0];
