/**
 * Built-in play catalog and the rules that decide whether a play is something the engine can simulate.
 * Pure data + pure functions. gmPlaybook.ts (coordinator + unified catalog API) and gmCustomPlays.ts
 * (user-authored plays) both build on this module, so it must not import either of them.
 *
 * What the engine actually reads (gmEngine.ts / gmPlayScript.ts):
 *  - OffCall.personnel  -> who is on the field (offenseUnit)
 *  - OffCall.type       -> run vs pass, pass depth, pressure, play-action behaviour
 *  - OffCall.concept    -> "Sneak" (QB carries), "Draw" (blitz bonus), "RB Screen"/"Bubble" (screen target),
 *                          and the route tree for animation (gmRoutes CONCEPTS)
 *  - OffCall.gap/side   -> run lane and the play text; out-of-bounds chance for gap D
 *  - OffCall.formation  -> alignment in the play script (shotgun-type vs I-form-type vs empty)
 *  - DefCallFull.pkg    -> personnel (Nickel/Dime) and run/pass modifiers
 *  - DefCallFull.call   -> Run D / Blitz / Man / Zone modifiers
 *  - DefCallFull.shell  -> man vs zone coverage, Cover 2 deep-ball bonus, safety rushers on Man Blitz
 */
import { CONCEPTS } from "./gmRoutes";
import { BOOK } from "./sim/plan/book";
import { checkDefense, checkPlan } from "./sim/plan/build";
import { coverName } from "./sim/plan/defense";
import { CLOCK_PLAYS, LEAGUE_PLAYS } from "./sim/plan/league";
import { OPTION_PLAYS } from "./sim/plan/options";
import { TRICKS, type TrickDef } from "./sim/plan/tricks";
import type { DefPlan, PlayPlan } from "./sim/plan/types";
import type { DefCall, DefCallFull, DefPackage, Formation, OffCall, Personnel, PlayType, Coverage } from "./gmTypes";

export interface ValidationIssue {
  field: string;
  message: string;
}

export type PlayOrigin = "builtin" | "custom";
export type OffGroup = "Inside Run" | "Outside Run" | "Gap Run" | "Draw" | "Quick Game" | "Intermediate" | "Deep Shots" | "Play Action" | "Screens" | "Option" | "RPO" | "Trick" | "Clock";
export type DefGroup = "Zone" | "Man" | "Run D" | "Blitz" | "Prevent" | "Goal Line";
/** Situations a play is especially suited to. Used by the coordinator and by the picker's "recommended" section. */
export type SitTag = "short-yardage" | "goal-line" | "red-zone" | "two-minute" | "long-yardage" | "neutral";

/** Extra, optional properties a call carries when it came from a custom or trick play. */
export interface CallMeta {
  playId?: string;
  label?: string;
}
/** A call with a `plan` is played exactly as the plan says. The quick engine for unwatched games goes by `type`. */
export type OffCallEx = OffCall & CallMeta & { plan?: PlayPlan };
export type DefCallEx = DefCallFull & CallMeta & { plan?: DefPlan };

export interface OffPlayDef {
  id: string;
  origin: PlayOrigin;
  name: string;
  tagline: string;
  call: OffCallEx;
  group: OffGroup;
  tags: SitTag[];
  /** May the AI coordinator pick this play? Always true for built-ins; custom plays only when the author opted in. */
  ai: boolean;
  /** Trick plays: what has to happen first, and which ordinary look it copies. */
  trick?: Pick<TrickDef, "setup" | "copies"> & { lean: number };
  /**
   * A variation on one of the core plays (`like` is its id). The coordinators price the core plays, then decide which
   * version of the winner to run.
   */
  like?: string;
}

export interface DefPlayDef {
  id: string;
  origin: PlayOrigin;
  name: string;
  tagline: string;
  call: DefCallEx;
  group: DefGroup;
  tags: SitTag[];
  ai: boolean;
  /** See OffPlayDef.like. */
  like?: string;
}

// ---------------------------------------------------------------------------
// Engine-supported value sets

export const FORMATIONS: readonly Formation[] = ["Shotgun", "Singleback", "I-Form", "Pistol", "Empty", "Goal Line"];
export const PERSONNELS: readonly Personnel[] = ["10", "11", "12", "21", "22"];
/** Types a user (or custom play) may call. kneel/spike are engine-internal. */
export const CALLABLE_TYPES: readonly PlayType[] = ["run", "short", "medium", "deep", "screen", "playaction"];
export const DEF_PACKAGES: readonly DefPackage[] = ["Base", "Nickel", "Dime", "Goal Line"];
export const DEF_CALLS: readonly DefCall[] = ["Run D", "Blitz", "Man", "Zone"];
export const SHELLS: readonly Coverage[] = ["Cover 1", "Cover 2", "Cover 3", "Man Blitz"];
export const GAPS = ["A", "B", "C", "D"] as const;

export const PERSONNEL_LABEL: Record<Personnel, string> = {
  "10": "10 (1 RB, 0 TE, 4 WR)",
  "11": "11 (1 RB, 1 TE, 3 WR)",
  "12": "12 (1 RB, 2 TE, 2 WR)",
  "21": "21 (2 RB, 1 TE, 2 WR)",
  "22": "22 (2 RB, 2 TE, 1 WR)",
};

/** Personnel that can line up in each formation (a fullback needs a backfield slot, Empty has no tight end split). */
export const FORMATION_PERSONNEL: Record<Formation, Personnel[]> = {
  Shotgun: ["10", "11", "12"],
  Singleback: ["10", "11", "12"],
  "I-Form": ["21", "22"],
  Pistol: ["11", "12"],
  Empty: ["10", "11"],
  "Goal Line": ["12", "21", "22"],
};

/** Play types that make football sense from each formation. */
export const FORMATION_TYPES: Record<Formation, PlayType[]> = {
  Shotgun: ["run", "short", "medium", "deep", "screen", "playaction"],
  Singleback: ["run", "short", "medium", "deep", "screen", "playaction"],
  "I-Form": ["run", "short", "medium", "playaction"],
  Pistol: ["run", "short", "medium", "deep", "screen", "playaction"],
  Empty: ["short", "medium", "deep", "screen"],
  "Goal Line": ["run", "playaction"],
};

/** Play types by personnel: 22 has one receiver, 21 has two. */
export const PERSONNEL_TYPES: Record<Personnel, PlayType[]> = {
  "10": ["run", "short", "medium", "deep", "screen", "playaction"],
  "11": ["run", "short", "medium", "deep", "screen", "playaction"],
  "12": ["run", "short", "medium", "deep", "screen", "playaction"],
  "21": ["run", "short", "medium", "playaction"],
  "22": ["run", "playaction"],
};

/** Run concepts and the gaps that make sense for them. */
export const RUN_CONCEPTS: Record<string, Array<"A" | "B" | "C" | "D">> = {
  "Inside Zone": ["A", "B"],
  "Outside Zone": ["C", "D"],
  Counter: ["B", "C"],
  Power: ["A", "B", "C"],
  Toss: ["C", "D"],
  Draw: ["A", "B"],
  Sneak: ["A"],
  Dive: ["A"],
  Trap: ["A", "B"],
  Duo: ["A", "B"],
  "Split Zone": ["A", "B"],
  "Pin and Pull": ["C", "D"],
};

