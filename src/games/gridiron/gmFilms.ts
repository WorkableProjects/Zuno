/**
 * Draft night and signing day as little films. A plan says who is there, where the cameras stand and what everybody does, second by
 * second. The same pick always gets the same film, and in the first round no two of them are alike.
 */
import { hashSeed, mulberry32 } from "./gmRandom";
import type { Act } from "./field3d/life";

export type Role = "man" | "boss" | "coach" | "one" | "two" | "three" | "agent";
export type SetName = "green" | "home" | "yard" | "stage" | "office" | "war" | "tunnel" | "lockers";
export const WAITS = ["calm", "nerves", "laughing", "praying"] as const;
export const REACTIONS = ["leap", "tears", "fists", "still", "sky", "dance", "shout", "stunned"] as const;
export const HUGS = ["mother", "both", "brother", "lift"] as const;
export const WALKS = ["steady", "clapping", "dancing", "wiping", "pointing"] as const;
export const GREETS = ["shake", "hug", "bear", "fist"] as const;
export const POSES = ["jersey", "point", "flex", "sky", "heart"] as const;
export interface DraftStyle { set: "green" | "home" | "yard"; wait: (typeof WAITS)[number]; reaction: (typeof REACTIONS)[number]; hug: (typeof HUGS)[number]; walk: (typeof WALKS)[number]; greet: (typeof GREETS)[number]; pose: (typeof POSES)[number] }
export type Mood = "star" | "veteran" | "favorite" | "kid" | "solid";

export interface Step { t: number; who: Role; act?: Act; x?: number; z?: number; yaw?: number; pace?: number; /** Put him there at once: a cut hides it. */ cut?: boolean; hat?: boolean; jersey?: boolean; phone?: boolean; talk?: number }
export interface Cut { t: number; set: SetName; eye: [number, number, number]; aim: [number, number, number]; to?: [number, number, number]; fov?: number; /** Flashes go off. */ flash?: number; line?: string }
export interface Film { ms: number; style: string; cuts: Cut[]; steps: Step[]; cast: Role[] }

/** Every way a first-round night can go, in an order of its own for each draft: 32 picks take 32 different ones. */
export function draftStyle(seed: number, year: number, overall: number): DraftStyle {
  const n = overall - 1, off = (k: string, of: number) => hashSeed("draft", seed, year, k) % of;
  // Each part goes round at its own pace; reaction and pose together already never repeat within forty picks.
  const reaction = REACTIONS[(n + off("r", 8)) % 8], pose = POSES[(n + off("p", 5)) % 5], r = mulberry32(hashSeed("night", seed, year, overall));
  const wait = WAITS[(Math.floor(n / 2) + off("w", 4)) % 4], walk = WALKS[(n * 2 + off("k", 5)) % 5];
  return { set: overall <= 24 ? (r() < 0.8 ? "green" : "home") : r() < 0.5 ? "home" : r() < 0.5 ? "yard" : "green", wait, reaction, hug: HUGS[(n + Math.floor(n / 4) + off("h", 4)) % 4], walk, greet: GREETS[(n + Math.floor(n / 8) + off("g", 4)) % 4], pose };
}
const WAIT: Record<DraftStyle["wait"], Act> = { calm: "sit", nerves: "notes", laughing: "sit", praying: "lookon" };
const JOY: Record<DraftStyle["reaction"], [Act, Act]> = { leap: ["cheer", "fist"], tears: ["crown", "slump"], fists: ["fist", "cheer"], still: ["hips", "nod"], sky: ["sky", "cheer"], dance: ["dance", "clap"], shout: ["storm", "fist"], stunned: ["crown", "hips"] };
const WALK: Record<DraftStyle["walk"], Act> = { steady: "stand", clapping: "clap", dancing: "dance", wiping: "slump", pointing: "point" };
const GREET: Record<DraftStyle["greet"], Act> = { shake: "shake", hug: "shoulder", bear: "bear", fist: "fist" };
const POSE: Record<DraftStyle["pose"], Act> = { jersey: "show", point: "point", flex: "flex", sky: "score", heart: "nod" };
const HALF = Math.PI / 2;

