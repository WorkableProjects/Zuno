/**
 * Money, gear and a life of your own. What a program gives you depends on its stars; what you buy depends on what you earn. Things help
 * a little, for reasons you can read before you pay, and all of them together are worth no more than a cap. All of it is game money.
 */
import { clamp, hashSeed, pick, randInt, rngFor } from "../gmRandom";
import type { AttrKey } from "../gmTypes";
import type { Chapter, Life } from "./life";

export type Shelf = "Equipment" | "Body" | "Head" | "Phone and tech" | "Getting around" | "A place" | "Fun" | "Style" | "Giving";
export interface Item {
  id: string; shelf: Shelf; name: string; price: number; does: string;
  /** Each week. */
  upkeep?: number;
  /** Points on the field, before the cap. */
  boost?: Partial<Record<AttrKey, number>>;
  hours?: number; energy?: number; composure?: number; film?: number; fans?: number; heal?: number; regard?: number;
  /** The first chapter it makes sense in. */
  from?: Chapter;
  /** Things that do the same job: only the best one counts. */
  kind: string;
  /** Weeks until it is worn out. */
  lasts?: number;
}
const I = (shelf: Shelf, kind: string, rows: Array<[id: string, name: string, price: number, does: string, more?: Partial<Item>]>): Item[] => rows.map(([id, name, price, does, more]) => ({ id, shelf, kind, name, price, does, ...more }));
/** Dearer things do the same job a little better. Two of a kind never add up. */
export const ITEMS: readonly Item[] = [
  ...I("Equipment", "cleats", [["cleats1", "Molded cleats", 65, "+1 agility until they wear out", { boost: { agi: 1 }, lasts: 8 }], ["cleats2", "Cleats for every surface", 240, "+1 agility, +1 speed until they wear out", { boost: { agi: 1, spd: 1 }, lasts: 12, from: "college" }], ["cleats3", "Cast from your own feet", 1800, "+2 agility, +1 speed", { boost: { agi: 2, spd: 1 }, lasts: 20, from: "pro" }]]),
  ...I("Equipment", "gloves", [["glove1", "A throwing glove for the cold", 45, "+1 short accuracy", { boost: { tas: 1 }, lasts: 8 }], ["glove2", "Tacky gloves, two pairs", 160, "+1 short and medium accuracy", { boost: { tas: 1, tam: 1 }, lasts: 12, from: "college" }]]),
  ...I("Equipment", "guard", [["guard1", "Rib guard", 90, "Hits take less out of you", { heal: 1 }], ["guard2", "Fitted rib and back guard", 700, "Hits take much less out of you", { heal: 2, from: "college" }]]),
  ...I("Equipment", "helmet", [["helmet1", "A better fitted helmet", 380, "+1 awareness: you see more of the field", { boost: { awr: 1 } }]]),
  ...I("Body", "recover", [["roller", "Foam roller", 30, "+3 energy a week", { energy: 3 }], ["icebath", "Ice bath", 420, "+6 energy a week", { energy: 6, from: "college" }], ["chair", "Massage chair", 5200, "+9 energy a week", { energy: 9, from: "pro" }]]),
  ...I("Body", "trainer", [["trainer1", "A trainer on Saturdays", 400, "+1 body point a week", { upkeep: 120, heal: 1, from: "college" }], ["trainer2", "Your own trainer", 9000, "+3 body points a week", { upkeep: 2500, heal: 3, from: "pro" }]]),
  ...I("Body", "food", [["meals", "Meal prep", 80, "+3 energy a week", { upkeep: 40, energy: 3 }], ["cook", "Your own cook", 6000, "+8 energy a week", { upkeep: 1800, energy: 8, from: "pro" }]]),
  ...I("Head", "film", [["tablet", "Tablet for film", 320, "+1 mind point a week", { film: 1 }], ["filmroom", "Film room at home", 24000, "+3 mind points a week", { film: 3, from: "pro" }]]),
  ...I("Head", "calm", [["journal", "A notebook, every night", 12, "+2 composure", { composure: 2 }], ["mindcoach", "A coach for the mind", 1500, "+6 composure", { upkeep: 400, composure: 6, from: "college" }]]),
  ...I("Phone and tech", "phone", [["phone1", "A phone that works", 220, "Sponsors can reach you", { fans: 1 }], ["phone2", "The new phone", 1100, "Posts reach twice as many people", { fans: 3 }]]),
  ...I("Phone and tech", "console", [["console", "Game console", 450, "Teammates come over: +2 composure", { composure: 2 }]]),
  ...I("Phone and tech", "camera", [["camera", "Camera and a tripod", 600, "More fans from every win", { fans: 3 }]]),
  ...I("Getting around", "ride", [["bike", "A bike", 120, "Half an hour back each week", { hours: 0.5 }], ["truck", "Your uncle's truck", 1400, "An hour back each week", { hours: 1, upkeep: 25 }], ["car", "A first new car", 32000, "An hour and a half back each week", { hours: 1.5, upkeep: 90, from: "college" }], ["fast", "Something fast and silly", 210000, "An hour and a half, and everybody saw you", { hours: 1.5, fans: 5, upkeep: 600, from: "pro" }]]),
  ...I("A place", "home", [["dorm", "A better room in the dorm", 900, "+3 energy a week", { energy: 3, from: "college" }], ["flat", "An apartment", 3200, "+5 energy, room for two to come over", { energy: 5, composure: 1, upkeep: 450, from: "college" }], ["house", "A house", 640000, "+9 energy, a gym in the garage, the line on Thursdays", { energy: 9, composure: 3, upkeep: 2600, from: "pro" }], ["estate", "A house with a field behind it", 3400000, "+12 energy, and your receivers come in July", { energy: 12, composure: 4, upkeep: 9000, from: "pro" }]]),
  ...I("Fun", "off", [["rod", "Fishing rod", 60, "+1 composure", { composure: 1 }], ["dog", "A dog", 350, "+3 composure. He does not care who won", { composure: 3, upkeep: 20 }], ["pool", "Pool table", 2400, "+3 composure, and the locker room at your place", { composure: 3, from: "college" }], ["boat", "Fishing boat", 48000, "+5 composure. Your coach has seen it", { composure: 5, upkeep: 200, from: "pro" }]]),
  ...I("Style", "suit", [["suit1", "One good suit", 300, "Sponsors notice. Nothing on the field", { fans: 2 }], ["suit2", "A suit for every road trip", 14000, "Sponsors notice. Nothing on the field", { fans: 5, from: "pro" }]]),
  ...I("Style", "chain", [["watch", "A watch", 8500, "Fans talk. Nothing on the field", { fans: 3, from: "college" }]]),
  ...I("Equipment", "visor", [["visor1", "A clear visor", 110, "+1 awareness in the rain and out of it", { boost: { awr: 1 }, lasts: 16 }]]),
  ...I("Equipment", "sleeve", [["sleeve1", "A sleeve for the throwing arm", 55, "+1 arm strength until it wears out", { boost: { thp: 1 }, lasts: 10 }], ["sleeve2", "Heated sleeve", 900, "+1 arm strength, +1 deep accuracy", { boost: { thp: 1, tad: 1 }, lasts: 18, from: "college" }]]),
  ...I("Body", "bed", [["pillow", "A real pillow", 60, "+2 energy a week", { energy: 2 }], ["bed", "A bed long enough for you", 2600, "+6 energy a week", { energy: 6, from: "college" }], ["dark", "A room with no light at all", 18000, "+9 energy a week", { energy: 9, from: "pro" }]]),
  ...I("Body", "gym", [["bands", "Rubber bands and a door", 40, "+1 body point a week", { heal: 1 }], ["homegym", "Weights at your place", 3400, "+2 body points a week", { heal: 2, from: "college" }], ["lab", "A lab that measures everything", 260000, "+4 body points a week", { heal: 4, upkeep: 4000, from: "pro" }]]),
  ...I("Head", "vr", [["cards", "Flash cards of coverages", 15, "+1 mind point a week", { film: 1 }], ["vr", "A headset with every defense in it", 1900, "+2 mind points a week", { film: 2, from: "college" }]]),
  ...I("Head", "books", [["books", "A shelf of old playbooks", 220, "+1 mind point a week", { film: 1 }], ["library", "A library with a ladder", 65000, "+2 mind points, +2 composure", { film: 2, composure: 2, from: "pro" }]]),
  ...I("Phone and tech", "sound", [["headphones", "Headphones that shut out everything", 280, "+2 composure", { composure: 2 }], ["speakers", "Speakers for the whole locker room", 3800, "+3 composure. They let you choose the songs", { composure: 3, from: "college" }]]),
  ...I("Phone and tech", "studio", [["studio", "A studio for your own show", 85000, "Many more fans from every win", { fans: 6, upkeep: 900, from: "pro" }]]),
  ...I("Getting around", "air", [["seat", "The good seat on the plane", 7000, "+4 energy a week on the road", { energy: 4, upkeep: 600, from: "pro" }], ["jet", "Your own plane", 9500000, "Two hours back each week, +6 energy", { hours: 2, energy: 6, upkeep: 60000, from: "pro" }]]),
  ...I("A place", "yard", [["net", "A net behind the garage", 150, "+1 mind point a week, and one broken window", { film: 1 }], ["turf", "Forty yards of turf at home", 310000, "+2 body points, +2 mind points a week", { heal: 2, film: 2, upkeep: 1200, from: "pro" }]]),
  ...I("A place", "second", [["cabin", "A cabin with no signal", 380000, "+7 composure", { composure: 7, upkeep: 900, from: "pro" }], ["island", "A small island", 14000000, "+12 composure. The mail comes on Thursdays", { composure: 12, upkeep: 30000, from: "pro" }]]),
  ...I("Fun", "music", [["guitar", "A guitar with five strings", 80, "+1 composure", { composure: 1 }], ["piano", "A piano nobody asked for", 9000, "+4 composure", { composure: 4, from: "college" }]]),
  ...I("Fun", "arcade", [["arcade", "An arcade in the basement", 45000, "+4 composure. The line never goes home", { composure: 4, from: "pro" }]]),
  ...I("Fun", "cook2", [["smoker", "A smoker the size of a car", 1600, "+3 composure, +2 energy. Your line will die for you", { composure: 3, energy: 2, from: "college" }]]),
  ...I("Style", "shades", [["shades", "Sunglasses for the walk in", 190, "Fans talk. Nothing on the field", { fans: 1 }]]),
  ...I("Style", "stylist", [["stylist", "Somebody who picks your clothes", 26000, "The walk in is on the news", { fans: 5, upkeep: 2200, from: "pro" }]]),
  ...I("Giving", "home2", [["groceries", "A month of groceries for home", 260, "Your family breathes out", { regard: 1 }], ["mother", "A house for your mother", 420000, "She cried on the porch", { regard: 8, from: "pro" }]]),
  ...I("Giving", "school", [["gloves4all", "Gloves for your old team", 1200, "Your high school gains half a star", { regard: 3, from: "college" }], ["field", "A field in your town", 900000, "It has your name on it", { regard: 12, from: "pro" }]]),
];
export const item = (id: string) => ITEMS.find((x) => x.id === id);
const ORDER: Chapter[] = ["hs", "college", "draft", "pro", "over"];
export const forSale = (l: Life): Item[] => ITEMS.filter((x) => ORDER.indexOf(x.from ?? "hs") <= ORDER.indexOf(l.chapter));

