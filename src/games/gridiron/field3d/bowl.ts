/** The shape of a stadium: a ring around the field, and how high the stand rises at each point of it. */
import { clamp, FIELD, mix, rng, smoothstep, type V3 } from "./look";

/** Gap from the lines to the wall, in metres. */
export const WALL = { side: 11, end: 13, high: 1.35, corner: 15 } as const;
export const TUNNEL = { rows: 9, high: 3.5, deep: 24, room: 15 } as const;

export type Shape = "bowl" | "horseshoe" | "sidelines" | "dome";
import type { StadiumDesign } from "../gmStadium";
export type Market = "Small" | "Medium" | "Large";

export interface BowlPlan {
  shape: Shape;
  market: Market;
  /** Continuous roof over the seats, with the lights along its lip. Otherwise the lights stand on towers. */
  canopy: boolean;
  lower: number;
  club: number;
  upper: number;
  /** How much the upper deck drops toward the ends, 0 to 1. */
  dip: number;
  seats: StadiumDesign["seats"];
  steel: "pale" | "dark" | "brick";
  /** What the designer asked for. Left out in the plain bowls the camera tests use. */
  design?: StadiumDesign;
  fill: number;
}

/** A point on the ring at the wall: where it is, which way is out, and how far along it lies. */
export interface Post {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** 0 beside the field, 1 behind an end zone. */
  end: number;
  /** This piece and the next are the mouth of the tunnel. */
  tunnel: boolean;
}

export function planBowl(seed: number, market: Market, dome: boolean): BowlPlan {
  const r = rng(seed * 977 + 31);
  const pick = <T,>(...a: T[]) => a[Math.floor(r() * a.length)];
  const base = {
    steel: pick("pale", "dark", "brick") as BowlPlan["steel"], seats: pick("one", "one", "two", "grey", "mixed") as BowlPlan["seats"],
    fill: { Small: 0.9, Medium: 0.95, Large: 0.97 }[market] - r() * 0.05, market,
  };
  if (dome) return { ...base, shape: "dome", canopy: false, lower: 28, club: market === "Large" ? 8 : 0, upper: market === "Small" ? 18 : 22, dip: 0.15 + r() * 0.35 };
  const shape: Shape = market === "Small" ? pick("horseshoe", "sidelines", "sidelines") : market === "Medium" ? pick("horseshoe", "bowl", "bowl") : pick("bowl", "bowl", "horseshoe");
  return {
    ...base, shape, canopy: shape === "bowl" && r() < 0.55,
    lower: market === "Small" ? 25 : 28 + Math.floor(r() * 4), club: market === "Large" ? 9 : 0, upper: { Small: 15, Medium: 21, Large: 25 }[market] + Math.floor(r() * 4),
    dip: shape === "bowl" ? 0.2 + r() * 0.35 : 0.3 + r() * 0.3,
  };
}

/** The bowl a design asks for. */
export function planFrom(d: StadiumDesign, market: Market, dome: boolean): BowlPlan {
  const base = { design: d, market, seats: d.seats, steel: "pale" as const, lower: d.lower, club: d.club, upper: Math.max(dome ? 12 : 0, d.upper), dip: d.dip / 100, fill: { Small: 0.9, Medium: 0.94, Large: 0.97 }[market] };
  return dome ? { ...base, shape: "dome", canopy: false, dip: Math.min(0.55, base.dip) } : { ...base, shape: d.shape, canopy: d.roof === "canopy" };
}

