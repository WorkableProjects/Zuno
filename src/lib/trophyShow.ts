/**
 * The animation of a trophy the admin made: a short list of layers on a timeline, kept as text with the trophy itself, so whoever
 * has the trophy has its animation too. It comes from the network, so nothing is played that cleanShow has not gone through.
 */
export const LAYERS = {
  cup: "The trophy", word: "Words", rays: "Light rays", glow: "Glow", rings: "Shock rings", flash: "Flash", shards: "Shards", confetti: "Confetti", petals: "Petals", swarm: "Its picture, many times",
  embers: "Embers", snow: "Snow", bubbles: "Bubbles", stars: "Flying through stars", beams: "Searchlights", bolts: "Lightning", curtain: "Curtain", grid: "Neon floor", tiles: "Falling tiles", shake: "Shake",
} as const;
export type LayerKind = keyof typeof LAYERS;
export const CUP_MOVES = { drop: "Drops and bounces", rise: "Rises", slam: "Slams in", spin: "Spins up", flip: "Flips like a coin", roll: "Rolls in", grow: "Grows", halves: "Two halves meet", sway: "Is lowered on a rope" } as const;
export const WORD_MOVES = { pop: "Pop", type: "Typed", fall: "Fall into place", wave: "Wave", zoom: "From far away", stamp: "Stamped" } as const;
export const SOUNDS = { none: "Silent", bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", secret: "Secret", god: "God", level: "Level up" } as const;
export type ShowSound = keyof typeof SOUNDS;

export interface ShowLayer {
  k: LayerKind;
  /** When it begins and how long it takes, in seconds. */
  t: number; d: number;
  color: string;
  /** Size and amount, 1 to 10. */
  s: number; n: number;
  /** How a cup or a word comes in. */
  m?: string;
  word?: string;
}
export interface TrophyShow { len: number; from: string; to: string; sound: ShowSound; at: number; layers: ShowLayer[] }

export const MAX_LAYERS = 14, MIN_LEN = 2, MAX_LEN = 12, WORD_MAX = 24, SHOW_MAX = 2600;
const r1 = (v: number) => Math.round(v * 20) / 20;
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? r1(Math.min(hi, Math.max(lo, v))) : or);
const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or);
const own = (o: object, k: unknown): k is string => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

/** A well-formed show, or null. Exactly one layer is the trophy. */
export function cleanShow(raw: unknown): TrophyShow | null {
  let v = raw;
  if (typeof v === "string") {
    if (v.length > SHOW_MAX) return null;
    try { v = JSON.parse(v); } catch { return null; }
  }
  if (!v || typeof v !== "object" || !Array.isArray((v as TrophyShow).layers)) return null;
  const o = v as Record<string, unknown>, len = num(o.len, MIN_LEN, MAX_LEN, 5);
  let cup = false;
  const layers = (o.layers as Array<Record<string, unknown> | null>).slice(0, 40).flatMap((l): ShowLayer[] => {
    if (!l || !own(LAYERS, l.k) || (l.k === "cup" && cup)) return [];
    if (l.k === "cup") cup = true;
    const t = num(l.t, 0, len - 0.2, 0), base: ShowLayer = { k: l.k as LayerKind, t, d: num(l.d, 0.2, len - t, Math.min(1, len - t)), color: hex(l.color, "#ffffff"), s: Math.round(num(l.s, 1, 10, 5)), n: Math.round(num(l.n, 1, 10, 5)) };
    if (l.k === "cup") return [{ ...base, m: own(CUP_MOVES, l.m) ? l.m : "drop" }];
    if (l.k === "word") { const word = typeof l.word === "string" ? l.word.slice(0, WORD_MAX) : ""; return word.trim() ? [{ ...base, m: own(WORD_MOVES, l.m) ? l.m : "pop", word }] : []; }
    return [base];
  }).slice(0, MAX_LAYERS);
  if (!layers.some((l) => l.k === "cup")) return null;
  return { len, from: hex(o.from, "#1b2a4a"), to: hex(o.to, "#05070d"), sound: own(SOUNDS, o.sound) ? (o.sound as ShowSound) : "gold", at: num(o.at, 0, len, 0), layers };
}
export const packShow = (s: TrophyShow): string => JSON.stringify(s);

