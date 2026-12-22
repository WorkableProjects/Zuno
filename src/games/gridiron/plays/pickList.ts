/** What the picker lists: tabs, sections, filters, and the plan behind every card. No drawing here. */
import { PACKAGE_ROLES, STANDARD_LOOK } from "../gmCustomPlays";
import type { DefPlayDef, OffPlayDef, SitTag } from "../gmPlayCatalog";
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

export type Tab = "suggested" | "formation" | "concept" | "type" | "player" | "personnel" | "trick" | "starred" | "recent";
export function tabsFor(unit: Unit): Array<[Tab, string]> {
  return unit === "offense"
    ? [["suggested", "Suggestions"], ["formation", "Formation"], ["concept", "Concept"], ["type", "Play type"], ["player", "Player"], ["personnel", "Personnel"], ["trick", "Trick plays"], ["starred", "Favorites"], ["recent", "Recent"]]
    : [["suggested", "Suggestions"], ["formation", "Package"], ["concept", "Coverage"], ["type", "Call type"], ["personnel", "Pressure"], ["starred", "Favorites"], ["recent", "Recent"]];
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
    const c = isOff(p) ? `${p.call.formation} ${p.call.personnel} ${p.call.concept} ${TYPE_NAME[p.call.type] ?? ""}` : `${p.call.pkg} ${p.call.call} ${p.call.shell}`;
    const all = `${p.name} ${p.tagline} ${p.group} ${c}`.toLowerCase();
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

export interface Section<T extends PlayDef> {
  name: string;
  plays: T[];
}
const RUSH_WORD: Record<number, string> = { 3: "Three rush", 4: "Four rush", 5: "Five rush", 6: "Six rush", 7: "Seven rush" };
const SHELL_ORDER = ["Cover 1", "Cover 2", "Cover 3", "Man Blitz"];
const PERSONNEL_NAME: Record<string, string> = { "10": "10, four receivers", "11": "11, one tight end", "12": "12, two tight ends", "21": "21, two backs", "22": "22, two backs and two tight ends" };

export function sectionsFor<T extends PlayDef>(tab: Tab, plays: T[], starred: readonly string[], recent: readonly string[], who?: (plan: PlayPlan, i: number) => string | undefined): Section<T>[] {
  if (tab === "starred") return [{ name: "Favorites", plays: plays.filter((p) => starred.includes(p.id)) }];
  if (tab === "recent") return [{ name: "Recent", plays: recent.map((id) => plays.find((p) => p.id === id)).filter((p): p is T => !!p) }];
  const tricks = (p: PlayDef) => isOff(p) && (p.group === "Trick" || (p.origin === "custom" && planOf(p).kind === "trick"));
  if (tab === "trick") return [{ name: "Trick plays", plays: plays.filter(tricks) }];
  const keyOf = (p: T): string => {
    if (isOff(p)) {
      if (tab === "formation") return p.call.formation;
      if (tab === "concept") return tricks(p) ? "Trick plays" : p.call.concept === "Custom" ? "Your own concepts" : p.call.concept;
      if (tab === "type") return tricks(p) ? "Trick" : TYPE_NAME[p.call.type] ?? "Other";
      if (tab === "personnel") return PERSONNEL_NAME[p.call.personnel] ?? p.call.personnel;
      const plan = planOf(p);
      const i = ballTo(plan);
      return who?.(plan, i) ?? spotName(plan, i);
    }
    const d = p as DefPlayDef;
    if (tab === "formation") return d.call.pkg;
    if (tab === "concept") return d.call.shell;
    if (tab === "type") return d.call.call;
    return RUSH_WORD[defPlanOf(d).players.filter((x) => x.job.do === "rush").length] ?? "Heavy rush";
  };
  const m = new Map<string, T[]>();
  for (const p of plays) {
    const k = keyOf(p);
    m.set(k, [...(m.get(k) ?? []), p]);
  }
  const out = [...m.entries()].map(([name, list]) => ({ name, plays: list }));
  if (tab === "concept" && plays.length && !isOff(plays[0])) out.sort((a, b) => SHELL_ORDER.indexOf(a.name) - SHELL_ORDER.indexOf(b.name));
  if (tab === "personnel") out.sort((a, b) => (plays.length && isOff(plays[0]) ? a.name.localeCompare(b.name) : Object.values(RUSH_WORD).indexOf(a.name) - Object.values(RUSH_WORD).indexOf(b.name)));
  return out;
}

export interface Row<T extends PlayDef> {
  section: number;
  /** Position in the flat list of its first card. */
  first: number;
  plays: T[];
}
/** Rows of three. A new section always starts a new row. */
export function rowsOf<T extends PlayDef>(sections: Section<T>[]): Row<T>[] {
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
