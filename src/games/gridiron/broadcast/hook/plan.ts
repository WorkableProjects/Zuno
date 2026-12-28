/**
 * The opening of a broadcast, as a plan: eight bars of its own music with a cut on the bar line. Bar 0 is the package itself, bars 1
 * and 2 the visitors' man, 3 and 4 the home side's, 5 and 6 both of them, and bar 7 the game. No drawing here, so it can be tested.
 */
import type { Pose } from "../../field3d/ceremonyPlan";
import { hashSeed } from "../../gmRandom";
import { ovr } from "../../gmPlayers";
import type { Career, Player, Pos, StatLine, Team } from "../../gmTypes";
import type { NetworkId } from "../networks/networks";
import type { Station } from "../networks/stations";
import type { Take } from "./StarStage";

export type Package = NetworkId | Station;
/** Beats a minute of the piece each package opens to. The same numbers are in public/sounds/gridiron/hooks/tempo.json. */
export const SCORE: Record<Package, number> = {
  tw: 149.81, sc: 135.1, colossus: 111.3,
  d3: 120.02, cbs: 128.0, fox: 104.94, nbc: 139.92, tnf: 89.97, espn: 99.98, nfln: 117.97, netflix: 89.97, yt: 102.97, hs: 170.13, college: 150.05, zuno: 160.24, prime: 109.95, classic: 139.92, one: 104.94, vision: 102.97, press: 120.02, arcade: 97.97, chalk: 159.94, varsity: 154.86, gala: 135.1,
};
export const CUTS = [0, 1, 3, 5, 7] as const;
export const BARS = 8, TAIL = 1.5;
/** The scenes after it: what the game means, one man's story (seconds), and the toss. */
export const STAKES_MS = 7000, STORY_S = 4.6, COIN_MS = 7600;
/** The short broadcast comes in where the two of them meet. */
export const SHORT_FROM = 5;
export const barOf = (net: Package) => 240 / SCORE[net];
/** One beat of a package's music in milliseconds, for a scene that is on for `ms`. Where the game runs faster it goes to double time: `last`, the beat the last thing lands on, always leaves two fifths of the scene to read it. */
export function sceneBeat(net: Package, ms: number, last: number): number { let b = 60_000 / SCORE[net]; while (b * last > ms * 0.6) b /= 2; return b; }
export const hookMs = (net: Package, from = 0) => Math.round(((BARS - from) * barOf(net) + TAIL) * 1000);
/** Which picture is on, `s` seconds in. */
export const beatAt = (net: Package, s: number, from = 0): number => { const bar = s / barOf(net) + from; let i = 0; while (i < CUTS.length - 1 && CUTS[i + 1] <= bar + 1e-6) i++; return i; };

const QUIET: readonly Pos[] = ["OT", "OG", "C", "LS", "K", "P", "FB"];
/** The two men it is about, home first. Your own man when you are living one life; two quarterbacks three times in five; else the best man of each side who does something else. */
export function hookStars(c: Career, teams: readonly [Team, Team], gameId: number, hero?: number): [Player, Player] | null {
  const men = teams.map((t) => Object.values(c.players).filter((p) => p.teamId === t.id && !p.ps && !p.injury).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id));
  const qb = men.map((l) => l.find((p) => p.pos === "QB")), star = men.map((l) => l.find((p) => p.pos !== "QB" && !QUIET.includes(p.pos)) ?? l[0]);
  if (!star[0] || !star[1]) return null;
  const own = hero === undefined ? undefined : c.players[hero], mine = own && !own.injury ? teams.findIndex((t) => t.id === own.teamId) : -1;
  if (own && mine >= 0) { const them = mine ? 0 : 1, foe = (own.pos === "QB" ? qb[them] : star[them]) ?? star[them]!; return mine ? [foe, own] : [own, foe]; }
  if (qb[0] && qb[1] && hashSeed(c.seed, "hook", c.year, gameId) % 5 < 3) return [qb[0], qb[1]];
  return [star[0], star[1]];
}