const L = (k: LayerKind, t: number, d: number, color = "#ffffff", s = 5, n = 5, m?: string, word?: string): ShowLayer => ({ k, t, d, color, s, n, ...(m ? { m } : {}), ...(word ? { word } : {}) });
/** Somewhere to start. Every one is a show of its own, not the same one in another color. */
export const PRESETS: Record<string, { name: string; show: TrophyShow }> = {
  opening: { name: "Opening night", show: { len: 6, from: "#4a1220", to: "#0a0306", sound: "gold", at: 1.4, layers: [L("beams", 1.2, 4.6, "#ffe9b8", 6, 4), L("glow", 1.4, 4, "#ffcf6b", 6), L("cup", 1, 1.2, "#ffffff", 5, 5, "rise"), L("curtain", 0, 1.8, "#a3162c", 5, 7), L("petals", 2.2, 3.4, "#ff5f7a", 5, 5), L("word", 2.4, 1, "#ffe9b8", 5, 5, "pop", "Bravo")] } },
  meteor: { name: "Meteor strike", show: { len: 5, from: "#3a1a0c", to: "#070303", sound: "platinum", at: 0, layers: [L("stars", 0, 1.1, "#ffd9a8", 5, 8), L("rays", 1, 3.6, "#ff8a3d", 6, 6), L("cup", 0.5, 0.6, "#ffffff", 6, 5, "slam"), L("flash", 1, 0.6, "#fff1d6"), L("shake", 1, 0.8, "#ffffff", 8), L("shards", 1, 1.8, "#ff7a2f", 7, 8), L("rings", 1, 1.4, "#ffb35c", 8, 4), L("embers", 1.4, 3.4, "#ff9a4a", 5, 7)] } },
  arcade: { name: "Arcade", show: { len: 6, from: "#2a0f4d", to: "#06040f", sound: "level", at: 1.6, layers: [L("grid", 0, 6, "#ff3ea5", 5, 5), L("tiles", 0, 1.6, "#22e1ff", 5, 6), L("cup", 1.2, 1.2, "#ffffff", 5, 5, "flip"), L("rings", 2, 1.2, "#22e1ff", 6, 3), L("word", 0.2, 1.4, "#ffe14d", 5, 5, "type", "New high score"), L("swarm", 2.4, 3, "#ff3ea5", 5, 4)] } },
  deep: { name: "From the deep", show: { len: 7, from: "#0d5c74", to: "#02131d", sound: "silver", at: 2, layers: [L("bubbles", 0, 6.6, "#bff0ff", 5, 7), L("beams", 0.4, 6, "#7fe3ff", 4, 3), L("cup", 0.8, 2.6, "#ffffff", 5, 5, "rise"), L("glow", 2.4, 4, "#7fe3ff", 6), L("word", 3.4, 1.6, "#d8f7ff", 5, 5, "wave", "Found it")] } },
  storm: { name: "Struck by lightning", show: { len: 5.5, from: "#28304a", to: "#04060c", sound: "secret", at: 0.6, layers: [L("bolts", 0.4, 0.8, "#cfe4ff", 6, 4), L("bolts", 1.6, 0.9, "#ffffff", 9, 6), L("flash", 1.7, 0.5, "#e6f0ff"), L("cup", 1.7, 0.5, "#ffffff", 6, 5, "slam"), L("shake", 1.7, 0.9, "#ffffff", 7), L("snow", 0, 5.4, "#9fb8dd", 3, 8), L("word", 2.6, 0.7, "#ffffff", 5, 5, "stamp", "Unstoppable")] } },
  winter: { name: "First snow", show: { len: 7, from: "#7fa8cf", to: "#1b2c4b", sound: "bronze", at: 1, layers: [L("snow", 0, 7, "#ffffff", 6, 9), L("glow", 1, 5, "#ffffff", 7), L("cup", 0.8, 2.2, "#ffffff", 5, 5, "sway"), L("word", 3, 1.2, "#ffffff", 5, 5, "fall", "Merry whatever")] } },
  puzzle: { name: "Two halves", show: { len: 5, from: "#24402c", to: "#07100a", sound: "gold", at: 0.9, layers: [L("cup", 0.2, 1, "#ffffff", 6, 5, "halves"), L("flash", 1, 0.5, "#eaffd6"), L("rings", 1, 1.3, "#9cf07a", 7, 4), L("confetti", 1, 3.4, "#9cf07a", 5, 8), L("word", 1.6, 1, "#eaffd6", 5, 5, "zoom", "Together")] } },
  quiet: { name: "Quiet one", show: { len: 4.5, from: "#2b2b30", to: "#0c0c0f", sound: "bronze", at: 0.4, layers: [L("glow", 0.4, 3.8, "#f6e7c8", 7), L("cup", 0.2, 1.8, "#ffffff", 4, 5, "grow"), L("word", 1.6, 1.6, "#f6e7c8", 4, 5, "type", "Thank you.")] } },
};
export const newLayer = (k: LayerKind, len: number): ShowLayer => L(k, Math.min(1, len - 1), k === "flash" || k === "shake" ? 0.6 : Math.min(2.5, len - 1), "#ffd23f", 5, 5, k === "word" ? "pop" : k === "cup" ? "drop" : undefined, k === "word" ? "Well played" : undefined);

