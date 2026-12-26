/**
 * Play-by-play and colour commentary for Gridiron GM. Pure and deterministic: the same record and context always
 * produce the same line, and a line never repeats the previous one when the caller passes it back as `ctx.prev`.
 * Templates use {p} (primary player), {q} (secondary player), {y} (yards), {sit} ("3rd and 6") and {off}/{def} (team abbreviations).
 */
import type { MoveName } from "./sim/log/playlog";
import type { PlayRecord } from "./gmEngine";
import type { StatLine } from "./gmTypes";

export type CommentaryKey =
  | "runShort" | "runLong" | "passComplete" | "passLong" | "incomplete" | "dropped" | "deflected" | "sack" | "interception" | "pickSix"
  | "fumble" | "touchdownRun" | "touchdownPass" | "fgGood" | "fgMiss" | "punt" | "safety" | "penalty" | "firstDown" | "turnoverOnDowns"
  | "kickoff" | "pat" | "patMiss" | "twoPoint" | "kneel" | "spike" | "scramble";
export type SituationKey = "redZone" | "thirdDown" | "fourthDown" | "lateClose" | "comeback" | "twoMinute" | "bigPlay";

export interface CommentaryCtx {
  /** The lead line of the previous play, so the same wording is not used twice in a row. */
  prev?: string;
  /** Offense score minus defense score before the snap. */
  diff?: number;
  /** Team abbreviations. */
  off?: string;
  def?: string;
  /** Overrides the play index as the seed (defaults to rec.n). */
  seed?: number;
}

/** A second sentence for a play the 3D field gave a real move. {m} is whoever made it. */
export const MOVE_LINES: Partial<Record<MoveName, string[]>> = {
  juke: ["{m} made the first man miss.", "Nice juke by {m}.", "{m} left a tackler behind with one cut."],
  spin: ["{m} spun out of a tackle.", "Good spin move by {m}.", "{m} spun free and kept going."],
  stiffarm: ["{m} held off a tackler with a stiff-arm.", "Strong stiff-arm by {m}.", "{m} kept one man away with a stiff-arm."],
  hurdle: ["{m} hurdled a tackler!", "{m} went right over the top of a man.", "What a hurdle by {m}."],
  slip: ["{m} lost his footing.", "The ground gave way under {m}."],
  shoestring: ["{m} got it off his shoelaces!", "Down low, and {m} came up with it."],
  backshoulder: ["{m} turned back and found it.", "Behind him, and {m} still got there."],
  leapswat: ["{m} went up and got a hand on it!", "{m} batted it away at the top of his jump."],
  decleat: ["{m} knocked him clean off his feet!", "{m} sent him flying.", "He never saw the ground coming. What a shot by {m}."],
  jarred: ["{m} jarred it loose!", "He had it until {m} got there.", "{m} broke that up with his shoulder."],
  blindside: ["{m} from the blind side!", "He never saw {m} coming."],
  bighit: ["{m} blew him up.", "What a hit by {m}.", "{m} ran straight through him.", "You could hear that one from {m} in the top row."],
  gangtackle: ["{m} came in to finish it.", "Two of them on him, and {m} put him down.", "Help arrived in time: {m} was the second man in."],
  laststand: ["{m} was the last man, and he made the tackle.", "{m} saved a touchdown.", "Nobody behind {m}. He got him."],
  truck: ["{m} ran right through a tackler.", "{m} lowered the shoulder and won.", "{m} ran a man over."],
  hesitate: ["{m} slowed down, then burst past a tackler.", "A little hesitation by {m} froze a defender.", "{m} changed speeds and got by."],
  dive: ["{m} dove for the extra yard.", "{m} laid out at the end.", "Good effort to dive forward by {m}."],
  reach: ["{m} stretched the ball out for more.", "{m} reached for every inch.", "{m} got the ball out in front at the end."],
  slide: ["{m} slid before the hit came.", "Smart slide by {m}.", "{m} got down safely."],
  stepout: ["{m} got out of bounds to stop the clock.", "{m} stepped out and saved some time.", "Smart play by {m} to get to the sideline."],
  divecatch: ["{m} laid out to catch it.", "Diving catch by {m}!", "{m} got both hands under it on a dive."],
  jumpcatch: ["{m} went up and got it.", "Great leap by {m}.", "{m} pulled it down from up high."],
  toetap: ["{m} got both feet down at the sideline.", "Great footwork by {m} to stay in.", "{m} tapped both feet in bounds."],
  onehand: ["{m} caught it with one hand!", "One hand. {m} made that look easy.", "{m} reached out with one paw and it stuck."],
  jumpcut: ["{m} jumped sideways out of trouble.", "What a cut by {m}, a full step to the side in the air."],
  sidearm: ["{m} dropped his arm and slung it round the rush.", "Sidearm from {m}, and it got there."],
  jumpthrow: ["{m} left his feet to get it over the hands.", "A jump throw from {m}!"],
  divethrow: ["{m} got it out as he was going down!", "Falling, hit, and {m} still completed it."],
  swat: ["{m} swatted it away.", "{m} got a hand up at the right time.", "{m} knocked it down."],
};
const CARRIED: CommentaryKey[] = ["runShort", "runLong", "scramble", "touchdownRun", "passComplete", "passLong", "touchdownPass"];

