/** The coach creator, shelf by shelf: what is on each, what it is called, and when there is any point in showing it. */
import { BEARDS, BOTTOMS, CLOTHS, GLASSES, HAIR_COLORS, HAIRS, HATS, MANNERS, PICKS, SHOES, SKIN_TONES, TOPS, WATCHES, WRISTS } from "./gmCoachOptions";
import type { CoachLook } from "./gmCoachLook";

type Key = Exclude<keyof CoachLook, "like" | "days">;
/** `ink` is a color of cloth, `mix` lets you type in an exact one, and `tint` is the exact color that goes with a row of swatches. */
export interface Piece { key: Key; label: string; options?: readonly string[]; names?: Record<string, string>; swatches?: readonly string[]; range?: [number, number]; ends?: [string, string]; ink?: boolean; tint?: Key; when?: (l: CoachLook) => boolean }
export interface Shelf { name: string; look: "head" | "whole" | "arms" | "feet"; pieces: Piece[] }

const INK = { first: "Team color", second: "Second color", black: "Black", white: "White", gray: "Gray", navy: "Navy", charcoal: "Charcoal", royal: "Royal", sky: "Sky", red: "Red", maroon: "Maroon", orange: "Orange", gold: "Gold", green: "Green", teal: "Teal", purple: "Purple", brown: "Brown", cream: "Cream", olive: "Olive" };
const say = (s: string) => Object.fromEntries(s.split(", ").map((x) => x.split(": ") as [string, string]));
const dial = (key: Key, label: string, a: string, b: string, when?: Piece["when"]): Piece => ({ key, label, range: [0, 4], ends: [a, b], when });
const pick = (key: keyof typeof PICKS, label: string, names: string, when?: Piece["when"]): Piece => ({ key, label, options: PICKS[key], names: say(names), when });
const dye = (key: Key, label: string, own = "As it comes", when?: Piece["when"]): Piece => ({ key, label, options: ["cut", ...CLOTHS], names: { cut: own, ...INK }, ink: true, when });
const worn = (l: CoachLook) => l.hat !== "none", long = (l: CoachLook) => l.top !== "vest", haired = (l: CoachLook) => l.hair !== "bald", bearded = (l: CoachLook) => l.beard !== "none", suit = (l: CoachLook) => l.top === "suit", hooded = (l: CoachLook) => l.top === "hoodie" || l.top === "ziphoodie" || l.under === "hoodie";
const zipped = (l: CoachLook) => ["quarterzip", "jacket", "vest", "ziphoodie", "windbreaker", "puffer", "polo", "buttonup"].includes(l.top);

