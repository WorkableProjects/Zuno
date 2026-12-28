/**
 * Getting players to a school. There is no draft and no money: every recruit has a few schools on his list, each with a score, and on
 * signing day he goes where the score is highest among those that offered him a place. Yours grows with the hours you give him.
 */
import { freeAgents, inbox, removeFromDepth } from "../gmCareer";
import { autoDepth, computeStandings, pct, SLOT_STARTERS, teamPlayers } from "../gmLeague";
import { fullName, ovr, ROSTER_TEMPLATE } from "../gmPlayers";
import { clamp, gauss, hashSeed, pick, rngFor } from "../gmRandom";
import type { Career, Player, Pos, Prospect, Team } from "../gmTypes";
import type { SchoolLevel } from "../gmWords";
import { freshLevel, grow, join, kid, pastOf, roomFor, toStar } from "./people";
import { COUNT, fieldIndex, makeStar, placeOf, starsOf, teamInfo, tellOf, type PastRow } from "./sides";

export interface RecruitRow {
  /** One to five, and what your own hours have added. */
  stars: number; like: number;
  /** The other schools on his list and what each is worth to him, by place in the league. */
  rivals: Array<[place: number, score: number]>;
  offer?: true;
  /** Visits happen once. */
  home?: true; campus?: true;
  /** Where he went, by place. */
  to?: number;
}
export interface Board { year: number; rows: Record<number, RecruitRow> }
export type Reach = "call" | "home" | "campus" | "tape";
export const REACHES: ReadonlyArray<{ id: Reach; name: string; hours: number; about: string }> = [
  { id: "call", name: "Call him", hours: 1, about: "A little closer every time" },
  { id: "tape", name: "Watch his tape", hours: 1, about: "Narrows down how good he is" },
  { id: "home", name: "Visit his home", hours: 3, about: "Once. His family remembers it" },
  { id: "campus", name: "Bring him to a game", hours: 4, about: "Once. Worth more when you are winning" },
];
/** Hours a week for recruiting. What is left over is gone. */
export const HOURS: Record<SchoolLevel, number> = { hs: 7, college: 12 };
const SIZE: Record<SchoolLevel, number> = { hs: 44, college: 110 };
export const LIMIT = 60;
const MIX: Pos[] = ROSTER_TEMPLATE.flatMap(([pos, n]) => Array<Pos>(n).fill(pos));

/** A new class of recruits, with their lists. The best high school seniors are on it by the names they played under. */
export function openBoard(c: Career) {
  const level = c.level, l = c.ladder;
  if (!level || !l) return;
  const r = rngFor(c.seed, "recruits", level, c.year), men: Array<{ p: Player; stars: number }> = [], here = placeOf(c, c.userTeam);
  if (level === "college") for (const s of l.sides.hs.stars) if (s.yrs === 3) men.push({ p: Object.assign(grow(c.seed, { ...s, age: 17, yrs: 0 }, "college"), { teamId: null }), stars: starsOf(s.ovr, s.pot) });
  while (men.length < SIZE[level]) {
    const x = r(), stars = x < 0.04 ? 5 : x < 0.2 ? 4 : x < 0.52 ? 3 : x < 0.84 ? 2 : 1, q = level === "hs" ? 35.5 + stars * 2.6 : 47 + stars * 3.6;
    men.push({ stars, p: grow(c.seed, { ...makeStar(c.seed, c.nextId++, level, 0, gauss(r, q, 1.8), 60 + stars * 6.2 + gauss(r, 0, 3.5), 0, pick(r, MIX)), age: level === "hs" ? 13 : 17 }, level) });
  }
  men.sort((a, b) => b.stars - a.stars || b.p.pot - a.p.pot || a.p.id - b.p.id);
  const rows: Board["rows"] = {}, list: Prospect[] = [], x = l.sides[level];
  men.forEach(({ p, stars }, i) => {
    p.college = "";
    c.players[p.id] = p;
    const a = p.attrs;
    list.push({ playerId: p.id, rank: i + 1, scouted: 0, proDay: false, combine: { forty: Math.round((4.22 + (99 - a.spd) * 0.0125) * 100) / 100, bench: Math.max(4, Math.round(a.str / 3.6)), vertical: Math.round((24 + a.agi / 7) * 2) / 2, cone: Math.round((6.55 + (99 - a.agi) * 0.012) * 100) / 100 } });
    // Three schools about as good as he is, whatever you do.
    const near = Array.from({ length: COUNT[level] }, (_, t) => ({ t, v: Math.abs(x.p[t] - stars) + r() * 1.4 })).filter((k) => k.t !== here).sort((k, m) => k.v - m.v).slice(0, 3);
    rows[p.id] = { stars, like: 0, rivals: near.map(({ t }) => [t, Math.round(30 + x.p[t] * 9 + r() * 12)]) };
  });
  c.prospects = list;
  l.board = { year: c.year, rows };
  c.scoutPoints = HOURS[level];
}

