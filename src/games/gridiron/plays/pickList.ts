/** What the picker lists: tabs, sections, filters, and the plan behind every card. No drawing here. */
import { PACKAGE_ROLES, STANDARD_LOOK } from "../gmCustomPlays";
import { coverName, type DefPlayDef, type OffPlayDef, type SitTag } from "../gmPlayCatalog";
import { buildDefense, buildPlan, flip, flipDefense } from "../sim/plan/build";
import type { DefPlan, PlayPlan } from "../sim/plan/types";
import { ballTo } from "./planData";
import { spotName } from "./words";

/** The situation a call is being made in. All fields are in the calling team's frame (ballOn from its own goal). */
export interface PickSit {
  down: number;
  dist: number;
  ballOn: number;
  quarter: number;
  clock: number;
  /** Calling team's lead (negative when trailing). */
  diff: number;
}
export type PlayDef = OffPlayDef | DefPlayDef;
export type Unit = "offense" | "defense";

export const TAG_LABEL: Record<SitTag, string> = {
  "short-yardage": "Short yardage", "goal-line": "Goal line", "red-zone": "Red zone", "two-minute": "Two-minute", "long-yardage": "Long yardage", neutral: "Any situation",
};

/** Tags the current situation asks for, most specific first. */
export function wantedTags(s: PickSit): SitTag[] {
  const w: SitTag[] = [];
  const toGo = s.ballOn + s.dist >= 100;
  if (toGo && s.ballOn >= 95) w.push("goal-line");
  if (s.dist <= 2) w.push("short-yardage");
  if (s.ballOn >= 80) w.push("red-zone");
  if ((s.quarter === 2 || s.quarter === 4) && s.clock <= 120) w.push("two-minute");
  if (s.dist >= 8 && (s.down >= 2 || s.dist >= 12)) w.push("long-yardage");
  return w;
}
export function situationText(s: PickSit): string {
  const w = wantedTags(s).map((t) => TAG_LABEL[t].toLowerCase());
  return w.length ? w.join(", ") : "an even down";
}

/** Plays that fit the situation best (never more than `max`), with the reasons. Deterministic, catalog order breaks ties. */
export function suggest<T extends PlayDef>(plays: T[], s: PickSit, max = 6): Array<{ play: T; why: SitTag[] }> {
  const want = wantedTags(s);
  const scored = plays.filter((p) => p.group !== "Trick").map((play, i) => {
    const why = want.filter((t) => play.tags.includes(t));
    return { play, why, score: why.length * 10 - (want.indexOf(why[0] ?? "neutral") + 1) * 0.1, i };
  });
  const hits = scored.filter((x) => x.why.length > 0).sort((a, b) => b.score - a.score || a.i - b.i);
  const out = hits.slice(0, max).map(({ play, why }) => ({ play, why }));
  // On an even down everything fits, so show a spread of ideas instead of six of one kind.
  const seen = new Set(out.map((o) => o.play.group));
  for (const fresh of [true, false]) for (const x of scored) {
    if (out.length >= Math.min(max, 6)) break;
    if (out.some((o) => o.play.id === x.play.id) || x.play.origin === "custom" || !x.play.tags.includes("neutral") || (fresh && seen.has(x.play.group))) continue;
    seen.add(x.play.group);
    out.push({ play: x.play, why: [] });
  }
  return out;
}

export const isOff = (p: PlayDef): p is OffPlayDef => "formation" in p.call;
export const isRun = (p: OffPlayDef) => p.call.type === "run";
const TYPE_NAME: Record<string, string> = { run: "Run", short: "Short pass", medium: "Medium pass", deep: "Deep pass", screen: "Screen", playaction: "Play action" };

