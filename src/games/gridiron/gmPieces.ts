/**
 * Gear a player builds himself, one thing at a time: a facemask bar by bar, a pair of gloves, a visor. A piece is the ordinary
 * settings of that thing (gmGear) plus what only the bench can set, which travels as `made` in what a man wears.
 */
import { COLORS, type Gear, type GearColor, type GearKey } from "./gmGear";

export const KINDS = ["mask", "visor", "mouth", "gloves", "sleeves", "socks", "cleats", "towel"] as const;
export type Kind = (typeof KINDS)[number];
export interface MaskMade { bars: number; low: number; high: number; thick: number; uprights: "none" | "center" | "pair" | "three" | "sides"; brow: "none" | "center" | "pair"; loops: boolean; second: GearColor; where: "none" | "every" | "uprights" }
export interface VisorMade { color: GearColor; second: GearColor; dark: number; shine: number; tall: number }
export interface MouthMade { teeth: boolean; second: GearColor }
export interface GlovesMade { palm: GearColor; tips: boolean; tipColor: GearColor; panel: "none" | "bar" | "full"; panelColor: GearColor; scale: number }
export interface SleevesMade { hem: GearColor; scale: number }
export interface SocksMade { color: GearColor; second: GearColor; bands: number; width: number; tall: number }
export interface CleatsMade { sole: GearColor; laces: GearColor; mark: "none" | "flash" | "bars" | "wing"; markColor: GearColor; toe: boolean; toeColor: GearColor; scale: number }
export interface TowelMade { second: GearColor; stripes: number; long: number; wide: number }
export interface Made { mask?: MaskMade; visor?: VisorMade; mouth?: MouthMade; gloves?: GlovesMade; sleeves?: SleevesMade; socks?: SocksMade; cleats?: CleatsMade; towel?: TowelMade }

export type Dial = { key: string; label: string; /** Only while another dial says so. */ when?: (made: Record<string, unknown>) => boolean } & (
  | { type: "color"; start: GearColor }
  | { type: "pick"; start: string; options: Record<string, string> }
  | { type: "slide"; start: number; low: number; high: number; step: number; ends?: [string, string] }
  | { type: "flag"; start: boolean });