/** Places you can still give: everybody who leaves in the summer, and what the roster has room for. */
export function placesLeft(c: Career): number {
  const mine = teamPlayers(c.userTeam, c.players, true), gone = c.phase === "regular" || c.phase === "playoffs" ? mine.filter((p) => p.yrs >= 3).length : c.phase === "resign" ? mine.filter((p) => p.yrs >= 4).length : 0;
  return Math.max(0, LIMIT - mine.length + gone - offersOut(c));
}
export const offersOut = (c: Career): number => Object.values(c.ladder?.board?.rows ?? {}).filter((x) => x.offer && x.to === undefined).length;

/** What your school is worth to him before you have said a word, and why. */
export function pull(c: Career, p: Player, t: Team = c.teams[c.userTeam]): { score: number; why: Array<[label: string, points: number]> } {
  const x = c.ladder!.sides[c.level!], place = placeOf(c, t.id), st = computeStandings(c.teams, c.schedule)[t.id], games = st.w + st.l + st.t, { better, fit } = roomFor(c, t, p);
  const why: Array<[string, number]> = [
    ["Your school's name", Math.round(30 + x.p[place] * 9)],
    ["Your record", games ? Math.round((pct(st.w, st.l, st.t) - 0.5) * 16) : 0],
    ["A chance to play", clamp(7 - better * 2, -3, 7)],
    ["How you play", fit * 2],
    ["Close to home", hashSeed("home", p.id, place) % 9],
  ];
  if (t.id === c.userTeam) why.push(["What he thinks of you", Math.round((c.ladder!.rep - 40) / 9)]);
  return { score: why.reduce((n, [, v]) => n + v, 0), why: why.filter(([, v]) => v) };
}
export const myScore = (c: Career, id: number): number => { const row = c.ladder?.board?.rows[id]; return row ? pull(c, c.players[id]).score + Math.round(row.like) : 0; };
/** Everybody on his list, you included, best first. */
export function raceFor(c: Career, id: number): Array<{ place: number; score: number; you: boolean }> {
  const row = c.ladder?.board?.rows[id];
  if (!row) return [];
  return [{ place: placeOf(c, c.userTeam), score: myScore(c, id), you: true }, ...row.rivals.map(([place, score]) => ({ place, score, you: false }))].sort((a, b) => b.score - a.score || Number(b.you) - Number(a.you));
}