export type Tab = "suggested" | "kicks" | "club" | "mine" | "formation" | "concept" | "type" | "situation" | "player" | "personnel" | "trick" | "starred" | "recent";
/** The tabs that only sort the whole book another way. In the picker they are one tab with a choice beside it. */
const VIEWS = new Set<Tab>(["type", "formation", "situation", "concept", "personnel", "player", "trick"]);
export const isView = (t: Tab): boolean => VIEWS.has(t);
/** The two ways a coach looks for a play, always one press away, and coverage on defense. The rest are under one more tab. */
export const DIRECT: Record<Unit, Tab[]> = { offense: ["type", "formation"], defense: ["type", "formation", "concept"] };
export const MORE = "More";
/** `club` is the name of the team whose own playbook gets a tab: NFL mode. */
export function tabsFor(unit: Unit, club?: string): Array<[Tab, string]> {
  const own: Array<[Tab, string]> = club ? [["club", `${club} plays`]] : [];
  return unit === "offense"
    ? [["suggested", "Suggestions"], ...own, ["mine", "Your plays"], ["type", "Play type"], ["formation", "Formation"], ["situation", "Situation"], ["concept", "Concept"], ["personnel", "Personnel"], ["player", "Player"], ["trick", "Trick plays"], ["starred", "Favorites"], ["recent", "Recent"]]
    : [["suggested", "Suggestions"], ...own, ["mine", "Your calls"], ["concept", "Coverage"], ["formation", "Front"], ["personnel", "Pressure"], ["situation", "Situation"], ["type", "Call type"], ["starred", "Favorites"], ["recent", "Recent"]];
}

export interface PlayFilter {
  query: string;
  formation: string;
  personnel: string;
  /** Only the coach's own plays. */
  mine: boolean;
}
export const NO_FILTER: PlayFilter = { query: "", formation: "", personnel: "", mine: false };
export const formationOf = (p: PlayDef) => (isOff(p) ? p.call.formation : p.call.pkg);
export const personnelOf = (p: PlayDef) => (isOff(p) ? p.call.personnel : p.call.call);

export function filterPlays<T extends PlayDef>(plays: T[], f: PlayFilter): T[] {
  const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return plays.filter((p) => {
    if (f.mine && p.origin !== "custom") return false;
    if (f.formation && formationOf(p) !== f.formation) return false;
    if (f.personnel && personnelOf(p) !== f.personnel) return false;
    if (!words.length) return true;
    const c = isOff(p) ? `${p.call.formation} ${p.call.personnel} ${p.call.concept} ${TYPE_NAME[p.call.type] ?? ""}` : `${p.call.pkg} ${p.call.call} ${p.call.shell} ${coverName(p.call)} ${p.call.front ?? ""} ${p.call.blitz ?? ""} ${p.call.stunt ? "stunt" : ""} ${p.call.spy ? "spy" : ""}`;
    // Your own plays also answer to "my", "mine", "custom" and "your plays".
    const all = `${p.name} ${p.tagline} ${p.group} ${c}${p.origin === "custom" ? " my mine your yours own custom plays" : ""}`.toLowerCase();
    return words.every((w) => all.includes(w));
  });
}

// ---------------------------------------------------------------------------
// Plans

const plans = new WeakMap<object, [PlayPlan?, PlayPlan?]>();
/** The plan of a card, as called or flipped. */
export function planOf(p: OffPlayDef, flipped = false): PlayPlan {
  const got = plans.get(p.call) ?? [];
  const k = flipped ? 1 : 0;
  if (!got[k]) {
    const side = p.call.side === -1 ? -1 : 1;
    got[k] = p.call.plan ? (flipped ? flip(p.call.plan) : p.call.plan) : buildPlan({ ...p.call, playId: p.id, label: p.name, side: flipped ? ((-side) as -1 | 1) : side });
    plans.set(p.call, got);
  }
  return got[k]!;
}
/** The same play with its call turned round, ready to hand to the game. */
export function flippedPlay<T extends PlayDef>(p: T): T {
  if (!isOff(p)) return p.call.plan ? { ...p, call: { ...p.call, plan: flipDefense(p.call.plan) } } : p;
  const side = p.call.side === -1 ? 1 : -1;
  return { ...p, call: { ...p.call, side, ...(p.call.plan ? { plan: flip(p.call.plan) } : {}) } };
}
export const STANDARD_PLAN = buildPlan({ ...STANDARD_LOOK });
export function defPlanOf(p: DefPlayDef, look: PlayPlan = STANDARD_PLAN): DefPlan {
  return buildDefense(p.call, look, PACKAGE_ROLES[p.call.pkg], () => 0.45);
}

