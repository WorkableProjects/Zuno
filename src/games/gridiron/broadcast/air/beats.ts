/**
 * Beats: what a good broadcast notices that no single play says by itself. The third sack, a drive of twelve plays, a side that has answered,
 * nobody left to stop the clock. Found here once, from what has been on the screen; each of the three guests has its own name for every one of
 * them, a family that says how its scorebug takes it, and the same fact beside it. To add one: a line in `BEATS`, and the place that finds it.
 */
import type { BugEvent } from "../bugEvents";
import type { BugState } from "../bugState";
import type { AirCue } from "../../gmShowSfx";

/** How a scorebug takes it. Every channel moves in its own way for each. */
export type Family = "fire" | "clock" | "wall" | "crown" | "bolt" | "eye" | "doom" | "star";
type Row = [family: Family, rank: number, tw: string, sc: string, colossus: string];
export const BEATS = {
  // Scores
  "first-points": ["star", 6, "First blood", "On the board", "The first stone"], "td-1": ["fire", 5, "They are in", "In the end zone", "The gate is broken"], "td-2": ["fire", 6, "Double kill", "Two for the reel", "Twice through the gate"], "td-3": ["crown", 8, "Triple kill", "Hat trick of drives", "Three shields hang"], "td-4": ["crown", 9, "Rampage", "Four and counting", "The wall is rubble"], "td-5": ["crown", 10, "Unstoppable", "One for the archive", "Nothing stands"],
  "go-ahead": ["crown", 7, "New leader", "Out in front", "The throne changes hands"], tied: ["eye", 7, "Dead even", "All square", "The scales are level"], answer: ["bolt", 6, "Clap back", "The answer", "Blow for blow"], "long-td": ["bolt", 8, "Speedrun", "The long way home", "Across the whole field"], "quick-drive": ["bolt", 6, "Any percent", "In a hurry", "Like lightning"], "long-drive": ["wall", 6, "The grind", "The long march", "The slow siege"], "field-goal-long": ["star", 7, "From downtown", "From way out", "A throw from the tower"], "field-goal-short": ["wall", 3, "Take the points", "Chip shot", "A small tribute"], missed: ["doom", 5, "Unlucky", "Off the mark", "The gods look away"], safety: ["doom", 9, "Two for free", "Two the hard way", "Buried at home"], point: ["star", 1, "Plus one", "Tacked on", "One more stone"], "two-more": ["star", 6, "Go for two", "Two more", "Twice the toll"],
  // The defense
  "sack-1": ["wall", 4, "Get down", "Dropped", "The first to fall"], "sack-3": ["wall", 7, "No pocket", "A long night back there", "The line is broken"], "sack-5": ["doom", 9, "Send help", "Nowhere to hide", "No mercy left"], "big-loss": ["wall", 6, "Way back", "Going backwards", "Driven from the field"], "takeaway-1": ["eye", 5, "Yoink", "A takeaway", "Stolen"], "takeaway-2": ["eye", 7, "Again", "Two takeaways", "The thieves return"], "takeaway-3": ["doom", 9, "Free loot", "A takeaway party", "The hall is plundered"], stand: ["wall", 7, "Denied", "A stand", "The gate holds"], "goal-stand": ["wall", 10, "Not today", "The goal line stand", "They shall not pass"],
  // Yards
  "big-30": ["bolt", 6, "He is gone", "Room to run", "He breaks the line"], "big-50": ["fire", 9, "Absurd", "The play of the night", "The ground shakes"],
  // Down and distance
  "third-long": ["eye", 3, "Hard mode", "Long yardage", "A long road"], "third-short": ["wall", 2, "One more push", "Short yardage", "A foot of ground"], "fourth-short": ["clock", 5, "All in", "The gamble", "One step or none"], "fourth-long": ["doom", 4, "Desperate", "Last resort", "A leap in the dark"], "goal-to-go": ["fire", 5, "Final boss", "First and goal", "Before the gate"], "backed-up": ["doom", 4, "Cornered", "Against their own wall", "Back to the wall"], midfield: ["star", 1, "Halfway", "Across midfield", "Over the bridge"], "red-zone": ["fire", 4, "Danger zone", "Knocking", "At the walls"],
  // The clock
  "two-minutes": ["clock", 7, "Endgame", "Two-minute drill", "The bell tolls"], "last-seconds": ["clock", 8, "Buzzer time", "Seconds left", "The last grains"], "no-timeouts": ["clock", 5, "Out of pauses", "Nothing left to stop it", "The last fire is out"], "last-timeout": ["clock", 3, "One pause left", "One to burn", "One fire left"], "second-quarter": ["clock", 1, "Part two", "The second", "The second watch"], "third-quarter": ["clock", 2, "We are back", "Second half", "The hall fills again"], "fourth-quarter": ["fire", 5, "Last stage", "The fourth", "The last watch"], overtime: ["fire", 10, "Extra stage", "Free football", "The fire will not die"],
  // The story of the score
  "ten-up": ["star", 4, "Pulling away", "Two scores", "The scales tip"], blowout: ["doom", 6, "GG?", "One-way traffic", "A rout"], comeback: ["fire", 9, "The comeback is real", "Back in it", "They rise from ash"], "one-score-late": ["eye", 7, "Clutch time", "One-score game", "On a knife's edge"], "score-20": ["star", 3, "Twenty club", "Into the twenties", "Twenty stones"], "score-30": ["star", 5, "Thirty bomb", "Thirty up", "Thirty stones"], "score-40": ["crown", 8, "Forty burger", "Forty on the board", "The wall of forty"], shootout: ["bolt", 6, "Pure offense", "A shootout", "Fire on both sides"], defenses: ["wall", 4, "Sweaty lobby", "A defensive struggle", "Stone against stone"], shutout: ["doom", 6, "Still zero", "Still scoreless", "Not one stone"],
  // The end
  "final-close": ["crown", 9, "What a finish", "By a whisker", "Decided by a breath"], "final-rout": ["crown", 8, "Total domination", "Wire to wire", "Nothing left standing"], "final-overtime": ["crown", 10, "One for the books", "Settled late", "Won in the last light"],
} as const satisfies Record<string, Row>;
export type BeatId = keyof typeof BEATS;
export interface Beat { id: BeatId; /** The fact, the same on every channel. */ text: string; side: 0 | 1 | null }
export const beatName = (id: BeatId, pack: "tw" | "sc" | "colossus"): string => BEATS[id][pack === "tw" ? 2 : pack === "sc" ? 3 : 4];
export const familyOf = (id: BeatId): Family => BEATS[id][0];
export const FAMILY_CUE: Record<Family, AirCue> = { fire: "rise", clock: "toll", wall: "blow", crown: "rise", bolt: "step", eye: "red", doom: "fall", star: "step" };