/** Pass concepts (each has a route tree in gmRoutes CONCEPTS) and the play types they may be called as. */
export const PASS_CONCEPTS: Record<string, PlayType[]> = {
  "Slant-Flat": ["short"],
  "Quick Out": ["short"],
  Mesh: ["short"],
  Stick: ["short"],
  "Hitch-Seam": ["short"],
  "Curl-Flat": ["medium"],
  Dig: ["medium"],
  Smash: ["medium"],
  Levels: ["medium"],
  Flood: ["medium", "playaction"],
  "Y-Cross": ["medium"],
  Verticals: ["deep"],
  "Post-Wheel": ["deep"],
  "Deep Cross": ["deep"],
  Bootleg: ["playaction"],
  "Deep Shot": ["playaction"],
  "PA Cross": ["playaction"],
  "RB Screen": ["screen"],
  Bubble: ["screen"],
  Spacing: ["short"],
  Snag: ["short"],
  Fade: ["short", "deep"],
  Shallow: ["medium"],
  Sail: ["medium", "playaction"],
  "Double Post": ["deep"],
  Scissors: ["deep", "playaction"],
  Yankee: ["playaction"],
  Tunnel: ["screen"],
};

/** Concepts available for a type, in a stable order. */
export function conceptsForType(type: PlayType): string[] {
  if (type === "run") return Object.keys(RUN_CONCEPTS);
  return Object.keys(PASS_CONCEPTS).filter((c) => PASS_CONCEPTS[c].includes(type));
}

export function gapsForConcept(concept: string): Array<"A" | "B" | "C" | "D"> {
  return RUN_CONCEPTS[concept] ?? [...GAPS];
}

/** Valid shells for a defensive call. Man call = man shells only, Zone = zone shells, Man Blitz shell needs a blitz. */
export const CALL_SHELLS: Record<DefCall, Coverage[]> = {
  "Run D": ["Cover 1", "Cover 2", "Cover 3"],
  Blitz: ["Cover 1", "Cover 2", "Cover 3", "Man Blitz"],
  Man: ["Cover 1"],
  Zone: ["Cover 2", "Cover 3"],
};
export const PACKAGE_CALLS: Record<DefPackage, DefCall[]> = {
  Base: ["Run D", "Blitz", "Man", "Zone"],
  Nickel: ["Run D", "Blitz", "Man", "Zone"],
  Dime: ["Blitz", "Man", "Zone"],
  "Goal Line": ["Run D", "Blitz", "Zone"],
};

/** Fields that change the simulation vs. fields that are only shown to the player. */
export const OFF_SIM_FIELDS = ["formation", "personnel", "type", "concept", "gap", "side"] as const;
export const DEF_SIM_FIELDS = ["pkg", "call", "shell"] as const;

// ---------------------------------------------------------------------------
// Validation (pure rules over a call)

const isIn = <T,>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

/** A play with its own plan is judged by the rules of football, not by the list of concepts. */
function planIssues(call: Partial<OffCallEx>): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  if (!isIn(FORMATIONS, call.formation)) out.push({ field: "formation", message: "Choose a formation." });
  if (!isIn(PERSONNELS, call.personnel)) out.push({ field: "personnel", message: "Choose a personnel grouping." });
  if (!isIn(CALLABLE_TYPES, call.type)) out.push({ field: "type", message: "Choose a play type." });
  for (const i of checkPlan(call.plan!)) out.push({ field: "plan", message: i.message });
  return out;
}

export function validateOffensivePlay(call: Partial<OffCallEx> | null | undefined): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });
  if (!call || typeof call !== "object") return [{ field: "call", message: "Missing play call." }];
  if (call.plan) return planIssues(call);
  const { formation, personnel, type, concept, gap, side } = call;
  if (!isIn(FORMATIONS, formation)) add("formation", "Choose a formation.");
  if (!isIn(PERSONNELS, personnel)) add("personnel", "Choose a personnel grouping.");
  if (!isIn(CALLABLE_TYPES, type)) add("type", "Choose a play type.");
  if (typeof concept !== "string" || !concept) add("concept", "Choose a concept.");
  if (side !== undefined && side !== -1 && side !== 1) add("side", "Direction must be left or right.");
  if (issues.length) return issues;
  const f = formation as Formation;
  const p = personnel as Personnel;
  const t = type as PlayType;
  const c = concept as string;
  if (!FORMATION_PERSONNEL[f].includes(p)) add("personnel", `${f} cannot line up in ${p} personnel (allowed: ${FORMATION_PERSONNEL[f].join(", ")}).`);
  if (!FORMATION_TYPES[f].includes(t)) add("type", `A ${t === "playaction" ? "play-action" : t} play does not fit ${f}.`);
  if (!PERSONNEL_TYPES[p].includes(t)) add("type", `${p} personnel cannot run a ${t === "playaction" ? "play-action" : t} play.`);
  if (t === "run") {
    if (!(c in RUN_CONCEPTS)) add("concept", `"${c}" is not a run concept the engine supports.`);
    else if (!isIn(GAPS, gap)) add("gap", "Choose a run gap.");
    else if (!RUN_CONCEPTS[c].includes(gap)) add("gap", `${c} runs through the ${RUN_CONCEPTS[c].join(" or ")} gap.`);
  } else {
    if (!(c in PASS_CONCEPTS) || !CONCEPTS[c]) add("concept", `"${c}" is not a pass concept the engine supports.`);
    else if (!PASS_CONCEPTS[c].includes(t)) add("concept", `${c} is not a ${t === "playaction" ? "play-action" : t} concept.`);
    if (gap) add("gap", "Only run plays have a gap.");
    if (c === "RB Screen" && (f === "Empty" || f === "I-Form" || f === "Goal Line")) add("formation", "RB Screen needs a back in the backfield (Shotgun, Singleback or Pistol).");
    if (c === "Bubble" && p !== "10" && p !== "11") add("personnel", "Bubble screen needs three or more receivers (10 or 11 personnel).");
  }
  return issues;
}

export function validateDefensivePlay(call: Partial<DefCallEx> | null | undefined): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });
  if (!call || typeof call !== "object") return [{ field: "call", message: "Missing defensive call." }];
  const { pkg, call: dc, shell } = call;
  if (!isIn(DEF_PACKAGES, pkg)) add("pkg", "Choose a defensive package.");
  if (!isIn(DEF_CALLS, dc)) add("call", "Choose a call.");
  if (!isIn(SHELLS, shell)) add("shell", "Choose a shell.");
  if (issues.length) return issues;
  if (call.plan) return checkDefense(call.plan).map((i) => ({ field: "plan", message: i.message }));
  if (!PACKAGE_CALLS[pkg as DefPackage].includes(dc as DefCall)) add("call", `${pkg} cannot run ${dc} (allowed: ${PACKAGE_CALLS[pkg as DefPackage].join(", ")}).`);
  if (!CALL_SHELLS[dc as DefCall].includes(shell as Coverage)) add("shell", `${dc} cannot use ${shell} (allowed: ${CALL_SHELLS[dc as DefCall].join(", ")}).`);
  return issues;
}