export const PLAY_TEMPLATES: Record<CommentaryKey, string[]> = {
  runShort: [
    "{p} keeps it on the ground for {y}.",
    "Handoff to {p}, and he picks up {y}.",
    "{p} finds a crease and gets {y} before he is wrapped up.",
    "Quick give to {p}. {y} yards on the carry.",
  ],
  runLong: [
    "{p} breaks into the open field for {y} yards.",
    "{p} is through the line and running free, a gain of {y}.",
    "Big hole for {p}. He rolls for {y}.",
    "{p} bounces it outside and picks up a chunk, {y} yards.",
  ],
  scramble: [
    "{p} escapes the pocket and takes off for {y}.",
    "Nothing there downfield, so {p} tucks it and runs for {y}.",
    "{p} scrambles for {y} before going down.",
  ],
  passComplete: [
    "{q} makes the catch from {p}, good for {y}.",
    "{p} throws to {q} for a gain of {y}.",
    "Complete to {q}. {y} yards on the throw from {p}.",
    "{p} finds {q} underneath and he turns up for {y}.",
  ],
  passLong: [
    "{p} goes deep and {q} hauls it in for {y} yards.",
    "Big throw from {p} to {q}. That one covers {y}.",
    "{q} gets behind the coverage and {p} hits him for {y}.",
    "{p} lets it fly and {q} comes down with it, {y} yards.",
  ],
  incomplete: [
    "{p} throws to {q}, and the pass falls incomplete.",
    "Incomplete. {p} could not connect with {q}.",
    "{p} looks for {q} and the ball sails away.",
    "The throw to {q} is off target. Incomplete.",
  ],
  dropped: [
    "{q} had it and let it go. A drop on the throw from {p}.",
    "That hit {q} in the hands and he could not hold on.",
    "Dropped by {q}. {p} put that one right on him.",
  ],
  deflected: [
    "{r} breaks it up. The pass for {q} is knocked away.",
    "Great play by {r} to get a hand on the ball intended for {q}.",
    "Batted down by {r}. Incomplete.",
  ],
  sack: [
    "{r} gets to {p} and takes him down for a loss of {y}.",
    "Sack. {r} comes free and drops {p}.",
    "{p} has no time and {r} brings him down, minus {y}.",
    "{r} beats his man around the edge and gets the sack.",
  ],
  interception: [
    "{p} throws it right to {r}. Intercepted.",
    "Picked off by {r}. {p} never saw him.",
    "{r} jumps the route and takes it away from {q}.",
  ],
  pickSix: [
    "{r} steps in front and takes it all the way back. Pick-six.",
    "Intercepted by {r}, and he is gone down the sideline. Touchdown, {def}.",
    "{p} forces it and {r} returns it for a score.",
  ],
  fumble: [
    "The ball is out and {r} has it. Fumble.",
    "{p} loses the football and the defense falls on it.",
    "Stripped by {r}. That is a turnover.",
  ],
  touchdownRun: [
    "{p} runs it in for the touchdown.",
    "Touchdown, {off}. {p} punches it in from {y} yards out.",
    "{p} crosses the goal line. Six points.",
    "{p} breaks free and scores.",
  ],
  touchdownPass: [
    "{p} finds {q} in the end zone. Touchdown.",
    "Touchdown, {off}. {p} to {q} from {y} yards.",
    "{q} makes the catch and gets both feet down. That is a score.",
    "{p} throws it and {q} brings it in for six.",
  ],
  fgGood: [
    "{p} drills it through the uprights from {y} yards.",
    "The kick from {y} is good. {p} puts {off} on the board.",
    "Field goal, {p}. Right down the middle.",
  ],
  fgMiss: [
    "{p} pushes it wide from {y} yards. No good.",
    "The {y}-yard attempt is off the mark.",
    "No good. {p} cannot convert from {y}.",
  ],
  punt: [
    "{p} punts it away.",
    "{p} gets off a good punt and the field position flips.",
    "Punt from {p}. {def} will take over.",
  ],
  safety: [
    "Safety. The offense is tackled in its own end zone.",
    "Two points for {def}. That is a safety.",
    "Brought down behind the goal line. Safety.",
  ],
  penalty: [
    "Flag on the play. {p}.",
    "The officials throw a flag. {p}.",
    "Penalty. {p}, and the play is brought back.",
  ],
  firstDown: [
    "That moves the chains. First down, {off}.",
    "First down. {off} keeps the drive alive.",
    "Enough for the first down.",
  ],
  turnoverOnDowns: [
    "{off} comes up short on fourth down. Turnover on downs.",
    "Stopped on fourth down. {def} takes over.",
    "No conversion. The ball goes back to {def}.",
  ],
  kickoff: [
    "{p} sends the kickoff deep.",
    "The kickoff is in the air.",
    "Kickoff from {p}, and we are underway.",
  ],
  pat: [
    "The extra point is good.",
    "{p} adds the point after.",
    "Point after is good.",
  ],
  patMiss: [
    "The extra point is no good.",
    "{p} misses the point after.",
    "Wide of the post. No point.",
  ],
  twoPoint: [
    "The two-point try is good.",
    "{off} converts the two-point attempt.",
    "They get it in for two.",
  ],
  kneel: [
    "{p} takes a knee.",
    "Kneel down to run the clock.",
    "Victory formation. {p} kneels it.",
  ],
  spike: [
    "{p} spikes it to stop the clock.",
    "Spike to save time.",
    "The clock stops on the spike.",
  ],
};