/** What has to be remembered between two looks at the board. */
export interface Memory { said: Set<string> }
export const freshMemory = (): Memory => ({ said: new Set() });
/** True only for as long as the ball lies where it does. */
export const FLEETING: ReadonlySet<BeatId> = new Set<BeatId>(["third-long", "third-short", "fourth-short", "fourth-long", "goal-to-go", "backed-up", "midfield", "red-zone"]);
const num = (s: string | undefined, unit: string) => { const m = s?.match(new RegExp(`(\\d+)[ -]${unit}`)); return m ? Number(m[1]) : null; };
const secs = (clock: string) => { const m = clock.match(/^(\d+):(\d+)/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const best = (l: Beat[]): Beat | null => l.reduce<Beat | null>((a, b) => (!a || BEATS[b.id][1] > BEATS[a.id][1] ? b : a), null);
const tally = (b: BugState) => `${b.teams[1].abbr} ${b.teams[1].score}, ${b.teams[0].abbr} ${b.teams[0].score}`;

/** An event has been on the screen: is there more to it? */
export function beatOfEvent(e: BugEvent, b: BugState): Beat | null {
  const out: Beat[] = [], s = e.side, foe = s ? 0 : 1, c = e.count, me = b.teams[s], them = b.teams[foe], put = (id: BeatId, text: string) => out.push({ id, text, side: s });
  const yards = num(e.how, "yard") ?? num(e.detail, "yard"), points = /touchdown|field-goal|safety|^point$/.test(e.kind) && !/missed/.test(e.kind);
  if (points) {
    const was = e.scoreFrom, before = was ? was[s] - was[foe] : null, now = me.score - them.score;
    if (was && was[0] + was[1] === 0) put("first-points", `${me.name} score first`);
    if (before !== null && before < 0 && now > 0) put("go-ahead", `${me.name} lead ${me.score}-${them.score}`);
    if (before !== null && before !== 0 && now === 0) put("tied", tally(b));
    if (/touchdown/.test(e.kind)) {
      const n = c?.tds[s] ?? 1, plays = num(e.detail, "play"); put(`td-${Math.min(5, n) as 1 | 2 | 3 | 4 | 5}`, `${n} ${n === 1 ? "touchdown" : "touchdowns"} for ${me.name}`);
      if (yards !== null && num(e.how, "yard") !== null && yards >= 40) put("long-td", `${num(e.how, "yard")} yards`);
      if (plays !== null && plays <= 3) put("quick-drive", `${plays} ${plays === 1 ? "play" : "plays"}`);
      if (plays !== null && plays >= 10) put("long-drive", `${plays} plays`);
    }
    if (c && c.scorers.length > 1 && c.scorers[c.scorers.length - 2] === foe && /touchdown|field-goal/.test(e.kind)) put("answer", `${me.name} answer ${them.name}`);
    if (e.kind === "field-goal" && yards !== null) { if (yards >= 50) put("field-goal-long", `${yards} yards`); else if (yards < 30) put("field-goal-short", `${yards} yards`); }
    if (e.kind === "safety") put("safety", `Two points, ${me.name}`);
    if (e.kind === "point") put(/^Two/.test(e.title) ? "two-more" : "point", tally(b));
    for (const at of [40, 30, 20] as const) if (was && was[s] < at && me.score >= at) { put(`score-${at}`, `${me.name} have ${me.score}`); break; }
    if (was && was[0] + was[1] < 50 && me.score + them.score >= 50) put("shootout", `${me.score + them.score} points so far`);
    if (now >= 21 && before !== null && before < 21) put("blowout", `${me.name} by ${now}`); else if (now >= 10 && before !== null && before < 10) put("ten-up", `${me.name} by ${now}`);
    if (c && c.worst[s] >= 14 && now < 0 && now >= -8 && before !== null && before < -8) put("comeback", `Down ${c.worst[s]} once, ${-now} now`);
  }
  if (e.kind === "missed-field-goal") put("missed", yards !== null ? `From ${yards} yards` : tally(b));
  if (e.kind === "sack") { const n = c?.sacks[s] ?? 1; if (n === 1 || n === 3 || n === 5) put(`sack-${n}`, `${n} ${n === 1 ? "sack" : "sacks"} for ${me.name}`); if (yards !== null && yards >= 10) put("big-loss", `${yards} yards lost`); }
  if (e.kind === "interception" || e.kind === "fumble") { const n = c?.takes[s] ?? 1; if (n >= 1 && n <= 3) put(`takeaway-${n as 1 | 2 | 3}`, `${n} ${n === 1 ? "takeaway" : "takeaways"} for ${me.name}`); }
  if (e.kind === "downs") put(/goal/.test(e.how ?? "") ? "goal-stand" : "stand", `${me.name} take over`);
  if (e.kind === "big-play" && yards !== null && yards >= 30) put(yards >= 50 ? "big-50" : "big-30", `${yards} yards`);
  return best(out);
}
/** The board itself has changed. Things that stay true are said once. */
export function beatOfBoard(was: BugState | null, b: BugState, m: Memory): Beat | null {
  if (!was) return null;
  const out: Beat[] = [], ball = b.teams[0].hasBall ? 0 : b.teams[1].hasBall ? 1 : null, put = (id: BeatId, text: string, side: 0 | 1 | null = ball, once?: string) => { if (once && m.said.has(once)) return; out.push({ id, text, side }); };
  const gap = Math.abs(b.teams[0].score - b.teams[1].score), all = b.teams[0].score + b.teams[1].score, [, down, go] = b.down.match(/^(\d)\w+ & (\w+)/) ?? [], far = Number(go), left = secs(b.clock), late = /^4|OT/.test(b.period);
  if (b.final && !was.final) { const id: BeatId | null = /OT/.test(was.period) ? "final-overtime" : gap <= 3 ? "final-close" : gap >= 21 ? "final-rout" : null; return id && { id, text: tally(b), side: null }; }
  if (b.down !== was.down || b.spot !== was.spot) {
    if (down === "3" && far >= 10) put("third-long", `${far} yards to go`); if (down === "3" && far <= 2) put("third-short", `${far} to go`);
    if (down === "4" && far <= 2) put("fourth-short", `${far} to go`); if (down === "4" && far >= 8) put("fourth-long", `${far} yards to go`);
    if (/goal/i.test(go ?? "") && down === "1") { put("goal-to-go", `Ball on ${b.spot}`); }
    const spot = b.spot.match(/^(\w+) (\d+)/), mine = ball !== null && spot ? spot[1] === b.teams[ball].abbr : false; if (spot && mine && Number(spot[2]) <= 5) put("backed-up", `Own ${spot[2]}`, ball, `back${ball}${b.period}`);
    const before = was.spot.match(/^(\w+) (\d+)/), was0 = ball !== null && before ? before[1] === b.teams[ball].abbr : false; if (spot && before && was0 && !mine && was.teams[ball ?? 0].hasBall) put("midfield", `Ball on ${b.spot}`);
  }
  if (b.redZone && !was.redZone) put("red-zone", `Ball on ${b.spot}`);
  if (b.twoMinute && !was.twoMinute) put("two-minutes", tally(b), null, `two${b.period}`);
  if (late && left !== null && left <= 20 && left > 0 && gap <= 8) put("last-seconds", tally(b), null, `sec${b.period}`);
  for (const x of [0, 1] as const) { const n = b.teams[x].timeouts; if (n < was.teams[x].timeouts && n < 2) put(n ? "last-timeout" : "no-timeouts", `${b.teams[x].name}: ${n} left`, x); }
  if (b.period !== was.period) { if (/^2/.test(b.period)) put("second-quarter", tally(b), null, "q2"); if (/^3/.test(b.period)) put("third-quarter", tally(b), null, "q3"); if (/^4/.test(b.period)) put("fourth-quarter", tally(b), null, "q4"); if (/OT/.test(b.period)) put("overtime", tally(b), null, "ot"); }
  if (late && !b.final && gap <= 8 && left !== null && left < 300) put("one-score-late", gap ? `${gap} ${gap === 1 ? "point" : "points"} between them` : tally(b), null, "late");
  if (b.down === "Halftime" && was.down !== "Halftime") { const nil = b.teams.findIndex((t) => t.score === 0); if (all > 0 && nil >= 0) put("shutout", `${b.teams[nil].name} have no points`, nil as 0 | 1, "nil"); else if (all <= 13) put("defenses", `${all} points in a half`, null, "low"); }
  const got = best(out);
  if (got) { const key = { "two-minutes": `two${b.period}`, "last-seconds": `sec${b.period}`, "second-quarter": "q2", "third-quarter": "q3", "fourth-quarter": "q4", overtime: "ot", "one-score-late": "late", shutout: "nil", defenses: "low", "backed-up": `back${ball}${b.period}` }[got.id as string]; if (key) m.said.add(key); }
  return got;
}
/** The day on the machine itself: rain runs down it, snow lies on it, heat makes it shimmer. */
export type Sky = "clear" | "dome" | "rain" | "snow" | "wind" | "heat" | "cold";
export const skyOf = (c: { kind: string; temp: number | null }): Sky => (c.kind === "Dome" ? "dome" : /Rain/i.test(c.kind) ? "rain" : /Snow/i.test(c.kind) ? "snow" : c.temp !== null && c.temp >= 86 ? "heat" : c.temp !== null && c.temp <= 26 ? "cold" : /Wind/i.test(c.kind) ? "wind" : "clear");
/** How far the night is. */
export type Stage = "first" | "second" | "third" | "fourth" | "over";
export const stageOf = (b: Pick<BugState, "period" | "final">): Stage => (/OT/.test(b.period) ? "over" : /^4/.test(b.period) ? "fourth" : /^3/.test(b.period) ? "third" : /^2/.test(b.period) ? "second" : "first");