// ---------------------------------------------------------------------------
// Derivations shared by built-in and custom plays

export function offGroup(call: OffCall): OffGroup {
  if (call.concept.startsWith("RPO")) return "RPO";
  if (OPTION_CONCEPTS.includes(call.concept)) return "Option";
  switch (call.type) {
    case "run":
      if (call.concept === "Draw") return "Draw";
      if (["Outside Zone", "Toss", "Pin and Pull"].includes(call.concept)) return "Outside Run";
      if (["Power", "Counter", "Duo"].includes(call.concept)) return "Gap Run";
      return "Inside Run";
    case "short": return "Quick Game";
    case "medium": return "Intermediate";
    case "deep": return "Deep Shots";
    case "playaction": return "Play Action";
    default: return "Screens";
  }
}

const OPTION_CONCEPTS = ["Read Keep", "Speed Option", "QB Draw", "QB Power", "QB Counter"];
const SHORT_YARDAGE_RUNS = ["Dive", "Sneak", "Tush Push", "QB Power", "Power", "Trap", "Inside Zone", "Duo"];
const SHORT_YARDAGE_PASSES = ["Stick", "Slant-Flat", "Smash", "Snag"];
const RED_ZONE_MEDIUM = ["Smash", "Flood", "Curl-Flat", "Y-Cross"];
const RED_ZONE_PA = ["Bootleg", "PA Cross", "Flood"];

export function offTags(call: OffCall): SitTag[] {
  const tags: SitTag[] = ["neutral"];
  const t = call.type;
  if (call.formation === "Goal Line") tags.push("goal-line", "short-yardage", "red-zone");
  if ((t === "run" && SHORT_YARDAGE_RUNS.includes(call.concept) && call.gap !== "C" && call.gap !== "D") || (t === "short" && SHORT_YARDAGE_PASSES.includes(call.concept))) tags.push("short-yardage");
  if (t === "run" || t === "short" || (t === "medium" && RED_ZONE_MEDIUM.includes(call.concept)) || (t === "playaction" && RED_ZONE_PA.includes(call.concept))) tags.push("red-zone");
  if ((t === "short" || t === "medium" || t === "deep") && !tags.includes("goal-line")) tags.push("two-minute");
  if (t === "medium" || t === "deep" || t === "screen" || call.concept === "Draw") tags.push("long-yardage");
  return [...new Set(tags)];
}

export function defGroup(call: DefCallFull): DefGroup {
  if (call.pkg === "Goal Line") return "Goal Line";
  if (call.pkg === "Dime" && call.call === "Zone") return "Prevent";
  if (call.call === "Run D") return "Run D";
  if (call.call === "Blitz") return "Blitz";
  if (call.call === "Man") return "Man";
  return "Zone";
}

export function defTags(call: DefCallFull): SitTag[] {
  const tags: SitTag[] = ["neutral"];
  if (call.pkg === "Goal Line") tags.push("goal-line", "short-yardage", "red-zone");
  if (call.call === "Run D") tags.push("short-yardage");
  if (call.pkg === "Dime" || (call.call === "Zone" && call.shell === "Cover 2") || call.call === "Man") tags.push("long-yardage", "two-minute");
  if (call.call === "Blitz" || call.call === "Man") tags.push("red-zone");
  return [...new Set(tags)];
}

// ---------------------------------------------------------------------------
// Built-in offensive catalog. The first 18 keep the v2 order and values.

type O = [id: string, name: string, f: Formation, p: Personnel, t: PlayType, concept: string, gap: "A" | "B" | "C" | "D" | undefined, tagline: string];

