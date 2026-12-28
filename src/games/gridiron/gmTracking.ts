/**
 * Field tracking: what a replay can tell you that the eye cannot. Every number is measured from the recorded play (where each
 * body and the ball really were), so a replay never says anything the film does not show. Only the catch chance is a model.
 */
import { CRUSHING, impactsOf } from "./sim/log/impacts";
import { frameSize, PART_FLOATS, type PlayLog, type PlayLogEvent } from "./sim/log/playlog";
import { PART_COUNT } from "./sim/physics/body";
import { MPH, YARD } from "./sim/physics/units";

export interface TrackedPlay {
  log: PlayLog;
  /** Seconds before the snap. */
  snap: number;
  dir: 1 | -1;
  /** Yards from the offense's goal line. */
  los: number;
}
export type FactKey =
  | "speed" | "air" | "chance" | "separation" | "time-to-throw" | "after-catch" | "broken" | "after-contact" | "behind-line" | "ground" | "sack-time" | "closing" | "hit" | "range" | "hang" | "kick" | "passer-speed"
  | "throw-speed" | "arc" | "receiver-speed" | "rush" | "crowd" | "pocket" | "passer-ran" | "burst" | "cuts" | "beaten" | "pursuit" | "kick-speed" | "kick-height";
export interface Fact {
  key: FactKey;
  label: string;
  value: string;
  unit: string;
  n: number;
  /** When the film has shown it, seconds. It never appears before that. */
  at: number;
  /** 0 to 1: how rare it is. The rarest one leads the replay. */
  rare: number;
}
/** Who the replay follows, from when to when. */
export interface Stretch { who: number; from: number; to: number }
export interface Flight { from: number; to: number; by: number; kind: "pass" | "kick" }
export interface Tracking {
  snap: number;
  /** When the play itself was over. The film runs on for the celebration. */
  over: number;
  /** The moment the play turned on. */
  key: number;
  stretches: Stretch[];
  flights: Flight[];
  /** The gap at the catch: drawn between the two men, as they stood at that moment. */
  gap: { at: number; a: number; b: number; yards: number } | null;
  facts: Fact[];
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Rare from `usual` (0) to `great` (1). `great` may be the smaller number. */
const rarity = (v: number, usual: number, great: number) => clamp((v - usual) / (great - usual), 0, 1);

/** Where one man's hips are, metres. */
export function placeOf(log: PlayLog, who: number, t: number): [number, number] {
  const size = frameSize(log.players.length);
  const f = clamp(t * log.hz, 0, log.frames - 1);
  const i = Math.floor(f);
  const j = Math.min(log.frames - 1, i + 1);
  const o = who * PART_COUNT * PART_FLOATS;
  const at = (k: number, c: number) => log.data[k * size + o + c];
  return [at(i, 0) + (at(j, 0) - at(i, 0)) * (f - i), at(i, 2) + (at(j, 2) - at(i, 2)) * (f - i)];
}
export function ballOf(log: PlayLog, t: number): [number, number, number] {
  const size = frameSize(log.players.length);
  const f = clamp(t * log.hz, 0, log.frames - 1);
  const i = Math.floor(f);
  const j = Math.min(log.frames - 1, i + 1);
  const o = size - PART_FLOATS;
  return [0, 1, 2].map((c) => log.data[i * size + o + c] + (log.data[j * size + o + c] - log.data[i * size + o + c]) * (f - i)) as [number, number, number];
}
const WINDOW = 0.25;
/** Miles an hour over the ground, over half a second so a lunge or a spin does not read as a sprint. */
export function speedOf(log: PlayLog, who: number, t: number): number {
  const last = (log.frames - 1) / log.hz;
  const [a, b] = [Math.max(0, t - WINDOW), Math.min(last, t + WINDOW)];
  if (b - a < 0.05) return 0;
  const [p, q] = [placeOf(log, who, a), placeOf(log, who, b)];
  return Math.hypot(q[0] - p[0], q[1] - p[1]) / (b - a) / MPH;
}
const between = (log: PlayLog, a: number, b: number, t: number) => {
  const [p, q] = [placeOf(log, a, t), placeOf(log, b, t)];
  return Math.hypot(q[0] - p[0], q[1] - p[1]) / YARD;
};
export function nearestTo(log: PlayLog, who: number, t: number): { who: number; yards: number } {
  let best = { who: -1, yards: 1e9 };
  for (let i = who < 11 ? 11 : 0, n = 0; n < 11; i++, n++) {
    const yards = between(log, who, i, t);
    if (yards < best.yards) best = { who: i, yards };
  }
  return best;
}
function fastest(log: PlayLog, who: number, from: number, to: number): { mph: number; at: number } {
  let best = { mph: 0, at: from };
  for (let t = from; t <= to; t += 0.1) {
    const mph = speedOf(log, who, t);
    if (mph > best.mph) best = { mph, at: t };
  }
  return best;
}
function covered(log: PlayLog, who: number, from: number, to: number): number {
  let yards = 0;
  let p = placeOf(log, who, from);
  for (let t = from + 0.2; t <= to; t += 0.2) {
    const q = placeOf(log, who, t);
    yards += Math.hypot(q[0] - p[0], q[1] - p[1]) / YARD;
    p = q;
  }
  return yards;
}

/**
 * How often a pass like this is caught, from what tracking sees: how far it flew, how much room there was when it arrived, how
 * close the rush was, how near the sideline. Fitted to passes our own physics threw.
 */
export function catchChance(air: number, room: number, rush: number, edge: number): number {
  const z = 1.75 + 0.07 * Math.min(room, 5) - 0.064 * Math.max(0, air - 5) - (rush < 1.6 ? 0.75 : 0) - (edge < 2 ? 0.48 : 0);
  return clamp(1 / (1 + Math.exp(-z)), 0.03, 0.97);
}

/** What it looks like while the ball is still in the air: the room he has right now, and the chance that comes with it. */
export function liveChance(log: PlayLog, f: Flight, target: number, t: number): { chance: number; yards: number; by: number } {
  const [a, b] = [ballOf(log, f.from), ballOf(log, f.to)], near = nearestTo(log, target, t), rush = nearestTo(log, f.by, f.from).yards;
  return { chance: catchChance(Math.hypot(b[0] - a[0], b[2] - a[2]) / YARD, near.yards, rush, Math.min(b[2] / YARD, 160 / 3 - b[2] / YARD)) * 100, yards: near.yards, by: near.who };
}

const BALL_WAYS: ReadonlyArray<PlayLogEvent["kind"]> = ["catch", "interception", "handoff", "pitch", "recovery"];
const one = (n: number) => n.toFixed(1);
const whole = (n: number) => String(Math.round(n));

const seen = new WeakMap<PlayLog, Tracking>();
export function trackPlay(p: TrackedPlay): Tracking {
  const have = seen.get(p.log);
  if (have) return have;
  const t = measure(p);
  seen.set(p.log, t);
  return t;
}

function measure({ log, snap: before, dir, los }: TrackedPlay): Tracking {
  const ev = log.events;
  const end = (log.frames - 1) / log.hz;
  const find = (kind: PlayLogEvent["kind"], from = -1) => ev.find((e) => e.kind === kind && e.t >= from);
  const boot = find("kick");
  const snap = find("snap")?.t ?? (boot ? boot.t : Math.min(before, end));
  const over = Math.min(end, ev.filter((e) => ["whistle", "out", "touchdown", "incomplete", "touchback", "sack"].includes(e.kind)).at(-1)?.t ?? end);
  const facts: Fact[] = [];
  const add = (key: FactKey, label: string, n: number, unit: string, at: number, rare: number, value = one(n)) => {
    if (Number.isFinite(n)) facts.push({ key, label, value, unit, n, at: clamp(at, 0, end), rare });
  };
  const line = (dir > 0 ? 10 + los : 110 - los) * YARD;
  const past = (x: number) => ((x - line) * dir) / YARD;

  // Who had the ball, and for how long.
  const stretches: Stretch[] = [];
  const holds: Stretch[] = [];
  let who = -1;
  for (let f = 0; f < log.frames; f++) {
    const t = f / log.hz;
    if (t > over) break;
    const h = log.holder[f];
    if (h < 0 || t < snap) continue;
    if (h !== who || t - holds[holds.length - 1].to > 0.3) holds.push({ who: (who = h), from: t, to: t });
    else holds[holds.length - 1].to = t;
  }
  const flights: Flight[] = [];
  const pass = ev.find((e) => e.kind === "throw" && e.who !== undefined && e.t >= snap);
  const taken = pass && ev.find((e) => (e.kind === "catch" || e.kind === "interception") && e.t > pass.t);
  if (pass) flights.push({ from: pass.t, to: Math.min(over, taken?.t ?? find("incomplete", pass.t)?.t ?? over), by: pass.who!, kind: "pass" });
  if (boot) {
    const down = ev.find((e) => ["catch", "recovery", "good", "nogood", "touchback", "faircatch", "whistle"].includes(e.kind) && e.t > boot.t + 0.2);
    flights.push({ from: boot.t, to: Math.min(over, down?.t ?? over), by: boot.who ?? 0, kind: "kick" });
  }
  const sack = find("sack");
  const picked = taken?.kind === "interception" ? taken : undefined;
  const target = taken?.who ?? -1;

  // The man worth following: the passer while he looks, the target while it flies, then whoever carries it.
  for (const h of holds) if (h.to - h.from > 0.25) stretches.push({ ...h });
  if (pass && target >= 0) {
    const mine = stretches.find((s) => s.who === target && s.to > (taken?.t ?? 0));
    if (mine) mine.from = pass.t;
    else stretches.push({ who: target, from: pass.t, to: Math.min(over, (taken?.t ?? pass.t) + 0.4) });
  }
  if (sack?.by !== undefined) stretches.push({ who: sack.by, from: Math.max(snap, sack.t - 1.6), to: over });
  stretches.sort((a, b) => a.from - b.from);

  let gap: Tracking["gap"] = null;
  const runner = holds.filter((h) => h.to - h.from > 0.25).at(-1);
  if (pass) {
    const by = pass.who!;
    const wait = pass.t - snap;
    const rush = nearestTo(log, by, pass.t).yards;
    add("time-to-throw", "Time to throw", wait, "sec", pass.t, wait < 2.2 ? rarity(wait, 2.2, 1.4) * 0.5 : rarity(wait, 3.4, 5.5) * 0.7, wait.toFixed(2));
    const rolling = speedOf(log, by, pass.t);
    // The ball itself, over the first instant out of his hand and at the top of its flight.
    const [r0, r1] = [ballOf(log, pass.t + 0.03), ballOf(log, pass.t + 0.13)];
    const fired = Math.hypot(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]) / 0.1 / MPH;
    add("throw-speed", "Throw speed", fired, "mph", pass.t + 0.15, rarity(fired, 49, 60) * 0.85);
    add("rush", "Nearest rusher at the throw", rush, "yds", pass.t, rarity(rush, 1.6, 0.6) * 0.75);
    let clean = pass.t;
    for (let t = snap + 0.4; t < pass.t; t += 0.1) if (nearestTo(log, by, t).yards < 2.2) { clean = t; break; }
    if (clean - snap > 1.4) add("pocket", clean < pass.t ? "Pocket held for" : "Clean pocket", clean - snap, "sec", pass.t, rarity(clean - snap, 3, 4.6) * 0.6, (clean - snap).toFixed(2));
    const roamed = covered(log, by, snap, pass.t);
    if (roamed > 11) add("passer-ran", "Ran before the throw", roamed, "yds", pass.t, rarity(roamed, 13, 30) * 0.85);
    if (rolling > 9) add("passer-speed", "Passer speed at the throw", rolling, "mph", pass.t, rarity(rolling, 9, 16) * 0.8);
    if (taken) {
      const [a, b] = [ballOf(log, pass.t), ballOf(log, taken.t)];
      const air = Math.hypot(b[0] - a[0], b[2] - a[2]) / YARD;
      const near = nearestTo(log, target, taken.t);
      add("air", "Air distance", air, "yds", taken.t, rarity(air, 28, 58));
      let top = 0;
      for (let t = pass.t; t <= taken.t; t += 0.04) top = Math.max(top, ballOf(log, t)[1]);
      if (top > 4) add("arc", "Top of the throw", (top / YARD) * 3, "ft", taken.t, rarity((top / YARD) * 3, 26, 52) * 0.6, whole((top / YARD) * 3));
      if (!picked) {
        const legs = fastest(log, target, Math.max(snap, taken.t - 2.5), taken.t);
        if (legs.mph > 13) add("receiver-speed", "Speed on the route", legs.mph, "mph", legs.at, rarity(legs.mph, 18, 21.5) * 0.7);
        let around = 0;
        for (let i = 11; i < 22; i++) if (between(log, target, i, taken.t) < 3) around++;
        if (around > 1) add("crowd", "Defenders within 3 yards", around, "", taken.t, rarity(around, 1, 4) * 0.85, whole(around));
        gap = { at: taken.t, a: target, b: near.who, yards: near.yards };
        add("separation", "Separation", near.yards, "yds", taken.t, near.yards < 1.2 ? 0.45 : rarity(near.yards, 4.5, 10) * 0.6);
        const chance = catchChance(air, near.yards, rush, Math.min(b[2] / YARD, 160 / 3 - b[2] / YARD)) * 100;
        add("chance", "Catch chance", chance, "%", taken.t, rarity(chance, 55, 22), whole(chance));
      } else {
        const ran = Math.hypot(...sub2(placeOf(log, target, taken.t), placeOf(log, target, pass.t))) / YARD;
        add("range", "Ground covered to the ball", ran, "yds", taken.t, rarity(ran, 8, 20) * 0.9);
      }
    }
  }
  if (sack) {
    const wait = sack.t - snap;
    add("sack-time", "Time to sack", wait, "sec", sack.t, rarity(wait, 3.2, 1.8), wait.toFixed(2));
    if (sack.by !== undefined) {
      const f = fastest(log, sack.by, Math.max(snap, sack.t - 1.2), sack.t);
      add("closing", "Closing speed", f.mph, "mph", sack.t, rarity(f.mph, 12, 18) * 0.8);
      const ran = covered(log, sack.by, snap, sack.t);
      if (ran > 6) add("pursuit", "Distance to get there", ran, "yds", sack.t, rarity(ran, 9, 20) * 0.6);
    }
  }
  if (runner && !sack && !(boot && runner.who === boot.who)) {
    const f = fastest(log, runner.who, runner.from, over);
    add("speed", "Top speed", f.mph, "mph", f.at, rarity(f.mph, 17.5, 21.5));
    const a = placeOf(log, runner.who, runner.from);
    const b = placeOf(log, runner.who, over);
    const way = runner.who < 11 ? dir : -dir;
    const gained = ((b[0] - a[0]) * way) / YARD;
    const ran = covered(log, runner.who, runner.from, over);
    if (taken && !picked && runner.who === target && gained >= 1) add("after-catch", "After the catch", gained, "yds", over, rarity(gained, 9, 35) * 0.9);
    if (ran > 15 && ran > Math.abs(gained) + 6) add("ground", "Distance he ran", ran, "yds", over, rarity(ran / Math.max(8, gained), 1.5, 3) * 0.6);
    // How quickly he got going, how often he changed his mind, and who he left behind.
    let off = -1;
    for (let t = runner.from; t <= over; t += 0.05) { const v = speedOf(log, runner.who, t); if (off < 0 && v < 6) off = t; else if (off >= 0 && v >= 15) { add("burst", "To 15 mph in", t - off, "sec", t, rarity(t - off, 1.5, 0.8) * 0.7, (t - off).toFixed(2)); break; } else if (v < 5) off = t; }
    let turns = 0, heading: number | null = null;
    for (let t = runner.from + 0.2; t < over - 0.2; t += 0.2) {
      const [p, q] = [placeOf(log, runner.who, t - 0.2), placeOf(log, runner.who, t + 0.2)];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.9) continue;
      const now = Math.atan2(q[1] - p[1], q[0] - p[0]);
      if (heading === null) { heading = now; continue; }
      const by = Math.abs(((now - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (by > 0.72) { turns++; heading = now; } else if (by < 0.25) heading = now;
    }
    if (turns > 1) add("cuts", "Changes of direction", turns, "", over, rarity(turns, 2, 6) * 0.7, whole(turns));
    let beat = 0;
    for (let i = runner.who < 11 ? 11 : 0, n = 0; n < 11; i++, n++) {
      let close = false;
      for (let t = runner.from; t <= over - 0.4 && !close; t += 0.15) close = between(log, runner.who, i, t) < 1.7 && ((placeOf(log, i, t)[0] - placeOf(log, runner.who, t)[0]) * way) > -0.4;
      if (close && between(log, runner.who, i, over) > 3.2 && ((placeOf(log, i, over)[0] - b[0]) * way) < 0) beat++;
    }
    if (beat) add("beaten", "Defenders left behind", beat, "", over, rarity(beat, 1, 6) * 0.9, whole(beat));
    // First contact by the other side while he had it.
    const hits = ev.filter((e) => e.kind === "contact" && e.t > runner.from + 0.05 && e.t <= over && (e.who === runner.who || e.by === runner.who));
    if (hits.length) {
      const x = placeOf(log, runner.who, hits[0].t)[0];
      const more = ((b[0] - x) * way) / YARD;
      if (more >= 2) add("after-contact", "After first contact", more, "yds", over, rarity(more, 4, 18) * 0.85);
    }
    const last = hits.at(-1);
    if (last && over - last.t < 1.5 && (last.value ?? 0) > 5.5) add("hit", "Impact speed", last.value! / MPH, "mph", last.t, rarity(last.value! / MPH, 13, 24) * 0.8);
    // A man who got hold of him again was not broken.
    const last2 = new Map<number, boolean>();
    for (const e of ev) if ((e.kind === "break" || e.kind === "grip") && e.t >= runner.from && e.by !== undefined && e.who !== undefined) {
      if (e.kind === "break" && e.who === runner.who) last2.set(e.by, true);
      else if (e.kind === "grip") for (const id of [e.by, e.who]) if (last2.has(id)) last2.set(id, false);
    }
    const broken = [...last2.values()].filter(Boolean).length;
    if (broken) add("broken", "Tackles broken", broken, "", ev.filter((e) => e.kind === "break" && e.who === runner.who).at(-1)!.t, rarity(broken, 1, 5), whole(broken));
    if (!pass && !boot && runner.who < 11) for (let t = runner.from; t <= over; t += 0.05) if (past(placeOf(log, runner.who, t)[0]) > 0) {
      add("behind-line", "Time behind the line", t - snap, "sec", t, 0.05, (t - snap).toFixed(2));
      break;
    }
  }
  const punt = flights.find((f) => f.kind === "kick");
  if (punt) {
    const [a, b] = [ballOf(log, punt.from), ballOf(log, punt.to)];
    add("hang", "Hang time", punt.to - punt.from, "sec", punt.to, rarity(punt.to - punt.from, 4.1, 5.1) * 0.7, (punt.to - punt.from).toFixed(2));
    const [k0, k1] = [ballOf(log, punt.from + 0.05), ballOf(log, punt.from + 0.15)];
    const struck = Math.hypot(k1[0] - k0[0], k1[1] - k0[1], k1[2] - k0[2]) / 0.1 / MPH;
    add("kick-speed", "Speed off the foot", struck, "mph", punt.from + 0.2, rarity(struck, 62, 78) * 0.6);
    let peak = 0;
    for (let t = punt.from; t <= punt.to; t += 0.05) peak = Math.max(peak, ballOf(log, t)[1]);
    if (peak > 6) add("kick-height", "Top of the kick", (peak / YARD) * 3, "ft", punt.to, rarity((peak / YARD) * 3, 62, 95) * 0.6, whole((peak / YARD) * 3));
    add("kick", "Kick distance", Math.hypot(b[0] - a[0], b[2] - a[2]) / YARD, "yds", punt.to, 0.1, whole(Math.hypot(b[0] - a[0], b[2] - a[2]) / YARD));
  }

  const loose = find("fumble");
  // A long run turns where he got away: the last man he shook, or the last one who touched him.
  const free = runner && over - runner.from > 3 ? ev.filter((e) => (e.kind === "break" || e.kind === "contact") && e.who !== undefined && (e.who === runner.who || e.by === runner.who) && e.t > runner.from + 0.3 && e.t < over - 2).at(-1)?.t : undefined;
  const crush = impactsOf(log).find((x) => x.power >= CRUSHING && ["hit", "truck", "decleat", "jar", "blind"].includes(x.kind));
  const key = picked?.t ?? loose?.t ?? sack?.t ?? crush?.t ?? (pass ? taken?.t : undefined) ?? free ?? taken?.t ?? find("touchdown")?.t ?? BALL_WAYS.map((k) => find(k)?.t).find((x) => x !== undefined) ?? snap;
  return { snap, over, key, stretches, flights, gap, facts: facts.sort((a, b) => a.at - b.at) };
}
const sub2 = (a: [number, number], b: [number, number]): [number, number] => [a[0] - b[0], a[1] - b[1]];

/** The number the replay is about. */
export const headline = (t: Tracking): Fact | null => t.facts.reduce<Fact | null>((a, b) => (!a || b.rare > a.rare ? b : a), null);
/** The headline and the next most telling, in the order the film shows them. */
export function tiles(t: Tracking, n = 5): Fact[] {
  return [...t.facts].sort((a, b) => b.rare - a.rare).slice(0, n).sort((a, b) => a.at - b.at);
}
/** Why an ordinary play is worth a replay all the same, or null. */
export function rarePlay(t: Tracking): string | null {
  // Kicks always have big numbers.
  if (t.flights.some((f) => f.kind === "kick")) return null;
  const f = headline(t);
  if (!f || f.rare < 0.62) return null;
  switch (f.key) {
    case "speed": return `${f.value} mph`;
    case "air": return `${Math.round(f.n)} yards in the air`;
    case "chance": return `${f.value}% catch chance`;
    case "sack-time": return `Sack in ${f.value} seconds`;
    case "broken": return `${f.value} broken tackles`;
    case "after-contact": return `${Math.round(f.n)} yards after contact`;
    case "after-catch": return `${Math.round(f.n)} yards after the catch`;
    case "hit": return "Big hit";
    default: return null;
  }
}

/** A name for the replay, from the number that makes it worth remembering. The same play is always called the same. */
const TITLES: Partial<Record<FactKey, string[]>> = {
  speed: ["Gone", "Catch Him If You Can", "Wheels"], air: ["The Rocket", "From Way Downtown", "Rainmaker"], chance: ["No Business Catching That", "Somehow", "Against the Odds"],
  separation: ["All Alone", "Nobody Home", "Wide Open Spaces"], "time-to-throw": ["All Day", "Catch and Fire", "The Clock in His Head"], "after-catch": ["Catch and Go", "The Rest Was Legs", "More Where That Came From"],
  broken: ["Can't Bring Him Down", "Slippery", "Four Hands Were Not Enough"], "after-contact": ["Refuses to Go Down", "Carrying Passengers", "Second Effort"], ground: ["The Long Way Round", "Scenic Route"],
  "sack-time": ["Blink and It's Over", "Home Before the Ball"], closing: ["Shot Out of a Cannon", "Bad Intentions"], hit: ["The Collision", "Felt That Up Here", "Thunder"], range: ["Ballhawk", "Where Did He Come From?"],
  hang: ["Touch the Sky", "Still Up There"], "passer-speed": ["On the Run", "Throwing on the Fly"], "throw-speed": ["Fastball", "On a Rope"], arc: ["Moonshot", "Dropped From the Roof"], "receiver-speed": ["Track Meet", "Behind Everybody"],
  rush: ["Nerves of Steel", "Standing in the Fire"], crowd: ["Needle and Thread", "In Traffic"], pocket: ["Time to Read a Book", "The Wall"], "passer-ran": ["Houdini", "Not Done Yet"], burst: ["Zero to Gone", "Lit the Fuse"],
  cuts: ["Ankles", "Dizzy", "Sharp Turns"], beaten: ["Left Them All", "One After Another"], pursuit: ["Never Gave Up on It"], "kick-speed": ["The Big Foot"], "kick-height": ["Into the Lights"],
};
export function titleOf(t: Tracking): string | null {
  const f = headline(t);
  const list = f && f.rare >= 0.3 ? TITLES[f.key] : undefined;
  return list ? list[Math.round(f!.n * 10) % list.length] : null;
}

/** A stretch of film and how fast it runs: 1 is real time. */
export interface Pace { from: number; to: number; rate: number }
/** Seconds of film either side of the moment that go by almost standing still. */
export const FREEZE = 0.065;
/** How a replay runs: the whole play, nearly real time, slow around the moment it turned on, and a beat after it is over. */
export function paces(t: Pick<Tracking, "snap" | "over" | "key">, length: number): Pace[] {
  const from = Math.max(0, t.snap - 0.9);
  const to = Math.min(length, t.over + 1.1);
  const a = clamp(t.key - 0.75, from, to);
  const b = clamp(t.key + 0.65, a, to);
  // Long runs back are let go a little faster, so the whole play still fits.
  const quick = to - from > 9 ? 1.25 : 0.9;
  // It winds down into the moment, all but stops there while the camera goes round it, and winds up again.
  const [c, d] = [clamp(t.key - FREEZE, a, b), clamp(t.key + FREEZE, a, b)];
  return [{ from, to: a, rate: quick }, { from: a, to: (a + c) / 2, rate: 0.5 }, { from: (a + c) / 2, to: c, rate: 0.3 }, { from: c, to: d, rate: 0.07 }, { from: d, to: (d + b) / 2, rate: 0.3 }, { from: (d + b) / 2, to: b, rate: 0.5 }, { from: b, to, rate: quick }].filter((p) => p.to - p.from > 0.01);
}
export const rateAt = (all: Pace[], t: number): number => (all.find((p) => t < p.to) ?? all[all.length - 1])?.rate ?? 1;
/** Milliseconds from the start of the replay until the film reaches `t`. */
export const clockAt = (all: Pace[], t: number): number => all.reduce((ms, p) => ms + (clamp(t, p.from, p.to) - p.from) / p.rate * 1000, 0);