// ---------------------------------------------------------------------------
// Sections

export interface Section<T> {
  name: string;
  plays: T[];
}

// ---------------------------------------------------------------------------
// Categories. Every list, in the picker and in the library, is built from `categoriesOf`: a play is under a heading
// there if, and only if, this says so.

/** The tabs that sort the whole book. */
export type ViewTab = "type" | "formation" | "concept" | "personnel" | "situation" | "trick" | "player";

const RUSH_WORD: Record<number, string> = { 3: "Three rush", 4: "Four rush", 5: "Five rush", 6: "Six rush", 7: "Seven rush" };
const PERSONNEL_NAME: Record<string, string> = { "10": "10, four receivers", "11": "11, one tight end", "12": "12, two tight ends", "21": "21, two backs", "22": "22, two backs and two tight ends" };
const GROUP_NAME: Record<string, string> = { Trick: "Trick plays" };
const FRONT_NAME: Record<string, string> = { "4-3": "4-3 front", "3-4": "3-4 front", Bear: "Bear front", "46": "46 front", Tite: "Tite front", Quarter: "Quarter, three down" };
/** Headings in the order a coach reads them. Anything not listed follows in catalog order. */
const ORDER: Partial<Record<ViewTab, string[]>> = {
  type: ["Inside Run", "Outside Run", "Gap Run", "Draw", "Option", "RPO", "Quick Game", "Intermediate", "Deep Shots", "Play Action", "Screens", "Trick plays", "Run D", "Zone", "Man", "Blitz"],
  formation: ["Shotgun", "Singleback", "I-Form", "Pistol", "Empty", "Goal Line", "Base", "Nickel", "Dime", ...Object.values(FRONT_NAME)],
  concept: ["Cover 0", "Cover 1", "Cover 1 Robber", "Cover 2", "Cover 2 Man", "Tampa 2", "Cover 3", "Cover 3 Match", "Cover 4", "Cover 6", "Cover 8", "Prevent"],
  personnel: [...Object.values(PERSONNEL_NAME), ...Object.values(RUSH_WORD), "Man blitzes", "Zone blitzes", "Sim pressures", "Run blitzes", "Stunts", "Spy"],
  situation: ["Any situation", "Short yardage", "Goal line", "Red zone", "Long yardage", "Two-minute"],
};

export const isTrick = (p: PlayDef) => isOff(p) && p.group === "Trick";

