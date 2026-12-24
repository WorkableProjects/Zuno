/**
 * The business side of the club: what a day at the stadium costs, who comes, what gets built, and what is left in the bank. The
 * salary cap still decides who you can sign; this money builds the place around the team. Everything here is worked out from the
 * career itself, so the same week always earns the same. Careers from before this existed open their books the first time they are read.
 */
import { inbox, payroll } from "./gmCareer";
import { computeStandings } from "./gmLeague";
import { clamp, hashSeed } from "./gmRandom";
import type { Career, ScheduledGame, Team } from "./gmTypes";
import { STAFF_ROLES } from "./gmTypes";

export type PriceId = "ticket" | "parking" | "food" | "merch";
export type PlaceId = "seats" | "training" | "medical" | "scouting" | "fanzone";
export interface Book { year: number; week: number; in: number; out: number; crowd?: number; full?: number; what: string }
export interface Club {
  /** $M in the bank. */
  cash: number;
  /** How the town feels, 0 to 100. */
  fans: number;
  prices: Record<PriceId, number>;
  built: Record<PlaceId, number>;
  building: { what: PlaceId; weeks: number } | null;
  books: Book[];
}

export const PRICES: Record<PriceId, { name: string; min: number; max: number; step: number; note: string }> = {
  ticket: { name: "Ticket", min: 20, max: 400, step: 5, note: "The biggest earner, and the first thing that keeps people home." },
  parking: { name: "Parking", min: 0, max: 100, step: 5, note: "One car for about every three fans." },
  food: { name: "Food and drink", min: 4, max: 40, step: 1, note: "What a fan pays for one round." },
  merch: { name: "Jerseys and caps", min: 10, max: 150, step: 5, note: "Sells best when you are winning." },
};
export const TOP = 5;
export const PLACES: Record<PlaceId, { name: string; does: (level: number) => string }> = {
  seats: { name: "Stadium", does: (n) => `${seatsAt(n).toLocaleString("en-US")} seats` },
  training: { name: "Training center", does: (n) => (n ? `Practice improves players ${n * 12}% more often` : "Standard practice fields") },
  medical: { name: "Medical center", does: (n) => (n ? `${n * 8}% chance each week that an injured player heals a week sooner` : "Standard treatment room") },
  scouting: { name: "Scouting department", does: (n) => (n ? `${n * 12} more scouting points a season` : "Standard scouting budget") },
  fanzone: { name: "Fan zone", does: (n) => (n ? `Fans warm to you faster, and spend ${n * 5}% more` : "A gate and a hot dog stand") },
};
const COST = [16, 26, 38, 54, 76];
const WEEKS = [3, 4, 5, 6, 8];
const STADIUM = 1.6;
export const seatsAt = (level: number) => 60000 + level * 4500;
export const upgradeCost = (what: PlaceId, level: number) => Math.round(COST[Math.min(level, TOP - 1)] * (what === "seats" ? STADIUM : 1));
export const upgradeWeeks = (level: number) => WEEKS[Math.min(level, TOP - 1)];

const MARKET = { Small: 0.86, Medium: 1, Large: 1.16 } as const;
/** What this town thinks is fair right now: a bigger market and a happier crowd will pay more. */
export function fairPrice(t: Pick<Team, "market">, fans: number, id: PriceId): number {
  const base = { ticket: 120, parking: 35, food: 14, merch: 50 }[id];
  const p = PRICES[id];
  return clamp(Math.round((base * MARKET[t.market] * (0.75 + fans / 200)) / p.step) * p.step, p.min, p.max);
}

export function newClub(t: Pick<Team, "market">): Club {
  const fans = 55;
  return { cash: 24, fans, prices: { ticket: fairPrice(t, fans, "ticket"), parking: fairPrice(t, fans, "parking"), food: fairPrice(t, fans, "food"), merch: fairPrice(t, fans, "merch") }, built: { seats: 1, training: 0, medical: 0, scouting: 0, fanzone: 0 }, building: null, books: [] };
}
/** The user's club. A new job at another club opens that club's books. */
export function clubOf(c: Career): Club {
  if (!c.club || c.clubTeam !== c.userTeam) { c.club = newClub(c.teams[c.userTeam]); c.clubTeam = c.userTeam; }
  return c.club;
}