const OFF_ROWS: O[] = [
  ["inside-zone", "Inside Zone", "Singleback", "11", "run", "Inside Zone", "A", "Patient zone read of the A-gap; the back picks his cut."],
  ["power-o", "Power O", "I-Form", "21", "run", "Power", "B", "Pulling guard and fullback lead through the B-gap."],
  ["outside-zone", "Outside Zone", "Singleback", "12", "run", "Outside Zone", "C", "Stretch to the edge with two tight ends sealing."],
  ["toss-sweep", "Toss Sweep", "I-Form", "21", "run", "Toss", "D", "Pitch to the edge behind a lead blocker. Boom or bust."],
  ["draw", "Draw", "Shotgun", "11", "run", "Draw", "A", "Fake the pass, then hand off. Best against blitzes."],
  ["qb-sneak", "QB Sneak", "Goal Line", "22", "run", "Sneak", "A", "Quarterback keeps it behind the center for the short yards."],
  ["slant-flat", "Slant-Flat", "Shotgun", "11", "short", "Slant-Flat", undefined, "Quick slant with a flat route to hold the underneath defender."],
  ["quick-outs", "Quick Outs", "Shotgun", "10", "short", "Quick Out", undefined, "Four wide, fast outside throws to the sideline."],
  ["mesh", "Mesh", "Shotgun", "11", "short", "Mesh", undefined, "Two crossers rub underneath. A man-coverage beater."],
  ["curl-flat", "Curl-Flat", "Singleback", "12", "medium", "Curl-Flat", undefined, "Curl at 12 yards with a flat route to pull the defender down."],
  ["dig", "Dig", "Shotgun", "11", "medium", "Dig", undefined, "Square-in at 12-15 yards, between the linebackers and safeties."],
  ["smash", "Smash", "Shotgun", "11", "medium", "Smash", undefined, "Hitch under a corner route. High-low read on the cornerback."],
  ["four-verticals", "Four Verticals", "Empty", "10", "deep", "Verticals", undefined, "Four receivers run deep; stretches coverage from hash to sideline."],
  ["post-wheel", "Post-Wheel", "Shotgun", "11", "deep", "Post-Wheel", undefined, "Post over the top with a wheel route working the sideline."],
  ["pa-boot", "PA Boot", "I-Form", "21", "playaction", "Bootleg", undefined, "Run fake, then roll out away from the pressure."],
  ["pa-shot", "PA Shot", "Singleback", "12", "playaction", "Deep Shot", undefined, "Sell the run with two tight ends, then throw deep."],
  ["rb-screen", "RB Screen", "Shotgun", "11", "screen", "RB Screen", undefined, "Let the rush come, then dump to the back behind blockers."],
  ["wr-bubble", "WR Bubble", "Shotgun", "10", "screen", "Bubble", undefined, "Quick throw to the receiver behind the line with blockers in front."],
  // v3 additions
  ["iso-dive", "Iso Dive", "I-Form", "21", "run", "Dive", "A", "Fullback isolates the linebacker; tailback hits the A-gap hard."],
  ["counter", "Counter", "Singleback", "12", "run", "Counter", "B", "Misdirection: backside guard and tight end pull to the B-gap."],
  ["pistol-counter", "Pistol Counter", "Pistol", "11", "run", "Counter", "C", "Pistol look with a pulling guard to the C-gap."],
  ["pistol-zone", "Pistol Zone", "Pistol", "12", "run", "Inside Zone", "B", "Downhill zone from the pistol with a second tight end."],
  ["wide-zone", "Wide Zone", "Shotgun", "11", "run", "Outside Zone", "D", "Shotgun stretch that bounces to the edge when the front over-pursues."],
  ["trap", "Trap", "Singleback", "11", "run", "Trap", "A", "Let the defensive tackle in, then trap him with a pulling guard."],
  ["gl-dive", "Goal Line Dive", "Goal Line", "22", "run", "Dive", "A", "Heavy set, straight ahead. Last-yard run."],
  ["gl-power", "Goal Line Power", "Goal Line", "22", "run", "Power", "B", "Heavy power with two tight ends and a fullback leading."],
  ["heavy-counter", "Heavy Counter", "I-Form", "22", "run", "Counter", "B", "Two tight ends and a fullback sell power, then counter back."],
  ["pistol-draw", "Pistol Draw", "Pistol", "11", "run", "Draw", "B", "Delayed handoff from the pistol on passing downs."],
  ["stretch-toss", "Stretch Toss", "Singleback", "12", "run", "Toss", "C", "Pitch to the strong side with tight ends sealing the edge."],
  ["stick", "Stick", "Singleback", "11", "short", "Stick", undefined, "Quick tight end stick route; easy read for short yardage."],
  ["hitch-seam", "Hitch-Seam", "Pistol", "11", "short", "Hitch-Seam", undefined, "Hitch outside, seam up the middle. Splits a two-high shell."],
  ["empty-slants", "Empty Slants", "Empty", "10", "short", "Slant-Flat", undefined, "Five-man protection-free quick game. Get the ball out fast."],
  ["heavy-slants", "Heavy Slants", "Singleback", "12", "short", "Slant-Flat", undefined, "Quick game from a run-heavy look to catch the defense in base."],
  ["levels", "Levels", "Shotgun", "11", "medium", "Levels", undefined, "Stacked digs at two depths to stress linebackers."],
  ["flood", "Flood", "Singleback", "11", "medium", "Flood", undefined, "Three receivers on one side at three depths."],
  ["y-cross", "Y-Cross", "Singleback", "12", "medium", "Y-Cross", undefined, "Tight end crosses the field behind the linebackers."],
  ["empty-dig", "Empty Dig", "Empty", "11", "medium", "Dig", undefined, "Five-wide dig. Spreads the box and the underneath coverage."],
  ["pistol-smash", "Pistol Smash", "Pistol", "11", "medium", "Smash", undefined, "Hitch-corner combination from the pistol."],
  ["deep-cross", "Deep Cross", "Shotgun", "11", "deep", "Deep Cross", undefined, "Deep crossing routes behind the linebackers; beats man coverage."],
  ["singleback-verts", "Singleback Verticals", "Singleback", "12", "deep", "Verticals", undefined, "Two tight ends release vertically with the receivers."],
  ["pa-cross", "PA Cross", "Singleback", "12", "playaction", "PA Cross", undefined, "Run fake, then a crosser over the middle."],
  ["pa-flood", "PA Flood", "I-Form", "21", "playaction", "Flood", undefined, "Play fake from the I, then flood one side of the field."],
  ["gl-boot", "Goal Line Boot", "Goal Line", "22", "playaction", "Bootleg", undefined, "Heavy-set fake with the quarterback rolling out to throw."],
  ["pistol-pa-shot", "Pistol Shot", "Pistol", "12", "playaction", "Deep Shot", undefined, "Pistol play action with a deep post."],
  ["slip-screen", "Slip Screen", "Singleback", "11", "screen", "RB Screen", undefined, "Back slips out of protection after a pass-block fake."],
];

function makeOff(row: O): OffPlayDef {
  const [id, name, formation, personnel, type, concept, gap, tagline] = row;
  const call: OffCallEx = { formation, personnel, type, concept };
  if (gap) call.gap = gap;
  return { id, origin: "builtin", name, tagline, call, group: offGroup(call), tags: offTags(call), ai: true };
}

/** Variations: the core play each one stands in for, then the play. */
const OFF_MORE: Array<[like: string, ...O]> = [
  ["inside-zone", "split-zone", "Split Zone", "Singleback", "11", "run", "Split Zone", "A", "Zone one way while the tight end cuts back to seal the other."],
  ["outside-zone", "pistol-stretch", "Pistol Stretch", "Pistol", "12", "run", "Outside Zone", "C", "Stretch from the pistol; the back reads the edge."],
  ["toss-sweep", "gun-toss", "Gun Toss", "Shotgun", "11", "run", "Toss", "D", "Quick pitch to the back from the gun."],
  ["inside-zone", "gun-zone", "Gun Zone", "Shotgun", "11", "run", "Inside Zone", "B", "Inside zone from the shotgun with three wide."],
  ["power-o", "duo", "Duo", "Singleback", "12", "run", "Duo", "A", "Two double teams straight ahead. No pulling, just weight."],
  ["power-o", "gun-power", "Gun Power", "Shotgun", "11", "run", "Power", "B", "A guard pulls from the gun; the back follows him."],
  ["counter", "gun-counter", "Gun Counter", "Shotgun", "11", "run", "Counter", "C", "Counter from the gun with the guard kicking out the end."],
  ["outside-zone", "pin-pull", "Pin and Pull", "Singleback", "12", "run", "Pin and Pull", "C", "Down blocks pin the front and two linemen lead around them."],
  ["toss-sweep", "crack-toss", "Crack Toss", "Singleback", "11", "run", "Toss", "D", "Quick pitch from three wide with the receivers blocking down."],
  ["trap", "gun-trap", "Gun Trap", "Shotgun", "11", "run", "Trap", "B", "Invite the rush in and trap it from the shotgun."],
  ["slant-flat", "spacing", "Spacing", "Shotgun", "11", "short", "Spacing", undefined, "Three short hitches spread across the field. Find the open one."],
  ["stick", "snag", "Snag", "Shotgun", "11", "short", "Snag", undefined, "Corner, sit and flat to one side: a quick triangle."],
  ["quick-outs", "quick-fade", "Quick Fade", "Shotgun", "10", "short", "Fade", undefined, "Take the one-on-one outside and put it up early."],
  ["dig", "shallow", "Shallow Cross", "Shotgun", "11", "medium", "Shallow", undefined, "A shallow crosser under a square-in. Hard on linebackers."],
  ["smash", "sail", "Sail", "Shotgun", "11", "medium", "Sail", undefined, "Go, corner and out stacked on one sideline."],
  ["four-verticals", "fade-balls", "Go Balls", "Shotgun", "10", "deep", "Fade", undefined, "Outside men run straight by their corners."],
  ["post-wheel", "double-post", "Double Post", "Shotgun", "11", "deep", "Double Post", undefined, "Two posts split the deep safety."],
  ["post-wheel", "scissors", "Scissors", "Shotgun", "11", "deep", "Scissors", undefined, "Post and corner cross high over the deep defenders."],
  ["pa-shot", "pa-yankee", "Yankee", "Singleback", "12", "playaction", "Yankee", undefined, "Max protect off the run fake: a deep post over a deep crosser."],
  ["pa-shot", "pa-scissors", "PA Scissors", "I-Form", "21", "playaction", "Scissors", undefined, "Play fake from the I, then the post and corner switch."],
  ["pa-boot", "pa-sail", "PA Sail", "Singleback", "12", "playaction", "Sail", undefined, "Run fake, then three levels on the sideline."],
  ["pa-boot", "gun-boot", "Gun Boot", "Shotgun", "11", "playaction", "Bootleg", undefined, "Fake the zone run and roll the other way."],
  ["wr-bubble", "tunnel-screen", "Tunnel Screen", "Shotgun", "11", "screen", "Tunnel", undefined, "The outside receiver comes back inside behind his blockers."],
  ["rb-screen", "pistol-screen", "Pistol Screen", "Pistol", "11", "screen", "RB Screen", undefined, "Back screen off a pistol drop."],
];

