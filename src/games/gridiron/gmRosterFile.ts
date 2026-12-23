/**
 * Custom rosters as a file. A file is a plain list of teams and players; loading one turns it into God Mode edits, so every
 * value goes through the same checks as a change made by hand, and Undo takes the whole thing back.
 */
import type { GodEdit, PlayerSpec } from "./gmGod";
import { teamPlayers } from "./gmLeague";
import { heightOf, weightOf } from "./gmPhysique";
import { ovr } from "./gmPlayers";
import { POSITIONS, type Attrs, type Career, type Player, type Pos } from "./gmTypes";

export interface RosterPlayer { first: string; last: string; pos: Pos; num?: number; age?: number; overall?: number; heightIn?: number; weightLb?: number; college?: string; attrs?: Partial<Attrs> }
export interface RosterTeam { abbr: string; city?: string; name?: string; newAbbr?: string; colors?: [string, string]; stadium?: string; players?: RosterPlayer[] }
export interface RosterFile { gridironRoster: 1; teams: RosterTeam[] }
export interface RosterPlan { edits: GodEdit[]; say: string }

export function writeRoster(c: Career): RosterFile {
  return {
    gridironRoster: 1,
    teams: c.teams.map((t) => ({
      abbr: t.abbr, city: t.city, name: t.name, colors: t.colors, stadium: t.stadium,
      players: teamPlayers(t.id, c.players).map((p) => ({ first: p.first, last: p.last, pos: p.pos, num: p.num, age: p.age, overall: ovr(p), heightIn: heightOf(p), weightLb: weightOf(p), college: p.college })),
    })),
  };
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const MOST = 90;

/** Reads a file and works out what it would change, or says in one sentence why it cannot be used. */
export function readRoster(c: Career, text: string): { ok: true; plan: RosterPlan } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return no("This is not a roster file. It has to be JSON, like the one the save button makes.");
  }
  const teams = Array.isArray(raw) ? raw : isRec(raw) ? raw.teams : null;
  if (!Array.isArray(teams) || !teams.length) return no("There are no teams in this file.");
  const edits: GodEdit[] = [];
  const seen = new Set<number>();
  let changed = 0;
  let made = 0;
  for (const [n, t] of teams.entries()) {
    const abbr = isRec(t) ? str(t.abbr) : undefined;
    if (!isRec(t) || !abbr) return no(`Team ${n + 1} has no abbreviation.`);
    const team = c.teams.find((x) => x.abbr.toUpperCase() === abbr.toUpperCase());
    if (!team) return no(`No team here is called ${abbr}. Use an abbreviation from this league.`);
    if (seen.has(team.id)) return no(`${abbr} is in the file twice.`);
    seen.add(team.id);
    const colors = Array.isArray(t.colors) && t.colors.length === 2 && t.colors.every((x) => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x)) ? (t.colors as [string, string]) : undefined;
    const patch = { ...(str(t.city) ? { city: str(t.city) } : {}), ...(str(t.name) ? { name: str(t.name) } : {}), ...(str(t.newAbbr) ? { abbr: str(t.newAbbr) } : {}), ...(str(t.stadium) ? { stadium: str(t.stadium) } : {}), ...(colors ? { colors } : {}) };
    if (Object.keys(patch).length) edits.push({ op: "team.set", id: team.id, patch });
    if (t.players === undefined) continue;
    if (!Array.isArray(t.players)) return no(`The players of ${abbr} are not a list.`);
    // A player in the file takes the place of the man closest to him in quality at his position. Extra ones are added.
    const here = new Map<Pos, Player[]>();
    const all = teamPlayers(team.id, c.players);
    for (const p of [...all].sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)) here.set(p.pos, [...(here.get(p.pos) ?? []), p]);
    const list: Array<PlayerSpec & { first: string; last: string }> = [];
    for (const [k, p] of t.players.entries()) {
      const first = isRec(p) ? str(p.first) : undefined;
      const last = isRec(p) ? str(p.last) : undefined;
      const pos = isRec(p) ? POSITIONS.find((x) => x === p.pos) : undefined;
      if (!isRec(p) || !first || !last) return no(`Player ${k + 1} of ${abbr} needs a first and a last name.`);
      if (!pos) return no(`${first} ${last} of ${abbr} has no position this game knows. Use one of ${POSITIONS.join(", ")}.`);
      const attrs = isRec(p.attrs) ? (Object.fromEntries(Object.entries(p.attrs).filter(([, v]) => num(v) !== undefined)) as Partial<Attrs>) : undefined;
      const more = { num: num(p.num), age: num(p.age), heightIn: num(p.heightIn), weightLb: num(p.weightLb), college: str(p.college), attrs: attrs && Object.keys(attrs).length ? attrs : undefined, overall: num(p.overall) };
      list.push({ first, last, pos, ...(Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) as object) });
    }
    list.sort((a, b) => (b.overall ?? 60) - (a.overall ?? 60));
    let room = MOST - all.length;
    for (const { overall, ...p } of list) {
      const old = here.get(p.pos)?.shift();
      if (!old) {
        if (room-- <= 0) return no(`${abbr} has too many players. A team holds ${MOST}.`);
        edits.push({ op: "player.create", player: { ...p, ...(overall !== undefined ? { overall } : {}) }, to: { team: team.id } });
        made++;
        continue;
      }
      edits.push({ op: "player.set", id: old.id, patch: p });
      if (overall !== undefined && !p.attrs && overall !== ovr(old)) edits.push({ op: "player.overall", id: old.id, target: overall });
      changed++;
    }
  }
  return { ok: true, plan: { edits, say: `${seen.size} ${seen.size === 1 ? "team" : "teams"}, ${changed + made} players${made ? `, ${made} of them new` : ""}.` } };
}