export interface Said { ok: boolean; message: string }
export function reach(c: Career, id: number, how: Reach): Said {
  const row = c.ladder?.board?.rows[id], p = c.players[id], x = REACHES.find((k) => k.id === how)!, pr = c.prospects.find((k) => k.playerId === id);
  if (!row || !p || !pr) return { ok: false, message: "He is not on the board." };
  if (row.to !== undefined) return { ok: false, message: `${fullName(p)} has made up his mind.` };
  if (c.phase !== "regular" && c.phase !== "playoffs" && c.phase !== "resign") return { ok: false, message: "The time for that is over." };
  if (c.scoutPoints < x.hours) return { ok: false, message: `That takes ${x.hours} ${x.hours === 1 ? "hour" : "hours"} and you have ${c.scoutPoints} left this week.` };
  if ((how === "home" && row.home) || (how === "campus" && row.campus)) return { ok: false, message: "You have done that already." };
  if (how === "tape" && pr.scouted >= 3) return { ok: false, message: "You know all there is to know about him." };
  c.scoutPoints -= x.hours;
  if (how === "tape") { pr.scouted++; return { ok: true, message: pr.scouted >= 3 ? `You know ${fullName(p)} inside out now: ${ovr(p)} overall.` : `You have a better idea of ${fullName(p)}.` }; }
  const r = rngFor(c.seed, "reach", c.year, c.week, id, how, Math.round(row.like * 10)), st = computeStandings(c.teams, c.schedule)[c.userTeam], win = st.w + st.l ? st.w / (st.w + st.l) : 0.5;
  const by = Math.round((how === "call" ? 2.2 + r() * 1.6 : how === "home" ? 8 + r() * 4 : 7 + win * 9 + r() * 3) * 10) / 10;
  row.like = Math.min(60, Math.round((row.like + by) * 10) / 10);
  if (how === "home") row.home = true;
  if (how === "campus") row.campus = true;
  const lead = raceFor(c, id)[0];
  return { ok: true, message: `${fullName(p)} ${how === "call" ? "took the call" : how === "home" ? "showed you his room and his mother made coffee" : win >= 0.6 ? "saw a winner" : "liked the place"}. ${lead.you ? "You lead for him." : `${teamInfo(c.ladder!, c.level!, lead.place).city} still leads.`}` };
}
/** A place on the team, or the offer taken back. */
export function offerPlace(c: Career, id: number, on: boolean): Said {
  const row = c.ladder?.board?.rows[id], p = c.players[id];
  if (!row || !p) return { ok: false, message: "He is not on the board." };
  if (row.to !== undefined) return { ok: false, message: `${fullName(p)} has made up his mind.` };
  if (!on) { delete row.offer; return { ok: true, message: `The offer to ${fullName(p)} is off the table.` }; }
  if (row.offer) return { ok: true, message: `${fullName(p)} has your offer.` };
  if (placesLeft(c) <= 0) return { ok: false, message: "You have no places left to give. Take an offer back first." };
  row.offer = true;
  return { ok: true, message: `You offered ${fullName(p)} a place. He decides on signing day.` };
}
/** Every week the other schools call as well. */
export function recruitWeek(c: Career) {
  const b = c.ladder?.board;
  if (!b || !c.level) return;
  const r = rngFor(c.seed, "calls", c.level, c.year, c.week);
  for (const row of Object.values(b.rows)) for (const x of row.rivals) x[1] = Math.min(118, Math.round((x[1] + r() * 2.3) * 10) / 10);
  c.scoutPoints = HOURS[c.level];
}
/** The staff do it: offers to the best who may really come, and the hours where the race is close. */
export function recruitFor(c: Career): string[] {
  const b = c.ladder?.board;
  if (!b || (c.phase !== "regular" && c.phase !== "playoffs" && c.phase !== "resign")) return [];
  const short = needsOf(c, c.userTeam), open = c.prospects.filter((x) => b.rows[x.playerId]?.to === undefined && b.rows[x.playerId]).map((x) => ({ id: x.playerId, row: b.rows[x.playerId], gap: myScore(c, x.playerId) - Math.max(...b.rows[x.playerId].rivals.map(([, s]) => s)) }));
  const like = open.filter((x) => x.gap > -26).sort((x, y) => y.row.stars * 6 + (short.includes(c.players[y.id].pos) ? 5 : 0) + y.gap * 0.25 - (x.row.stars * 6 + (short.includes(c.players[x.id].pos) ? 5 : 0) + x.gap * 0.25) || x.id - y.id);
  const offered: string[] = [], seen = new Set<string>();
  for (const x of like) if (!x.row.offer && placesLeft(c) > 0 && offerPlace(c, x.id, true).ok) offered.push(fullName(c.players[x.id]));
  for (const x of like.filter((k) => k.row.offer && k.gap < 14)) {
    if (!x.row.home) { if (reach(c, x.id, "home").ok) seen.add(fullName(c.players[x.id])); }
    else if (!x.row.campus) { if (reach(c, x.id, "campus").ok) seen.add(fullName(c.players[x.id])); }
    while (c.scoutPoints > 0 && x.gap + x.row.like < 22 && reach(c, x.id, "call").ok) { seen.add(fullName(c.players[x.id])); if (hashSeed(x.id, c.week, c.scoutPoints) % 2) break; }
    if (c.scoutPoints <= 0) break;
  }
  return [...(offered.length ? [`Offered places to ${offered.join(", ")}.`] : []), ...(seen.size ? [`Spent the week on ${[...seen].join(", ")}.`] : [])];
}

