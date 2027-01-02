/**
 * Cosmetics: avatar decorations and name styles, and five kinds that live in the party games (nameplates, entrances,
 * sidekicks, ready stamps and victories). All of them ride along inside the avatar, so every room shows them.
 *
 * Who may equip what is decided by the database rules (database.rules.json), not by
 * this file. The client mirrors those rules only to show the right buttons:
 *   - "free" items: anyone signed in.
 *   - "achievement" items: unlocked when profiles/{uid}/achievements/{id}/at exists (same id).
 *   - "grant" items: only when an admin wrote grants/{uid}/{folder of its kind}/{id} = true.
 *   - "admin" items: only the verified admin account. Rules also keep them out of game rooms.
 * The id lists here must match the regexes in database.rules.json; tests/rules.test.ts checks that.
 */

export const ADMIN_EMAIL = "itzdutchs@gmail.com";
/** The owner's own account. Sending as Zuno is locked to this account alone; the rules enforce it server-side. */
export const OWNER_UID = "761ALQNuRlOqBnWXGHqAFHSANs12";

/** True for the one admin account. The rules make the same check server-side. */
export function isAdminEmail(email: string | null | undefined, verified: boolean): boolean {
  return verified && (email ?? "").trim().toLowerCase() === ADMIN_EMAIL;
}

export type CosmeticKind = "decoration" | "nameStyle" | "plate" | "entrance" | "sidekick" | "stamp" | "victory";
export type Unlock = "free" | "achievement" | "grant" | "admin";

export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  label: string;
  description: string;
  unlock: Unlock;
}

export const DECORATIONS: readonly Cosmetic[] = [
  { id: "ring", kind: "decoration", label: "Accent ring", description: "A clean ring in your theme's accent.", unlock: "free" },
  { id: "dashed", kind: "decoration", label: "Dotted halo", description: "A slowly turning dotted halo.", unlock: "free" },
  { id: "first-game", kind: "decoration", label: "Rookie glow", description: "A soft pulse. Play your first game.", unlock: "achievement" },
  { id: "regular", kind: "decoration", label: "Sunrise", description: "A warm gradient ring. Play 10 games.", unlock: "achievement" },
  { id: "explorer", kind: "decoration", label: "Prism", description: "A turning rainbow ring. Try every game.", unlock: "achievement" },
  { id: "dial", kind: "decoration", label: "Watch face", description: "Twelve marks and one hand that goes round.", unlock: "free" },
  { id: "viewfinder", kind: "decoration", label: "Viewfinder", description: "Four corners, always in focus.", unlock: "free" },
  { id: "stitches", kind: "decoration", label: "Stitched", description: "Sewn on by hand.", unlock: "free" },
  { id: "marathon", kind: "decoration", label: "Racetrack", description: "A light doing laps. Play 50 games.", unlock: "achievement" },
  { id: "first-platinum", kind: "decoration", label: "Platinum rim", description: "Cold, bright and heavy. Earn any platinum trophy.", unlock: "achievement" },
  { id: "jeo-platinum", kind: "decoration", label: "Six columns", description: "A ring of blue tiles. Jeopardy platinum.", unlock: "achievement" },
  { id: "head-platinum", kind: "decoration", label: "Sweatband", description: "Worn straight across. Headbands platinum.", unlock: "achievement" },
  { id: "liar-platinum", kind: "decoration", label: "Two faces", description: "One half does not match the other. LIAR platinum.", unlock: "achievement" },
  { id: "rpg-platinum", kind: "decoration", label: "High roller", description: "The edge of a chip. Rock Paper Gamble platinum.", unlock: "achievement" },
  { id: "bj-platinum", kind: "decoration", label: "Four suits", description: "Red and black, taking turns. Blackjack platinum.", unlock: "achievement" },
  { id: "draw-platinum", kind: "decoration", label: "Hung in a gallery", description: "A gilt frame, a little crooked. Draw It platinum.", unlock: "achievement" },
  { id: "feud-platinum", kind: "decoration", label: "Board lights", description: "Bulbs that chase each other. Feud platinum.", unlock: "achievement" },
  { id: "gridiron-platinum", kind: "decoration", label: "Laces out", description: "Leather and white laces. Gridiron GM platinum.", unlock: "achievement" },
  { id: "tide-platinum", kind: "decoration", label: "High water", description: "It never sits still. Tidewater platinum.", unlock: "achievement" },
  { id: "kw-platinum", kind: "decoration", label: "Lantern", description: "Warm, and breathing slowly. Kithward platinum.", unlock: "achievement" },
  { id: "up-platinum", kind: "decoration", label: "Cog", description: "Teeth all the way round. UPCYCLE platinum.", unlock: "achievement" },
  { id: "zuno-god", kind: "decoration", label: "Eclipse", description: "What is left when everything else is done. Every trophy in Zuno.", unlock: "achievement" },
  { id: "aurora", kind: "decoration", label: "Aurora", description: "Northern lights. Gift from the Zuno team.", unlock: "grant" },
  { id: "static", kind: "decoration", label: "Bad signal", description: "Somebody should hit the TV. Gift from the Zuno team.", unlock: "grant" },
  { id: "neon", kind: "decoration", label: "Neon", description: "A flickering neon tube. Gift from the Zuno team.", unlock: "grant" },
  { id: "gold", kind: "decoration", label: "Gold frame", description: "A polished gold frame. Gift from the Zuno team.", unlock: "grant" },
  { id: "qa", kind: "decoration", label: "QA tester", description: "The QA mark orbiting your picture. For Zuno's testers.", unlock: "grant" },
  { id: "zuno", kind: "decoration", label: "Zuno", description: "The Zuno mark orbiting your picture. Zuno team only.", unlock: "admin" },
];