function makeOption(o: (typeof OPTION_PLAYS)[number]): OffPlayDef {
  const call: OffCallEx = { ...o.call, label: o.name, plan: o.plan };
  return { id: o.id, origin: "builtin", name: o.name, tagline: o.tagline, call, group: offGroup(o.call), tags: offTags(o.call), ai: true, like: o.like };
}

const makeBook = (b: (typeof BOOK)[number]): OffPlayDef => ({ id: b.id, origin: "builtin", name: b.name, tagline: b.tagline, call: { ...b.call, label: b.name }, group: offGroup(b.call), tags: offTags(b.call), ai: true, like: b.like });

/** The core plays first, then every variation. */
export const OFF_CATALOG: readonly OffPlayDef[] = [...OFF_ROWS.map(makeOff), ...OFF_MORE.map(([like, ...row]) => ({ ...makeOff(row), like })), ...OPTION_PLAYS.map(makeOption), ...LEAGUE_PLAYS.map(makeOption), ...BOOK.map(makeBook)];

/**
 * Trick plays. Kept out of OFF_CATALOG so nothing that picks from it at random can call one: the AI goes through
 * `aiTrick` in plays/trickCalls.ts, which waits for the setup and stops at three a game.
 */
export const TRICK_CATALOG: readonly OffPlayDef[] = TRICKS.map((t) => ({
  id: t.id, origin: "builtin", name: t.name, tagline: t.tagline, call: { ...t.call, playId: t.id, label: t.name, plan: t.plan }, group: "Trick", tags: t.tags as SitTag[], ai: false,
  trick: { setup: t.setup, copies: t.copies, lean: t.plan.trick ?? 0.5 },
}));

/** Spike and kneel: not plays anybody draws up, but a coach calls them. The staff decides for itself when to do either. */
export const CLOCK_CATALOG: readonly OffPlayDef[] = CLOCK_PLAYS.map((p) => ({
  id: p.id, origin: "builtin", name: p.name, tagline: p.tagline, call: { ...p.call, playId: p.id, label: p.name }, group: "Clock", tags: ["two-minute"], ai: false,
}));

// ---------------------------------------------------------------------------
// Built-in defensive catalog. The first 8 keep the v2 order and values.

const DEF_FIELDS = ["pkg", "call", "shell", "front", "cover", "blitz", "stunt", "spy", "press"] as const;
type D = [id: string, name: string, pkg: DefPackage, call: DefCall, shell: Coverage, tagline: string];

const DEF_ROWS: D[] = [
  ["base-cover-3", "Base Cover 3", "Base", "Zone", "Cover 3", "Three deep, four under. The sound default against anything."],
  ["cover-2-zone", "Cover 2 Zone", "Nickel", "Zone", "Cover 2", "Two safeties deep take away the deep ball; soft in the middle."],
  ["cover-1-man", "Cover 1 Man", "Nickel", "Man", "Cover 1", "Man across the board with a single deep safety."],
  ["run-stack", "Run Stack", "Base", "Run D", "Cover 3", "Stack the box to stop the run; light on the back end."],
  ["goal-line", "Goal Line", "Goal Line", "Run D", "Cover 1", "Everyone near the ball with man behind. Last-yard stand."],
  ["zero-blitz", "Zero Blitz", "Nickel", "Blitz", "Man Blitz", "All-out pressure with no deep help. High risk, high reward."],
  ["fire-zone", "Fire Zone", "Nickel", "Blitz", "Cover 3", "Send pressure and drop linemen into zone coverage."],
  ["dime-prevent", "Dime Prevent", "Dime", "Zone", "Cover 2", "Six defensive backs, deep zones. Protects a late lead."],
  // v3 additions
  ["base-cover-2", "Base Cover 2", "Base", "Zone", "Cover 2", "Two-deep zone with base personnel; sturdy against short runs."],
  ["base-cover-1", "Base Cover 1", "Base", "Man", "Cover 1", "Base personnel in man with a free safety; strong against the run."],
  ["nickel-cover-3", "Nickel Cover 3", "Nickel", "Zone", "Cover 3", "Three-deep zone with an extra corner against three-wide sets."],
  ["dime-cover-3", "Dime Cover 3", "Dime", "Zone", "Cover 3", "Dime zone that keeps everything in front of the defense."],
  ["dime-man", "Dime Man", "Dime", "Man", "Cover 1", "Man coverage with six defensive backs on passing downs."],
  ["dime-fire-zone", "Dime Fire Zone", "Dime", "Blitz", "Cover 3", "Dime personnel with a zone-blitz pressure; disguised rush."],
  ["base-zero-blitz", "Base Zero Blitz", "Base", "Blitz", "Man Blitz", "Linebackers and safeties all come. Gambles the whole back end."],
  ["base-fire-zone", "Base Fire Zone", "Base", "Blitz", "Cover 3", "Linebacker pressure with three deep behind it."],
  ["cover-2-pressure", "Cover 2 Pressure", "Nickel", "Blitz", "Cover 2", "Nickel pressure that keeps two safeties deep."],
  ["cover-1-blitz", "Cover 1 Blitz", "Nickel", "Blitz", "Cover 1", "Pressure with man coverage and a single deep safety."],
  ["nickel-run-fit", "Nickel Run Fit", "Nickel", "Run D", "Cover 3", "Run-focused nickel; adds speed without giving up the box."],
  ["run-stack-man", "Run Stack Man", "Base", "Run D", "Cover 1", "Stacked box with man outside; good in short yardage."],
  ["goal-line-zone", "Goal Line Zone", "Goal Line", "Zone", "Cover 3", "Goal-line personnel in zone to guard the pass in the red zone."],
  ["goal-line-blitz", "Goal Line Blitz", "Goal Line", "Blitz", "Man Blitz", "Send everyone at the line to the backfield."],
];

function makeDef(row: D): DefPlayDef {
  const [id, name, pkg, call, shell, tagline] = row;
  const c: DefCallEx = { pkg, call, shell };
  return { id, origin: "builtin", name, tagline, call: c, group: defGroup(c), tags: defTags(c), ai: true };
}

