/**
 * Everything there is to choose about a coach beyond the first few things: what it can be, and what it is when nobody has said.
 * The plain values draw a coach the way coaches were drawn before there was a choice, so an old save opens as it was closed.
 */
/** A color somebody mixed himself. */
export type Hex = `#${string}`;
export const isHex = (v: unknown): v is Hex => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export const CLOTHS = ["first", "second", "black", "white", "gray", "navy", "charcoal", "royal", "sky", "red", "maroon", "orange", "gold", "green", "teal", "purple", "brown", "cream", "olive"] as const;
export type ClothName = (typeof CLOTHS)[number];
export type Cloth = ClothName | Hex;
/** A color of its own, or whatever the piece comes in. */
export type Dye = "cut" | Cloth;
export const CLOTH_INK: Record<Exclude<ClothName, "first" | "second">, string> = {
  black: "#17191C", white: "#ECEDE8", gray: "#7D838A", navy: "#1A2540", charcoal: "#3A3F45", royal: "#1F4FB5", sky: "#7FB2DE", red: "#B3202C", maroon: "#5E1826", orange: "#E2661C", gold: "#D3A02C", green: "#1F6B3F", teal: "#0F7377", purple: "#4B2C82", brown: "#5B3D27", cream: "#E4DAC2", olive: "#5C6140",
};

export const SKIN_TONES = ["#F0C8A6", "#E3B48C", "#D9A57C", "#C98F63", "#A06A42", "#8A5836", "#6B4028", "#5D3822"] as const;
export const HAIR_COLORS = ["#15110E", "#2A1D14", "#5A4632", "#8A5A2E", "#A8412A", "#C9A66B", "#8E8A85", "#D8D5CF"] as const;
export const HAIRS = ["bald", "short", "side", "swept", "curly", "long", "crew", "buzz", "fade", "waves", "afro", "rows", "locs", "bun", "flat", "slick", "spiky", "messy", "middle", "comb", "horseshoe", "mullet", "ponytail"] as const;
// The order of these is the order of the beards in field3d/layers.ts; 6 there is a player's own.
export const BEARDS = ["none", "stubble", "mustache", "goatee", "full", "long", "boxed", "chinstrap", "soul", "vandyke", "handlebar", "horseshoe", "chops", "balbo", "shadow"] as const;
export const GLASSES = ["none", "round", "square", "sport", "dark", "aviator", "rimless", "half", "browline", "shield"] as const;
export const HATS = ["none", "cap", "visor", "beanie", "bucket", "dad", "snapback", "trucker", "backwards", "knit", "earband", "straw", "fedora", "flatcap"] as const;
export const TOPS = ["polo", "quarterzip", "hoodie", "jacket", "vest", "suit", "tee", "longtee", "crew", "ziphoodie", "windbreaker", "puffer", "sweater", "buttonup"] as const;
export const BOTTOMS = ["khaki", "black", "navy", "gray", "white", "shorts", "charcoal", "stone", "olive", "brown", "denim", "first", "second"] as const;
export const SHOES = ["trainers", "white", "dress", "boots", "runners", "hightops", "turf", "loafers", "retro"] as const;
export const WATCHES = ["steel", "gold", "classic", "sport", "smart", "rosegold", "blackout", "chrono", "field", "digital", "dress"] as const;
export const WRISTS = ["none", "bracelet", "beads", "rubber", "sweatband", "sheet", "leather", "cord", "tape"] as const;
export const MANNERS = ["calm", "loud", "stern", "joker"] as const;

const five = [0, 4] as const;
/** From the least to the most of something, and where it is when nobody has touched it. */
export const DIALS = {
  shoulders: [...five, 2], belly: [...five, 2], neck: [...five, 2], posture: [...five, 2],
  chin: [...five, 2], cheeks: [...five, 2], forehead: [...five, 2], noseWide: [...five, 2], lips: [...five, 2], ears: [...five, 2], bags: [...five, 0], flush: [...five, 1],
  hairline: [...five, 1], volume: [...five, 2], sideburns: [...five, 1], hairGray: [...five, 0], beardLong: [...five, 1], beardGray: [...five, 0],
  fit: [...five, 2], topLong: [...five, 2], logoSize: [...five, 1], pantsFit: [...five, 2], brim: [...five, 2], hatHigh: [...five, 2], cardSize: [...five, 2], roam: [...five, 2],
} as const satisfies Record<string, readonly [number, number, number]>;