export const NAME_STYLES: readonly Cosmetic[] = [
  { id: "bold", kind: "nameStyle", label: "Bold", description: "Heavier type.", unlock: "free" },
  { id: "accent", kind: "nameStyle", label: "Accent", description: "Your theme's accent colour.", unlock: "free" },
  { id: "host", kind: "nameStyle", label: "Host", description: "A glowing name. Host an online room.", unlock: "achievement" },
  { id: "builder", kind: "nameStyle", label: "Blueprint", description: "Monospace blueprint type. Open the builder.", unlock: "achievement" },
  { id: "stylist", kind: "nameStyle", label: "Chameleon", description: "A shifting gradient. Try three themes.", unlock: "achievement" },
  { id: "outline", kind: "nameStyle", label: "Outline", description: "Just the edges.", unlock: "free" },
  { id: "slab", kind: "nameStyle", label: "Typewriter", description: "Struck one letter at a time.", unlock: "free" },
  { id: "marathon", kind: "nameStyle", label: "Finish line", description: "Leaning forward. Play 50 games.", unlock: "achievement" },
  { id: "explorer", kind: "nameStyle", label: "Passport", description: "Stamped at the border. Try every game.", unlock: "achievement" },
  { id: "first-platinum", kind: "nameStyle", label: "Platinum", description: "Light passes over it. Earn any platinum trophy.", unlock: "achievement" },
  { id: "zuno-god", kind: "nameStyle", label: "Eclipse", description: "Dark, with the sun behind it. Every trophy in Zuno.", unlock: "achievement" },
  { id: "ember", kind: "nameStyle", label: "Ember", description: "Still hot. Gift from the Zuno team.", unlock: "grant" },
  { id: "frost", kind: "nameStyle", label: "Frost", description: "Do not lick it. Gift from the Zuno team.", unlock: "grant" },
  { id: "sunset", kind: "nameStyle", label: "Sunset", description: "A sunset gradient. Gift from the Zuno team.", unlock: "grant" },
  { id: "chrome", kind: "nameStyle", label: "Chrome", description: "Polished chrome. Gift from the Zuno team.", unlock: "grant" },
  { id: "qa", kind: "nameStyle", label: "QA tester", description: "Your name in tester green with the QA mark. For Zuno's testers.", unlock: "grant" },
  { id: "zuno", kind: "nameStyle", label: "Zuno Logo", description: "Your name in the Zuno wordmark style. Zuno team only.", unlock: "admin" },
];