/** Everything you own that counts: the best one of each kind. */
export function working(l: Life): Item[] {
  const best = new Map<string, Item>();
  for (const o of l.owned) { const x = item(o.id); if (x && (o.left === undefined || o.left > 0) && (best.get(x.kind)?.price ?? -1) < x.price) best.set(x.kind, x); }
  return [...best.values()];
}
/** All the things together are worth this many points on a rating, and never more. */
export const CAP = 3;
export function boosts(l: Life): Partial<Record<AttrKey, number>> {
  const out: Partial<Record<AttrKey, number>> = {};
  for (const x of [...working(l), ...(l.deals.some((d) => d.gives === "cleats") ? [item("cleats2")!] : [])]) for (const [k, v] of Object.entries(x.boost ?? {})) out[k as AttrKey] = Math.min(CAP, (out[k as AttrKey] ?? 0) + v);
  // What a rich program puts in your locker is good gear too.
  const kit = programStars(l) >= 4 ? 1 : 0;
  if (kit) out.agi = Math.min(CAP, (out.agi ?? 0) + kit);
  let left = CAP + 3;
  for (const k in out) { const v = Math.min(out[k as AttrKey]!, left); out[k as AttrKey] = v; left -= v; }
  return out;
}
export const total = (l: Life, k: "hours" | "energy" | "composure" | "film" | "fans" | "heal" | "upkeep") => working(l).reduce((n, x) => n + (x[k] ?? 0), 0);