/** Round one gets the whole evening, rounds two and three the walk and the photo, the rest the call and the jersey. */
export function draftFilm(o: { seed: number; year: number; overall: number; round: number }): Film {
  const s = draftStyle(o.seed, o.year, o.overall), style = Object.values(s).join(" "), cuts: Cut[] = [], steps: Step[] = [], room = s.set, full = o.round === 1, short = o.round > 3;
  const put = (...l: Step[]) => steps.push(...l);
  // The room: he sits with his people, and the phone rings.
  let t = 0;
  if (!short || room !== "green") {
    const z = 0.1;
    put({ t: 0, who: "man", cut: true, x: 0, z, yaw: HALF, act: WAIT[s.wait] }, { t: 0, who: "one", cut: true, x: -0.95, z, yaw: HALF, act: s.wait === "praying" ? "lookon" : "sit" }, { t: 0, who: "two", cut: true, x: 0.95, z, yaw: HALF, act: s.wait === "laughing" ? "clap" : "sit" }, { t: 0, who: "three", cut: true, x: 1.75, z: 0.5, yaw: HALF + 0.5, act: "listen" });
    cuts.push({ t: 0, set: room, eye: [1.7, 1.55, 3.6], aim: [0, 0.95, 0.1], to: [1.1, 1.45, 3.1], line: full ? "The phone" : "" });
    const ring = short ? 0.4 : full ? 1.5 : 0.7;
    put({ t: ring, who: "man", phone: true, act: "call" }, { t: ring + 0.2, who: "one", act: "lookon" }, { t: ring + 0.3, who: "two", act: "lookon" });
    if (full) cuts.push({ t: ring + 0.5, set: room, eye: [0.75, 1.32, 1.75], aim: [0, 1.12, 0.1], to: [0.5, 1.3, 1.55], fov: 30 });
    t = ring + (full ? 3.3 : 1.5);
    // He knows.
    const [a, b] = JOY[s.reaction];
    put({ t, who: "man", phone: false, act: a, z: 0.75 }, { t: t + 0.15, who: "one", act: "cheer", z: 0.8 }, { t: t + 0.25, who: "two", act: "cheer", z: 0.8 }, { t: t + 0.1, who: "three", act: "cheer" });
    cuts.push({ t: t - 0.15, set: room, eye: [-1.5, 1.5, 4.1], aim: [0, 1.15, 0.7], to: [-0.7, 1.45, 3.7], line: full ? "He knows" : "" });
    t += full ? 1.7 : 1.4;
    if (full) {
      // Then somebody has him.
      const who = s.hug === "brother" ? "two" : "one", side = who === "two" ? 1 : -1, act: Act = s.hug === "lift" ? "bear" : "bear";
      put({ t, who: "man", act, x: 0.2 * side, yaw: side > 0 ? 0 : Math.PI, pace: 2 }, { t, who, act, x: 0.62 * side, z: 0.75, yaw: side > 0 ? Math.PI : 0, pace: 2 }, ...(s.hug === "both" ? [{ t: t + 0.3, who: "two" as const, act: "comfort" as Act, x: 0.7, z: 0.85, yaw: Math.PI, pace: 2 }] : [{ t: t + 0.4, who: "two" as const, act: "clap" as Act }]));
      cuts.push({ t: t + 0.25, set: room, eye: [0.9 * side, 1.62, 2.7], aim: [0.38 * side, 1.35, 0.75], to: [0.6 * side, 1.6, 2.4], fov: 32 });
      t += 2.5;
    } else put({ t, who: "man", act: b });
  }
  if (short) {
    // Late picks: the call at home, and the hat somebody kept in a drawer.
    put({ t: t + 0.1, who: "man", hat: true, act: "flex" });
    if (room === "green") { cuts.push({ t: 0, set: "stage", eye: [1.6, 1.5, 4.2], aim: [0, 1.2, 0], to: [1.1, 1.45, 3.7], flash: 2 }); put({ t: 0, who: "man", cut: true, x: 0, z: 0, yaw: HALF, act: "show", jersey: true, hat: true }, { t: 0, who: "boss", cut: true, x: 0.95, z: -0.1, yaw: HALF, act: "clap" }); t = 0.2; }
    return { ms: Math.round((t + 2.6) * 1000), style, cuts, steps, cast: room === "green" ? ["man", "boss"] : ["man", "one", "two", "three"] };
  }
  // The stage: out of the dark, over to the man in charge, hat, jersey, picture.
  const w = t + 0.1, long = full ? 3.1 : 2.2;
  put({ t: w, who: "man", cut: true, x: -4.6, z: -0.7, yaw: 0, act: WALK[s.walk] }, { t: w + 0.02, who: "man", x: 0.0, z: 0.1, yaw: 0, pace: s.walk === "dancing" ? 1.7 : 2.1, act: WALK[s.walk] }, { t: w, who: "boss", cut: true, x: 0.72, z: 0.1, yaw: Math.PI, act: "clap" });
  for (const who of ["one", "two", "three"] as const) put({ t: w, who, cut: true, x: 40, z: 0, yaw: 0, act: "stand" });
  cuts.push({ t: w, set: "stage", eye: [-6.9, 1.35, 1.6], aim: [-3.2, 1.35, -0.4], to: [-6.2, 1.5, 1.9], line: "" }, { t: w + long * 0.45, set: "stage", eye: [0.6, 2.3, 7.4], aim: [-0.6, 1.5, 0], to: [0.3, 2, 6.6], flash: 1.2 });
  const m = w + long;
  put({ t: m - 0.7, who: "man", hat: true }, { t: m - 0.2, who: "boss", act: GREET[s.greet], talk: 1.2 }, { t: m - 0.1, who: "man", act: GREET[s.greet], ...(s.greet === "bear" ? { x: 0.28 } : {}) });
  cuts.push({ t: m - 0.4, set: "stage", eye: [0.15, 1.6, 2.5], aim: [0.36, 1.42, 0.1], to: [0.5, 1.58, 2.2], fov: 33, flash: 2 });
  const p = m + (full ? 2 : 1.3);
  put({ t: p, who: "man", act: "show", jersey: true, x: 0, yaw: HALF, pace: 1.5 }, { t: p, who: "boss", act: "hips", x: 0.95, z: 0, yaw: HALF, pace: 1.6 });
  // The jersey first, for everybody with a camera. Then something of his own.
  if (s.pose !== "jersey" && full) put({ t: p + 2.3, who: "man", act: POSE[s.pose], jersey: false }, { t: p + 2.5, who: "boss", act: "clap" });
  cuts.push({ t: p + 0.1, set: "stage", eye: [1.1, 1.4, 4.4], aim: [0.42, 1.22, 0], to: [0.6, 1.38, 3.5], flash: 4 });
  return { ms: Math.round((p + (full ? 4.4 : 2.6)) * 1000), style, cuts, steps, cast: ["man", "boss", "one", "two", "three"] };
}