interface Bench { name: string; /** What one is called when nobody names it. */ one: string; /** Which shelf of the locker it hangs on, and where the camera looks. */ shelf: number; look: "face" | "hands" | "arms" | "feet" | "waist"; /** Its ordinary settings, and what they start as. */ base: Partial<Gear>; /** Settings that would take it off, or leave nothing to see. */ not?: Partial<Record<GearKey, readonly string[]>>; dials: Dial[] }
const color = (key: string, label: string, start: GearColor, when?: Dial["when"]): Dial => ({ type: "color", key, label, start, when });
const slide = (key: string, label: string, start: number, low = 0, high = 1, step = 0.05, ends?: [string, string]): Dial => ({ type: "slide", key, label, start, low, high, step, ends });
const pick = (key: string, label: string, start: string, options: Record<string, string>): Dial => ({ type: "pick", key, label, start, options });
const flag = (key: string, label: string, start: boolean): Dial => ({ type: "flag", key, label, start });
const size = slide("scale", "Size of the pattern", 1, 0.4, 2, 0.1, ["Large", "Small"]);
export const BENCH: Record<Kind, Bench> = {
  mask: { name: "Facemask", one: "Facemask", shelf: 0, look: "face", base: { maskColor: "black" }, dials: [
    slide("bars", "Bars across", 3, 1, 5, 1), slide("low", "Lowest bar", 0.3, 0, 1, 0.05, ["Low", "High"]), slide("high", "Highest bar", 0.6, 0, 1, 0.05, ["Low", "High"]), slide("thick", "Thickness", 1, 0.6, 1.7, 0.1, ["Thin", "Thick"]),
    pick("uprights", "Bars up and down", "pair", { none: "None", center: "One in the middle", pair: "Two", three: "Three", sides: "Out at the sides" }), pick("brow", "Up to the brow", "none", { none: "Open", center: "One bar", pair: "Two bars" }), flag("loops", "Side loops", true),
    pick("where", "Second color on", "none", { none: "Nothing", every: "Every other bar", uprights: "The uprights" }), color("second", "Second color", "team", (m) => m.where !== "none"),
  ] },
  visor: { name: "Visor", one: "Visor", shelf: 0, look: "face", base: { visor: "smoke" }, not: { visor: [] }, dials: [color("color", "Tint at the bottom", "blue"), color("second", "Tint at the top", "pink"), slide("dark", "Darkness", 0.75, 0, 1, 0.05, ["Clear", "Blacked out"]), slide("shine", "Mirror", 0.6, 0, 1, 0.05, ["Dull", "Mirror"]), slide("tall", "Height", 1, 0, 1, 0.05, ["Half", "Full"])] },
  mouth: { name: "Mouthpiece", one: "Mouthpiece", shelf: 0, look: "face", base: { mouth: "lip", mouthColor: "white" }, not: { mouth: ["none", "hanging"] }, dials: [flag("teeth", "Teeth", true), color("second", "Second color", "black", (m) => m.teeth === true)] },
  gloves: { name: "Gloves", one: "Gloves", shelf: 1, look: "hands", base: { gloves: "both", gloveStyle: "chevrons", gloveColor: "black", gloveTrim: "white", gloveCuff: "strap" }, not: { gloves: ["none"], gloveStyle: ["palm"] }, dials: [size, color("palm", "Palm", "white"), pick("panel", "Knuckles", "bar", { none: "Plain", bar: "A bar", full: "A full panel" }), color("panelColor", "Knuckle color", "team", (m) => m.panel !== "none"), flag("tips", "Colored fingertips", true), color("tipColor", "Fingertip color", "team", (m) => m.tips === true)] },
  sleeves: { name: "Arm sleeves", one: "Sleeve", shelf: 1, look: "arms", base: { sleeves: "both", sleeveStyle: "bands", sleeveColor: "black", sleeveTrim: "team", sleeveLength: "full" }, not: { sleeves: ["none"] }, dials: [size, color("hem", "Hem", "white")] },
  socks: { name: "Socks", one: "Socks", shelf: 2, look: "feet", base: {}, dials: [color("color", "Color", "white"), slide("tall", "Height", 0.6, 0, 1, 0.05, ["Ankle", "Knee"]), slide("bands", "Stripes", 2, 0, 4, 1), slide("width", "Width of the stripes", 0.4, 0, 1, 0.05, ["Thin", "Wide"]), color("second", "Stripe color", "team", (m) => Number(m.bands) > 0)] },
  cleats: { name: "Cleats", one: "Cleats", shelf: 2, look: "feet", base: { cleats: "low", cleatStyle: "solid", cleatColor: "white", accent: "team" }, not: { cleats: ["taped"], cleatStyle: ["toe"] }, dials: [size, color("sole", "Sole", "black"), color("laces", "Laces", "white"), pick("mark", "Mark on the side", "bars", { none: "None", flash: "Flash", bars: "Bars", wing: "Wing" }), color("markColor", "Mark color", "team", (m) => m.mark !== "none"), flag("toe", "Toe cap", false), color("toeColor", "Toe cap color", "team", (m) => m.toe === true)] },
  towel: { name: "Towel", one: "Towel", shelf: 3, look: "waist", base: { towel: "front", towelColor: "white" }, not: { towel: ["none"] }, dials: [slide("stripes", "Stripes", 2, 0, 4, 1), color("second", "Stripe color", "team", (m) => Number(m.stripes) > 0), slide("long", "Length", 1, 0.5, 1.5, 0.05, ["Short", "Long"]), slide("wide", "Width", 1, 0.7, 1.3, 0.05, ["Narrow", "Wide"])] },
};

export const isColor = (x: unknown): x is GearColor => typeof x === "string" && ((COLORS as readonly string[]).includes(x) || /^#[0-9a-f]{6}$/i.test(x));
/** One thing's own settings, whole: whatever is missing or makes no sense is what the bench starts with. */
export function readKind(kind: Kind, v: unknown): Record<string, unknown> {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(BENCH[kind].dials.map((d) => {
    const y = x[d.key];
    if (d.type === "color") return [d.key, isColor(y) ? y : d.start];
    if (d.type === "pick") return [d.key, typeof y === "string" && Object.hasOwn(d.options, y) ? y : d.start];
    if (d.type === "flag") return [d.key, typeof y === "boolean" ? y : d.start];
    if (typeof y !== "number" || !Number.isFinite(y)) return [d.key, d.start];
    const near = d.low + Math.round((y - d.low) / d.step) * d.step;
    return [d.key, Math.round(Math.min(d.high, Math.max(d.low, near)) * 100) / 100];
  }));
}
export function readMade(v: unknown): Made | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const has = KINDS.filter((k) => { const x = (v as Record<string, unknown>)[k]; return !!x && typeof x === "object" && !Array.isArray(x); });
  return has.length ? (Object.fromEntries(has.map((k) => [k, readKind(k, (v as Record<string, unknown>)[k])])) as Made) : undefined;
}
/** What the bench starts with. */
export const freshPiece = (kind: Kind): Partial<Gear> => ({ ...BENCH[kind].base, made: { [kind]: readKind(kind, null) } as Made });
/** Only what belongs to that one thing, so that putting on gloves never changes a man's shoes. */
export function onlyKind(kind: Kind, gear: Partial<Gear>): Partial<Gear> {
  const out: Record<string, unknown> = { made: { [kind]: readKind(kind, gear.made?.[kind]) } };
  for (const [k, start] of Object.entries(BENCH[kind].base)) { const x = gear[k as GearKey]; out[k] = x === undefined || (typeof x === "string" && BENCH[kind].not?.[k as GearKey]?.includes(x)) ? start : x; }
  return out as Partial<Gear>;
}