type Extra = Pick<DefCallFull, "front" | "cover" | "blitz" | "stunt" | "spy" | "press">;
/** Variations: the core call (personnel and family), what changes, and when it fits. "n" means any ordinary down. */
type DM = [like: string, id: string, name: string, extra: Extra, when: string, tagline: string];
const WHEN: Record<string, SitTag> = { n: "neutral", s: "short-yardage", g: "goal-line", r: "red-zone", t: "two-minute", l: "long-yardage" };
const DEF_MORE: DM[] = [
  // Fronts
  ["base-cover-3", "43-over-3", "4-3 Cover 3", { front: "4-3", cover: "3" }, "n", "Four down linemen, three linebackers, three deep."],
  ["base-cover-3", "34-cover-3", "3-4 Cover 3", { front: "3-4", cover: "3" }, "n", "Three down and two outside backers on the edges."],
  ["base-cover-3", "43-press-3", "4-3 Press Cover 3", { front: "4-3", cover: "3", press: true }, "n", "Three deep with the corners challenging the release."],
  ["base-cover-3", "tite-cover-3", "Tite Cover 3", { front: "Tite", cover: "3" }, "n", "Three linemen squeeze the inside gaps and force runs wide."],
  ["run-stack", "bear-cover-3", "Bear Cover 3", { front: "Bear", cover: "3" }, "sn", "Five on the line with every interior blocker covered."],
  ["run-stack-man", "46-cover-1", "46 Cover 1", { front: "46", cover: "1" }, "sn", "Front shifted weak, safety walked into the box."],
  ["run-stack-man", "bear-man", "Bear Cover 1", { front: "Bear", cover: "1" }, "s", "Bear front with man behind it."],
  // Coverages
  ["cover-1-man", "cover-1-robber", "Cover 1 Robber", { cover: "1 Robber" }, "n", "Man with a safety sitting on crossers in the middle."],
  ["cover-1-man", "cover-1-press", "Press Man", { cover: "1", press: true }, "nr", "Corners jam receivers at the line. One safety over the top."],
  ["cover-1-man", "cover-1-spy", "Cover 1 Spy", { cover: "1", spy: true }, "nl", "Man coverage with one defender shadowing the quarterback."],
  ["cover-1-man", "2-man", "2 Man Under", { cover: "2 Man" }, "lt", "Trail technique underneath two deep safeties."],
  ["cover-2-zone", "tampa-2", "Tampa 2", { cover: "Tampa 2" }, "nl", "Two safeties deep and a linebacker running the deep middle."],
  ["cover-2-zone", "quarters", "Quarters", { cover: "4" }, "nl", "Four across deep, safeties reading the inside receivers."],
  ["cover-2-zone", "cover-6", "Cover 6", { cover: "6" }, "n", "Quarters to the strong side, two-deep halves technique weak."],
  ["cover-2-zone", "cover-8", "Quarter-Quarter-Half", { cover: "8" }, "n", "Quarters to the weak side, a half safety strong."],
  ["cover-2-zone", "cover-2-press", "Cover 2 Hard Corners", { cover: "2", press: true }, "nr", "Corners jam and sit in the flat with two deep behind."],
  ["base-cover-2", "43-tampa-2", "4-3 Tampa 2", { front: "4-3", cover: "Tampa 2" }, "n", "Base personnel, middle linebacker deep."],
  ["base-cover-2", "34-quarters", "3-4 Quarters", { front: "3-4", cover: "4" }, "nl", "Odd front with four across deep."],
  ["base-cover-2", "cover-2-spy", "Cover 2 Spy", { cover: "2", spy: true }, "n", "Two deep with a linebacker mirroring the quarterback."],
  ["nickel-cover-3", "cover-3-match", "Cover 3 Match", { cover: "3 Match" }, "n", "Three deep, and the underneath men lock onto inside receivers."],
  ["nickel-cover-3", "nickel-quarters", "Nickel Tite Quarters", { front: "Tite", cover: "4" }, "nl", "Three linemen, two edges and four deep from nickel."],
  ["dime-cover-3", "dime-quarters", "Dime Quarters", { cover: "4" }, "lt", "Six defensive backs, four of them deep."],
  ["dime-cover-3", "quarter-3-rush", "Quarter 3 Deep", { front: "Quarter", cover: "3" }, "lt", "Rush three and drop eight."],
  ["dime-cover-3", "dime-match", "Dime 3 Match", { cover: "3 Match" }, "l", "Match coverage with six defensive backs."],
  ["dime-man", "dime-2-man", "Dime 2 Man", { cover: "2 Man" }, "lt", "Six defensive backs, trail man with two deep."],
  ["dime-man", "dime-robber", "Dime Robber", { cover: "1 Robber" }, "l", "Dime man with a safety robbing the sticks."],
  ["dime-man", "dime-spy", "Dime Spy", { cover: "1", spy: true }, "l", "Man across and one set of eyes on the quarterback."],
  ["dime-prevent", "quarter-prevent", "Quarter Prevent", { front: "Quarter", cover: "Prevent" }, "t", "Three rush and four men very deep. Give up anything short."],
  ["dime-prevent", "deep-prevent", "Deep Prevent", { cover: "Prevent" }, "t", "Four deep and nothing gets behind them."],
  ["dime-prevent", "dime-tampa", "Dime Tampa 2", { cover: "Tampa 2" }, "lt", "Tampa 2 with defensive backs running underneath."],
  // Stunts
  ["base-cover-3", "cover-3-tex", "Cover 3 Tex", { cover: "3", stunt: "tex" }, "n", "Tackles charge out and the ends loop inside behind them."],
  ["base-cover-3", "cover-3-slant", "Slant Strong", { cover: "3", stunt: "slant-strong" }, "n", "The whole line steps to the strong side at the snap."],
  ["base-cover-3", "cover-3-slant-weak", "Slant Weak", { cover: "3", stunt: "slant-weak" }, "n", "The whole line steps to the weak side at the snap."],
  ["cover-2-zone", "cover-2-et", "Cover 2 E-T", { cover: "2", stunt: "et" }, "l", "Ends crash inside and the tackles loop around them."],
  ["cover-1-man", "cover-1-twist", "Cover 1 Twist", { cover: "1", stunt: "twist" }, "l", "The two tackles cross while everyone else plays man."],
  ["run-stack", "pinch", "Pinch", { cover: "3", stunt: "pinch" }, "s", "Line squeezes to the middle to clog the inside run."],
  // Pressure
  ["zero-blitz", "cover-0-double-a", "Cover 0 Double A", { cover: "0", blitz: "double-a" }, "nr", "Two up the middle and no help behind."],
  ["zero-blitz", "cover-0-overload", "Cover 0 Overload", { cover: "0", blitz: "overload" }, "r", "More rushers than blockers to the strong side."],
  ["base-zero-blitz", "cover-0-edges", "Cover 0 Sam", { cover: "0", blitz: "sam", front: "46" }, "sr", "Heavy front, strong backer off the edge, everyone else in man."],
  ["cover-1-blitz", "corner-blitz", "Corner Blitz", { cover: "1", blitz: "corner" }, "nl", "Weak corner comes off the edge; a safety takes over."],
  ["cover-1-blitz", "nickel-blitz", "Nickel Blitz", { cover: "1", blitz: "nickel" }, "nl", "The slot defender screams in off the edge."],
  ["cover-1-blitz", "safety-blitz", "Safety Blitz", { cover: "1", blitz: "safety" }, "n", "Strong safety shoots a gap from depth."],
  ["cover-1-blitz", "a-gap-blitz", "A-Gap Blitz", { cover: "1", blitz: "a-gap" }, "nl", "A linebacker straight up the middle."],
  ["cover-1-blitz", "double-a-man", "Double A Man", { cover: "1", blitz: "double-a" }, "ls", "Both inside backers through the A gaps."],
  ["base-fire-zone", "sam-fire", "Sam Fire", { cover: "3", blitz: "sam" }, "n", "Strong backer off the edge with three deep."],
  ["base-fire-zone", "edge-fire", "Weak Edge Fire", { cover: "3", blitz: "edge" }, "n", "Weak side pressure with three deep."],
  ["fire-zone", "nickel-fire", "Nickel Fire Zone", { cover: "3", blitz: "fire" }, "nl", "Nickel and a backer come, the weak end drops."],
  ["fire-zone", "overload-fire", "Overload Fire", { cover: "3", blitz: "overload" }, "l", "Load the strong side and drop the far end."],
  ["fire-zone", "sim-pressure", "Sim Pressure", { cover: "3", blitz: "sim" }, "nl", "Looks like a blitz, rushes four from somewhere else."],
  ["cover-2-pressure", "sim-quarters", "Sim Quarters", { cover: "4", blitz: "sim" }, "l", "A backer comes, an end drops, four deep behind."],
  ["cover-2-pressure", "corner-cat", "Cover 2 Corner", { cover: "2", blitz: "corner" }, "l", "Weak corner blitzes under two deep safeties."],
  ["dime-fire-zone", "dime-overload", "Dime Overload", { cover: "3", blitz: "overload" }, "l", "Extra backs and an overloaded side."],
  ["dime-fire-zone", "dime-double-a", "Dime Double A", { cover: "1", blitz: "double-a" }, "l", "Show six, send pressure up the middle."],
  // Run blitzes and goal line
  ["run-stack", "run-blitz", "Run Blitz", { cover: "3", blitz: "run" }, "sn", "Both backers fill the B gaps on the snap."],
  ["nickel-run-fit", "nickel-run-blitz", "Nickel Run Blitz", { cover: "3", blitz: "run" }, "s", "Backers shoot the gaps from nickel."],
  ["run-stack-man", "bear-run-blitz", "Bear Run Blitz", { cover: "1", blitz: "run", front: "Bear" }, "s", "Every gap filled and two more coming."],
  ["goal-line", "goal-line-pinch", "Goal Line Pinch", { cover: "1", stunt: "pinch" }, "g", "Submarine the middle and stack the sneak."],
  ["goal-line", "goal-line-bear", "Goal Line Bear", { cover: "0", front: "Bear" }, "g", "Every gap taken, man outside, no one deep."],
];