export interface HookLine { when: string; stats: Array<[value: string, label: string]> }
const n = (x: number) => x.toLocaleString("en-US");
/** What is said about him: this season once there is one, last season before that, and what he is made of when there is neither. */
export function hookLine(p: Player, season?: StatLine): HookLine {
  const past = [...p.career].reverse().find((x) => x.stats.gp > 0)?.stats, now = season && season.gp >= 2 ? season : undefined, s = now ?? past;
  if (s) {
    const pass = p.pos === "QB" && s.pAtt >= 20, run = (p.pos === "RB" || p.pos === "FB") && s.rAtt >= 10, get = (p.pos === "WR" || p.pos === "TE") && s.rec >= 5, stop = s.tkl >= 5 && !["QB", "RB", "FB", "WR", "TE"].includes(p.pos);
    const stats: HookLine["stats"] | null = pass ? [[n(s.pYds), "Passing yards"], [n(s.pTd), "Touchdowns"], [`${Math.round((s.pCmp / s.pAtt) * 100)}%`, "Completed"]] : run ? [[n(s.rYds), "Rushing yards"], [n(s.rTd + s.recTd), "Touchdowns"], [(s.rYds / s.rAtt).toFixed(1), "Yards a carry"]] : get ? [[n(s.rec), "Catches"], [n(s.recYds), "Receiving yards"], [n(s.recTd), "Touchdowns"]] : stop ? (s.sck >= s.dInt ? [[n(s.sck), "Sacks"], [n(s.tkl), "Tackles"], [n(s.ff), "Forced fumbles"]] : [[n(s.dInt), "Interceptions"], [n(s.pd), "Passes broken up"], [n(s.tkl), "Tackles"]]) : null;
    if (stats) return { when: now ? "This season" : "Last season", stats };
  }
  const a = p.attrs, two: HookLine["stats"] = p.pos === "QB" ? [[n(a.thp), "Arm"], [n(a.awr), "Awareness"]] : [[n(a.spd), "Speed"], [n(a.str), "Strength"]];
  return { when: "Ratings", stats: [[n(ovr(p)), "Overall"], ...two] };
}

/** How a man of his kind carries himself: first from low down, then up close. */
export function manners(pos: Pos, seed: number): [Pose, Pose] {
  const of = (...l: Array<[Pose, Pose]>) => l[seed % l.length];
  if (pos === "QB") return of(["toss", "point"], ["toss", "fold"], ["call", "toss"]);
  if (["DE", "DT", "OLB", "MLB"].includes(pos)) return of(["wings", "flex"], ["stomp", "wings"], ["wings", "stomp"]);
  if (["CB", "FS", "SS"].includes(pos)) return of(["wings", "point"], ["stomp", "fold"], ["wings", "fold"]);
  return of(["reach", "point"], ["reach", "flex"], ["stomp", "reach"]);
}
/** Every angle of it. Actor 0 is the home side's man, 1 the visitors'. `slow` packages drift where the others drive. */
export function hookTakes(net: Package, men: readonly [Pick<Player, "pos" | "id">, Pick<Player, "pos" | "id">], from = 0): Take[] {
  const bar = barOf(net), at = (b: number) => Math.max(0, (b - from) * bar), slow = ["netflix", "prime", "gala", "one", "chalk", "colossus"].includes(net) ? 0.55 : 1;
  // Far off and small under the screen, then right under him, then the two of them in one picture.
  const alone = (who: 0 | 1, b: number): Take[] => {
    const [low, near] = manners(men[who].pos, men[who].id), s = who ? 1 : -1, since = at(b);
    return [
      { at: at(b), since, men: [{ who, pose: low, x: 0, yaw: 0 }], from: [1.25, 11.4, 0.34 * s, 1.95, 1.5], to: [1.1, 9.4, 0.2 * s, 1.85, 1.2], fov: 30 },
      { at: at(b + 0.75), since, men: [{ who, pose: near, x: 0, yaw: 0 }], from: [0.75, 3.5, -0.3 * s, 1.36, 0.42], to: [0.92, 3.5 - 0.5 * slow, -0.08 * s, 1.36, 0.42], fov: 31 },
      { at: at(b + 1.375), since, men: [{ who, pose: low, x: 0, yaw: 0, from: 0.55 }], from: [0.62, 7.2, 0.16 * s, 1.62, 0.9], to: [0.9, 7.2 - 0.9 * slow, 0.02, 1.62, 0.9], fov: 30 },
    ];
  };
  const both = (pose: Pose, x: number) => [{ who: 1, pose, x, yaw: -0.5, from: 0.4 }, { who: 0, pose, x: -x, yaw: 0.5, from: 0.9 }];
  const all: Take[] = [
    ...(from < 1 ? [{ at: 1e6, men: [], from: [1, 5, 0, 1, 0], to: [1, 5, 0, 1, 0] } as Take] : []),
    ...(from < 3 ? alone(1, 1) : []), ...(from < 5 ? alone(0, 3) : []),
    { at: at(5), men: both("fold", 1.02), from: [1.1, 8.6, 0.3, 1.7, 0], to: [1.16, 8.6 - 1.2 * slow, 0.04, 1.66, 0], fov: 30 },
    { at: at(6), men: both("fold", 0.74), from: [1.2, 4.7, -0.16, 1.5, 0], to: [1.25, 4.7 - 0.45 * slow, 0.05, 1.5, 0], fov: 30 },
  ];
  // Nobody is on stage before the first cut, or after the last.
  return [...all.filter((t) => t.men.length), { at: at(7), men: [], from: [1, 5, 0, 1, 0], to: [1, 5, 0, 1, 0] }];
}
