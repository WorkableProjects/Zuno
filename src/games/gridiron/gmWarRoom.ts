/**
 * The room behind draft night and the first day of free agency: your three scouts and what each of them thinks, the clubs that ring you
 * about a pick, and who is after whom when the market opens. Everything is worked out from the career, so asking twice gets the same answer.
 */
import { askingSalary, capSpace, findPick, freeAgents, pickValue } from "./gmCareer";
import { athleticScore, currentPick, pickKey, scoutedRange, teamNeeds } from "./gmDraft";
import { fullName, ovr, POS_GROUP } from "./gmPlayers";
import { hashSeed } from "./gmRandom";
import type { Career, DraftPick, Player, Prospect } from "./gmTypes";
import { teamPlayers } from "./gmLeague";
import { validateTrade, analyzeTrade, type TradeSide } from "./gmTrade";

// ---------------------------------------------------------------------------
// Three scouts

export interface Scout { name: string; job: string; key: string }
const FIRST = ["Ray", "Dale", "Marcus", "Walt", "Terrence", "Gus", "Luis", "Ed", "Curtis", "Sam", "Hank", "Andre"], LAST = ["Pruitt", "Okafor", "Delgado", "Voss", "Whitlock", "Barnes", "Kowalski", "Tate", "Mercer", "Boone", "Ruiz", "Lindqvist"];
export function scoutsOf(c: Pick<Career, "seed">): Scout[] {
  const pick = (l: string[], k: string, i: number) => l[(hashSeed(c.seed, "scout", k) + i * 5) % l.length];
  return ["Film", "Athletes", "The board"].map((job, i) => ({ job, name: `${pick(FIRST, "first", i)} ${pick(LAST, "last", i)}`, key: `scout${i}` }));
}
export interface View { scout: Scout; yes: boolean; says: string }
/** What each of them says about one prospect. They only know what you have paid to find out. */
export function viewsOn(c: Career, pr: Prospect): View[] {
  const p = c.players[pr.playerId], [film, legs, board] = scoutsOf(c), [lo, hi] = scoutedRange(c, pr), mid = (lo + hi) / 2;
  const mine = teamPlayers(c.userTeam, c.players).filter((x) => x.pos === p.pos).sort((a, b) => ovr(b) - ovr(a)), first = mine[0];
  const fast = athleticScore(c, pr), same = c.prospects.filter((x) => c.players[x.playerId].pos === p.pos).map((x) => athleticScore(c, x)).sort((a, b) => b - a), place = same.filter((x) => x > fast).length + 1;
  const pk = currentPick(c), at = pk?.overall ?? 0, fell = at - pr.rank;
  return [
    { scout: film, yes: !first || mid >= ovr(first) - 4, says: !first ? `We have nobody at ${p.pos}. He plays on Sunday.` : pr.scouted === 0 ? `I have not seen enough of him. Somewhere from ${lo} to ${hi}.` : mid >= ovr(first) ? `He takes ${first.last}'s job in camp.` : mid >= ovr(first) - 4 ? `He pushes ${first.last} from the first day.` : `He sits behind ${first.last} for a while.` },
    { scout: legs, yes: place <= Math.max(3, same.length * 0.3), says: place === 1 ? `Best athlete at his position in this class.` : place <= Math.max(3, same.length * 0.3) ? `Number ${place} of ${same.length} at his position when they run and jump.` : place > same.length * 0.7 ? `The tests were not kind. ${place} of ${same.length} at his position.` : `He tests like the middle of the pack, ${place} of ${same.length}.` },
    { scout: board, yes: !at || fell >= -4, says: !at ? `Number ${pr.rank} on our board.` : fell >= 8 ? `He is number ${pr.rank}, and he is still here at ${at}. Run the card up.` : fell >= -4 ? `Number ${pr.rank} on the board, pick ${at}. That is the right price.` : `That is ${-fell} spots early. He may still be there next time.` },
  ];
}

// ---------------------------------------------------------------------------
// The phone