/** Points round the ring, evenly spaced along the straights and close together round the corners. */
export function ring(): Post[] {
  const hx = FIELD.long / 2 + WALL.end;
  const hz = FIELD.wide / 2 + WALL.side;
  const c = WALL.corner;
  const out: Post[] = [];
  const straight = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, n: number, tunnelAt = -1) => {
    for (let i = 0; i < n; i++) {
      const u = i / n;
      out.push({ x: FIELD.midX + mix(x0, x1, u), z: FIELD.midZ + mix(z0, z1, u), nx, nz, end: 0, tunnel: i === tunnelAt });
    }
  };
  const turn = (cx: number, cz: number, from: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * (Math.PI / 2);
      out.push({ x: FIELD.midX + cx + Math.cos(a) * c, z: FIELD.midZ + cz + Math.sin(a) * c, nx: Math.cos(a), nz: Math.sin(a), end: 0, tunnel: false });
    }
  };
  // From the right end, clockwise seen from above: right end, near side, left end, far side.
  straight(hx, -hz + c, hx, hz - c, 1, 0, 6);
  turn(hx - c, hz - c, 0, 10);
  straight(hx - c, hz, -hx + c, hz, 0, 1, 18);
  turn(-hx + c, hz - c, Math.PI / 2, 10);
  straight(-hx, hz - c, -hx, -hz + c, -1, 0, 6, 4);
  turn(-hx + c, -hz + c, Math.PI, 10);
  straight(-hx + c, -hz, hx - c, -hz, 0, -1, 18);
  turn(hx - c, -hz + c, Math.PI * 1.5, 10);
  for (const p of out) p.end = smoothstep(0.15, 0.95, Math.abs(p.nx));
  return out;
}

export interface Deck {
  /** Distance behind the wall and height of the front row. */
  out: number;
  high: number;
  rows: number;
  rise: number;
  /** Rows get steeper toward the back by this much each. */
  steeper: number;
  depth: number;
  /** Which row this deck starts at here (the tunnel cuts the front rows away). */
  first: number;
}
export const rowAt = (d: Deck, row: number): [number, number] => [d.out + row * d.depth, d.high + row * d.rise + (row * row * d.steeper) / 2];

/** The decks at one point of the ring, from the field up. */
export function decksAt(plan: BowlPlan, p: Post): { lower: Deck; club: Deck | null; upper: Deck | null } {
  const right = p.nx > 0 ? p.end : 0;
  const left = p.nx < 0 ? p.end : 0;
  const lowRows = plan.shape === "sidelines" ? Math.round(mix(plan.lower, 13, p.end)) : plan.shape === "horseshoe" ? Math.round(mix(plan.lower, 12, right)) : plan.lower;
  const lower: Deck = { out: 0.4, high: WALL.high + 0.25, rows: lowRows, rise: 0.33, steeper: 0.008, depth: 0.84, first: p.tunnel ? TUNNEL.rows : 0 };
  const [back, top] = rowAt(lower, plan.lower);
  const open = plan.shape === "sidelines" ? p.end : plan.shape === "horseshoe" ? right : 0;
  const upRows = Math.round(plan.upper * (1 - plan.dip * (plan.shape === "dome" || plan.shape === "bowl" ? p.end : left)) * (1 - smoothstep(0.25, 0.75, open)));
  let out = back - 2.2;
  let high = top + 4.6;
  let club: Deck | null = null;
  if (plan.club && open < 0.45) {
    club = { out, high, rows: plan.club, rise: 0.42, steeper: 0, depth: 0.86, first: 0 };
    const [o, h] = rowAt(club, club.rows);
    out = o - 2.2;
    high = h + 4;
  }
  const upper: Deck | null = upRows > 2 ? { out, high, rows: upRows, rise: 0.5, steeper: 0.006, depth: 0.84, first: 0 } : null;
  return { lower, club, upper };
}

/** The highest row here: how far out, how high. */
export function rimAt(plan: BowlPlan, p: Post): [number, number] {
  const { lower, club, upper } = decksAt(plan, p);
  const d = upper ?? club ?? lower;
  return rowAt(d, d.rows);
}

/** Highest point the stands reach below a spot, in metres. Lets the cameras prove they never sit inside the seats. */
export function standHeight(plan: BowlPlan, x: number, z: number): number {
  let best: Post | null = null;
  let near = Infinity;
  let off = 0;
  for (const p of ring()) {
    const o = (x - p.x) * p.nx + (z - p.z) * p.nz;
    const side = Math.abs((x - p.x) * p.nz - (z - p.z) * p.nx);
    if (o > 0 && side < near) [near, best, off] = [side, p, o];
  }
  if (!best) return 0;
  let h: number = WALL.high;
  const { lower, club, upper } = decksAt(plan, best);
  for (const d of [lower, club, upper]) if (d && off >= d.out) h = rowAt(d, clamp((off - d.out) / d.depth, 0, d.rows))[1];
  return h;
}
export const outward = (p: Post, off: number, y: number): V3 => [p.x + p.nx * off, y, p.z + p.nz * off];