/** Behind your row in lobbies and on scoreboards. */
export const PLATES: readonly Cosmetic[] = [
  { id: "pinstripe", kind: "plate", label: "Pinstripe", description: "Suit material.", unlock: "free" },
  { id: "graph", kind: "plate", label: "Graph paper", description: "Show your work.", unlock: "free" },
  { id: "dots", kind: "plate", label: "Halftone", description: "Printed cheaply, on purpose.", unlock: "free" },
  { id: "regular", kind: "plate", label: "Ticket stub", description: "Admit one. Play 10 games.", unlock: "achievement" },
  { id: "jeo-perfect", kind: "plate", label: "Board blue", description: "Clear a big Jeopardy board with no wrong answer.", unlock: "achievement" },
  { id: "head-mind-50", kind: "plate", label: "Terry cloth", description: "Guess your identity 50 times.", unlock: "achievement" },
  { id: "liar-gold", kind: "plate", label: "Torn diary", description: "Fool the whole room 20 times.", unlock: "achievement" },
  { id: "bj-triple", kind: "plate", label: "Table felt", description: "Triple your chips in Blackjack.", unlock: "achievement" },
  { id: "draw-gallery", kind: "plate", label: "Wet canvas", description: "Get 100 drawings guessed.", unlock: "achievement" },
  { id: "gm-unbeaten", kind: "plate", label: "Fifty yard line", description: "An unbeaten season in Gridiron GM.", unlock: "achievement" },
  { id: "tide-mythic", kind: "plate", label: "Deep water", description: "Catch a Mythic fish.", unlock: "achievement" },
  { id: "kw-seal-5", kind: "plate", label: "Night path", description: "Earn all 5 Trial Seals.", unlock: "achievement" },
  { id: "marquee", kind: "plate", label: "Marquee", description: "Your name in lights. Gift from the Zuno team.", unlock: "grant" },
  { id: "foil", kind: "plate", label: "Foil", description: "A rare card. Gift from the Zuno team.", unlock: "grant" },
];

/** How your row arrives in a lobby. */
export const ENTRANCES: readonly Cosmetic[] = [
  { id: "drop", kind: "entrance", label: "Drop in", description: "You land, and the floor notices.", unlock: "free" },
  { id: "door", kind: "entrance", label: "Through the door", description: "It swings open and there you are.", unlock: "free" },
  { id: "unroll", kind: "entrance", label: "Red carpet", description: "Rolled out just for you.", unlock: "free" },
  { id: "host", kind: "entrance", label: "Curtain up", description: "Two curtains part. Host an online room.", unlock: "achievement" },
  { id: "rpg-lead", kind: "entrance", label: "Heads up", description: "You arrive on a coin flip. Lead a whole game of Rock Paper Gamble.", unlock: "achievement" },
  { id: "draw-first-always", kind: "entrance", label: "Sketched in", description: "Drawn in, from left to right. Be first on every word of a round.", unlock: "achievement" },
  { id: "feud-every-board", kind: "entrance", label: "Survey says", description: "You flip over like an answer. Clear the first 3 boards of a night.", unlock: "achievement" },
  { id: "jeo-lead", kind: "entrance", label: "Buzzer", description: "A flash, before anybody else. Lead a whole game of Jeopardy.", unlock: "achievement" },
  { id: "spotlight", kind: "entrance", label: "Spotlight", description: "The room goes dark first. Gift from the Zuno team.", unlock: "grant" },
  { id: "glitch", kind: "entrance", label: "Glitch", description: "You were not on the list. Gift from the Zuno team.", unlock: "grant" },
];