export const COACH_SHELVES: ReadonlyArray<Shelf> = [
  { name: "Body", look: "whole", pieces: [
    { key: "skin", label: "Skin", swatches: SKIN_TONES, tint: "skinHex" },
    { key: "age", label: "Age", options: ["0", "1", "2", "3", "4"], names: { 0: "30s", 1: "40s", 2: "50s", 3: "60s", 4: "70s" } },
    { key: "heightIn", label: "Height", range: [66, 78], ends: ["5'6\"", "6'6\""] },
    dial("build", "Build", "Slim", "Big"), dial("shoulders", "Shoulders", "Narrow", "Broad"), dial("belly", "Belly", "Flat", "Round"), dial("neck", "Neck", "Thin", "Thick"), dial("posture", "Posture", "Stooped", "Upright"),
  ] },
  { name: "Face", look: "head", pieces: [
    dial("face", "Face", "Narrow", "Wide"), dial("jaw", "Jaw", "Soft", "Square"), dial("chin", "Chin", "Short", "Long"), dial("cheeks", "Cheeks", "Hollow", "Full"), dial("forehead", "Forehead", "Low", "High"),
    dial("nose", "Nose", "Small", "Large"), dial("noseWide", "Nose width", "Narrow", "Wide"), dial("lips", "Lips", "Thin", "Full"), dial("ears", "Ears", "Small", "Large"),
    pick("lines", "Wrinkles", "age: By age, none: None, light: Light, deep: Deep, carved: Carved"), dial("bags", "Under the eyes", "Rested", "Tired"), dial("flush", "Cheek color", "Pale", "Sunburned"),
    pick("marks", "Marks", "none: None, freckles: Freckles, mole: Mole, scar: Scar, dimples: Dimples"),
  ] },
  { name: "Hair", look: "head", pieces: [
    { key: "hair", label: "Hair", options: HAIRS, names: say("bald: Bald, short: Short, side: Side part, swept: Swept back, curly: Curly, long: Long, crew: Crew cut, buzz: Buzz cut, fade: Fade, waves: Waves, afro: Afro, rows: Cornrows, locs: Locs, bun: Bun, flat: Flat top, slick: Slicked back, spiky: Spiky, messy: Messy, middle: Middle part, comb: Combed over, horseshoe: Bald on top, mullet: Mullet, ponytail: Ponytail") },
    { key: "hairColor", label: "Hair color", swatches: HAIR_COLORS, tint: "hairHex", when: (l) => haired(l) || bearded(l) },
    dial("hairGray", "Gray in it", "None", "Most", haired), dial("hairline", "Hairline", "Low", "Receding", haired), dial("volume", "Thickness", "Thin", "Full", haired), dial("sideburns", "Sideburns", "None", "Long", haired),
    pick("part", "Part", "left: On the left, right: On the right", (l) => l.hair === "side" || l.hair === "comb"),
  ] },
  { name: "Brows and beard", look: "head", pieces: [
    pick("brows", "Eyebrows", "natural: Natural, thin: Thin, thick: Thick, bushy: Bushy, arched: Arched, flat: Flat, none: None"), { key: "browHex", label: "Eyebrow color" },
    { key: "eyeHex", label: "Eye color" },
    { key: "beard", label: "Beard", options: BEARDS, names: say("none: Clean, stubble: Stubble, mustache: Mustache, goatee: Goatee, full: Full, long: Long, boxed: Short boxed, chinstrap: Chin strap, soul: Soul patch, vandyke: Van Dyke, handlebar: Handlebar, horseshoe: Horseshoe, chops: Mutton chops, balbo: Balbo, shadow: Day-old") },
    { key: "beardHex", label: "Beard color", when: bearded }, dial("beardLong", "Beard length", "Trimmed", "Thick", (l) => bearded(l) && l.beard !== "stubble" && l.beard !== "shadow"), dial("beardGray", "Gray in the beard", "None", "Most", bearded),
  ] },
  { name: "Glasses", look: "head", pieces: [
    { key: "glasses", label: "Glasses", options: GLASSES, names: say("none: None, round: Round, square: Square, sport: Sport, dark: Sunglasses, aviator: Aviators, rimless: Rimless, half: Half rim, browline: Browline, shield: Shield") },
    dye("frameColor", "Frames", "As they come", (l) => l.glasses !== "none" || l.shades !== "none"), pick("lens", "Lenses", "cut: As they come, clear: Clear, dark: Dark, blue: Blue, amber: Amber, rose: Rose, mirror: Mirror", (l) => l.glasses !== "none" || l.shades !== "none"),
    pick("shades", "Spare sunglasses", "none: None, hat: Up on the head, collar: On the collar"),
  ] },
  { name: "Hat", look: "head", pieces: [
    { key: "hat", label: "Hat", options: HATS, names: say("none: None, cap: Cap, visor: Visor, beanie: Beanie with a pom, bucket: Bucket hat, dad: Dad cap, snapback: Snapback, trucker: Trucker, backwards: Backwards cap, knit: Beanie, earband: Ear band, straw: Straw hat, fedora: Fedora, flatcap: Flat cap") },
    { key: "hatColor", label: "Hat color", options: CLOTHS, names: INK, ink: true, when: worn }, dye("brimColor", "Brim and trim", "As it comes", worn),
    pick("hatMark", "On the front", "logo: Logo, word: Letters, none: Nothing", worn), dial("brim", "Brim", "Flat", "Curved", (l) => ["cap", "visor", "dad", "snapback", "trucker", "backwards"].includes(l.hat)), dial("hatHigh", "How it sits", "Low", "High", worn),
  ] },
  { name: "Top", look: "whole", pieces: [
    { key: "top", label: "Top", options: TOPS, names: say("polo: Polo, quarterzip: Quarter-zip, hoodie: Hoodie, jacket: Jacket, vest: Vest, suit: Suit, tee: T-shirt, longtee: Long-sleeve shirt, crew: Sweatshirt, ziphoodie: Zip hoodie, windbreaker: Windbreaker, puffer: Puffer jacket, sweater: Sweater, buttonup: Button-up") },
    { key: "topColor", label: "Color", options: CLOTHS, names: INK, ink: true }, dye("trimColor", "Trim"),
    pick("pattern", "Pattern", "cut: As it comes, plain: Plain, shoulders: Shoulders, sides: Side panels, chestband: Chest band, stripes: Stripes, thin: Thin stripes, pinstripe: Pinstripes, sash: Sash, halves: Two halves, sleeves: Sleeves, fade: Fade, camo: Camo, heather: Heather, checks: Checks, raglan: Raglan"), dye("patternColor", "Pattern color", "As the trim", (l) => l.pattern !== "plain" && l.pattern !== "cut"),
    pick("sleeve", "Sleeves", "cut: As they come, long: Long, pushed: Pushed up, three: Three-quarter, rolled: Rolled, short: Short, none: Cut off", long),
    pick("collar", "Collar", "cut: As it comes, stand: Stand-up, fold: Folded, crew: Round, vee: V-neck, mock: High neck, none: Cut out", (l) => !suit(l)), pick("zip", "Neck", "high: Closed, mid: A little open, low: Half open, open: Open", zipped),
    dial("fit", "Fit", "Tight", "Loose"), dial("topLong", "Length", "Short", "Long"), { key: "tuck", label: "Tucked in", when: (l) => !suit(l) },
  ] },
  { name: "Layers and logo", look: "whole", pieces: [
    pick("under", "Underneath", "cut: As it comes, none: Nothing, tee: T-shirt, long: Long sleeves, mock: High neck, collar: Collared shirt, hoodie: Hoodie"), dye("underColor", "Color underneath", "As it comes", (l) => l.under !== "none"),
    pick("hood", "Hood", "down: Down, up: Up", hooded),
    pick("tie", "Tie", "stripe: Striped, plain: Plain, dots: Dotted, bow: Bow tie, none: None", suit), dye("tieColor", "Tie color", "Second color", (l) => suit(l) && l.tie !== "none"), pick("lapel", "Lapel", "none: Plain, pin: Pin, square: Pocket square, both: Both", suit),
    pick("logoAt", "Logo", "heart: Over the heart, right: Right chest, middle: Middle, big: Big on the chest, sleeve: Sleeve, none: None", (l) => !suit(l)), pick("logoKind", "What it says", "logo: Logo, word: Team name, both: Both", (l) => !suit(l) && l.logoAt !== "none"), dial("logoSize", "Logo size", "Small", "Large", (l) => !suit(l) && l.logoAt !== "none"),
  ] },
  { name: "Pants and shoes", look: "whole", pieces: [
    pick("pants", "Pants", "cut: As they come, chino: Chinos, slacks: Slacks, joggers: Joggers, track: Track pants, jeans: Jeans, cargo: Cargo pants, shorts: Shorts"),
    { key: "legs", label: "Pants color", options: BOTTOMS, names: say("khaki: Khaki, black: Black, navy: Navy, gray: Gray, white: White, shorts: Khaki shorts, charcoal: Charcoal, stone: Stone, olive: Olive, brown: Brown, denim: Denim, first: Team color, second: Second color"), ink: true },
    dial("pantsFit", "Fit", "Slim", "Loose"), pick("pantsStripe", "Stripe", "none: None, one: One, three: Three"), dye("stripeColor", "Stripe color", "Team color", (l) => l.pantsStripe !== "none"),
    pick("belt", "Belt", "none: None, black: Black, brown: Brown, tan: Tan, white: White, club: Team color"), pick("socks", "Socks", "low: Low, white: White, black: Black, club: Team color", (l) => l.legs === "shorts" || l.pants === "shorts"),
    { key: "shoes", label: "Shoes", options: SHOES, names: say("trainers: Trainers, white: White, dress: Dress shoes, boots: Boots, runners: Runners, hightops: High-tops, turf: Turf shoes, loafers: Loafers, retro: Retro") }, dye("shoeColor", "Shoe color"), dye("soleColor", "Sole color"),
  ] },
  { name: "Headset and sheet", look: "arms", pieces: [
    { key: "headset", label: "Headset" }, pick("headsetKind", "Which headset", "both: Both ears, left: Left ear, right: Right ear, neck: Round the neck, bud: Earpiece", (l) => l.headset), pick("mic", "Microphone", "right: Right side, left: Left side", (l) => l.headset && l.headsetKind !== "bud"), dye("headsetColor", "Headset color", "Black", (l) => l.headset),
    { key: "card", label: "Play sheet" }, pick("cardKind", "Which sheet", "color: Color blocks, plain: Plain, folded: Folded, clipboard: Clipboard, book: Binder", (l) => l.card), dial("cardSize", "Sheet size", "Small", "Large", (l) => l.card), pick("cardHand", "Sheet hand", "right: Right, left: Left", (l) => l.card),
  ] },
  { name: "Wrists and rings", look: "arms", pieces: [
    { key: "watch", label: "Watch" }, { key: "watchKind", label: "Which watch", options: WATCHES, names: say("steel: Steel, gold: Gold, classic: Leather strap, sport: Diver, smart: Smart watch, rosegold: Rose gold, blackout: All black, chrono: Chronograph, field: Field watch, digital: Digital, dress: Thin dress watch"), when: (l) => l.watch },
    dye("strapColor", "Strap", "As it comes", (l) => l.watch), pick("watchHand", "Watch hand", "left: Left, right: Right", (l) => l.watch), pick("wristL", "Next to the watch", "none: Nothing, bracelet: Chain, beads: Beads, rubber: Team bands, leather: Leather cuff, cord: Cord, tape: Tape"),
    { key: "wristR", label: "Other wrist", options: WRISTS, names: say("none: Nothing, bracelet: Chain, beads: Beads, rubber: Team bands, sweatband: Sweatband, sheet: Play sheet, leather: Leather cuff, cord: Cord, tape: Tape") },
    pick("ringL", "Left hand ring", "none: None, band: Gold band, silver: Silver band, signet: Signet, title: Championship ring"), pick("ringR", "Right hand ring", "none: None, band: Gold band, silver: Silver band, signet: Signet, title: Championship ring"),
    pick("gloves", "Gloves", "none: None, black: Black, white: White, gray: Gray, club: Team color"),
  ] },
  { name: "Extras", look: "arms", pieces: [
    { key: "whistle", label: "Whistle" }, dye("whistleColor", "Whistle cord", "Red", (l) => l.whistle), pick("lanyard", "Lanyard", "none: None, pass: Pass, keys: Keys, stopwatch: Stopwatch"), dye("lanyardColor", "Lanyard color", "Team color", (l) => l.lanyard !== "none"),
    pick("chain", "Chain", "none: None, gold: Gold, silver: Silver, rope: Rope, cross: Cross, tags: Dog tags"), pick("pen", "Pen", "none: None, ear: Behind the ear, collar: On the collar, hat: Under the cap"), pick("mouth", "In the mouth", "none: Nothing, toothpick: Toothpick, gum: Gum"),
    pick("towel", "Towel", "none: None, shoulder: Over the shoulder, belt: At the belt, neck: Round the neck"), pick("scarf", "Neck", "none: Nothing, scarf: Scarf, gaiter: Gaiter"), dye("scarfColor", "Neck color", "Team color", (l) => l.scarf !== "none"),
  ] },
  { name: "Manner", look: "whole", pieces: [
    { key: "manner", label: "On the sideline", options: MANNERS, names: { calm: "Calm", loud: "Loud", stern: "Stern", joker: "Joker" } },
    pick("habit", "Habit", "own: A bit of everything, fold: Arms crossed, hips: Hands on hips, card: Reads the sheet, chin: Hand on the chin, clap: Claps, ear: On the headset"), dial("roam", "Walks", "Stays put", "All over"),
    { key: "voice", label: "Voice", options: ["0", "1", "2", "3", "4", "5"], names: { 0: "Low", 1: "Gravel", 2: "Even", 3: "Bright", 4: "Quick", 5: "Slow" } },
    pick("weather", "In bad weather", "auto: Dresses for it, same: Always the same"),
  ] },
];
