/**
 * The building a club plays in. All 32 have one of their own, whether they play outside or under a roof, and a coach can design
 * another. Pure data: `field3d/stadium` builds it.
 */
import { rngFor } from "./gmRandom";
import { inkHex, type Ink } from "./field3d/uniforms";

export const SHAPES = ["bowl", "horseshoe", "sidelines"] as const;
export const ROOFS = ["open", "canopy", "halo", "sails", "arches", "wings"] as const;
export const INDOORS = ["dome", "glass", "truss", "petals", "spine", "quilt"] as const;
export const SEATS = ["one", "two", "grey", "mixed", "stripes", "fade", "checks", "rings", "blocks", "diagonal", "halves", "speckled", "pinstripe"] as const;
export const FACADES = ["ribs", "brick", "glass", "columns", "panels"] as const;
export const LIGHTS = ["towers", "masts", "banks", "ring"] as const;
export const SCREENS = ["ends", "one", "corners", "center"] as const;
export const LANDMARKS = ["none", "lighthouse", "masts", "smokestacks", "palms", "rocks", "bells", "watertower", "derrick", "bridge", "wheel", "pines", "clocktower", "obelisk", "crystals", "fins", "torch", "beacon"] as const;
export const MOWS = ["bands", "wide", "checks", "diagonal", "waves", "solid", "rings", "burst", "diamonds"] as const;
export const GRASSES = ["natural", "deep", "bright", "dry", "club", "own"] as const;
export const ZONES = ["plain", "frame", "slashes", "checks", "fade", "bare", "stripes", "diamonds", "split"] as const;
export const CROWDS = ["mixed", "main", "second", "white", "black", "own"] as const;
export const MIDS = ["crest", "huge", "small", "none"] as const;