/** Colour-analyst lines, keyed by situation. */
export const COLOR_TEMPLATES: Record<SituationKey, string[]> = {
  redZone: [
    "Inside the red zone, every yard is tight.",
    "Down here the field shrinks and the defense can sit on routes.",
    "Points are the only acceptable result from this position.",
  ],
  thirdDown: [
    "Third down is where the game turns.",
    "The defense knows what is coming on third and {d}.",
    "A drive can live or die on this down.",
  ],
  fourthDown: [
    "Fourth down. The coaching decision matters as much as the play.",
    "Fourth and {d}. There is no room for error.",
    "Everything rides on this snap.",
  ],
  lateClose: [
    "It is a one-score game and every possession counts.",
    "Late in a tight one, the margin is all that matters.",
    "Nobody is comfortable at this score.",
  ],
  comeback: [
    "{off} is still in this if it can keep scoring.",
    "The deficit is real, but there is time.",
    "{off} needs a stop and a score to get back into it.",
  ],
  twoMinute: [
    "Two-minute warning. The clock is now a factor on every snap.",
    "Two minutes left, and the sideline will be watching the clock.",
    "Inside two minutes, spots and timeouts are everything.",
  ],
  bigPlay: [
    "That is a chunk play and it changes the field position.",
    "The defense could not keep that in front of them.",
    "That is the kind of gain that swings a drive.",
  ],
};

export const COMMENTARY_KEYS = Object.keys(PLAY_TEMPLATES) as CommentaryKey[];
export const SITUATION_KEYS = Object.keys(COLOR_TEMPLATES) as SituationKey[];

const hash = (a: number, b: number): number => {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
};

const ordinal = (n: number) => ["", "1st", "2nd", "3rd", "4th"][n] ?? `${n}th`;