const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : d);
/** Nothing in a save file is trusted. */
export function validateClub(raw: unknown, t: Pick<Team, "market">): Club {
  const d = newClub(t);
  if (typeof raw !== "object" || raw === null) return d;
  const x = raw as Partial<Club>;
  const get = (o: unknown, k: string) => (typeof o === "object" && o !== null ? (o as Record<string, unknown>)[k] : undefined);
  for (const k of Object.keys(PRICES) as PriceId[]) d.prices[k] = num(get(x.prices, k), d.prices[k], PRICES[k].min, PRICES[k].max);
  for (const k of Object.keys(PLACES) as PlaceId[]) d.built[k] = Math.round(num(get(x.built, k), d.built[k], 0, TOP));
  d.cash = num(x.cash, d.cash, -500, 100000);
  d.fans = num(x.fans, d.fans, 0, 100);
  const b = x.building;
  if (b && typeof b === "object" && b.what in PLACES && d.built[b.what] < TOP) d.building = { what: b.what, weeks: Math.round(num(b.weeks, 1, 1, 12)) };
  if (Array.isArray(x.books)) {
    d.books = x.books.filter((e) => e && typeof e === "object" && typeof e.year === "number" && typeof e.week === "number").slice(-KEEP).map((e) => ({
      year: e.year, week: e.week, in: num(e.in, 0, 0, 1000), out: num(e.out, 0, 0, 1000), what: typeof e.what === "string" ? e.what.slice(0, 60) : "",
      ...(typeof e.crowd === "number" ? { crowd: num(e.crowd, 0, 0, 200000), full: num(e.full, 0, 0, 1) } : {}),
    }));
  }
  return d;
}
const KEEP = 44;

export interface Gate { crowd: number; full: number; ticket: number; parking: number; food: number; merch: number; total: number }
/** One home game at today's prices. Dearer than fair empties seats faster than it earns. */
export function gate(c: Career, club = clubOf(c), g?: ScheduledGame): Gate {
  const t = c.teams[c.userTeam];
  const { w, l } = computeStandings(c.teams, c.schedule)[c.userTeam];
  const form = w + l ? w / (w + l) - 0.5 : 0;
  const r = (k: PriceId) => club.prices[k] / Math.max(1, fairPrice(t, club.fans, k));
  // The rest of the bill counts a little when people decide whether to come.
  const bill = r("ticket") * 0.76 + r("parking") * 0.1 + r("food") * 0.1 + r("merch") * 0.04;
  const wants = 0.62 + club.fans / 190 + form * 0.24 + (g?.round ? 0.15 : 0);
  const luck = g ? ((hashSeed(c.seed, "gate", c.year, g.id) % 100) / 100 - 0.5) * 0.05 : 0;
  const seats = seatsAt(club.built.seats);
  const full = clamp(wants * (1.12 - 0.5 * (bill - 1) - 0.3 * Math.max(0, bill - 1.2)) + luck, 0.12, 1);
  const crowd = Math.round(seats * full);
  const buys = (k: PriceId, each: number) => each * clamp(1.5 - 0.5 * r(k), 0.1, 1.35);
  const zone = 1 + club.built.fanzone * 0.05;
  const m = (n: number) => Math.round((n / 1e6) * 100) / 100;
  const out = {
    ticket: m(crowd * club.prices.ticket * 0.82), parking: m((crowd / 3) * club.prices.parking * clamp(1.4 - 0.4 * r("parking"), 0.2, 1.2)),
    food: m(crowd * club.prices.food * buys("food", 1.7) * zone), merch: m(crowd * club.prices.merch * buys("merch", 0.13) * (1 + form) * zone),
  };
  return { crowd, full, ...out, total: m((out.ticket + out.parking + out.food + out.merch) * 1e6) };
}

/** Pay, staff and keeping the lights on, for one week. */
export function weeklyBills(c: Career, club = clubOf(c)) {
  const t = c.teams[c.userTeam];
  const m = (n: number) => Math.round(n * 100) / 100;
  const players = m(payroll(c, c.userTeam) / 18);
  const staff = m(STAFF_ROLES.reduce((s, r) => s + (t.staff[r]?.salary ?? 0), 0) / 18);
  const upkeep = m(1.1 + Object.values(club.built).reduce((a, b) => a + b, 0) * 0.12);
  return { players, staff, upkeep, total: m(players + staff + upkeep) };
}
/** The league's television money, split evenly, grows with the cap. */
export const leagueShare = (c: Pick<Career, "cap">) => Math.round((c.cap / 18) * 0.95 * 100) / 100;