/**
 * The rest of the book: every front a staff would really put with a coverage, then its stunts, pressures and disguises.
 * Named the way they are called. Anything already listed above under a shorter name is left out.
 */
type Front = NonNullable<DefCallFull["front"]>;
const FRONT_WORD: Partial<Record<Front, string>> = { "4-3": "Four linemen", "3-4": "Three linemen and two edge men", Bear: "Five on the line with the guards covered", "46": "A shifted line with a safety in the box", Tite: "Three linemen clogging the inside", Quarter: "A light three-man rush" };
const COVER_WORD: Record<string, string> = { "0": "man on everyone and nobody deep", "1": "man with one safety deep", "1 Robber": "man with a safety stealing the middle", "2": "corners in the flat and two deep", "2 Man": "man underneath and two deep", "Tampa 2": "two deep and a linebacker down the middle", "3": "three deep and four under", "3 Match": "three deep, matching the inside men", "4": "four across deep", "6": "quarters on the strong side and a half on the weak side", "8": "quarters on the weak side and a half on the strong side" };
const BLITZ_NAME: Record<string, [string, string]> = { "a-gap": ["Mike", "a linebacker through the middle"], "double-a": ["Double A", "two linebackers through the middle"], sam: ["Sam", "the strong side linebacker off the edge"], edge: ["Will", "the weak side linebacker off the edge"], corner: ["Cat", "a corner off the edge"], nickel: ["Slot", "the slot defender off the edge"], safety: ["Safety", "the strong safety through a gap"], overload: ["Overload", "too many men on one side"], fire: ["Fire", "two extra rushers with an end dropping out"], sim: ["Creeper", "four rushers, and not the four they expect"], run: ["Run", "both linebackers filling at the snap"] };
const STUNT_NAME: Record<string, [string, string]> = { tex: ["Tex", "ends looping inside"], et: ["E-T", "tackles looping outside"], twist: ["Twist", "the tackles crossing"], pinch: ["Pinch", "the line squeezing in"], "slant-strong": ["Slant", "the line slanting strong"], "slant-weak": ["Slant Weak", "the line slanting weak"] };
type Ring = [like: string, word: string, fronts: Array<Front | "">, covers: string[], extras: string[], when: string];
const DEF_RINGS: Ring[] = [
  ["base-cover-3", "Base", ["4-3", "3-4", "Tite"], ["3", "3 Match"], ["", "slant-strong", "tex", "press"], "n"],
  ["base-cover-2", "Base", ["4-3", "3-4", "Tite"], ["2", "Tampa 2", "4", "6"], ["", "twist", "slant-weak"], "n"],
  ["base-cover-1", "Base", ["4-3", "3-4", "Bear"], ["1", "1 Robber"], ["", "press", "pinch"], "ns"],
  ["run-stack", "Base", ["4-3", "3-4", "46"], ["3"], ["pinch", "slant-strong", "slant-weak"], "s"],
  ["base-fire-zone", "Base", ["3-4", "4-3"], ["3"], ["a-gap", "sam", "edge", "safety", "sim"], "n"],
  ["base-zero-blitz", "Base", ["3-4"], ["0"], ["double-a", "edge", "safety"], "sr"],
  ["cover-2-zone", "Nickel", [""], ["2", "Tampa 2", "4", "6", "8"], ["", "press", "tex", "et", "twist", "spy"], "nl"],
  ["nickel-cover-3", "Nickel", ["", "Tite"], ["3", "3 Match"], ["", "press", "tex", "slant-weak", "spy"], "n"],
  ["cover-1-man", "Nickel", ["", "Tite"], ["1", "1 Robber", "2 Man"], ["tex", "et", "press", "spy"], "nl"],
  ["cover-1-blitz", "Nickel", [""], ["1", "1 Robber"], ["a-gap", "edge", "sam", "corner", "nickel"], "nl"],
  ["fire-zone", "Nickel", [""], ["3", "3 Match"], ["a-gap", "corner", "edge", "safety", "overload"], "nl"],
  ["cover-2-pressure", "Nickel", [""], ["2", "Tampa 2", "4", "6"], ["a-gap", "nickel", "sim", "edge"], "l"],
  ["zero-blitz", "Nickel", [""], ["0"], ["nickel", "corner", "safety", "edge"], "nr"],
  ["dime-cover-3", "Dime", ["", "Quarter"], ["3", "3 Match", "4", "6"], ["", "tex", "spy"], "l"],
  ["dime-man", "Dime", ["", "Quarter"], ["1", "1 Robber", "2 Man"], ["press", "et", "spy"], "l"],
  ["base-cover-3", "Base", ["4-3", "3-4", "Tite"], ["3 Match", "8"], ["et", "twist", "spy"], "n"],
  ["base-cover-2", "Base", ["4-3", "3-4"], ["Tampa 2", "6"], ["press", "tex", "pinch"], "n"],
  ["base-fire-zone", "Base", ["4-3", "3-4", "Tite"], ["2", "1"], ["overload", "corner", "sim"], "n"],
  ["cover-2-zone", "Nickel", ["Tite"], ["2", "4", "6", "8"], ["", "tex", "et"], "nl"],
  ["fire-zone", "Nickel", ["Tite"], ["3", "3 Match"], ["a-gap", "edge", "sim", "nickel"], "nl"],
  ["dime-cover-3", "Dime", ["", "Quarter"], ["2", "Tampa 2", "8"], ["", "et", "twist", "press"], "l"],
  ["dime-fire-zone", "Dime", ["Quarter"], ["3", "2"], ["overload", "edge", "sim", "nickel"], "l"],
  ["dime-fire-zone", "Dime", [""], ["3", "1"], ["nickel", "corner", "safety", "sim", "fire"], "l"],
];
/** Different words for something already in the book: the men end up doing exactly the same. */
const TWINS = new Set(["4-3 Cover 3 Slant", "4-3 Cover 3 Tex", "4-3 Cover 3 Pinch", "4-3 Cover 3 Sam Blitz", "4-3 Cover 3 Will Blitz", "Bear Cover 1 Robber Press", "Nickel Tampa 2 Spy", "Dime Cover 1 Creeper Blitz",
  "4-3 Cover 1 Robber", "3-4 Cover 1 Pinch", "3-4 Cover 1 Robber", "Nickel Cover 1 Robber Press", "Dime Cover 1 Press", "Dime Cover 1 Robber Press",
  "4-3 Cover 1 Cat Blitz", "Dime Cover 1 Cat Blitz"]);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