/** The template key for a record, from the engine's outcome flags. */
export function keyFor(rec: PlayRecord): CommentaryKey {
  const o = rec.spec.outcome;
  const sp = rec.spec.special;
  if (o.kind === "pat") return o.good ? "pat" : "patMiss";
  if (o.kind === "twopoint") return o.good ? "twoPoint" : "incomplete";
  if (o.kind === "fg") return o.good ? "fgGood" : "fgMiss";
  if (o.kind === "safety" || o.safety) return "safety";
  if (o.kind === "interception") return o.defTouchdown ? "pickSix" : "interception";
  if (o.defTouchdown) return "fumble";
  if (o.touchdown) return o.kind === "complete" ? "touchdownPass" : "touchdownRun";
  if (o.turnoverOnDowns) return "turnoverOnDowns";
  if (o.kind === "fumble" && o.recoveredByDefense) return "fumble";
  if (o.kind === "penalty" || o.penalty) return "penalty";
  if (o.kind === "sack") return "sack";
  if (o.kind === "incomplete") return o.dropped ? "dropped" : o.deflected ? "deflected" : "incomplete";
  if (o.kind === "punt") return "punt";
  if (o.kind === "kickoff" || sp === "kickoff" || sp === "onside") return "kickoff";
  if (o.kind === "kneel") return "kneel";
  if (o.kind === "spike") return "spike";
  if (o.kind === "scramble") return "scramble";
  if (o.kind === "complete") return o.yards >= 20 ? "passLong" : "passComplete";
  if (o.yards >= 12) return "runLong";
  return "runShort";
}

/** Which situation lines apply to a play, strongest first. */
export function situationsFor(rec: PlayRecord, ctx: CommentaryCtx = {}): SituationKey[] {
  const o = rec.spec.outcome;
  const out: SituationKey[] = [];
  const secsLeft = rec.quarter >= 4 ? rec.clock : 9999;
  if (rec.quarter === 2 && rec.clock <= 120 && rec.clock > 105) out.push("twoMinute");
  if (rec.quarter >= 4 && rec.clock <= 120 && rec.clock > 105) out.push("twoMinute");
  if (o.yards >= 20 && !o.penalty) out.push("bigPlay");
  if (rec.quarter >= 4 && secsLeft <= 300 && Math.abs(ctx.diff ?? 99) <= 8) out.push("lateClose");
  if (ctx.diff !== undefined && ctx.diff <= -9 && rec.quarter >= 3) out.push("comeback");
  if (rec.down === 4 && !rec.spec.special) out.push("fourthDown");
  if (rec.down === 3 && !rec.spec.special) out.push("thirdDown");
  if (rec.ballOn >= 80 && !rec.spec.special) out.push("redZone");
  return out;
}

const pick = <T,>(list: T[], seed: number, avoid?: (x: T) => boolean): T => {
  let i = seed % list.length;
  for (let k = 0; k < list.length; k++) {
    const c = list[(i + k) % list.length];
    if (!avoid || !avoid(c)) return c;
  }
  return list[i];
};

