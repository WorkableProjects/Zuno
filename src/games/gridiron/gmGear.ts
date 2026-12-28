/**
 * What a player wears. Every player has a look of his own, worked out from who he is: his position, his personality and
 * his id, so it never changes by itself. A coach can overrule any piece of it, and only those pieces are saved.
 */
import { gaitOf } from "./gmGait";
import { motionOf } from "./gmMotion";
import { hashSeed, mulberry32 } from "./gmRandom";
import { heightOf, weightOf } from "./gmPhysique";
import { readMade, type Kind, type Made } from "./gmPieces";
import type { Player, Pos } from "./gmTypes";
import { faceOf, skinOf } from "./shell/portrait";

export const COLORS = ["team", "second", "white", "black", "silver", "gold", "red", "blue", "green", "orange", "pink", "neon"] as const;
/** One of the named ones, or any color by its code. */
export type GearColor = (typeof COLORS)[number] | `#${string}`;
export const COLOR_NAME: Record<(typeof COLORS)[number], string> = { team: "Team", second: "Second team", white: "White", black: "Black", silver: "Silver", gold: "Gold", red: "Red", blue: "Blue", green: "Green", orange: "Orange", pink: "Pink", neon: "Neon" };
/** Fixed inks. "team" and "second" come from the club, so a traded man changes with his jersey. */
export const INK: Record<Exclude<(typeof COLORS)[number], "team" | "second">, string> = { white: "#F2F3EE", black: "#15171A", silver: "#AEB4BA", gold: "#D9A92E", red: "#D22B36", blue: "#2459D6", green: "#1F9A4B", orange: "#F0701E", pink: "#F06FA8", neon: "#CFF52B" };
export const inkOf = (c: GearColor, team: readonly [string, string]): string => (c === "team" ? team[0] : c === "second" ? team[1] : c in INK ? INK[c as keyof typeof INK] : c);

const FACEMASK = ["two", "standard", "cage", "bull", "kicker"] as const;
const VISOR = ["none", "clear", "smoke", "black", "ice", "gold", "rose", "team"] as const;
const MOUTH = ["none", "guard", "hanging", "fangs", "lip"] as const;
const SIDES = ["none", "left", "right", "both"] as const;
const WRIST = ["none", "band", "tape", "long", "thin"] as const;
// The order of these is the order of the patterns in field3d/limbs.ts.
export const GLOVE_STYLES = ["solid", "palm", "bands", "camo", "digital", "fade", "scales", "flames", "splatter", "chevrons", "checks", "lightning", "dots"] as const;
export const SLEEVE_STYLES = ["solid", "stripe", "bands", "camo", "digital", "fade", "scales", "flames", "splatter", "chevrons", "checks", "lightning", "dots"] as const;
export const CLEAT_STYLES = ["solid", "toe", "camo", "digital", "fade", "scales", "flames", "splatter", "chevrons", "checks", "lightning", "dots"] as const;
const CUFF = ["short", "long", "strap"] as const;
const LENGTH = ["full", "elbow", "forearm"] as const;
const FINGERS = ["none", "two", "all"] as const;
const SHOE = ["low", "high", "taped"] as const;
export const SOCK = ["team", "white", "black", "stripes", "low", "crew", "stirrup", "bold"] as const;
const TOWEL = ["none", "front", "side", "back"] as const;
const EYES = ["none", "bars", "streaks", "cross"] as const;
const KNEE = ["none", "left", "right", "both"] as const;

const HAND = ["right", "left"] as const;
export interface Gear {
  mask: (typeof FACEMASK)[number];
  maskColor: GearColor;
  visor: (typeof VISOR)[number];
  mouth: (typeof MOUTH)[number];
  mouthColor: GearColor;
  strapColor: GearColor;
  eyeBlack: (typeof EYES)[number];
  gloves: (typeof SIDES)[number];
  gloveColor: GearColor;
  sleeves: (typeof SIDES)[number];
  sleeveColor: GearColor;
  elbow: (typeof SIDES)[number];
  elbowColor: GearColor;
  wrist: (typeof WRIST)[number];
  wristColor: GearColor;
  /** The plays, on his wrist. */
  playcard: boolean;
  cleats: (typeof SHOE)[number];
  cleatColor: GearColor;
  accent: GearColor;
  socks: (typeof SOCK)[number];
  towel: (typeof TOWEL)[number];
  towelColor: GearColor;
  /** A flap below the shoulder pads. */
  backplate: boolean;
  /** Muff on the front of the belt. */
  handwarmer: boolean;
  knees: (typeof KNEE)[number];
  gloveStyle: (typeof GLOVE_STYLES)[number];
  gloveTrim: GearColor;
  gloveCuff: (typeof CUFF)[number];
  sleeveStyle: (typeof SLEEVE_STYLES)[number];
  sleeveTrim: GearColor;
  sleeveLength: (typeof LENGTH)[number];
  fingers: (typeof FINGERS)[number];
  bicep: (typeof SIDES)[number];
  bicepColor: GearColor;
  cleatStyle: (typeof CLEAT_STYLES)[number];
  /** A thick collar behind the neck, for men who hit head on. */
  collar: boolean;
  warmerColor: GearColor;
  /** The hand he throws with. */
  throws: (typeof HAND)[number];
  /** What was built on the bench, thing by thing (gmPieces). */
  made?: Made;
}
export type GearKey = keyof Gear;