function ringCalls(have: Set<string>, named: Set<string>): DefPlayDef[] {
  const out: DefPlayDef[] = [];
  for (const [like, word, fronts, covers, extras, when] of DEF_RINGS) for (const front of fronts) for (const cover of covers) for (const x of extras) {
    const [blitz, stunt] = [BLITZ_NAME[x], STUNT_NAME[x]];
    const extra: Extra = { cover: cover as Extra["cover"], ...(front ? { front } : {}), ...(blitz ? { blitz: x as Extra["blitz"] } : stunt ? { stunt: x as Extra["stunt"] } : x === "press" ? { press: true } : x === "spy" ? { spy: true } : {}) };
    const tail = blitz ? ` ${blitz[0]} Blitz` : stunt ? ` ${stunt[0]}` : x === "press" ? " Press" : x === "spy" ? " Spy" : "";
    const name = `${front ? `${word === "Base" ? "" : `${word} `}${front}` : word} ${cover === "4" ? "Quarters" : cover === "Tampa 2" ? cover : `Cover ${cover}`}${tail}`;
    const how = blitz ? `, with ${blitz[1]}` : stunt ? `, with ${stunt[1]}` : x === "press" ? ", with the corners up in their faces" : x === "spy" ? ", with one man watching the quarterback" : "";
    const text = `${front ? `${FRONT_WORD[front]}: ` : ""}${COVER_WORD[cover]}${how}.`;
    const def = makeMore([like, `dk-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name, extra, when, cap(text)]);
    const key = defKey(def.call);
    if (have.has(key) || named.has(nameKey(name)) || TWINS.has(name)) continue;
    have.add(key);
    named.add(nameKey(name));
    out.push(def);
  }
  return out;
}

function makeMore([like, id, name, extra, when, tagline]: DM): DefPlayDef {
  const base = DEF_ROWS.find((r) => r[0] === like)!;
  const c: DefCallEx = { pkg: base[2], call: base[3], shell: base[4], ...extra };
  const group: DefGroup = c.pkg === "Goal Line" ? "Goal Line" : c.cover === "Prevent" ? "Prevent" : c.blitz || c.call === "Blitz" ? "Blitz" : c.call === "Run D" ? "Run D" : c.cover === "0" || c.cover?.startsWith("1") || c.cover === "2 Man" ? "Man" : "Zone";
  return { id, origin: "builtin", name, tagline, call: c, group, tags: [...when].map((k) => WHEN[k]), ai: true, like };
}

/** The core calls first, then every variation. */
const firstCalls = [...DEF_ROWS.map(makeDef), ...DEF_MORE.map(makeMore)];
export const DEF_CATALOG: readonly DefPlayDef[] = [...firstCalls, ...ringCalls(new Set(firstCalls.map((d) => defKey(d.call))), new Set(firstCalls.map((d) => nameKey(d.name))))];
export { coverName };

// ---------------------------------------------------------------------------
// Name helpers

/** Case/whitespace-insensitive key used for uniqueness checks. */
export function nameKey(s: string): string { return s.trim().replace(/\s+/g, " ").toLowerCase(); }

const offNameKeys = new Set([...OFF_CATALOG, ...TRICK_CATALOG].map((p) => nameKey(p.name)));
const defNameKeys = new Set(DEF_CATALOG.map((p) => nameKey(p.name)));
export const isBuiltinOffName = (name: string): boolean => offNameKeys.has(nameKey(name));
export const isBuiltinDefName = (name: string): boolean => defNameKeys.has(nameKey(name));

const sameOff = (a: OffCall, b: OffCall) => a.concept === b.concept && a.formation === b.formation && a.personnel === b.personnel && a.type === b.type && (a.gap ?? "") === (b.gap ?? "");

/** The built-in play a call corresponds to: exact match first, then same concept + formation, then concept. */
export function findBuiltinOff(call: OffCall): OffPlayDef | undefined {
  return TRICK_CATALOG.find((p) => p.call.concept === call.concept) ?? OFF_CATALOG.find((p) => sameOff(p.call, call)) ?? OFF_CATALOG.find((p) => p.call.concept === call.concept && p.call.formation === call.formation) ?? OFF_CATALOG.find((p) => p.call.concept === call.concept);
}

/** Two calls with the same key are the same defense. */
export function defKey(c: DefCallFull): string { return DEF_FIELDS.map((f) => c[f] ?? "").join("|"); }
export function findBuiltinDef(call: DefCallFull): DefPlayDef | undefined {
  const key = defKey(call);
  return DEF_CATALOG.find((p) => defKey(p.call) === key) ?? DEF_CATALOG.find((p) => p.call.pkg === call.pkg && p.call.call === call.call && p.call.shell === call.shell);
}