/** Fill {tokens} in a template; unknown tokens collapse so no braces ever reach the screen. */
export function fill(t: string, v: Record<string, string>): string {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "").replace(/\s+([.,])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

export function commentaryFor(rec: PlayRecord, ctx: CommentaryCtx = {}): { lead: string; color?: string; key: CommentaryKey } {
  const o = rec.spec.outcome;
  const key = keyFor(rec);
  const seed = hash(ctx.seed ?? rec.n, rec.spec.seed);
  const off = rec.spec.offPlayers;
  const def = rec.spec.defPlayers;
  const nm = (arr: typeof off, i?: number) => (i === undefined ? "" : arr[i]?.name ?? "");
  const qb = off[o.passerIdx ?? 0]?.name ?? "";
  const target = nm(off, o.targetIdx) || nm(off, o.carrierIdx) || qb;
  const carrier = nm(off, o.carrierIdx) || nm(off, o.targetIdx) || qb;
  const isPass = key === "passComplete" || key === "passLong" || key === "touchdownPass" || key === "incomplete" || key === "dropped" || key === "deflected" || key === "interception" || key === "pickSix";
  const kicker = off.find((p) => p.pos === "K" || p.pos === "P")?.name ?? off[0]?.name ?? "";
  const v: Record<string, string> = {
    p: key === "fgGood" || key === "fgMiss" || key === "punt" || key === "kickoff" || key === "pat" || key === "patMiss" ? kicker : key === "penalty" ? o.penalty?.name ?? "Penalty" : isPass || key === "sack" ? qb : carrier,
    q: target,
    r: nm(def, o.defenderIdx) || nm(def, o.tacklerIdx) || "the defense",
    y: String(key === "fgGood" || key === "fgMiss" ? o.kickDistance ?? Math.max(0, 117 - rec.ballOn) : Math.abs(key === "touchdownRun" || key === "touchdownPass" ? Math.max(1, o.yards || 100 - rec.ballOn) : o.yards)),
    sit: `${ordinal(rec.down)} and ${rec.dist}`,
    d: String(rec.dist),
    off: ctx.off ?? "",
    def: ctx.def ?? "",
  };
  const variants = PLAY_TEMPLATES[key];
  const line = pick(variants, seed, (t) => fill(t, v) === ctx.prev);
  let lead = fill(line, v);
  if (lead === ctx.prev) lead = fill(variants[(variants.indexOf(line) + 1) % variants.length], v);
  // First down is announced as a second sentence when the play earned one and the main line did not say so.
  if (o.firstDown && key !== "touchdownRun" && key !== "touchdownPass" && key !== "firstDown" && (key === "passComplete" || key === "passLong" || key === "runShort" || key === "runLong" || key === "scramble")) lead += " First down.";
  const move = rec.spec.move;
  const by = move === "swat" ? (key === "deflected" ? nm(def, o.defenderIdx) : "") : CARRIED.includes(key) ? (isPass ? target : carrier) : "";
  const told = move && by ? MOVE_LINES[move] : undefined;
  if (told) lead += ` ${pick(told, hash(seed, 51)).replace("{m}", by)}`;
  // The endings can make two different lines the same again.
  if (lead === ctx.prev) lead = fill(variants[(variants.indexOf(line) + 1) % variants.length], v) + lead.slice(fill(line, v).length);
  if (rec.spec.fake) lead = `It's a fake ${rec.spec.fake === "punt" ? "punt" : "kick"}! ${lead}`;
  const sits = situationsFor(rec, ctx);
  let color: string | undefined;
  if (sits.length) {
    const s = sits[0];
    const roll = hash(seed, 77) % 100;
    // Big moments always get the analyst; routine situations about half the time.
    const always = s === "twoMinute" || s === "bigPlay" || s === "comeback";
    if (always || roll < 50) color = fill(pick(COLOR_TEMPLATES[s], hash(seed, 31)), v);
  } else if (hash(seed, 99) % 100 < 8 && (key === "runShort" || key === "passComplete")) {
    color = fill(pick(COLOR_TEMPLATES.bigPlay, hash(seed, 5)), v);
  }
  return { lead, color, key };
}

/** Whether a play deserves a "player of the play" lower-third, and which player and stat line. */
export function playerOfPlay(rec: PlayRecord): { id: number; name: string; role: "pass" | "rush" | "rec" | "def" | "kick" } | null {
  const o = rec.spec.outcome;
  const off = rec.spec.offPlayers;
  const def = rec.spec.defPlayers;
  const big = o.touchdown || o.defTouchdown || (o.yards >= 20 && !o.penalty) || o.kind === "interception" || o.kind === "sack";
  if (!big) return null;
  if (o.kind === "interception" || o.defTouchdown || o.kind === "sack") {
    const p = o.defenderIdx !== undefined ? def[o.defenderIdx] : undefined;
    return p ? { id: p.id, name: p.name, role: "def" } : null;
  }
  if (o.kind === "complete") {
    const p = o.targetIdx !== undefined ? off[o.targetIdx] : undefined;
    return p ? { id: p.id, name: p.name, role: "rec" } : null;
  }
  const p = off[o.carrierIdx ?? 0];
  return p ? { id: p.id, name: p.name, role: "rush" } : null;
}

/** A compact season-free game line for a player, e.g. "6 rec, 112 yds, 1 TD". */
export function statLineFor(s: StatLine | undefined, role: "pass" | "rush" | "rec" | "def" | "kick"): string {
  if (!s) return "";
  const td = (n: number) => (n > 0 ? `, ${n} TD` : "");
  if (role === "rec") return `${s.rec} rec, ${s.recYds} yds${td(s.recTd)}`;
  if (role === "rush") return `${s.rAtt} car, ${s.rYds} yds${td(s.rTd)}`;
  if (role === "pass") return `${s.pCmp}/${s.pAtt}, ${s.pYds} yds${td(s.pTd)}`;
  if (role === "def") return [s.tkl ? `${s.tkl} tkl` : "", s.sck ? `${s.sck} sck` : "", s.dInt ? `${s.dInt} int` : "", s.defTd ? `${s.defTd} TD` : ""].filter(Boolean).join(", ") || "1 tkl";
  return `${s.fgm}/${s.fga} FG`;
}