export function purchase(l: Life, id: string): string | null {
  const x = item(id);
  if (!x) return "That is not for sale.";
  if (l.cash < x.price) return `${dollars(x.price - l.cash)} short.`;
  if (x.shelf !== "Giving" && !x.lasts && l.owned.some((o) => o.id === id)) return "You already have one.";
  l.cash -= x.price;
  if (x.shelf !== "Giving") { l.owned = l.owned.filter((o) => o.id !== id); l.owned.push({ id, year: l.year, ...(x.lasts ? { left: x.lasts } : {}) }); }
  if (x.regard) l.regard += x.regard;
  if (id === "gloves4all") l.school.stars = Math.min(5, l.school.stars + 0.5);
  l.diary.push({ year: l.year, chapter: l.chapter, text: `${x.shelf === "Giving" ? "Gave" : "Bought"}: ${x.name}` });
  return null;
}
export const dollars = (n: number): string => (n < 0 ? `-${dollars(-n)}` : n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `$${Math.round(n).toLocaleString("en-US")}`);

/** The stars of where you play now, 1 to 5. */
export const programStars = (l: Life): number => clamp(l.chapter === "hs" ? l.school.stars : l.chapter === "college" ? l.stars[l.college?.id ?? 0] ?? 3 : l.clubStars, 1, 5);
export const starsWord = (n: number) => ["", "Shared helmets and a gravel lot", "The basics, and not much more", "Everything you need", "A lounge, charter flights, new shoes each month", "The best of everything, on your seat before you ask"][Math.round(clamp(n, 1, 5))];
/** What a title, a good year or a bad one does to a program. */
export const prestigeMove = (n: number, by: number) => Math.round(clamp(n + by, 1, 5) * 100) / 100;