interface Piece { key: GearKey; label: string; options: readonly string[]; names?: Record<string, string> }
const sides = { none: "None", left: "Left", right: "Right", both: "Both" };
const PATTERN = { solid: "Solid", palm: "Two-tone", stripe: "Side stripe", bands: "Bands", camo: "Camo", digital: "Digital camo", fade: "Fade", scales: "Scales", flames: "Flames", splatter: "Splatter", chevrons: "Chevrons", checks: "Checks", lightning: "Lightning", dots: "Dots", toe: "Toe cap" };
/** The editor's shelves: what there is, in the order a man gets dressed from the top. */
export const SHELVES: Array<{ name: string; pieces: Piece[] }> = [
  { name: "Head", pieces: [
    { key: "mask", label: "Facemask", options: FACEMASK, names: { two: "Two bar", standard: "Standard", cage: "Cage", bull: "Full cage", kicker: "Single bar" } }, { key: "maskColor", label: "Facemask color", options: COLORS },
    { key: "visor", label: "Visor", options: VISOR, names: { none: "None", clear: "Clear", smoke: "Smoke", black: "Blackout", ice: "Ice blue", gold: "Gold", rose: "Rose", team: "Team" } },
    { key: "mouth", label: "Mouthpiece", options: MOUTH, names: { none: "None", guard: "Guard", hanging: "Hanging off the mask", fangs: "Fangs", lip: "Lip shield" } }, { key: "mouthColor", label: "Mouthpiece color", options: COLORS },
    { key: "strapColor", label: "Chin strap", options: COLORS }, { key: "eyeBlack", label: "Eye black", options: EYES, names: { none: "None", bars: "Bars", streaks: "Streaks", cross: "Smeared" } },
  ] },
  { name: "Arms and hands", pieces: [
    { key: "gloves", label: "Gloves", options: SIDES, names: sides }, { key: "gloveStyle", label: "Glove design", options: GLOVE_STYLES, names: PATTERN }, { key: "gloveColor", label: "Glove color", options: COLORS }, { key: "gloveTrim", label: "Palm and trim", options: COLORS }, { key: "gloveCuff", label: "Cuff", options: CUFF, names: { short: "Short", long: "Long", strap: "Strap" } }, { key: "fingers", label: "Finger tape", options: FINGERS, names: { none: "None", two: "Two fingers", all: "All of them" } },
    { key: "sleeves", label: "Arm sleeves", options: SIDES, names: sides }, { key: "sleeveStyle", label: "Sleeve design", options: SLEEVE_STYLES, names: PATTERN }, { key: "sleeveColor", label: "Sleeve color", options: COLORS }, { key: "sleeveTrim", label: "Second color", options: COLORS }, { key: "sleeveLength", label: "Sleeve length", options: LENGTH, names: { full: "Full arm", elbow: "Past the elbow", forearm: "Forearm only" } },
    { key: "bicep", label: "Biceps bands", options: SIDES, names: sides }, { key: "bicepColor", label: "Band color", options: COLORS },
    { key: "elbow", label: "Elbow pads", options: SIDES, names: sides }, { key: "elbowColor", label: "Elbow color", options: COLORS },
    { key: "wrist", label: "Wrists", options: WRIST, names: { none: "Bare", band: "Sweatbands", tape: "Tape", long: "Long tape", thin: "Thin bands" } }, { key: "wristColor", label: "Wrist color", options: COLORS },
    { key: "playcard", label: "Play card on the wrist", options: [] }, { key: "throws", label: "Throwing hand", options: HAND, names: { right: "Right", left: "Left" } },
  ] },
  { name: "Legs and feet", pieces: [
    { key: "cleats", label: "Cleats", options: SHOE, names: { low: "Low", high: "High top", taped: "Taped over" } }, { key: "cleatStyle", label: "Cleat design", options: CLEAT_STYLES, names: PATTERN }, { key: "cleatColor", label: "Cleat color", options: COLORS }, { key: "accent", label: "Sole and trim", options: COLORS },
    { key: "socks", label: "Socks", options: SOCK, names: { team: "Team", white: "White", black: "Black", stripes: "Striped", low: "Pushed down", crew: "Crew", stirrup: "Stirrups", bold: "Bold band" } }, { key: "knees", label: "Knee braces", options: KNEE, names: sides },
  ] },
  { name: "Body", pieces: [
    { key: "towel", label: "Towel", options: TOWEL, names: { none: "None", front: "Front", side: "Hip", back: "Back" } }, { key: "towelColor", label: "Towel color", options: COLORS },
    { key: "backplate", label: "Back plate", options: [] }, { key: "handwarmer", label: "Hand warmer", options: [] }, { key: "warmerColor", label: "Hand warmer color", options: COLORS }, { key: "collar", label: "Neck roll", options: [] },
  ] },
];
const PIECES = new Map(SHELVES.flatMap((s) => s.pieces.map((p) => [p.key, p] as const)));