/** Sits by your picture in party games: hops when you are ready, dances when you win, sleeps when you leave. */
export const SIDEKICKS: readonly Cosmetic[] = [
  { id: "cat", kind: "sidekick", label: "Cat", description: "Will win or will sleep. Usually sleep.", unlock: "free" },
  { id: "duck", kind: "sidekick", label: "Duck", description: "Has opinions about your answers.", unlock: "free" },
  { id: "snail", kind: "sidekick", label: "Snail", description: "Ready when it gets there.", unlock: "free" },
  { id: "first-game", kind: "sidekick", label: "Ghost", description: "Followed you home. Play your first game.", unlock: "achievement" },
  { id: "liar-twice", kind: "sidekick", label: "Fox", description: "Says it is a dog. Fool the whole room twice in one game.", unlock: "achievement" },
  { id: "tide-legend", kind: "sidekick", label: "Fish in a bag", description: "Won at a fair. Catch a Legendary fish.", unlock: "achievement" },
  { id: "up-act-07-cleared", kind: "sidekick", label: "Scrap robot", description: "Made from your bin. Clear Act 7 of UPCYCLE.", unlock: "achievement" },
  { id: "kw-friends-16", kind: "sidekick", label: "Moss kith", description: "Came along by itself. Befriend 16 kith in one journey.", unlock: "achievement" },
  { id: "dragon", kind: "sidekick", label: "Small dragon", description: "Fire is on the way. Gift from the Zuno team.", unlock: "grant" },
];

/** Lands on your row when you ready up. */
export const STAMPS: readonly Cosmetic[] = [
  { id: "paw", kind: "stamp", label: "Paw print", description: "Somebody walked over the form.", unlock: "free" },
  { id: "thumb", kind: "stamp", label: "Thumbs up", description: "Good to go.", unlock: "free" },
  { id: "wax", kind: "stamp", label: "Wax seal", description: "Officially ready.", unlock: "free" },
  { id: "bj-21-50", kind: "stamp", label: "Ace", description: "Hit 21 fifty times.", unlock: "achievement" },
  { id: "liar-perfect", kind: "stamp", label: "Trust me", description: "A night without being caught.", unlock: "achievement" },
  { id: "gm-hall", kind: "stamp", label: "Game ball", description: "Put a player in the Hall of Fame.", unlock: "achievement" },
  { id: "builder", kind: "stamp", label: "Approved", description: "Straight off the drawing board. Open the builder.", unlock: "achievement" },
  { id: "crown", kind: "stamp", label: "Royal seal", description: "By order. Gift from the Zuno team.", unlock: "grant" },
];

/** What everybody sees over the final scores when you finish first. */
export const VICTORIES: readonly Cosmetic[] = [
  { id: "confetti", kind: "victory", label: "Paper confetti", description: "Somebody has to sweep that up.", unlock: "free" },
  { id: "balloons", kind: "victory", label: "Balloons", description: "Let go all at once.", unlock: "free" },
  { id: "rpg-last-chip", kind: "victory", label: "Coin rain", description: "Win 5 duels in a row from almost nothing.", unlock: "achievement" },
  { id: "draw-perfect-night", kind: "victory", label: "Paint bombs", description: "Everybody guesses your first 3 drawings.", unlock: "achievement" },
  { id: "gm-back-to-back", kind: "victory", label: "Champions", description: "Ticker tape and a lot of it. Win two titles in a row.", unlock: "achievement" },
  { id: "tide-storm", kind: "victory", label: "Storm", description: "It breaks right over the scoreboard. Legendary fish, in a storm.", unlock: "achievement" },
  { id: "head-clean-night", kind: "victory", label: "Curtain call", description: "Roses from the front row. A clean night of Headbands.", unlock: "achievement" },
  { id: "marathon", kind: "victory", label: "Fireworks", description: "Play 50 games.", unlock: "achievement" },
  { id: "meteor", kind: "victory", label: "Meteor shower", description: "Make a wish. Gift from the Zuno team.", unlock: "grant" },
  { id: "ufo", kind: "victory", label: "Taken", description: "They came for the winner. Gift from the Zuno team.", unlock: "grant" },
];

