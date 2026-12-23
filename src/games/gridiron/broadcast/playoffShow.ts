/** What only the playoffs put on air: teams out of the tunnel, the coin at midfield, halftime at the Zuno Bowl, the trophy and the MVP. */
import { CONF_NAMES, starters } from "../gmLeague";
import { heightOf, weightOf } from "../gmPhysique";
import { ovr } from "../gmPlayers";
import type { DepthSlot, Player, Pos } from "../gmTypes";
import { lengthOf, LEVEL, type Man, type ShowCue, type ShowRound } from "../field3d/ceremonyPlan";
import { traditionFor } from "../field3d/traditions";
import type { Segment, SegmentOf, Show } from "./director";
import type { PlayerRef } from "./view";

/** Names called out loud in a walkout. The later the round, the more of them. */
export const STARS: Record<ShowRound, number> = { REG: 1, WC: 1, DIV: 2, CONF: 3, BOWL: 4 };
const CALLED: Partial<Record<Pos, string>> = { QB: "Quarterback", RB: "Running back", FB: "Fullback", WR: "Receiver", TE: "Tight end", OT: "Tackle", OG: "Guard", C: "Center", DE: "Defensive end", DT: "Defensive tackle", OLB: "Linebacker", MLB: "Linebacker", CB: "Cornerback", FS: "Safety", SS: "Safety" } as Partial<Record<Pos, string>>;
const body = (p: Player): Man => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) });
const FIRST: DepthSlot[] = ["QB", "MLB", "WR", "RE", "RB", "CB", "LT", "FS", "TE", "DT", "LE", "LOLB", "SS", "ROLB", "C", "LG", "RG", "RT"];

/** The people who run out, best known first: the quarterback, the best on each side of the ball, then the other starters. */
export function company(s: Show, side: 0 | 1): Player[] {
  const t = s.teams[side], P = s.c.players, seen = new Set<number>();
  const all = FIRST.flatMap((slot) => starters(t, slot, P)).filter((p) => !p.injury && !seen.has(p.id) && seen.add(p.id));
  const best = (ps: Player[]) => [...ps].sort((a, b) => ovr(b) - ovr(a) || a.id - b.id);
  const qb = all.find((p) => p.pos === "QB");
  const back = ["DE", "DT", "OLB", "MLB", "LB", "CB", "FS", "SS", "S", "EDGE"];
  const rest = best(all.filter((p) => p !== qb));
  const d = rest.find((p) => back.includes(p.pos)), o = rest.find((p) => !back.includes(p.pos));
  const lead = [qb, d, o].filter((p): p is Player => !!p);
  return [...lead, ...rest.filter((p) => !lead.includes(p))].slice(0, 22);
}

export function walkout(s: Show, side: 0 | 1, stars: number, card: SegmentOf<"lineup">): SegmentOf<"walkout"> {
  const men = company(s, side), t = s.teams[side];
  const names = men.slice(0, stars).map((p) => ({ id: p.id, num: p.num, first: p.first, last: p.last, pos: CALLED[p.pos] ?? p.pos, rating: ovr(p) }));
  const own = traditionFor(t);
  return { kind: "walkout", lane: "show", side, entrance: own.entrance, tradition: { name: own.name, line: own.line }, names, bodies: men.map(body), card, say: `The ${t.city} ${t.name} take the field. ${names.map((n) => `${n.pos} ${n.first} ${n.last}`).join(", ")}.` };
}
/** What the home crowd waits for as the fourth quarter starts. */
export function tradition(s: Show): SegmentOf<"tradition"> {
  const t = traditionFor(s.teams[0]);
  return { kind: "tradition", lane: "show", side: 0, title: t.name, line: t.fourth, bodies: company(s, 0).map(body), say: `${t.name}. ${t.fourth}` };
}
/** People who hold a trophy: the best player first, then the starters. */
export function party(s: Show, side: 0 | 1, first: number | null): Man[] {
  const men = company(s, side), star = first !== null ? s.c.players[first] : undefined;
  return [...(star && star.teamId === s.teams[side].id ? [star] : []), ...men.filter((p) => p !== star)].map(body);
}
export function podium(s: Show, side: 0 | 1, score: string, mvp: PlayerRef | null): SegmentOf<"podium"> {
  const t = s.teams[side], bowl = s.game.round === "BOWL";
  const title = bowl ? "Zuno Bowl champions" : `${CONF_NAMES[t.conf]} champions`;
  return { kind: "podium", lane: "show", side, score, bowl, title, mvp, bodies: party(s, side, bowl ? mvp?.id ?? null : null), say: bowl ? `The ${t.city} ${t.name} are champions.` : `The ${t.city} ${t.name} are going to the Zuno Bowl.` };
}

/** Shows that the 3D field plays itself. Everything else on air covers the picture. */
export const LIVE = ["tradition", "walkout", "coin", "halfshow", "podium", "mvp"] as const;
export type LiveKind = (typeof LIVE)[number];
export const isLive = (d: Segment | null | undefined): d is SegmentOf<LiveKind> => !!d && (LIVE as readonly string[]).includes(d.kind);

/** The cue for the field, or null when the segment is only graphics. `ms` is how long it has on air. */
export function cueFor(d: Segment | null, round: ShowRound | undefined, id: number, ms: number): ShowCue | null {
  if (!isLive(d)) return null;
  const at = round ?? "REG";
  const base = { key: id, round: at, stars: 0, men: [] as Man[], side: 0 as 0 | 1 };
  const cue: Omit<ShowCue, "rate"> =
    d.kind === "walkout" ? { ...base, kind: "walkout", side: d.side, men: d.bodies, stars: d.names.length, entrance: d.entrance }
    : d.kind === "tradition" ? { ...base, kind: "tradition", side: d.side, men: d.bodies }
    : d.kind === "coin" ? { ...base, kind: "coin", side: d.toss.winner, men: d.bodies[d.toss.winner], others: d.bodies[d.toss.winner === 0 ? 1 : 0] }
    : d.kind === "halfshow" ? { ...base, kind: "halfshow" }
    : d.kind === "podium" ? { ...base, kind: "podium", side: d.side, men: d.bodies }
    : { ...base, kind: "mvp", side: d.card.player.side, men: d.bodies };
  return { ...cue, rate: (lengthOf(cue) * 1000) / ms };
}
/** How long a ceremony runs, in milliseconds. */
export const showMs = (kind: LiveKind, stars = 0) => Math.round(lengthOf({ kind, stars }) * 1000);
export { LEVEL };