const BIG: readonly Pos[] = ["OT", "OG", "C", "DT", "LS"];
const FAST: readonly Pos[] = ["WR", "CB", "RB", "FS", "SS"];

/** The look he picks for himself. */
export function defaultGear(p: Pick<Player, "id" | "pos" | "persona">): Gear {
  const r = mulberry32(hashSeed("gear", p.id));
  const odds = <T extends string>(...list: Array<[T, number]>): T => {
    let x = r() * list.reduce((n, [, w]) => n + w, 0);
    for (const [v, w] of list) if ((x -= w) <= 0) return v;
    return list[0][0];
  };
  const { pos } = p;
  const big = BIG.includes(pos);
  const fast = FAST.includes(pos);
  const front = pos === "DE" || pos === "OLB" || pos === "MLB" || pos === "TE" || pos === "FB";
  const kicker = pos === "K" || pos === "P";
  const qb = pos === "QB";
  /** Plain dressers, and men who want to be seen. */
  const flash = (p.persona?.includes("Showman") ? 2.6 : p.persona?.some((x) => x === "Fiery" || x === "Mercenary") ? 1.4 : p.persona?.some((x) => x === "Quiet" || x === "Grinder" || x === "Homebody") ? 0.35 : 1);
  const loud = (): GearColor => odds(["gold", 1], ["red", 1], ["blue", 0.7], ["orange", 0.5], ["pink", 0.5], ["neon", 0.9], ["silver", 0.8], ["green", 0.3]);
  const main = (w = 0.09): GearColor => (r() < w * flash ? loud() : odds(["white", 4], ["black", 3.4], ["team", 3.4], ["second", 1.6]));
  const one = r() < 0.5 ? "left" as const : "right" as const;
  // He mostly matches himself: one color runs through his gloves, sleeves and shoes.
  const theme = main();
  const match = (w = 0.55): GearColor => (r() < w ? theme : main());
  return {
    mask: kicker ? odds(["kicker", 3], ["two", 1]) : big ? odds(["cage", 5], ["bull", 3], ["standard", 1]) : front ? odds(["cage", 4], ["standard", 3], ["bull", 1]) : qb ? odds(["two", 4], ["standard", 3]) : odds(["standard", 4], ["two", 4], ["cage", 0.6]),
    // The whole club wears one color: his own only if somebody chooses it.
    maskColor: (r(), "team"),
    visor: kicker ? "none" : r() < (qb ? 0.1 : big ? 0.06 : front ? 0.24 : 0.46) * (0.6 + 0.4 * flash) ? odds(["clear", 5], ["smoke", 3.4], ["black", 1.6 * flash], ["ice", 0.7 * flash], ["gold", 0.6 * flash], ["rose", 0.4 * flash], ["team", 0.6 * flash]) : "none",
    mouth: kicker ? "none" : odds(["guard", 5], ["hanging", qb ? 2.4 : 2], ["none", 2.4], ["lip", fast ? 1.6 * flash : 0.3], ["fangs", 0.35 * flash]),
    mouthColor: r() < 0.4 ? "white" : match(0.4),
    strapColor: odds(["white", 6], ["black", 2], ["team", 1.4]),
    eyeBlack: faceOf(p).eyeBlack || r() < 0.12 ? odds(["bars", 5], ["streaks", 2], ["cross", 0.8 * flash]) : "none",
    gloves: kicker ? "none" : qb ? odds(["none", 5], ["left", 2.4], ["both", 0.8]) : pos === "C" || pos === "LS" ? odds(["left", 3], ["both", 3], ["none", 1]) : r() < (big ? 0.72 : 0.96) ? "both" : "none",
    gloveColor: match(0.7),
    sleeves: kicker ? "none" : r() < (fast ? 0.5 : qb ? 0.36 : big ? 0.14 : 0.34) ? odds([one, 3], ["both", fast ? 2 : 1.4]) : "none",
    sleeveColor: match(0.6),
    elbow: r() < (big ? 0.42 : front ? 0.34 : fast ? 0.12 : 0.03) ? odds([one, 2], ["both", 2]) : "none",
    elbowColor: r() < 0.6 ? "black" : match(),
    wrist: kicker ? "none" : big ? odds(["tape", 4], ["long", 3], ["none", 1]) : odds(["none", 3], ["band", 2.6], ["tape", front ? 3 : 1.4], ["long", front ? 1 : 0.3]),
    wristColor: r() < 0.6 ? "white" : match(),
    playcard: qb ? r() < 0.85 : pos === "MLB" && r() < 0.35,
    cleats: big ? odds(["high", 4], ["taped", 2], ["low", 1]) : fast ? odds(["low", 6], ["high", 1], ["taped", 1.2]) : odds(["low", 3], ["high", 3], ["taped", 1]),
    cleatColor: match(0.62),
    accent: r() < 0.3 * flash ? loud() : odds(["white", 2], ["black", 2], ["team", 3], ["second", 2], ["gold", 0.4]),
    socks: odds(["team", 4], ["white", 3], ["black", 1.4], ["stripes", 1], ["low", fast || kicker ? 1.6 : 0.3]),
    towel: r() < (qb || pos === "C" ? 0.62 : fast ? 0.42 : front ? 0.2 : big ? 0.1 : 0) ? odds(["front", 2], ["side", 3], ["back", pos === "C" ? 5 : 1.6]) : "none",
    towelColor: r() < 0.82 ? "white" : match(),
    backplate: r() < (pos === "RB" || pos === "WR" ? 0.34 : fast ? 0.2 : front ? 0.1 : 0) * (0.7 + 0.3 * flash),
    handwarmer: false,
    knees: big && r() < 0.62 ? odds(["both", 3], ["left", 1], ["right", 1]) : "none",
    gloveStyle: odds(["solid", 3], ["palm", 5], ["bands", 0.5 * flash], ["camo", 0.6 * flash], ["digital", 0.6 * flash], ["fade", 0.9 * flash], ["scales", 0.4 * flash], ["flames", 0.3 * flash], ["splatter", 0.4 * flash]),
    gloveTrim: match(0.35),
    gloveCuff: big ? odds(["strap", 4], ["long", 1]) : odds(["short", 4], ["strap", 3], ["long", 1]),
    sleeveStyle: odds(["solid", 7], ["stripe", 1.2 * flash], ["bands", 0.4 * flash], ["camo", 0.6 * flash], ["digital", 0.5 * flash], ["fade", 0.8 * flash], ["scales", 0.3 * flash], ["flames", 0.25 * flash], ["splatter", 0.2 * flash]),
    sleeveTrim: match(0.3),
    sleeveLength: odds(["full", 6], ["elbow", 1], ["forearm", fast ? 2 : 1]),
    fingers: big || front ? odds(["none", 3], ["two", 1.4], ["all", 0.8]) : odds(["none", 9], ["two", 1]),
    bicep: r() < (fast || front ? 0.22 : 0.04) ? odds([one, 1], ["both", 2]) : "none",
    bicepColor: odds(["white", 3], ["black", 3], ["team", 2]),
    cleatStyle: odds(["solid", 5], ["toe", 1.6], ["fade", 1 * flash], ["camo", 0.3 * flash], ["digital", 0.3 * flash], ["scales", 0.25 * flash], ["flames", 0.2 * flash], ["splatter", 0.35 * flash]),
    collar: (pos === "MLB" || pos === "FB") && r() < 0.16,
    warmerColor: odds(["black", 4], ["team", 3], ["white", 1]),
    // About one quarterback in ten. Born with it, so it has nothing to do with how he dresses.
    throws: qb && hashSeed("hand", p.id) % 10 === 3 ? "left" : "right",
  };
}