export interface StadiumDesign {
  shape: (typeof SHAPES)[number];
  /** Rows in each deck. */
  lower: number; club: number; upper: number;
  /** How much the top deck drops behind the end zones, 0 to 100. */
  dip: number;
  /** What is overhead outside, and what kind of roof it has when the club plays indoors. */
  roof: (typeof ROOFS)[number]; indoor: (typeof INDOORS)[number]; roofInk: Ink;
  facade: (typeof FACADES)[number]; steel: Ink;
  seats: (typeof SEATS)[number]; seatA: Ink; seatB: Ink; wall: Ink;
  lights: (typeof LIGHTS)[number];
  screens: (typeof SCREENS)[number]; /** Percent of the usual size. */ screenSize: number;
  landmark: (typeof LANDMARKS)[number];
  mow: (typeof MOWS)[number]; grass: (typeof GRASSES)[number]; zones: (typeof ZONES)[number]; zoneInk: Ink; mid: (typeof MIDS)[number];
  // Left out, these are as they are everywhere: gold posts, white lines, both end zones with the names of the clubs, fans in what they like.
  goalInk?: Ink; padInk?: Ink; lineInk?: Ink; turfInk?: Ink;
  /** Painted in the end zones instead of the names. */
  wordA?: string; wordB?: string;
  crowd?: (typeof CROWDS)[number]; crowdInk?: Ink;
}
type Pick1<T extends readonly unknown[]> = T[number];
const one = <T extends readonly string[]>(list: T) => ({ list, is: (v: unknown): v is T[number] => list.includes(v as string) });
const CHOICES = { shape: one(SHAPES), roof: one(ROOFS), indoor: one(INDOORS), facade: one(FACADES), seats: one(SEATS), lights: one(LIGHTS), screens: one(SCREENS), landmark: one(LANDMARKS), mow: one(MOWS), grass: one(GRASSES), zones: one(ZONES), mid: one(MIDS), crowd: one(CROWDS) } as const;
export const SPANS = { lower: [6, 32], club: [0, 10], upper: [0, 30], dip: [0, 90], screenSize: [60, 150] } as const;
const INKS = ["roofInk", "steel", "seatA", "seatB", "wall", "zoneInk", "goalInk", "padInk", "lineInk", "turfInk", "crowdInk"] as const;
const inkOk = (v: unknown): v is Ink => typeof v === "string" && (/^[abdlwksgc]$/.test(v) || /^#[0-9a-f]{6}$/i.test(v));

type Row = [shape: Pick1<typeof SHAPES>, lower: number, club: number, upper: number, dip: number, roof: Pick1<typeof ROOFS>, indoor: Pick1<typeof INDOORS>, roofInk: Ink, facade: Pick1<typeof FACADES>, steel: Ink,
  seats: Pick1<typeof SEATS>, seatA: Ink, seatB: Ink, wall: Ink, lights: Pick1<typeof LIGHTS>, screens: Pick1<typeof SCREENS>, size: number, landmark: Pick1<typeof LANDMARKS>, mow: Pick1<typeof MOWS>, grass: Pick1<typeof GRASSES>, zones: Pick1<typeof ZONES>, zoneInk: Ink, mid: Pick1<typeof MIDS>];
const KEYS: Array<keyof StadiumDesign> = ["shape", "lower", "club", "upper", "dip", "roof", "indoor", "roofInk", "facade", "steel", "seats", "seatA", "seatB", "wall", "lights", "screens", "screenSize", "landmark", "mow", "grass", "zones", "zoneInk", "mid"];
const built = (row: Row): StadiumDesign => Object.fromEntries(KEYS.map((k, i) => [k, row[i]])) as unknown as StadiumDesign;
/** Every club's own building, by name. */
const HOMES: Record<string, Row> = {
  Blizzard: ["bowl", 30, 0, 24, 30, "halo", "quilt", "w", "panels", "w", "fade", "a", "w", "a", "ring", "ends", 100, "crystals", "bands", "natural", "frame", "a", "crest"],
  Barracudas: ["bowl", 28, 8, 22, 20, "sails", "glass", "w", "columns", "c", "two", "a", "b", "b", "masts", "corners", 90, "palms", "waves", "bright", "fade", "a", "crest"],
  Clippers: ["horseshoe", 30, 0, 26, 45, "open", "truss", "s", "columns", "d", "one", "d", "s", "a", "towers", "one", 130, "masts", "bands", "deep", "plain", "a", "crest"],
  Empire: ["bowl", 30, 10, 28, 10, "canopy", "dome", "s", "glass", "s", "grey", "s", "a", "a", "ring", "ends", 120, "clocktower", "wide", "natural", "frame", "a", "small"],
  Admirals: ["bowl", 31, 0, 25, 60, "open", "truss", "d", "brick", "#7d4a3a", "one", "a", "b", "a", "towers", "corners", 110, "lighthouse", "checks", "natural", "slashes", "a", "crest"],
  Rivermen: ["horseshoe", 28, 0, 27, 30, "open", "spine", "k", "panels", "s", "stripes", "a", "k", "k", "banks", "one", 110, "bridge", "diagonal", "natural", "slashes", "a", "crest"],
  Hounds: ["sidelines", 27, 0, 20, 40, "open", "truss", "d", "brick", "#8a5b48", "one", "a", "b", "d", "towers", "ends", 80, "watertower", "bands", "dry", "bare", "a", "none"],
  Ironmen: ["horseshoe", 32, 0, 28, 35, "open", "truss", "k", "ribs", "k", "one", "b", "k", "k", "towers", "one", 120, "smokestacks", "wide", "deep", "slashes", "b", "crest"],
  Wildcatters: ["bowl", 28, 9, 22, 20, "wings", "spine", "a", "panels", "a", "rings", "a", "b", "a", "banks", "center", 110, "derrick", "bands", "deep", "frame", "a", "crest"],
  Speedsters: ["bowl", 28, 0, 22, 45, "wings", "truss", "s", "brick", "#9a6a52", "checks", "a", "w", "a", "banks", "center", 100, "wheel", "checks", "natural", "checks", "a", "crest"],
  Sharks: ["sidelines", 26, 0, 22, 30, "sails", "glass", "b", "glass", "a", "fade", "a", "b", "a", "masts", "ends", 140, "fins", "waves", "bright", "fade", "a", "huge"],
  Outlaws: ["bowl", 29, 0, 21, 65, "open", "spine", "b", "ribs", "d", "two", "a", "b", "b", "towers", "ends", 90, "watertower", "diagonal", "dry", "frame", "a", "crest"],
  Mountaineers: ["horseshoe", 29, 8, 26, 55, "arches", "spine", "a", "ribs", "b", "one", "a", "b", "b", "banks", "one", 125, "rocks", "bands", "natural", "plain", "b", "huge"],
  Monarchs: ["bowl", 32, 0, 27, 70, "open", "petals", "b", "ribs", "c", "one", "a", "b", "a", "towers", "ends", 110, "torch", "diagonal", "bright", "slashes", "a", "crest"],
  "High Rollers": ["bowl", 28, 10, 22, 15, "halo", "petals", "k", "glass", "k", "checks", "k", "g", "k", "ring", "center", 140, "torch", "wide", "deep", "frame", "k", "crest"],
  Stars: ["bowl", 30, 8, 22, 30, "sails", "glass", "w", "glass", "w", "rings", "a", "b", "a", "masts", "center", 150, "beacon", "bands", "bright", "fade", "a", "huge"],
  Wranglers: ["bowl", 31, 10, 25, 15, "arches", "spine", "s", "glass", "s", "grey", "s", "a", "a", "banks", "center", 145, "derrick", "wide", "natural", "plain", "a", "huge"],
  Knights: ["horseshoe", 28, 9, 28, 25, "canopy", "dome", "a", "columns", "s", "stripes", "a", "b", "a", "ring", "ends", 115, "bridge", "bands", "natural", "checks", "a", "crest"],
  Liberty: ["sidelines", 29, 0, 26, 50, "wings", "dome", "a", "brick", "#8b4a3c", "one", "a", "b", "a", "banks", "ends", 105, "bells", "checks", "deep", "frame", "a", "crest"],
  Sentinels: ["bowl", 28, 9, 26, 40, "open", "dome", "c", "columns", "c", "two", "a", "b", "a", "towers", "ends", 100, "obelisk", "wide", "natural", "slashes", "b", "small"],
  Gales: ["horseshoe", 26, 8, 18, 60, "halo", "glass", "s", "columns", "w", "grey", "s", "a", "a", "ring", "one", 120, "wheel", "diagonal", "deep", "plain", "b", "huge"],
  Motormen: ["bowl", 27, 9, 20, 25, "wings", "truss", "b", "brick", "#6e4335", "rings", "a", "b", "k", "banks", "corners", 110, "smokestacks", "bands", "deep", "checks", "b", "crest"],
  Lumberjacks: ["sidelines", 32, 0, 12, 20, "open", "spine", "#6b4a2f", "brick", "#5d4030", "one", "a", "c", "a", "towers", "ends", 85, "pines", "bands", "natural", "slashes", "a", "small"],
  Northstars: ["bowl", 28, 8, 22, 30, "wings", "glass", "a", "glass", "k", "two", "a", "l", "a", "ring", "ends", 125, "crystals", "checks", "deep", "frame", "a", "crest"],
  Firebirds: ["bowl", 28, 10, 21, 20, "halo", "petals", "s", "panels", "s", "fade", "a", "k", "k", "ring", "center", 135, "torch", "diagonal", "natural", "fade", "a", "huge"],
  Copperheads: ["bowl", 28, 9, 24, 50, "open", "petals", "a", "ribs", "k", "stripes", "k", "a", "k", "towers", "ends", 95, "beacon", "waves", "bright", "checks", "b", "crest"],
  Krewe: ["bowl", 29, 0, 24, 15, "canopy", "dome", "b", "panels", "g", "mixed", "a", "b", "a", "ring", "center", 100, "none", "bands", "deep", "slashes", "a", "crest"],
  Storm: ["sidelines", 28, 0, 24, 45, "canopy", "quilt", "s", "ribs", "s", "checks", "a", "s", "a", "banks", "corners", 120, "masts", "waves", "bright", "frame", "a", "crest"],
  Scorpions: ["bowl", 27, 8, 21, 30, "wings", "quilt", "b", "panels", "#b77b57", "fade", "b", "a", "a", "banks", "ends", 105, "rocks", "wide", "dry", "bare", "a", "huge"],
  Tremors: ["horseshoe", 27, 9, 20, 40, "sails", "quilt", "l", "glass", "a", "rings", "a", "b", "b", "masts", "corners", 130, "palms", "diagonal", "bright", "checks", "b", "crest"],
  Goldmen: ["horseshoe", 28, 8, 22, 70, "canopy", "truss", "g", "glass", "k", "stripes", "k", "g", "a", "banks", "one", 115, "bridge", "bands", "natural", "frame", "k", "crest"],
  Sasquatch: ["horseshoe", 28, 7, 25, 40, "arches", "glass", "w", "ribs", "a", "one", "b", "a", "a", "banks", "one", 105, "pines", "wide", "deep", "plain", "a", "huge"],
};
/**
 * The real buildings, for NFL mode: 30 of them for 32 clubs. As near as this game's parts go: how many decks, how they fall
 * away behind the end zones, what is overhead, the colour of the seats and the walls, and what stands outside.
 */
const REAL: Record<string, Row> = {
  BUF: ["bowl", 30, 8, 24, 10, "canopy", "dome", "k", "brick", "#8c9196", "one", "b", "a", "a", "ring", "ends", 130, "none", "bands", "natural", "frame", "a", "crest"],
  MIA: ["bowl", 30, 9, 22, 5, "sails", "glass", "w", "columns", "w", "one", "a", "b", "a", "masts", "corners", 125, "palms", "bands", "bright", "frame", "a", "crest"],
  NE: ["horseshoe", 30, 10, 26, 40, "open", "dome", "s", "glass", "s", "one", "a", "s", "a", "towers", "ends", 140, "lighthouse", "wide", "deep", "frame", "a", "crest"],
  NYJ: ["bowl", 30, 10, 28, 5, "open", "dome", "s", "ribs", "s", "grey", "s", "s", "#0f4a37", "ring", "corners", 130, "none", "bands", "deep", "frame", "a", "crest"],
  BAL: ["bowl", 30, 10, 26, 55, "open", "dome", "a", "brick", "#8a4f3d", "one", "a", "a", "a", "banks", "ends", 125, "none", "wide", "deep", "frame", "a", "crest"],
  CIN: ["horseshoe", 29, 8, 26, 60, "canopy", "dome", "w", "ribs", "w", "one", "#33363a", "b", "k", "banks", "ends", 110, "bridge", "bands", "deep", "slashes", "a", "crest"],
  CLE: ["horseshoe", 30, 8, 24, 35, "open", "dome", "s", "ribs", "s", "one", "b", "b", "a", "banks", "ends", 140, "none", "bands", "natural", "bare", "b", "none"],
  PIT: ["horseshoe", 31, 8, 26, 75, "open", "dome", "k", "ribs", "#4a4f55", "one", "b", "b", "k", "banks", "one", 125, "bridge", "bands", "natural", "slashes", "b", "crest"],
  HOU: ["bowl", 30, 10, 27, 20, "wings", "truss", "s", "glass", "s", "two", "a", "b", "a", "ring", "ends", 150, "none", "wide", "deep", "frame", "a", "crest"],
  IND: ["horseshoe", 28, 9, 24, 35, "wings", "truss", "s", "brick", "#a5694a", "one", "a", "a", "a", "ring", "corners", 115, "none", "bands", "bright", "frame", "a", "crest"],
  JAX: ["horseshoe", 30, 9, 24, 60, "open", "dome", "s", "ribs", "s", "one", "a", "k", "k", "towers", "ends", 150, "bridge", "bands", "bright", "frame", "a", "crest"],
  TEN: ["sidelines", 30, 9, 28, 30, "open", "dome", "s", "ribs", "s", "one", "b", "a", "b", "banks", "ends", 125, "bridge", "bands", "natural", "frame", "b", "crest"],
  DEN: ["bowl", 30, 9, 28, 50, "open", "dome", "s", "glass", "s", "one", "b", "a", "b", "banks", "ends", 135, "rocks", "bands", "natural", "frame", "a", "crest"],
  KC: ["bowl", 32, 5, 28, 85, "open", "dome", "w", "ribs", "#c9c4b8", "one", "a", "b", "a", "banks", "ends", 125, "none", "wide", "natural", "slashes", "a", "crest"],
  LV: ["horseshoe", 28, 10, 24, 30, "halo", "glass", "k", "glass", "k", "one", "#2a2d31", "k", "k", "ring", "corners", 115, "torch", "wide", "deep", "frame", "k", "crest"],
  LAC: ["bowl", 30, 10, 26, 15, "sails", "glass", "w", "glass", "w", "mixed", "s", "w", "#23272c", "masts", "center", 150, "palms", "bands", "bright", "frame", "a", "crest"],
  DAL: ["bowl", 29, 10, 28, 10, "arches", "spine", "s", "glass", "s", "one", "#7d8790", "s", "a", "ring", "center", 150, "none", "bands", "deep", "frame", "a", "huge"],
  NYG: ["bowl", 30, 10, 28, 5, "open", "dome", "s", "ribs", "s", "grey", "s", "s", "#12306e", "ring", "corners", 130, "none", "bands", "deep", "frame", "a", "crest"],
  PHI: ["horseshoe", 30, 9, 26, 55, "wings", "dome", "a", "brick", "#7d4b3c", "one", "a", "a", "a", "banks", "ends", 125, "none", "wide", "natural", "frame", "a", "crest"],
  WAS: ["bowl", 31, 9, 26, 35, "open", "dome", "a", "columns", "c", "two", "a", "b", "a", "towers", "ends", 110, "none", "bands", "natural", "slashes", "a", "crest"],
  CHI: ["sidelines", 28, 8, 24, 20, "open", "glass", "s", "columns", "c", "one", "#2c3e57", "b", "a", "masts", "ends", 100, "wheel", "bands", "natural", "frame", "a", "crest"],
  DET: ["horseshoe", 28, 9, 22, 30, "wings", "truss", "s", "brick", "#7a4a3a", "one", "a", "a", "a", "ring", "ends", 140, "none", "bands", "bright", "frame", "a", "crest"],
  GB: ["bowl", 32, 5, 12, 55, "open", "dome", "a", "brick", "#7b4a37", "one", "a", "b", "a", "banks", "ends", 125, "pines", "bands", "natural", "slashes", "a", "small"],
  MIN: ["bowl", 28, 10, 24, 20, "wings", "glass", "k", "glass", "k", "one", "a", "a", "a", "ring", "ends", 140, "none", "bands", "deep", "frame", "a", "crest"],
  ATL: ["bowl", 28, 10, 26, 10, "halo", "petals", "s", "panels", "s", "one", "a", "k", "k", "ring", "center", 150, "wheel", "bands", "deep", "frame", "k", "crest"],
  CAR: ["bowl", 30, 9, 26, 20, "open", "dome", "k", "columns", "k", "one", "a", "a", "k", "towers", "ends", 130, "none", "bands", "deep", "frame", "a", "crest"],
  NO: ["bowl", 30, 8, 28, 0, "canopy", "dome", "g", "panels", "#b79c6b", "mixed", "a", "s", "k", "ring", "ends", 145, "none", "bands", "deep", "slashes", "k", "crest"],
  TB: ["bowl", 30, 8, 24, 65, "open", "dome", "s", "columns", "c", "one", "a", "a", "b", "towers", "ends", 140, "masts", "bands", "bright", "frame", "b", "crest"],
  ARI: ["bowl", 28, 9, 24, 15, "wings", "quilt", "s", "panels", "#b9bdc0", "one", "a", "a", "a", "ring", "ends", 125, "rocks", "bands", "bright", "frame", "a", "crest"],
  LAR: ["bowl", 30, 10, 26, 15, "sails", "glass", "w", "glass", "w", "mixed", "s", "w", "#23272c", "masts", "center", 150, "palms", "bands", "bright", "frame", "a", "crest"],
  SF: ["sidelines", 32, 9, 22, 20, "open", "dome", "w", "glass", "w", "one", "a", "a", "a", "banks", "ends", 130, "none", "bands", "bright", "frame", "a", "crest"],
  SEA: ["horseshoe", 29, 9, 26, 70, "arches", "dome", "w", "ribs", "w", "one", "a", "b", "a", "banks", "one", 125, "none", "bands", "deep", "frame", "a", "crest"],
};
interface Club { id?: number; abbr?: string; nfl?: boolean; name: string; market?: "Small" | "Medium" | "Large"; arena?: Partial<StadiumDesign> }
/** The building a club had before anybody drew another: its own, or for a new club one put together from its number. */
export function homeOf(t: Club): StadiumDesign {
  if (t.nfl && REAL[t.abbr ?? ""]) return built(REAL[t.abbr!]);
  if (HOMES[t.name]) return built(HOMES[t.name]);
  const r = rngFor("stadium", t.id ?? 0, t.name);
  const names = Object.keys(HOMES);
  const from = () => built(HOMES[names[Math.floor(r() * names.length)]]);
  const [a, b, c, d] = [from(), from(), from(), from()];
  return { ...a, roof: b.roof, indoor: c.indoor, facade: d.facade, seats: b.seats, seatA: "a", seatB: "b", wall: "a", landmark: c.landmark, mow: d.mow, zones: b.zones, zoneInk: "a", screens: d.screens };
}
/** What can be painted in an end zone: letters, digits and a few marks, up to sixteen of them. */
export const wordOf = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9 .&'-]/g, "").replace(/ +/g, " ").trim().slice(0, 16);
/** The color the fans were asked to wear, or null when they wear what they like. */
export function wornBy(d: StadiumDesign, colors: readonly [string, string]): string | null {
  switch (d.crowd) { case "main": return colors[0]; case "second": return colors[1]; case "white": return "#ECEDE8"; case "black": return "#17191B"; case "own": return inkHex(d.crowdInk ?? "a", colors); default: return null; }
}
/** Anything that isn't a sound design is left out. */
export function readStadium(v: unknown): Partial<StadiumDesign> | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const x = v as Record<string, unknown>, out: Record<string, unknown> = {};
  for (const [k, c] of Object.entries(CHOICES)) if (c.is(x[k])) out[k] = x[k];
  for (const [k, [lo, hi]] of Object.entries(SPANS)) if (typeof x[k] === "number" && Number.isFinite(x[k])) out[k] = Math.min(hi, Math.max(lo, Math.round(x[k] as number)));
  for (const k of INKS) if (inkOk(x[k])) out[k] = x[k];
  for (const k of ["wordA", "wordB"] as const) if (typeof x[k] === "string") { const w = wordOf(x[k] as string); if (w) out[k] = w; }
  return Object.keys(out).length ? (out as Partial<StadiumDesign>) : undefined;
}
/** What the club plays in today. */
export const stadiumOf = (t: Club): StadiumDesign => ({ ...homeOf(t), ...readStadium(t.arena) });
export const surpriseStadium = (seed: number): StadiumDesign => {
  const r = rngFor("any stadium", seed), pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)], span = ([a, b]: readonly [number, number]) => Math.round(a + r() * (b - a));
  const inks: Ink[] = ["a", "a", "b", "w", "k", "s", "d"];
  return { shape: pick(SHAPES), lower: span([24, 32]), club: r() < 0.5 ? 0 : span([6, 10]), upper: span([10, 30]), dip: span(SPANS.dip), roof: pick(ROOFS), indoor: pick(INDOORS), roofInk: pick(inks), facade: pick(FACADES), steel: pick(inks), seats: pick(SEATS), seatA: pick(["a", "a", "b", "s"] as Ink[]), seatB: pick(inks), wall: pick(["a", "b", "k", "d"] as Ink[]), lights: pick(LIGHTS), screens: pick(SCREENS), screenSize: span([80, 150]), landmark: pick(LANDMARKS), mow: pick(MOWS), grass: pick(GRASSES.slice(0, 4)), zones: pick(ZONES), zoneInk: pick(["a", "a", "b", "k"] as Ink[]), mid: pick(MIDS.slice(0, 3)) };
};
/** How many people fit, near enough to print. */
export const capacityOf = (d: StadiumDesign, indoors: boolean): number => {
  const around = indoors || d.shape === "bowl" ? 1 : d.shape === "horseshoe" ? 0.86 : 0.7;
  return Math.round(((d.lower * 1050 + d.club * 1150 + d.upper * 1250 * (1 - d.dip / 260)) * around) / 100) * 100;
};
export const inkOf = (i: Ink, colors: readonly [string, string]): string => inkHex(i, colors);