// ---------------------------------------------------------------------------
// Sponsors: they start in college

export interface Deal {
  id: string; brand: string; who: string; level: 1 | 2 | 3 | 4;
  pay: number; /** Hours a week they want. */ hours: number; /** Weeks left. */ weeks: number;
  gives?: "cleats" | "car"; asks: string; why: string; mood: number; /** Rounds of talking so far. */ round: number;
}
const BRANDS: Record<1 | 2 | 3 | 4, Array<[brand: string, asks: string, gives?: Deal["gives"]]>> = {
  1: [["Sal's Pizza", "A photo by the oven, and you eat there on Wednesdays"], ["Hometown Tire", "A radio spot you read yourself"], ["Corner Barber", "Your picture in the window"], ["Main Street Motors", "Two hours in the showroom on Saturdays off", "car"]],
  2: [["Birdie Sports Drink", "A regional advert, one morning"], ["Trailhead Outdoors", "Wear the jacket on the way in"], ["Copperline Phones", "Three posts a month"], ["Ridgeback Cleats", "Wear them in every game", "cleats"]],
  3: [["Northstar Insurance", "A national advert. You have lines"], ["Volt Headphones", "On your neck when you arrive"], ["Grainhouse Cereal", "Your face on the box"], ["Apex Athletics", "Wear them, head to toe", "cleats"]],
  4: [["Apex Athletics: your own shoe", "Help draw it, and wear it", "cleats"], ["Meridian Watches", "One film a year, and a gala"], ["Skyline Air", "Your voice on every flight"]],
};
const CALLERS = ["Dana Whitlock", "Marcus Bell", "Priya Raman", "Theo Lindgren", "Rosa Quintana", "Glen Ibarra", "Nina Sorensen", "Cal Abernathy"];
/** Who wants you this week, because of something that happened. Nobody calls a high school player. */
export function callers(l: Life, reason: string): Deal | null {
  if (l.chapter === "hs" || l.chapter === "over" || l.pitches.length + l.deals.length >= 5) return null;
  const r = rngFor(l.seed, "sponsor", l.year, l.week), reach = Math.log10(Math.max(10, l.fans)) - 3 + (l.chapter === "pro" ? 0.8 : 0) + l.regard / 60;
  if (r() > clamp(0.2 + reach * 0.16, 0.12, 0.75)) return null;
  const level = clamp(Math.floor(reach + r() * 1.1), 1, l.chapter === "college" ? 3 : 4) as 1 | 2 | 3 | 4, free = BRANDS[level].filter(([b]) => ![...l.deals, ...l.pitches].some((d) => d.brand === b));
  if (!free.length) return null;
  const [brand, asks, gives] = pick(r, free), pay = [0, 150, 1400, 16000, 120000][level] * (0.8 + r() * 0.5) * (gives ? 0.7 : 1) * (l.chapter === "pro" && level > 1 ? 2.2 : 1);
  return { id: `${l.year}-${l.week}-${brand}`, brand, who: pick(r, CALLERS), level, pay: Math.round(pay / 10) * 10, hours: level > 2 ? 1.5 : 1, weeks: randInt(r, 6, 14), asks, why: reason, mood: 55 + randInt(r, 0, 25), round: 0, ...(gives ? { gives } : {}) };
}
export type Ask = "money" | "hours" | "sign" | "no";
/** One answer at the table. What they say back is decided by how much they want you and how far you have pushed. */
export function haggle(l: Life, d: Deal, ask: Ask): { said: string; done: boolean } {
  const gone = () => { l.pitches = l.pitches.filter((x) => x.id !== d.id); };
  if (ask === "no") { gone(); return { said: d.round ? "Then we both keep our money. Good luck out there." : "We understand. The door stays open.", done: true }; }
  if (ask === "sign") {
    gone();
    const clash = l.deals.find((x) => x.gives === "cleats" && d.gives === "cleats");
    if (clash) l.deals = l.deals.filter((x) => x !== clash);
    l.deals.push(d);
    l.cash += d.pay;
    l.diary.push({ year: l.year, chapter: l.chapter, text: `Signed with ${d.brand}` });
    return { said: clash ? `Welcome. You will have to call ${clash.brand} and tell them.` : "Welcome aboard. First payment is on its way.", done: true };
  }
  d.round++;
  const want = d.mood + (l.regard / 4) - d.round * 17, luck = hashSeed(l.seed, d.id, d.round, ask) % 100;
  if (want < 22 || (d.round > 2 && luck > want)) { gone(); return { said: "I think we have talked enough. We will go with somebody else.", done: true }; }
  if (luck < want) {
    if (ask === "money") d.pay = Math.round((d.pay * 1.22) / 10) * 10; else d.hours = Math.max(0.5, d.hours - 0.5);
    return { said: ask === "money" ? `${dollars(d.pay)} a week. That is as far as I can go without calling my boss.` : `${d.hours} hours a week, then. But you turn up.`, done: false };
  }
  return { said: ask === "money" ? "That is already more than we pay anybody your age." : "We need you there. That is the whole point of you.", done: false };
}