export const gearOf = (p: Pick<Player, "id" | "pos" | "persona" | "gear">): Gear => ({ ...defaultGear(p), ...readGear(p.gear) });

/** Only pieces that exist, with values that exist. Null when nothing is left. */
export function readGear(v: unknown): Partial<Gear> | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, piece] of PIECES) {
    const x = (v as Record<string, unknown>)[key];
    if (piece.options.length ? typeof x === "string" && (piece.options.includes(x) || (piece.options === (COLORS as readonly string[]) && /^#[0-9a-f]{6}$/i.test(x))) : typeof x === "boolean") out[key] = x;
  }
  const made = readMade((v as Record<string, unknown>).made);
  if (made) out.made = made;
  return Object.keys(out).length ? (out as Partial<Gear>) : undefined;
}
export type GearChange = Omit<Partial<Gear>, "made"> & { /** Built things to put on. Null takes one off, or all of them. */ made?: { [K in Kind]?: Made[K] | null } | null };
/** Changes one piece. A piece set back to his own choice is forgotten again. */
export function setGear(p: Player, change: GearChange) {
  const own = defaultGear(p);
  const made: Record<string, unknown> = change.made === null ? {} : { ...p.gear?.made };
  // Another facemask, visor or pair of socks off the shelf comes in place of the one he built.
  for (const k of ["mask", "visor", "socks"] as const) if (change[k] !== undefined) delete made[k];
  for (const [k, x] of Object.entries(change.made ?? {})) if (x) made[k] = x; else delete made[k];
  const next = { ...p.gear, ...readGear(change), made: readMade(made) } as Record<string, unknown>;
  if (!next.made) delete next.made;
  for (const k of Object.keys(next)) if (next[k] === own[k as GearKey]) delete next[k];
  if (Object.keys(next).length) p.gear = next as Partial<Gear>;
  else delete p.gear;
}
/** A whole new outfit, as if somebody else of his position had dressed. */
export const randomGear = (p: Player, seed: number): Gear => ({ ...defaultGear({ id: hashSeed("outfit", p.id, seed), pos: p.pos, persona: seed % 3 ? p.persona : ["Showman"] }), throws: gearOf(p).throws });

/** Everything the field needs to draw one man. Plain data: it goes along with the film. */
export interface Wear { /** His own head: how his hair is cut, its color, and the beard he wears. */ head?: { cut: string; hex: string; beard: string };  /** He wears the C. */ captain?: boolean; /** Ink on his arms, when somebody chose it. */ ink?: "none" | "left" | "right" | "both"; /** He is a quarterback: how he holds and throws the ball is his own. */ passer?: boolean; /** How he stands and throws. */ motion?: import("./gmMotion").QbMotion; /** How he moves. */ gait?: import("./gmGait").Gait; /** What he is known for, when he has an ability. */ star?: import("./gmStars").Star | null; gear: Gear; skin: string; /** On his back. */ name?: string; /** Hair that shows under the helmet, if any does. */ hair: string | null; key: string; /** Not a player: no helmet, no pads, no number. What is on his head instead. */ civil?: "cap" | "hair"; /** A coach: every layer of him. */ coach?: import("./gmCoachLook").CoachLook; /** An official: his letter and his number, on his back. */ badge?: { letter: string; num: number } }
export function wearOf(p: Player, cold = false): Wear {
  const gear = gearOf(p);
  // On a snowy day most men cover up, unless their coach has said what they wear.
  if (cold && p.pos !== "K" && p.pos !== "P") {
    const r = mulberry32(hashSeed("cold", p.id));
    if (p.gear?.sleeves === undefined && r() < 0.55) gear.sleeves = "both";
    if (p.gear?.handwarmer === undefined && (p.pos === "QB" || p.pos === "WR" || p.pos === "RB") && r() < 0.6) gear.handwarmer = true;
  }
  const face = faceOf(p);
  const hair = face.hair === "locs" || face.hair === "long" ? face.hairColor : null;
  return { gait: gaitOf(p), ...(p.pos === "QB" ? { passer: true, motion: motionOf(p) } : {}), gear, skin: skinOf(p), name: p.last, hair, head: { cut: face.hair, hex: face.hairColor, beard: face.beard }, ...(p.captain ? { captain: true } : {}), ...(p.look?.ink ? { ink: p.look.ink } : {}), key: `${p.id}${p.captain ? "c" : ""}-${p.look?.ink ?? ""}${p.look?.tint ?? ""}${p.look?.hair ?? ""}${p.look?.beard ?? ""}${hashSeed(JSON.stringify(gear)).toString(36)}` };
}
export const bodyOfMan = (p: Player) => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p), wear: wearOf(p) });