/** What kind of deal it is decides the film: a star is met at the door, an old hand knows where the pen is. */
/**
 * The draft room, for as long as the page is open: your scouts round the table with the board behind them. `call` and the phone rings;
 * `market` and everybody is on one. The film ends and the people stay, moving, until something else happens.
 */
export function roomFilm(o: { mood: "wait" | "clock" | "call" | "market"; seed: number }): Film {
  const r = mulberry32(o.seed), steps: Step[] = [], put = (...l: Step[]) => steps.push(...l), { mood } = o;
  put({ t: 0, who: "man", cut: true, x: 0, z: 1.15, yaw: -HALF, act: mood === "call" ? "stand" : "hips" }, { t: 0, who: "coach", cut: true, x: -1.55, z: -0.62, yaw: HALF, act: "desk" }, { t: 0, who: "one", cut: true, x: 0, z: -0.62, yaw: HALF, act: mood === "market" ? "call" : "notes" }, { t: 0, who: "two", cut: true, x: 1.55, z: -0.62, yaw: HALF, act: "desk" });
  if (mood === "call" || mood === "market") put({ t: 0.5, who: "man", phone: true, act: "ear", yaw: -HALF + 0.9 }, { t: 1, who: "one", act: "lookon" }, { t: 1.2, who: "two", act: "lookon" }, { t: 3.4, who: "coach", act: "plead", talk: 1.8 }, { t: 5.4, who: "coach", act: "desk" }, { t: 6, who: "two", act: "nod" });
  else {
    // Somebody always has a man he wants. Who it is changes from pick to pick.
    const [a, b] = r() < 0.5 ? (["coach", "two"] as const) : (["two", "coach"] as const);
    put({ t: 0.8, who: a, act: "plead", talk: 2.4 }, { t: 1.4, who: "man", act: "chin" }, { t: 3.3, who: a, act: "desk" }, { t: 3.6, who: b, act: "plead", talk: 2 }, { t: 5.7, who: b, act: "desk" }, { t: 6, who: "one", act: mood === "clock" ? "nod" : "notes" }, { t: 6.6, who: "man", act: mood === "clock" ? "nod" : "hips" });
  }
  const side = r() < 0.5 ? 1 : -1;
  return { ms: 9000, style: mood, steps, cast: ["man", "coach", "one", "two"], cuts: [{ t: 0, set: "war", eye: [side * 2.7, 1.95, 4.1], aim: [side * 0.25, 1.22, -0.5], to: [side * 1.9, 1.85, 3.7], fov: 34 }] };
}
export function signingFilm(o: { mood: Mood; seed: number }): Film {
  const cuts: Cut[] = [], steps: Step[] = [], r = mulberry32(o.seed), { mood } = o;
  const put = (...l: Step[]) => steps.push(...l), greet: Record<Mood, Act> = { star: "shake", veteran: "bear", favorite: "bear", kid: "shake", solid: "shake" }, talk = mood === "kid" ? 2.4 : mood === "star" ? 2.8 : 2;
  // In he comes.
  put({ t: 0, who: "coach", cut: true, x: 0.55, z: 1.5, yaw: Math.PI, act: mood === "kid" ? "fold" : "clap" }, { t: 0, who: "man", cut: true, x: -3.3, z: 1.5, yaw: 0, act: "stand" }, { t: 0.02, who: "man", x: greet[mood] === "bear" ? 0.12 : -0.15, z: 1.5, yaw: 0, pace: mood === "kid" ? 1.6 : 2, act: "stand" }, { t: 0, who: "agent", cut: true, x: -2.9, z: 2.3, yaw: 0.2, act: "listen" });
  cuts.push({ t: 0, set: "office", eye: [1.9, 1.6, 4.6], aim: [-1, 1.25, 1.4], to: [1.5, 1.55, 4.1], line: { star: "They met him at the door", veteran: "One more deal", favorite: "He is home", kid: "His first real contract", solid: "Down to business" }[mood] });
  put({ t: 1.9, who: "coach", act: greet[mood], talk: 1.6 }, { t: 2, who: "man", act: greet[mood] });
  cuts.push({ t: 1.8, set: "office", eye: [0.25, 1.62, 3.9], aim: [0.18, 1.42, 1.5], to: [0.05, 1.6, 3.6], fov: 32 });
  // A few words over the table.
  const a = 3.9;
  put({ t: a, who: "coach", cut: true, x: 0.78, z: 0.1, yaw: Math.PI, act: mood === "veteran" ? "desk" : "plead", talk }, { t: a, who: "man", cut: true, x: -0.78, z: 0.1, yaw: 0, act: mood === "kid" ? "knees" : "desk" }, { t: a, who: "agent", cut: true, x: -1.7, z: -0.85, yaw: 0.3, act: "fold" });
  cuts.push({ t: a, set: "office", eye: [-1.7, 1.45, 1.55], aim: [0.6, 1.08, 0.05], to: [-1.55, 1.4, 1.4], fov: 32 });
  if (r() < 0.6 || mood === "star") { put({ t: a + 1.2, who: "man", act: "nod" }); }
  const b = a + talk;
  put({ t: b, who: "man", act: "write" }, { t: b, who: "coach", act: "desk" });
  cuts.push({ t: b, set: "office", eye: [0.75, 1.55, 1.35], aim: [-0.55, 0.92, 0.1], to: [0.6, 1.42, 1.15], fov: 30, line: "On the dotted line" });
  const c = b + 2;
  put({ t: c, who: "man", cut: true, x: -0.3, z: 1.5, yaw: HALF, act: "show", jersey: true, hat: mood !== "veteran" }, { t: c, who: "coach", cut: true, x: 0.62, z: 1.4, yaw: HALF, act: mood === "kid" ? "shoulder" : "clap" }, { t: c, who: "agent", cut: true, x: 40, z: 0, yaw: 0, act: "stand" });
  cuts.push({ t: c, set: "office", eye: [0.9, 1.45, 5], aim: [0.12, 1.2, 1.5], to: [0.4, 1.42, 4.4], flash: 4 });
  return { ms: Math.round((c + 3.1) * 1000), style: mood, cuts, steps, cast: ["man", "coach", "agent"] };
}