export interface KindInfo {
  kind: CosmeticKind;
  title: string;
  /** Where the equipped id is kept on the profile, where gifts are kept, and its name inside an avatar. */
  field: string; folder: string; spec: "deco" | "style" | "plate" | "enter" | "pal" | "stamp" | "win";
  items: readonly Cosmetic[];
  about: string;
}
/** Every kind there is. Profile page, admin page, rooms and database rules all go by this list. */
export const KINDS: readonly KindInfo[] = [
  { kind: "decoration", title: "Avatar decoration", field: "equippedDecoration", folder: "decorations", spec: "deco", items: DECORATIONS, about: "Around your picture, everywhere it shows." },
  { kind: "nameStyle", title: "Name style", field: "equippedNameStyle", folder: "nameStyles", spec: "style", items: NAME_STYLES, about: "Your name, everywhere it shows." },
  { kind: "plate", title: "Nameplate", field: "equippedPlate", folder: "plates", spec: "plate", items: PLATES, about: "Behind your row in party lobbies and on scoreboards." },
  { kind: "entrance", title: "Entrance", field: "equippedEntrance", folder: "entrances", spec: "enter", items: ENTRANCES, about: "How you arrive in a party lobby." },
  { kind: "sidekick", title: "Sidekick", field: "equippedSidekick", folder: "sidekicks", spec: "pal", items: SIDEKICKS, about: "Follows you through party games. It hops when you are ready, dances when you win and sleeps when you leave." },
  { kind: "stamp", title: "Ready stamp", field: "equippedStamp", folder: "stamps", spec: "stamp", items: STAMPS, about: "Lands on your row when you ready up." },
  { kind: "victory", title: "Victory", field: "equippedVictory", folder: "victories", spec: "win", items: VICTORIES, about: "What the whole room sees when you finish first." },
];
export const kindInfo = (kind: CosmeticKind): KindInfo => KINDS.find((k) => k.kind === kind)!;
/** What somebody wears, by kind. */
export type Worn = Partial<Record<CosmeticKind, string | null>>;
export const readWorn = (v: Record<string, unknown>): Worn => Object.fromEntries(KINDS.map((k) => [k.kind, cleanCosmeticId(v[k.field])]));
export const wornSpec = (w: Worn) => Object.fromEntries(KINDS.map((k) => [k.spec, w[k.kind] ?? null])) as Record<KindInfo["spec"], string | null>;

export const ALL_COSMETICS: readonly Cosmetic[] = KINDS.flatMap((k) => k.items);

export const findCosmetic = (kind: CosmeticKind, id: string | null | undefined): Cosmetic | undefined =>
  id ? kindInfo(kind).items.find((c) => c.id === id) : undefined;

/** Ids are short slugs; anything else from the network is ignored. */
export const COSMETIC_ID_RE = /^[a-z0-9-]{1,24}$/;
export const cleanCosmeticId = (v: unknown): string | null => (typeof v === "string" && COSMETIC_ID_RE.test(v) ? v : null);

export interface Inventory {
  /** Ids from grants/{uid}, by kind, written only by the admin. */
  granted: Partial<Record<CosmeticKind, string[]>>;
  /** Achievement ids with an unlock time. */
  achievements: string[];
  admin: boolean;
}

const granted = (c: Cosmetic, inv: Inventory) => !!inv.granted[c.kind]?.includes(c.id);

/** Whether this inventory may equip the item (mirrors the rules). */
export function canEquip(c: Cosmetic, inv: Inventory): boolean {
  switch (c.unlock) {
    case "free":
      return true;
    case "achievement":
      return inv.achievements.includes(c.id) || granted(c, inv);
    case "grant":
      return granted(c, inv);
    case "admin":
      return inv.admin;
  }
}

/** Ids per unlock class, for the rules regexes and their test. */
export const idsFor = (kind: CosmeticKind, unlock: Unlock) => kindInfo(kind).items.filter((c) => c.unlock === unlock).map((c) => c.id);