/** Positions where next year's team is short. */
export function needsOf(c: Career, team: number): Pos[] {
  const on = teamPlayers(team, c.players, true).filter((p) => p.yrs < (c.phase === "regular" || c.phase === "playoffs" ? 3 : 4));
  return ROSTER_TEMPLATE.filter(([pos, n]) => on.filter((p) => p.pos === pos).length < n).map(([pos]) => pos);
}

// ---------------------------------------------------------------------------
// The summer

export interface Leaver { id: number; name: string; pos: Pos; ovr: number; note: string }
/** The older class is done. The best go up a league; the others hang it up. Runs when the season review is closed. */
export function graduate(c: Career): Leaver[] {
  const level = c.level!, l = c.ladder!, out: Leaver[] = [], up: Player[] = [];
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.retired) continue;
    const goes = p.yrs >= 4 || (level === "college" && p.yrs === 3 && ovr(p) >= 82);
    if (!goes) continue;
    up.push(p);
  }
  up.sort((a, b) => ovr(b) * 0.55 + b.pot * 0.45 - (ovr(a) * 0.55 + a.pot * 0.45) || a.id - b.id);
  const room = level === "hs" ? 44 : 150, next = new Set(up.slice(0, room).filter((p) => (level === "hs" ? starsOf(ovr(p), p.pot) >= 1.5 : ovr(p) >= 64)).map((p) => p.id));
  l.up ??= { hs: [], college: [] };
  for (const p of up) {
    const mine = p.teamId === c.userTeam, place = placeOf(c, p.teamId!), goes = next.has(p.id);
    if (goes) l.up[level].push({ ...toStar(c, p, level, place), yrs: 3, age: p.age - 1 });
    if (mine) {
      const note = goes ? (level === "hs" ? "Has offers from colleges" : p.yrs < 4 ? "Leaves a year early for the pros" : "Enters the pro draft") : "Played his last game";
      out.push({ id: p.id, name: fullName(p), pos: p.pos, ovr: ovr(p), note });
      if (goes) { l.gone = l.gone.filter((g) => g.id !== p.id); l.gone.unshift({ id: p.id, name: fullName(p), pos: p.pos, year: c.year, from: teamInfo(l, level, place).city, at: level === "hs" ? "college" : "pro", team: null, note }); }
    }
    removeFromDepth(c.teams[p.teamId!], p.id);
    delete c.players[p.id];
  }
  return out;
}
/** College: who asks for a new school. Men who sit behind somebody, and men who are unhappy. */
export function openPortal(c: Career): Player[] {
  const r = rngFor(c.seed, "portal", c.year), left: Player[] = [];
  for (const t of c.teams) {
    const first = new Set(Object.entries(t.depth).filter(([s]) => s !== "KR" && s !== "PR").flatMap(([s, ids]) => (ids ?? []).slice(0, SLOT_STARTERS[s as keyof typeof SLOT_STARTERS]))), men = teamPlayers(t.id, c.players, true).filter((p) => p.yrs < 4).map((p) => ({ p, v: (first.has(p.id) ? 0.008 : 0.055) + (p.morale < 45 ? 0.12 : 0) + (p.persona?.includes("Loyal") || p.persona?.includes("Homebody") ? -0.05 : 0) }));
    let n = 0;
    for (const { p, v } of men) if (r() < v && n < 5) { n++; left.push(p); }
  }
  for (const p of left) {
    const from = c.teams[p.teamId!];
    if (from.id === c.userTeam) inbox(c, "news", "Locker room", `${fullName(p)} is leaving`, `${fullName(p)} (${p.pos}, ${ovr(p)}) wants to play somewhere else and has asked for a transfer.${p.morale < 45 ? " He was not happy here." : " He sees no way past the men ahead of him."}`);
    // The seasons he leaves behind go into his book by the name of the school.
    p.before = pastOf(c, p);
    p.career = [];
    p.captain = false;
    removeFromDepth(from, p.id);
    p.teamId = null;
  }
  return left;
}
/** How likely he is to say yes, 0 to 1. */
export const chanceOf = (c: Career, p: Player): number => clamp(0.5 + (pull(c, p).score - (52 + (ovr(p) - 60) * 1.5)) * 0.028, 0.05, 0.95);
/** You ask him once. He answers at once. */
export function askTransfer(c: Career, id: number): Said {
  const p = c.players[id];
  if (!p || p.teamId !== null || c.phase !== "fa") return { ok: false, message: "He is not looking for a school." };
  if (refused(c, id)) return { ok: false, message: "He has given you his answer." };
  if (teamPlayers(c.userTeam, c.players, true).length >= LIMIT) return { ok: false, message: "You have no place left for him." };
  const yes = rngFor(c.seed, "transfer", c.year, id, c.userTeam)() < chanceOf(c, p);
  if (!yes) { (c.negotiations ??= {})[id] = { playerId: id, round: 1, mood: 0, ask: { years: 1, perYear: 0, guar: 0 }, status: "walked" }; return { ok: false, message: `${fullName(p)} is going somewhere else.` }; }
  join(c, p, c.teams[c.userTeam], c.teams[c.userTeam].city);
  autoDepth(c.teams[c.userTeam], c.players);
  return { ok: true, message: `${fullName(p)} is coming to ${c.teams[c.userTeam].city}.` };
}
export const refused = (c: Career, id: number): boolean => c.negotiations?.[id]?.status === "walked";
/** The staff ask everybody who would help. */
export function transfersFor(c: Career): string[] {
  if (c.phase !== "fa" || !c.level) return [];
  const out: string[] = [];
  for (const p of freeAgents(c).filter((x) => !refused(c, x.id)).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)) {
    const there = teamPlayers(c.userTeam, c.players, true).filter((x) => x.pos === p.pos).sort((a, b) => ovr(b) - ovr(a)), need = ROSTER_TEMPLATE.find(([pos]) => pos === p.pos)?.[1] ?? 1;
    if (there.length >= need && ovr(p) < ovr(there[0]) - 2) continue;
    if (askTransfer(c, p.id).ok) out.push(`${p.pos} ${fullName(p)} (${ovr(p)}) transfers in.`);
    if (teamPlayers(c.userTeam, c.players, true).length >= LIMIT - 8) break;
  }
  return out;
}
/** Everybody still looking finds a place, or goes to a school that is only followed. */
export function closePortal(c: Career) {
  const l = c.ladder!, x = l.sides.college, field = new Set(c.teams.map((t) => t.school!));
  for (const p of freeAgents(c).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)) {
    const best = c.teams.filter((t) => t.id !== c.userTeam && teamPlayers(t.id, c.players, true).length < LIMIT - 10).map((t) => { const { better, fit } = roomFor(c, t, p); return { t, v: x.p[placeOf(c, t.id)] * 3 - better * 4 + fit - Math.abs(ovr(p) - x.r[placeOf(c, t.id)]) * 0.5 + (hashSeed(c.seed, "land", p.id, t.id) % 50) / 10 }; }).sort((a, b) => b.v - a.v)[0];
    if (best && ovr(p) >= 58) { join(c, p, best.t, best.t.city); continue; }
    if (ovr(p) >= 64) { const at = x.p.map((v, i) => ({ i, v: Math.abs(v - starsOf(ovr(p), p.pot)) + (hashSeed(p.id, i) % 100) / 60 })).filter((k) => !field.has(k.i)).sort((a, b) => a.v - b.v)[0]; if (at) x.stars.push({ ...toStar(c, p, "college", at.i), yrs: p.yrs - 1, age: p.age - 1 }); }
    delete c.players[p.id];
  }
  c.negotiations = {};
}
export interface Signing { mine: Player[]; lost: Array<{ p: Player; to: number }> }
/** Signing day. Every recruit goes to the school that is worth most to him, and every other place is filled. */
export function signingDay(c: Career): Signing {
  const l = c.ladder!, level = c.level!, b = l.board, mine: Player[] = [], lost: Signing["lost"] = [];
  const full = new Map(c.teams.map((t) => [t.id, teamPlayers(t.id, c.players, true).length])), grads = new Set(level === "college" ? l.sides.hs.stars.map((s) => s.id) : []);
  for (const pr of c.prospects) {
    const p = c.players[pr.playerId], row = b?.rows[pr.playerId];
    if (!p || !row) continue;
    const race = raceFor(c, p.id).filter((x) => !x.you || (row.offer && full.get(c.userTeam)! < LIMIT));
    let to = race[0].place;
    for (const x of race) { const t = fieldIndex(c, x.place); if (t < 0 || full.get(t)! < LIMIT - 2 || x.you) { to = x.place; break; } }
    row.to = to;
    const t = fieldIndex(c, to);
    // The league he comes from keeps no second copy of him.
    if (grads.has(p.id)) l.sides.hs.stars = l.sides.hs.stars.filter((s) => s.id !== p.id);
    p.age = level === "hs" ? 14 : 18;
    p.yrs = 0;
    if (t >= 0) {
      join(c, p, c.teams[t], level === "college" ? c.teams[t].city : "");
      full.set(t, full.get(t)! + 1);
      if (t === c.userTeam) mine.push(p); else if (row.offer) lost.push({ p, to });
      if (level === "college") tellOf(l, p.id, "college", to, `Went to ${teamInfo(l, "college", to).city} in ${c.year + 1}`);
    } else {
      if (row.offer) lost.push({ p, to });
      l.sides.college.stars.push({ ...toStar(c, p, "college", to), yrs: -1, age: 17 });
      delete c.players[p.id];
    }
  }
  c.prospects = [];
  for (const t of c.teams) fillSchool(c, t.id, true);
  for (const t of c.teams) autoDepth(t, c.players);
  inbox(c, "news", "Recruiting", `Signing day: ${mine.length} new ${mine.length === 1 ? "player" : "players"}`, mine.length ? `${mine.map((p) => `${p.pos} ${fullName(p)}`).join(", ")}.${lost.length ? ` ${lost.length} you offered a place chose another school.` : ""}` : "Nobody you offered a place signed with you. The rest of the class are boys who walked in and asked.");
  return { mine, lost };
}
/** Enough men at every position. In the summer these are the freshmen nobody wrote about; in the season, whoever stands closest. */
export function fillSchool(c: Career, team: number, summer: boolean): string[] {
  const level = c.level, l = c.ladder, out: string[] = [];
  if (!level || !l) return out;
  const t = c.teams[team], place = placeOf(c, team), r = rngFor(c.seed, "walk-on", c.year, summer ? 99 : c.week, team), on = () => teamPlayers(team, c.players, true);
  for (let n = on().length - LIMIT; n > 0; n--) {
    const men = on(), p = men.filter((x) => men.filter((m) => m.pos === x.pos).length > (ROSTER_TEMPLATE.find(([pos]) => pos === x.pos)?.[1] ?? 1)).sort((a, b) => ovr(a) + (a.pot - ovr(a)) * 0.4 - (ovr(b) + (b.pot - ovr(b)) * 0.4) || a.id - b.id)[0] ?? men.sort((a, b) => ovr(a) - ovr(b))[0];
    removeFromDepth(t, p.id);
    out.push(`${fullName(p)} left the team`);
    delete c.players[p.id];
  }
  // A school keeps up with its name: a little more help for one that has fallen behind it, a little less for one ahead.
  const base = freshLevel(level, l.sides[level].p[place]);
  for (const [pos, n] of ROSTER_TEMPLATE) {
    const have = on().filter((p) => p.pos === pos && (summer || !p.injury)).length;
    for (let k = have; k < (summer ? n : Math.max(1, n - 1)) && on().length < LIMIT; k++) {
      const p = kid(c, level, pos, gauss(r, summer ? base : base - 4, 3.2), 0, r);
      join(c, p, t, level === "college" ? t.city : "");
      out.push(`${p.pos} ${fullName(p)} walked on`);
    }
  }
  if (out.length && !summer) autoDepth(t, c.players);
  return out;
}
export type { PastRow };