export interface Call { team: number; give: TradeSide; get: TradeSide; giveValue: number; getValue: number; says: string; /** They want your turn, or offer you theirs. */ kind: "wants" | "sells" }
const word = (c: Career, p: DraftPick) => `${p.year === c.year ? (p.overall ? `pick ${p.overall}` : `round ${p.round}`) : `a ${p.year} round ${p.round}`}`;
export const packageWords = (c: Career, s: TradeSide) => [...s.picks.map((k) => findPick(c, k)).filter((p): p is DraftPick => !!p).map((p) => word(c, p)), ...s.players.map((id) => fullName(c.players[id]))].join(" and ");
/** Who is on the line for the pick on the clock. Null when the phone is quiet. The deal is always one both sides may make. */
export function callFor(c: Career): Call | null {
  const pk = c.phase === "draft" ? currentPick(c) : null;
  if (!pk?.overall || pk.round > 4 || pk.owner === undefined) return null;
  const roll = hashSeed(c.seed, "call", c.year, pk.overall) % 100, me = c.userTeam, open = (t: number) => c.picks.filter((p) => p.owner === t && p.playerId === undefined && p !== pk && p.year <= c.year + 1);
  const soon = c.picks.filter((p) => p.year === c.year && p.playerId === undefined && p.overall && p.overall > pk.overall!).sort((a, b) => a.overall! - b.overall!);
  const best = [...c.prospects].sort((a, b) => a.rank - b.rank).slice(0, 6).map((x) => c.players[x.playerId]);
  /** The least they can add, of one to three picks, that makes up the difference. */
  const add = (t: number, first: DraftPick, want: number) => {
    const own = open(t).filter((p) => p !== first).map((p) => ({ p, v: pickValue(c, p) })).sort((a, b) => b.v - a.v), gap = want - pickValue(c, first);
    let best: { picks: DraftPick[]; v: number } | null = null;
    const look = (from: number, picks: DraftPick[], v: number) => {
      if (v >= gap && picks.length) { if (!best || v < best.v) best = { picks, v }; return; }
      if (picks.length < 3) for (let i = from; i < own.length; i++) look(i + 1, [...picks, own[i].p], v + own[i].v);
    };
    look(0, [], 0);
    return best as { picks: DraftPick[]; v: number } | null;
  };
  if (pk.owner === me) {
    if (roll >= (pk.round === 1 ? 75 : 45)) return null;
    const value = pickValue(c, pk);
    for (const first of soon.filter((p) => p.owner !== me).slice(0, 14)) {
      const need = teamNeeds(c, first.owner), man = best.find((x) => need.includes(POS_GROUP[x.pos]));
      if (!man) continue;
      const more = add(first.owner, first, value * 1.04);
      if (!more) continue;
      const give = { players: [], picks: [pickKey(pk)] }, get = { players: [], picks: [pickKey(first), ...more.picks.map(pickKey)] }, getValue = pickValue(c, first) + more.v;
      // Nobody pays a king's ransom, and nobody rings to be laughed at.
      if (getValue > value * 1.25 || validateTrade(c, first.owner, give, get).length) continue;
      return { kind: "wants", team: first.owner, give, get, giveValue: value, getValue, says: `They want your turn. ${man.pos} is a hole on their roster, and ${man.last} is still on the board.` };
    }
    return null;
  }
  const mineNext = soon.find((p) => p.owner === me);
  if (roll >= 30 || !mineNext || mineNext.overall! - pk.overall > 16) return null;
  for (const more of open(me).filter((p) => p !== mineNext).sort((a, b) => pickValue(c, a) - pickValue(c, b))) {
    const give = { players: [], picks: [pickKey(mineNext), pickKey(more)] }, get = { players: [], picks: [pickKey(pk)] }, a = analyzeTrade(c, pk.owner, give, get);
    if (!a.legal || a.verdict !== "accept") continue;
    const giveValue = pickValue(c, mineNext) + pickValue(c, more), getValue = pickValue(c, pk);
    return giveValue > getValue * 1.4 ? null : { kind: "sells", team: pk.owner, give, get, giveValue, getValue, says: "They will move down if the price is right. You would be on the clock." };
  }
  return null;
}

// ---------------------------------------------------------------------------
// The first day of free agency

/** The clubs that have the room and the need, neediest first. Yours is not in it. */
export function suitors(c: Career, p: Player, n = 4): number[] {
  const ask = askingSalary(c, p);
  return c.teams.filter((t) => t.id !== c.userTeam && ask <= capSpace(c, t.id) - 3)
    .map((t) => { const at = teamPlayers(t.id, c.players).filter((x) => x.pos === p.pos).map(ovr).sort((a, b) => b - a)[0] ?? 0; return { id: t.id, gain: ovr(p) - at }; })
    .filter((x) => x.gain > 0).sort((a, b) => b.gain - a.gain || hashSeed(c.seed, p.id, a.id) - hashSeed(c.seed, p.id, b.id)).slice(0, n).map((x) => x.id);
}
export const HOURS = ["Noon", "2 PM", "5 PM", "Midnight"] as const;
/** The best men left, and who is talking to them. */
export const marketBoard = (c: Career, n = 8) => freeAgents(c).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id).slice(0, n).map((p) => ({ p, ask: askingSalary(c, p), clubs: suitors(c, p) }));