// ---------------------------------------------------------------------------
// The pay slip

export interface Slip { rows: Array<{ what: string; amount: number }>; left: number }
/** One week of money, in and out, with every line named. */
export function payday(l: Life, worked: number): Slip {
  const rows: Slip["rows"] = [], add = (what: string, amount: number) => { if (Math.round(amount)) rows.push({ what, amount: Math.round(amount) }); };
  if (l.chapter === "hs") { add("Allowance", 15); add("Hours at the garage", worked * 14); add("Lunch and gas", -22); }
  if (l.chapter === "college") { add(`Share from the school (${programStars(l).toFixed(0)} stars)`, [0, 0, 60, 180, 500, 1400][Math.round(programStars(l))]); add("Rent and food", -140); }
  if (l.chapter === "draft") { add("Advance from your agent", 1200); add("Trainer and travel", -700); }
  if (l.chapter === "pro") { const g = l.salary * 1e6 / 18; add("Game check", g); add("Tax", -g * 0.37); add("Agent, 3%", -g * 0.03); }
  for (const d of l.deals) { add(d.brand, d.pay); if (l.chapter === "pro") add(`Tax on ${d.brand}`, -d.pay * 0.3); }
  add("Upkeep of what you own", -total(l, "upkeep"));
  const left = rows.reduce((n, r) => n + r.amount, 0);
  l.cash = Math.max(0, l.cash + left);
  return { rows, left };
}
