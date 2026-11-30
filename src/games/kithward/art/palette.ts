/**
 * "Lamplit Pixel" palette (ART_STYLE §3). Every pixel in the game is one of these. Ramps run dark → light.
 * Keys are `<ramp><step>`; Ink and Pure have one step and no number.
 */
export const PALETTE = {
  ink: "#1A1626",
  night0: "#24223A", night1: "#33355A", night2: "#4A5584",
  water0: "#1E4D6B", water1: "#2B7A8F", water2: "#4FB0B0", water3: "#9AE0D0",
  leaf0: "#1F3D2E", leaf1: "#2E6B3A", leaf2: "#5A9B3E", leaf3: "#A6CF58",
  earth0: "#3B2A2A", earth1: "#6B4632", earth2: "#A06A3E", earth3: "#D9A066",
  stone0: "#4A4B57", stone1: "#76788A", stone2: "#A9AAB8", stone3: "#DADBE5",
  lamp0: "#8C3A1E", lamp1: "#D4632A", lamp2: "#F2A23A", lamp3: "#FFD878",
  bloom0: "#6B2E4F", bloom1: "#B04A6E", bloom2: "#E88AA0",
  hum0: "#4A3A8C", hum1: "#7A68D0", hum2: "#BFB2F5",
  paper0: "#F4E9D4", paper1: "#E3D2B0",
  pure: "#FFFFFF",
} as const;

export type PaletteKey = keyof typeof PALETTE;
export const PALETTE_KEYS = Object.keys(PALETTE) as PaletteKey[];
export const isPaletteKey = (k: string): k is PaletteKey => k in PALETTE;
export const hex = (k: PaletteKey): string => PALETTE[k];

/** Affinity key colours (ART_STYLE §3): [main, light]. */
export const AFFINITY_COLORS = {
  ember: ["lamp1", "lamp3"],
  tide: ["water1", "water3"],
  bloom: ["bloom1", "leaf2"],
  gale: ["paper1", "water3"],
  stone: ["stone1", "stone3"],
  hum: ["hum1", "hum2"],
} as const satisfies Record<string, readonly [PaletteKey, PaletteKey]>;

/** A palette remap: swaps keys for other keys (time of day, Lamplit, hit flash). Never introduces new colours. */
export type Remap = Partial<Record<PaletteKey, PaletteKey>>;

const ALL_TO = (to: PaletteKey): Remap => Object.fromEntries(PALETTE_KEYS.map((k) => [k, to])) as Remap;
export const REMAPS = {
  /** Hit flash: everything but the outline goes Pure. */
  flash: { ...ALL_TO("pure"), ink: "ink" } as Remap,
  /** Silhouette (Fieldbook unseen, ripening pulse). */
  silhouette: ALL_TO("ink"),
  /** Faint fade: one step toward Night. */
  faint: { ...ALL_TO("night1"), ink: "night0", pure: "night2", paper0: "night2", lamp3: "night2", stone3: "night2", water3: "night2", leaf3: "night2" } as Remap,
  /** Lamplit variant: warm the mid-tones toward lamp light. */
  lamplit: { stone1: "lamp1", stone2: "lamp2", water1: "lamp1", water2: "lamp2", leaf1: "lamp1", leaf2: "lamp2", bloom1: "lamp1", hum1: "lamp1", earth2: "lamp2", paper1: "lamp3" } as Remap,
  /** An unlit lantern: flame colours go cold stone. */
  unlit: { lamp1: "stone0", lamp2: "stone1", lamp3: "stone2" } as Remap,
  /** Outdoor props placed indoors: their grass base reads as flagstone. */
  onStone: { leaf0: "stone0", leaf1: "stone1", leaf2: "stone2", leaf3: "stone3" } as Remap,
  /** Time of day, applied to the world (not the UI). Day is identity. */
  dawn: { leaf3: "lamp3", water3: "bloom2", stone3: "paper0", paper0: "lamp3" } as Remap,
  day: {} as Remap,
  dusk: { leaf3: "leaf2", leaf2: "leaf1", water3: "water2", stone3: "stone2", paper0: "earth3", earth3: "lamp2", pure: "lamp3" } as Remap,
  night: { leaf3: "leaf1", leaf2: "leaf1", leaf1: "leaf0", water3: "water1", water2: "water1", water1: "water0", stone3: "stone1", stone2: "stone1", stone1: "stone0", earth3: "earth1", earth2: "earth1", earth1: "earth0", paper0: "night2", paper1: "night1", bloom2: "bloom1", lamp3: "lamp3", pure: "lamp3" } as Remap,
} satisfies Record<string, Remap>;

export const applyRemap = (k: PaletteKey, r: Remap | undefined): PaletteKey => (r && r[k]) || k;
