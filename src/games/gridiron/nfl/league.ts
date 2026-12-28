/**
 * The real league, built from EA's published ratings (nfl/players.json, written by scripts/nfl). Loaded only when an NFL
 * career starts. After that the career carries its own players and moves on like any other.
 */
import { autoDepth, makeCoach, type LeagueBuild } from "../gmLeague";
import { completePlayer, generatePlayer, makeContract, marketValue, ovr } from "../gmPlayers";
import { rngFor } from "../gmRandom";
import type { Gear } from "../gmGear";
import { MOTION_KEYS, type QbMotion } from "../gmMotion";
import type { AttrKey, Attrs, Player, Pos, Staff, StaffRole, Team } from "../gmTypes";
import { bookFor } from "./books";
import { NFL_CLUBS } from "./clubs";
import STAFF from "./staff.json";
import { CADENCES } from "./cadences";

const KEYS: AttrKey[] = ["spd", "str", "agi", "awr", "cat", "rte", "thp", "tas", "tam", "tad", "rbk", "pbk", "prs", "tak", "mcv", "zcv", "bcv", "kpw", "kac"];
interface Extra { left?: 1; motion?: number[]; kinds?: QbMotion["kinds"]; gear?: Partial<Gear> }
type Row = [first: string, last: string, club: number, pos: Pos, archetype: string, age: number, years: number, num: number, college: string, height: number, weight: number, attrs: number[], abilities: string[], tier: 0 | 1 | 2, frail: number,
  look: 0 | { s: number; b: string; h?: string }, extra: Extra];
export interface NflData { week: string; source: string; players: Row[] }

const ROLES: StaffRole[] = ["OC", "DC", "ST", "QB", "RB", "WR", "OL", "DL", "LB", "DB"];
/** Fewest men a club keeps on its 53 at each position. */
const KEEP: Partial<Record<Pos, number>> = { QB: 2, RB: 3, WR: 5, TE: 3, OT: 3, OG: 3, C: 1, DE: 3, DT: 3, OLB: 3, MLB: 2, CB: 4, FS: 1, SS: 1, K: 1, P: 1, LS: 1 };

function playerFrom(row: Row, id: number, seed: number): Player {
  const [first, last, club, pos, archetype, age, yrs, num, college, heightIn, weightLb, a, abilities, tier, injProne, look, extra] = row;
  const r = rngFor(seed, "nfl", id);
  const attrs = Object.fromEntries(KEYS.map((k, i) => [k, a[i]])) as unknown as Attrs;
  const p: Player = {
    id, first, last, pos, archetype, age, yrs, num, college, attrs,
    pot: 0, injProne, clutch: Math.round(30 + r() * 45 + (tier ? 15 : 0)), work: Math.round(40 + r() * 45 + (tier ? 10 : 0)), dev: tier === 2 ? "Superstar" : tier === 1 ? "Star" : "Normal",
    contract: { years: [] }, morale: 70, fatigue: 0, injury: null, teamId: club, ps: false, draft: null, career: [], awards: [], retired: false, heightIn, weightLb, abilities: [...abilities],
  };
  const now = ovr(p);
  p.pot = Math.round(Math.min(99, Math.max(now, now + Math.max(0, 27 - age) * (1 + r() * 1.6))));
  // First deals are cheap and four years long; after that he is paid what he is worth.
  const worth = marketValue(pos, now, age), rookie = yrs <= 3;
  p.contract = makeContract(Math.max(0.8, rookie ? Math.min(worth, 1 + worth * 0.32) : worth * (0.72 + r() * 0.4)), rookie ? 4 - yrs : age >= 31 ? 1 + Math.floor(r() * 2) : 1 + Math.floor(r() * 4), 0.3 + r() * 0.4);
  if (look) p.look = { skin: look.s, beard: look.b, ...(look.h ? { hair: look.h } : {}) };
  if (extra.motion) p.motion = { ...Object.fromEntries(MOTION_KEYS.map((k, i) => [k, extra.motion![i]])), ...(extra.kinds ? { kinds: extra.kinds } : {}) } as unknown as QbMotion;
  if (pos === "QB" && CADENCES[`${first} ${last}`]) p.cadence = structuredClone(CADENCES[`${first} ${last}`]);
  if (extra.gear || extra.left) p.gear = { ...extra.gear, ...(extra.left ? { throws: "left" as const } : pos === "QB" ? { throws: "right" as const } : {}) };
  else if (pos === "QB") p.gear = { throws: "right" };
  return completePlayer(p);
}