/** The headings a play belongs under in one view. The player view depends on who is on the field, so it takes `who`. */
export function categoriesOf(p: PlayDef, view: ViewTab, who?: (plan: PlayPlan, i: number) => string | undefined): string[] {
  if (view === "trick") return isTrick(p) ? [GROUP_NAME.Trick] : [];
  if (view === "situation") {
    const tags = p.tags.filter((t) => t !== "neutral").map((t) => TAG_LABEL[t]);
    return [...(p.tags.includes("neutral") || !tags.length ? [TAG_LABEL.neutral] : []), ...tags];
  }
  if (isOff(p)) {
    if (view === "type") return [GROUP_NAME[p.group] ?? p.group];
    if (view === "formation") return [p.call.formation];
    if (view === "concept") return [isTrick(p) ? GROUP_NAME.Trick : p.call.concept === "Custom" ? "Your own concepts" : p.call.concept];
    if (view === "personnel") return [PERSONNEL_NAME[p.call.personnel] ?? p.call.personnel];
    const plan = planOf(p);
    const i = ballTo(plan);
    return [who?.(plan, i) ?? spotName(plan, i)];
  }
  const c = (p as DefPlayDef).call;
  if (view === "type") return [c.call];
  if (view === "formation") return [c.pkg, ...(c.front ? [FRONT_NAME[c.front]] : [])];
  if (view === "concept") return [coverName(c)];
  if (view === "player") return [];
  const out = [RUSH_WORD[defPlanOf(p as DefPlayDef).players.filter((x) => x.job.do === "rush").length] ?? "Heavy rush"];
  if (c.blitz === "run") out.push("Run blitzes");
  else if (c.blitz === "sim") out.push("Sim pressures");
  else if (c.call === "Blitz" || c.blitz) out.push(c.cover ? (["0", "1", "1 Robber", "2 Man"].includes(c.cover) ? "Man blitzes" : "Zone blitzes") : c.shell === "Cover 1" || c.shell === "Man Blitz" ? "Man blitzes" : "Zone blitzes");
  if (c.stunt) out.push("Stunts");
  if (c.spy) out.push("Spy");
  return out;
}

export function sectionsFor<T extends PlayDef>(tab: Tab, plays: T[], starred: readonly string[], recent: readonly string[], who?: (plan: PlayPlan, i: number) => string | undefined): Section<T>[] {
  if (tab === "kicks") return [];
  if (tab === "starred") return [{ name: "Favorites", plays: plays.filter((p) => starred.includes(p.id)) }];
  if (tab === "club") return [{ name: "Known for", plays }];
  if (tab === "mine") {
    const own = plays.filter((p) => p.origin === "custom");
    const run = own.filter((p) => isOff(p) && isRun(p)), pass = own.filter((p) => isOff(p) && !isRun(p)), def = own.filter((p) => !isOff(p));
    return [{ name: "Your passes", plays: pass }, { name: "Your runs", plays: run }, { name: "Your calls", plays: def }].filter((s) => s.plays.length);
  }
  if (tab === "recent") return [{ name: "Recent", plays: recent.map((id) => plays.find((p) => p.id === id)).filter((p): p is T => !!p) }];
  if (tab === "suggested") return [{ name: "All plays", plays }];
  const m = new Map<string, T[]>();
  for (const p of plays) for (const k of categoriesOf(p, tab, who)) {
    const list = m.get(k);
    if (list) list.push(p);
    else m.set(k, [p]);
  }
  const order = ORDER[tab] ?? [];
  const at = (n: string) => (order.includes(n) ? order.indexOf(n) : order.length);
  return [...m.entries()].map(([name, list]) => ({ name, plays: list })).sort((a, b) => at(a.name) - at(b.name));
}

export interface Row<T> {
  section: number;
  /** Position in the flat list of its first card. */
  first: number;
  plays: T[];
}
/** Rows of three. A new section always starts a new row. */
export function rowsOf<T>(sections: Section<T>[]): Row<T>[] {
  const out: Row<T>[] = [];
  let first = 0;
  sections.forEach((s, section) => {
    for (let i = 0; i < s.plays.length; i += 3) {
      const plays = s.plays.slice(i, i + 3);
      out.push({ section, first, plays });
      first += plays.length;
    }
  });
  return out;
}

/** Where an arrow key goes from a card. Up and down keep the column when the next row has one. */
export function move(rows: Array<{ first: number; plays: unknown[] }>, sel: number, dir: "left" | "right" | "up" | "down"): number {
  const total = rows.reduce((n, r) => n + r.plays.length, 0);
  if (!total) return 0;
  if (dir === "left") return Math.max(0, sel - 1);
  if (dir === "right") return Math.min(total - 1, sel + 1);
  const r = rows.findIndex((x) => sel >= x.first && sel < x.first + x.plays.length);
  const next = rows[r + (dir === "down" ? 1 : -1)];
  return next ? next.first + Math.min(sel - rows[r].first, next.plays.length - 1) : sel;
}