/** Lists to pick from. The first of each is what a coach has when nobody has said. */
export const PICKS = {
  lines: ["age", "none", "light", "deep", "carved"], marks: ["none", "freckles", "mole", "scar", "dimples"],
  brows: ["natural", "thin", "thick", "bushy", "arched", "flat", "none"], part: ["left", "right"],
  lens: ["cut", "clear", "dark", "blue", "amber", "rose", "mirror"], shades: ["none", "hat", "collar"],
  sleeve: ["cut", "long", "pushed", "three", "rolled", "short", "none"], collar: ["cut", "stand", "fold", "crew", "vee", "mock", "none"], zip: ["high", "mid", "low", "open"],
  pattern: ["cut", "plain", "shoulders", "sides", "chestband", "stripes", "thin", "pinstripe", "sash", "halves", "sleeves", "fade", "camo", "heather", "checks", "raglan"],
  under: ["cut", "none", "tee", "long", "mock", "collar", "hoodie"], hood: ["down", "up"], tie: ["stripe", "plain", "dots", "bow", "none"], lapel: ["none", "pin", "square", "both"],
  logoAt: ["heart", "right", "middle", "big", "sleeve", "none"], logoKind: ["logo", "word", "both"],
  pants: ["cut", "chino", "slacks", "joggers", "track", "jeans", "cargo", "shorts"], pantsStripe: ["none", "one", "three"], belt: ["none", "black", "brown", "tan", "white", "club"], socks: ["low", "white", "black", "club"],
  hatMark: ["logo", "word", "none"], headsetKind: ["both", "left", "right", "neck", "bud"], mic: ["right", "left"],
  cardKind: ["color", "plain", "folded", "clipboard", "book"], cardHand: ["right", "left"],
  watchHand: ["left", "right"], wristL: ["none", "bracelet", "beads", "rubber", "leather", "cord", "tape"], gloves: ["none", "black", "white", "gray", "club"],
  ringL: ["none", "band", "silver", "signet", "title"], ringR: ["none", "band", "silver", "signet", "title"], chain: ["none", "gold", "silver", "rope", "cross", "tags"],
  lanyard: ["none", "pass", "keys", "stopwatch"], pen: ["none", "ear", "collar", "hat"], mouth: ["none", "toothpick", "gum"], towel: ["none", "shoulder", "belt", "neck"], scarf: ["none", "scarf", "gaiter"],
  habit: ["own", "fold", "hips", "card", "chin", "clap", "ear"], weather: ["auto", "same"],
} as const satisfies Record<string, readonly string[]>;

/** Yes or no. */
export const SWITCHES = { tuck: false } as const satisfies Record<string, boolean>;
/** A color of its own, or the one the piece comes in. */
export const DYES = { trimColor: "cut", patternColor: "cut", underColor: "cut", tieColor: "cut", stripeColor: "cut", shoeColor: "cut", soleColor: "cut", brimColor: "cut", headsetColor: "cut", strapColor: "cut", whistleColor: "cut", lanyardColor: "cut", scarfColor: "cut", frameColor: "cut" } as const satisfies Record<string, "cut">;
/** An exact color of him: empty is the one picked from the row. */
export const TINTS = { skinHex: "", hairHex: "", beardHex: "", browHex: "", eyeHex: "" } as const satisfies Record<string, "">;

export type Extras = { [K in keyof typeof DIALS]: number } & { [K in keyof typeof PICKS]: (typeof PICKS)[K][number] } & { [K in keyof typeof SWITCHES]: boolean } & { [K in keyof typeof DYES]: Dye } & { [K in keyof typeof TINTS]: "" | Hex };
const first = <T extends object>(o: T) => o;
/** A coach with nothing chosen beyond the first few things. */
export const PLAIN: Extras = first({
  ...Object.fromEntries(Object.entries(DIALS).map(([k, v]) => [k, v[2]])), ...Object.fromEntries(Object.entries(PICKS).map(([k, v]) => [k, v[0]])), ...SWITCHES, ...DYES, ...TINTS,
} as unknown as Extras);

/** What belongs to a day and not to the man: a second outfit for the cold, the rain or the heat may change these. */
export const OUTFIT = ["hat", "hatColor", "brimColor", "hatMark", "brim", "hatHigh", "top", "topColor", "trimColor", "pattern", "patternColor", "fit", "topLong", "tuck", "sleeve", "collar", "zip", "under", "underColor", "hood", "tie", "tieColor", "lapel", "logoAt", "logoKind", "logoSize", "legs", "pants", "pantsFit", "pantsStripe", "stripeColor", "belt", "shoes", "shoeColor", "soleColor", "socks", "glasses", "lens", "shades", "gloves", "scarf", "scarfColor", "towel"] as const;
export const DAYS = ["cold", "rain", "heat"] as const;
export type Day = (typeof DAYS)[number];
