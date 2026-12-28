/** Turns what physically happened on a snap into the engine's play result, including the call the officials made. */
import type { PlayOutcome } from "../../gmTypes";
import { makeCall, review, type CloseCall, type Review, type Ruling } from "../rules/officials";
import { YARD } from "../physics/units";
import type { MoveName, PlayLog } from "../log/playlog";
import type { PlayFacts, PlayInput } from "./football";

export interface PlayResult {
  outcome: PlayOutcome;
  /** Seconds off the clock during the play, and whether it stops. */
  seconds: number;
  outOfBounds: boolean;
  /** Where across the field the next ball is spotted, yards from the offense's left sideline. */
  spotY: number;
  ruling: Ruling | null;
  /** The result if the ruling goes the other way. */
  alt: PlayOutcome | null;
  /** What a replay review of that ruling finds. */
  check: Review | null;
  assist: number;
  facts: PlayFacts;
}

const clampI = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(x)));

/** The play as it would be scored if the pass was, or was not, a catch. */
export function toOutcome(f: PlayFacts, inp: PlayInput, caught = f.caught !== null && f.caught.complete !== false && f.end !== "incomplete"): PlayOutcome {
  const los = inp.los;
  const max = 100 - los;
  const d = (i: number) => (i >= 11 ? i - 11 : undefined);
  const o = (i: number) => (i >= 0 && i < 11 ? i : undefined);
  const yards = f.end === "touchdown" && f.carrier < 11 ? max : clampI(f.spot - los, -los, max - 1);
  const target = o(f.target) ?? inp.plan.reads[0] ?? 7;
  const air = clampI(f.airYards, -los + 1, max);
  if (inp.special === "kneel") return { kind: "kneel", yards: -1, carrierIdx: 0 };
  if (inp.special === "spike") return { kind: "spike", yards: 0 };

  // Turnovers with a live ball afterwards.
  if (f.interceptor >= 11 && !(f.fumble && f.fumble.recovered >= 0 && f.fumble.recovered < 11)) {
    const from = clampI(f.intSpot - los, -los, max + 9);
    const back = f.end === "touchdown" ? los + from : clampI(f.intSpot - f.spot, -20, 110);
    return { kind: "interception", yards: 0, airYards: from, targetIdx: target, defenderIdx: f.interceptor - 11, returnYards: back, defTouchdown: f.end === "touchdown" };
  }
  if (f.fumble && f.fumble.recovered >= 11) {
    const by = f.fumble.by < 11 && f.fumble.by >= 0 ? f.fumble.by : 6;
    const recSpot = clampI(f.fumble.spot - los, -los, max);
    const caughtIt = f.caught !== null && f.caught.complete !== false;
    return {
      kind: "fumble", live: true, yards: f.end === "touchdown" ? recSpot : clampI(f.spot - los, -los, max), carrierIdx: by, targetIdx: caughtIt ? by : undefined, airYards: caughtIt ? air : undefined,
      defenderIdx: d(f.fumble.forcedBy) ?? f.fumble.recovered - 11, tacklerIdx: d(f.fumble.forcedBy), recoveredByDefense: true, defTouchdown: f.end === "touchdown",
      returnYards: Math.max(0, clampI(f.fumble.spot - f.spot, 0, 110)),
    };
  }
  // Thrown backward, it was never a pass: whoever ends up with it has run with it.
  if (f.thrown && !f.caught && !f.fumble && f.end !== "incomplete" && f.carrier >= 0 && f.carrier < 11 && f.carrier !== f.passer) return { kind: "run", yards, touchdown: (f.end === "touchdown") || undefined, tacklerIdx: f.end === "touchdown" ? undefined : d(f.tackler), carrierIdx: f.carrier };
  const lost = f.fumble !== null && !f.caught && f.thrown && !caught;
  if (f.thrown && (f.end === "incomplete" || !caught) && !lost) {
    return { kind: "incomplete", yards: 0, airYards: air, targetIdx: target, defenderIdx: d(f.tippedBy) ?? d(f.tackler), deflected: f.tippedBy >= 11, dropped: f.dropped && f.tippedBy < 0 };
  }
  const td = f.end === "touchdown" && f.carrier < 11;
  const base = { yards, touchdown: td || undefined, tacklerIdx: td ? undefined : d(f.tackler) };
  if (f.fumble) return { ...base, kind: "fumble", carrierIdx: o(f.fumble.by) ?? 6, targetIdx: f.caught ? o(f.fumble.by) : undefined, airYards: f.caught ? air : undefined, defenderIdx: d(f.fumble.forcedBy), recoveredByDefense: false };
  if (f.thrown) return { ...base, kind: "complete", airYards: air, targetIdx: f.caught?.who ?? target, defenderIdx: d(f.tackler) };
  if (f.sack >= 11 || (f.carrier === inp.plan.passer && !f.scramble && yards < 0)) return { ...base, kind: "sack", carrierIdx: 0, defenderIdx: d(f.sack >= 11 ? f.sack : f.tackler) ?? 0 };
  if (f.scramble && f.carrier === (inp.plan.passer ?? 0)) return { ...base, kind: "scramble", carrierIdx: 0 };
  return { ...base, kind: "run", carrierIdx: o(f.carrier) ?? 6 };
}