/** Before a game: out of the bus and down the tunnel, with his headphones on and his own along the wall. Never quite the same twice. */
export function arrivalFilm(o: { seed: number; big: boolean; away: boolean }): Film {
  const r = mulberry32(o.seed), cuts: Cut[] = [], steps: Step[] = [], put = (...l: Step[]) => steps.push(...l), pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const greet = pick(["fist", "shake", "bear"] as const), side = r() < 0.5 ? -1 : 1;
  put({ t: 0, who: "man", cut: true, x: 0, z: -7.4, yaw: 0, act: "stand" }, { t: 0.02, who: "man", x: 0, z: -1.2, yaw: 0, act: "stand", pace: 1.75 });
  put({ t: 0, who: "one", cut: true, x: 1.15 * side, z: -5.9, yaw: -1.2 * side, act: "clap" }, { t: 0, who: "two", cut: true, x: -1.25 * side, z: -3.7, yaw: 1.3 * side, act: "lean" }, { t: 0, who: "three", cut: true, x: 1.2 * side, z: -1.4, yaw: -1.1 * side, act: "fold" });
  cuts.push({ t: 0, set: "tunnel", eye: [0.5 * side, 0.55, -2.2], aim: [0, 1.25, -7], to: [0.35 * side, 0.7, -1.3], fov: 34, line: o.away ? "Into somebody else's building" : "Down the tunnel, the way he always comes" });
  put({ t: 2.6, who: "three", act: greet }, { t: 3.4, who: "man", act: greet }, { t: 4.4, who: "man", x: 0, z: 3.4, yaw: 0, act: "stand", pace: 1.6 });
  cuts.push({ t: 2.5, set: "tunnel", eye: [-1.35 * side, 1.62, 0.7], aim: [0.4 * side, 1.38, -1.4], to: [-1.2 * side, 1.58, 0.3], fov: 30 });
  put({ t: 5.6, who: "man", act: pick(["ear", "chin", "salute", "tap"] as const) });
  cuts.push({ t: 4.6, set: "tunnel", eye: [0.2, 1.7, -2.6], aim: [0, 1.35, 5], to: [0.1, 1.62, -0.6], fov: 40, line: o.big ? "You can hear them already" : "And there it is" });
  return { ms: 7200, style: "arrival", cuts, steps, cast: ["man", "one", "two", "three"] };
}
/** After a win: the coach in the middle of the room, a ball in his hand, and everybody knows whose it is. */
export function gameBallFilm(o: { seed: number; big: boolean }): Film {
  const r = mulberry32(o.seed), cuts: Cut[] = [], steps: Step[] = [], put = (...l: Step[]) => steps.push(...l), joy = (["dance", "leap", "fist"] as const)[Math.floor(r() * 3)];
  put({ t: 0, who: "coach", cut: true, x: 0, z: 0.4, yaw: 0, act: "talk", talk: 3 }, { t: 0, who: "man", cut: true, x: -1.5, z: 1.7, yaw: 2.2, act: "listen" }, { t: 0, who: "one", cut: true, x: 1.35, z: 1.5, yaw: -2.3, act: "hips" }, { t: 0, who: "two", cut: true, x: 2.1, z: 0.1, yaw: -1.6, act: "clap" }, { t: 0, who: "three", cut: true, x: -2.2, z: 0.2, yaw: 1.6, act: "fold" });
  cuts.push({ t: 0, set: "lockers", eye: [1.9, 1.7, 4.4], aim: [0, 1.25, 0.4], to: [1.2, 1.62, 3.9], fov: 38, line: "One more thing" });
  put({ t: 2.7, who: "coach", act: "point", yaw: -0.85 }, { t: 3.1, who: "man", x: -0.55, z: 1.15, yaw: 2.5, act: "stand", pace: 1.6 }, { t: 4.3, who: "coach", act: "bear" }, { t: 4.3, who: "man", act: "bear" });
  cuts.push({ t: 2.6, set: "lockers", eye: [-2.6, 1.5, 3], aim: [-0.5, 1.3, 0.9], to: [-1.9, 1.5, 2.8], fov: 32, line: "The game ball" });
  put({ t: 5.7, who: "man", yaw: 0, act: o.big ? "crown" : "show" }, { t: 5.5, who: "one", act: "leap" }, { t: 5.6, who: "two", act: joy }, { t: 5.7, who: "three", act: "cheer" }, { t: 5.6, who: "coach", act: "clap" });
  cuts.push({ t: 5.5, set: "lockers", eye: [0, 1.35, 5], aim: [-0.2, 1.3, 0.8], to: [0, 1.5, 4.1], fov: 42, flash: 2 });
  return { ms: 8400, style: "ball", cuts, steps, cast: ["man", "coach", "one", "two", "three"] };
}