export function nflLeague(data: NflData, seed: number): LeagueBuild {
  const r = rngFor(seed, "nfl league");
  const players: Record<number, Player> = {};
  let nextId = 1;
  for (const row of data.players) { const p = playerFrom(row, nextId++, seed); players[p.id] = p; }
  const teams: Team[] = NFL_CLUBS.map((s, id) => {
    const staff: Staff = {};
    const real = STAFF[s.abbr as keyof typeof STAFF] as unknown as Array<[name: string, rating: number, age: number] | 0>;
    ROLES.forEach((role, i) => {
      const coach = makeCoach(r, 100000 + id * 20 + i, role, 66), him = real[i + 1];
      // Nobody holds the job: the head coach does it himself.
      const who = him || real[0];
      if (who) Object.assign(coach, { name: who[0], rating: who[1], dev: Math.round(Math.min(5, Math.max(0, (who[1] - 50) / 10))), salary: Math.round((role === "OC" || role === "DC" ? 1.5 : 0.6) * (who[1] / 60) * 10) / 10, ...(who[2] ? { age: who[2] } : {}) });
      staff[role] = coach;
    });
    const boss = real[0];
    staff.OC!.scheme = s.off;
    staff.DC!.scheme = s.def;
    const [passRatio, aggression, blitz, tempo] = bookFor({ nfl: true, abbr: s.abbr })?.plan ?? s.plan;
    return {
      id, city: s.city, name: s.name, abbr: s.abbr, colors: s.colors, logo: { shape: "shield", glyph: s.name[0], image: { data: `nfl/${s.abbr}.webp` } }, nfl: true,
      conf: (id < 16 ? 0 : 1) as 0 | 1, div: (Math.floor(id / 4) % 4) as 0 | 1 | 2 | 3, stadium: s.stadium, dome: s.dome, ownerPatience: 30 + Math.floor(r() * 55), market: s.market,
      offScheme: s.off, defBase: s.def, coverage: s.cover, plan: { passRatio, aggression, blitz, tempo, twoPoint: "Situational" }, depth: {}, staff,
      ...(boss ? { coach: { name: boss[0], rating: boss[1], age: boss[2] || 50 } } : {}),
    };
  });
  for (const t of teams) {
    const squad = Object.values(players).filter((p) => p.teamId === t.id).sort((a, b) => ovr(b) - ovr(a));
    const kept = new Set<number>();
    for (const [pos, n] of Object.entries(KEEP)) {
      const men = squad.filter((p) => p.pos === pos).slice(0, n);
      men.forEach((p) => kept.add(p.id));
      // Kickers and snappers come one to a club. When the ratings page has none, somebody signs off the street.
      for (let k = men.length; k < (["K", "P", "LS", "QB"].includes(pos) ? 1 : 0); k++) {
        const p = completePlayer(generatePlayer(r, { pos: pos as Pos, quality: 62, id: nextId++, teamId: t.id }));
        p.num = 1 + Math.floor(r() * 18); players[p.id] = p; kept.add(p.id);
      }
    }
    for (const p of squad) if (kept.size < 53) kept.add(p.id);
    squad.filter((p) => !kept.has(p.id)).forEach((p, i) => { if (i < 16) p.ps = true; else p.teamId = null; });
    autoDepth(t, players);
  }
  return { teams, players, nextId };
}
export const loadNfl = async (): Promise<NflData> => (await import("./players.json")).default as unknown as NflData;