/** Closes the week: the gate, the bills, the builders, and how the town feels. Regular season and playoffs only. */
export function closeWeek(c: Career) {
  const club = clubOf(c);
  const g = c.schedule.find((x) => x.week === c.week && x.result && (x.home === c.userTeam || x.away === c.userTeam));
  const home = !!g && g.home === c.userTeam && !g.neutral;
  const take = home ? gate(c, club, g) : null;
  const regular = c.phase === "regular";
  const bills = regular ? weeklyBills(c, club) : { total: Math.round((1.1 + 0.3) * 100) / 100 };
  const income = (take?.total ?? 0) + (regular ? leagueShare(c) : g ? 4 : 0);
  club.cash = Math.round((club.cash + income - bills.total) * 100) / 100;
  club.books.push({ year: c.year, week: c.week, in: Math.round(income * 100) / 100, out: bills.total, what: take ? "Home game" : g ? "Away game" : "No game", ...(take ? { crowd: take.crowd, full: take.full } : {}) });
  club.books = club.books.slice(-KEEP);
  if (g?.result) {
    const s = g.result.score, mine = g.home === c.userTeam ? s[0] - s[1] : s[1] - s[0];
    const t = c.teams[c.userTeam];
    const dear = home ? club.prices.ticket / fairPrice(t, club.fans, "ticket") - 1 : 0;
    club.fans = clamp(Math.round((club.fans + (mine > 0 ? 2.4 : mine < 0 ? -1.9 : 0) + (g.round && mine > 0 ? 3 : 0) + club.built.fanzone * 0.3 - clamp(dear * 5, -1.5, 5) + (52 - club.fans) * 0.02) * 10) / 10, 0, 100);
  }
  build(c, club);
  if (club.cash < 0) {
    c.jobSecurity = clamp(c.jobSecurity - 1.5, 0, 100);
    if (club.books.length % 4 === 0) inbox(c, "owner", "The owner", "We are in the red", `The club owes $${Math.abs(club.cash).toFixed(1)}M. Every week in debt costs you job security. Look at prices, or hold off on building.`);
  }
}
function build(c: Career, club: Club) {
  if (!club.building || --club.building.weeks > 0) return;
  const { what } = club.building;
  club.built[what] = Math.min(TOP, club.built[what] + 1);
  club.building = null;
  if (what === "scouting") c.scoutPoints += 12;
  inbox(c, "owner", "Facilities", `${PLACES[what].name}: work finished`, `Level ${club.built[what]}. ${PLACES[what].does(club.built[what])}.`);
}
/** The offseason: builders finish what they started, and the league's season check arrives. */
export function closeSeason(c: Career) {
  const club = clubOf(c);
  if (club.building) { club.building.weeks = 1; build(c, club); }
  club.fans = clamp(Math.round((club.fans + (55 - club.fans) * 0.18) * 10) / 10, 0, 100);
  c.scoutPoints += club.built.scouting * 12;
}

export function startUpgrade(c: Career, what: PlaceId): { ok: boolean; message: string } {
  const club = clubOf(c);
  const level = club.built[what];
  const { name } = PLACES[what];
  if (club.building) return { ok: false, message: `The builders are busy with the ${PLACES[club.building.what].name.toLowerCase()}.` };
  if (level >= TOP) return { ok: false, message: `${name} is as good as it gets.` };
  const cost = upgradeCost(what, level);
  if (club.cash < cost) return { ok: false, message: `That costs $${cost}M and the club has $${club.cash.toFixed(1)}M.` };
  club.cash = Math.round((club.cash - cost) * 100) / 100;
  club.building = { what, weeks: upgradeWeeks(level) };
  return { ok: true, message: `Work on the ${name.toLowerCase()} has started. ${club.building.weeks} weeks.` };
}
export function setPrice(c: Career, id: PriceId, v: number) {
  const p = PRICES[id];
  clubOf(c).prices[id] = clamp(Math.round(v / p.step) * p.step, p.min, p.max);
}
export function fairPrices(c: Career) {
  const club = clubOf(c);
  for (const k of Object.keys(PRICES) as PriceId[]) club.prices[k] = fairPrice(c.teams[c.userTeam], club.fans, k);
}
export const trainingLift = (c: Career) => 1 + clubOf(c).built.training * 0.12;
export const healChance = (c: Career) => clubOf(c).built.medical * 0.08;