const HUES = ["#ff5d8f", "#ffd23f", "#3ddc97", "#4cc9f0", "#a877f0", "#ff8a3d", "#f4f4f4", "#ff4d4d"], NIGHTS = [["#1b2a4a", "#05070d"], ["#3d1230", "#0b0308"], ["#123d33", "#030c0a"], ["#3f2a10", "#0c0703"], ["#2b1a52", "#07040f"], ["#3a3a40", "#0b0b0d"]];
/** Something nobody has seen: a lead-in, a hit, and what is left in the air. */
export function surprise(rnd: () => number = Math.random): TrophyShow {
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length)], [from, to] = pick(NIGHTS), main = pick(HUES), other = pick(HUES.filter((h) => h !== main)), hit = r1(1 + rnd() * 1.2), len = r1(hit + 3.2 + rnd() * 1.5);
  const lead = pick(["stars", "tiles", "curtain", "grid", "bolts"] as const), air = pick(["embers", "snow", "bubbles", "petals", "confetti", "swarm"] as const), size = () => 4 + Math.floor(rnd() * 5);
  return cleanShow({ len, from, to, sound: pick(["silver", "gold", "platinum", "secret", "level"]), at: Math.max(0, hit - 1), layers: [
    ...(rnd() < 0.6 ? [L(pick(["rays", "beams", "glow"] as const), hit, len - hit, main, size(), size())] : []), ...(lead === "curtain" ? [] : [L(lead, 0, lead === "grid" ? len : hit + 0.4, other, size(), size())]),
    L("cup", Math.max(0, hit - 0.8), 0.9 + rnd() * 0.6, "#ffffff", 5, 5, pick(Object.keys(CUP_MOVES))), ...(lead === "curtain" ? [L("curtain", 0, hit + 0.3, other, 5, 7)] : []),
    L(pick(["shards", "rings", "confetti"] as const), hit, 1.6, main, size(), size()), ...(rnd() < 0.5 ? [L("flash", hit, 0.5, "#ffffff")] : []), ...(rnd() < 0.5 ? [L("shake", hit, 0.7, "#ffffff", size())] : []), L(air, hit + 0.3, len - hit - 0.4, other, size(), size()),
  ] })!;
}

/** The picture on a made trophy: lines somebody drew (an SVG path in a 24 by 24 square), or a small picture somebody sent. */
export const ART_MAX = 20000;
export const isDrawing = (art: string) => /^[ML0-9 .-]+$/.test(art);
export const cleanArt = (v: unknown): string | undefined => (typeof v === "string" && v.length <= ART_MAX && ((v.startsWith("M") && isDrawing(v)) || /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(v)) ? v : undefined);