/** The closest thing to a wrong call on this play, if anything was close at all. */
export function closest(f: PlayFacts, inp: PlayInput): CloseCall | null {
  const found: CloseCall[] = [];
  const c = f.caught;
  if (c && c.who < 11 && f.interceptor < 0) {
    const feet = c.feet.slice(0, 2);
    const inside = feet.length ? Math.min(...feet.map((x) => x.inside)) : 9;
    if (inside < 0.4) found.push({ kind: "sideline", truth: c.complete !== false, margin: Math.abs(inside), t: c.t + (feet[feet.length - 1]?.t ?? 0), at: [c.at[0], 0.05, c.at[2]], who: c.who, yes: "The receiver got both feet down in bounds with control. It is a catch.", no: c.reason ? `${c.reason}. Incomplete pass.` : "The receiver did not get both feet down in bounds. Incomplete pass." });
  }
  if (f.end !== "touchdown" && f.carrier < 11 && f.spot > 99.0 && f.carrier >= 0) found.push({ kind: "goalline", truth: false, margin: (100 - f.spot) * YARD, t: f.seconds + 0.6, at: [110 * YARD, 0.4, f.spotY * YARD], who: f.carrier, yes: "The ball broke the plane before he was down. Touchdown.", no: `The runner was down before the ball reached the goal line.` });
  if (f.fumble && f.fumble.forcedBy >= 0 && f.fumble.by < 11 && inp.special === undefined) {
    const m = Math.min(1, f.hitForce / 40);
    if (m < 0.35) found.push({ kind: "fumble", truth: true, margin: 0.05 + m, t: f.seconds, at: [(10 + f.fumble.spot) * YARD, 0.8, f.spotY * YARD], who: f.fumble.by, yes: "The ball was out before the runner was down. It is a fumble.", no: "The runner was down by contact before the ball came out." });
  }
  found.sort((a, b) => a.margin - b.margin);
  return found[0] ?? null;
}

/** Best to tell first. The ones that end the play or make the catch say more than one more step past a tackler. */
const RUNNING: MoveName[] = ["flip", "helicopter", "hurdle", "slide", "stepout", "truck", "spin", "jumpcut", "juke", "stiffarm", "hesitate", "reach", "dive"];
const CATCHING: MoveName[] = ["onehand", "divecatch", "toetap", "jumpcatch"];

/** The one move people will remember, out of those that worked. */
export function bestMove(f: PlayFacts, log: PlayLog): MoveName | null {
  const did = (who: number, list: MoveName[]) => list.find((m) => log.events.some((e) => e.kind === "move" && e.move === m && e.who === who && e.clean === 1)) ?? null;
  if (f.end === "incomplete") return f.tippedBy >= 11 ? did(f.tippedBy, ["swat"]) : null;
  if (f.carrier < 0 || f.carrier >= 11 || f.fumble) return null;
  const pump = f.thrown && f.caught ? did(f.passer, ["divethrow", "jumpthrow", "nolook", "sidearm", "pumpfake"]) : null;
  return (did(f.carrier, RUNNING.slice(0, 3)) ?? (f.caught?.who === f.carrier ? did(f.carrier, CATCHING) : null) ?? pump) ?? did(f.carrier, RUNNING);
}

export function settle(f: PlayFacts, inp: PlayInput, log: PlayLog, pre: number): PlayResult {
  f.move = bestMove(f, log);
  const truth = toOutcome(f, inp);
  if (f.thrown && f.passer > 0 && f.passer < 11) truth.passerIdx = f.passer;
  const call = closest(f, inp);
  if (call && call.kind === "sideline" && f.caught) call.t = f.caught.t + (f.caught.feet[1]?.t ?? f.caught.feet[0]?.t ?? 0);
  else if (call) call.t = pre + f.seconds;
  let ruling: Ruling | null = null;
  let outcome = truth;
  let alt: PlayOutcome | null = null;
  if (call) {
    ruling = makeCall(log, call, (10 + inp.los) * YARD);
    const other = flipSide(call, truth, f, inp);
    if (other) {
      outcome = ruling.called === call.truth ? truth : other;
      alt = ruling.called === call.truth ? other : truth;
    } else ruling = null;
  }
  const check = ruling && alt ? review(log, ruling) : null;
  return { outcome, alt, check, ruling, seconds: f.seconds, outOfBounds: f.end === "out", spotY: f.spotY, assist: f.assist, facts: f };
}

function flipSide(call: CloseCall, truth: PlayOutcome, f: PlayFacts, inp: PlayInput): PlayOutcome | null {
  const max = 100 - inp.los;
  if (call.kind === "sideline") {
    if (truth.kind === "incomplete") {
      // Ruled a catch: the ball goes where he caught it. No extra yards.
      const y = clampI(f.caught ? f.caught.at[0] / YARD - 10 - inp.los : f.airYards, -inp.los + 1, max);
      return { kind: "complete", yards: y, airYards: y, targetIdx: truth.targetIdx, touchdown: y >= max || undefined };
    }
    return { kind: "incomplete", yards: 0, airYards: truth.airYards, targetIdx: truth.targetIdx, defenderIdx: truth.tacklerIdx };
  }
  if (call.kind === "goalline") return { ...truth, yards: max, touchdown: true, tacklerIdx: undefined };
  if (call.kind === "fumble") return truth.targetIdx !== undefined ? { kind: "complete", yards: clampI((f.fumble?.spot ?? 0) - inp.los, -inp.los + 1, max - 1), airYards: truth.airYards, targetIdx: truth.targetIdx, tacklerIdx: truth.tacklerIdx } : { kind: "run", yards: clampI((f.fumble?.spot ?? 0) - inp.los, -inp.los + 1, max - 1), carrierIdx: truth.carrierIdx, tacklerIdx: truth.tacklerIdx };
  return null;
}
