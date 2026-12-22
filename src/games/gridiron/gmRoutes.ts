/**
 * Route library. Points are [forward yards, inside yards] from the receiver's alignment;
 * "inside" means toward the middle of the field, so the same route works from either side.
 */
export type RouteName = "slant" | "go" | "out" | "curl" | "post" | "flat" | "wheel" | "dig" | "corner" | "drag" | "bubble" | "screen" | "seam" | "hitch" | "block";

export const ROUTES: Record<RouteName, Array<[number, number]>> = {
  slant: [[0, 0], [2.5, 0], [8, 5]],
  go: [[0, 0], [8, -0.5], [32, -1]],
  out: [[0, 0], [9, 0], [9.5, -7]],
  curl: [[0, 0], [12, 0], [10.5, 1.5]],
  post: [[0, 0], [11, 0], [26, 9]],
  flat: [[0, 0], [1.5, -2], [3, -9]],
  wheel: [[0, 0], [2, -5], [6, -9], [28, -10]],
  dig: [[0, 0], [12, 0], [13, 12]],
  corner: [[0, 0], [11, 0], [22, -8]],
  drag: [[0, 0], [3, 0], [5, 15]],
  bubble: [[0, 0], [-1, -2.5], [0.5, -6]],
  screen: [[0, 0], [-2, -2], [-2.5, -3]],
  seam: [[0, 0], [25, 0.5]],
  hitch: [[0, 0], [6, 0], [5, 0.5]],
  block: [[0, 0], [1.5, 0.5]],
};

/** Routes each receiver runs in a concept, by receiver order (outside WR, other WR, slot / TE, back). */
export const CONCEPTS: Record<string, RouteName[]> = {
  "Slant-Flat": ["slant", "slant", "flat", "flat"],
  "Quick Out": ["out", "out", "hitch", "flat"],
  Mesh: ["drag", "curl", "drag", "flat"],
  "Curl-Flat": ["curl", "curl", "flat", "flat"],
  Dig: ["dig", "go", "seam", "flat"],
  Smash: ["hitch", "corner", "hitch", "flat"],
  Verticals: ["go", "go", "seam", "seam"],
  "Post-Wheel": ["post", "dig", "seam", "wheel"],
  Bootleg: ["corner", "dig", "flat", "flat"],
  "Deep Shot": ["post", "go", "seam", "flat"],
  "RB Screen": ["go", "go", "block", "screen"],
  Bubble: ["bubble", "block", "block", "block"],
  Stick: ["hitch", "slant", "hitch", "flat"],
  "Hitch-Seam": ["hitch", "seam", "hitch", "flat"],
  Levels: ["dig", "drag", "dig", "flat"],
  Flood: ["corner", "out", "flat", "flat"],
  "Y-Cross": ["go", "corner", "dig", "flat"],
  "Deep Cross": ["dig", "post", "go", "flat"],
  "PA Cross": ["drag", "post", "dig", "flat"],
  Spacing: ["hitch", "curl", "hitch", "flat"],
  Snag: ["corner", "slant", "flat", "hitch"],
  Fade: ["go", "go", "hitch", "flat"],
  Shallow: ["dig", "drag", "flat", "flat"],
  Sail: ["go", "corner", "out", "flat"],
  "Double Post": ["post", "post", "flat", "flat"],
  Scissors: ["corner", "post", "curl", "flat"],
  Yankee: ["post", "dig", "block", "block"],
  Tunnel: ["screen", "block", "block", "block"],
};

/** The route that best fits a target's depth: short, medium, deep, or a screen. */
export function routeForDepth(depth: number): RouteName {
  if (depth <= 0) return "screen";
  if (depth <= 4) return "flat";
  if (depth <= 8) return "slant";
  if (depth <= 15) return "dig";
  return "post";
}

/** Scale a route so its last point is `depth` yards downfield. */
export function scaledRoute(name: RouteName, depth: number): Array<[number, number]> {
  const pts = ROUTES[name];
  const last = pts[pts.length - 1][0];
  if (Math.abs(last) < 0.5) return pts.map(([f, i]) => [f + depth * 0, i] as [number, number]).concat([[depth, pts[pts.length - 1][1]]]);
  const k = depth / last;
  return pts.map(([f, i]) => [f * k, i * Math.min(1.4, Math.max(0.6, k))] as [number, number]);
}

// ---------------------------------------------------------------------------
// 5.0 free-form routes. Drawn points are field coordinates in yards: x is lateral from the middle of the field
// (negative = left), y is downfield from the line of scrimmage (negative = behind it).

export const ROUTE_MAX_POINTS = 4;
export const ROUTE_MAX_RECEIVERS = 4;
export const ROUTE_X_MAX = 25;
export const ROUTE_Y_MIN = -5;
export const ROUTE_Y_MAX = 40;

export interface DrawnPoint { x: number; y: number }
export type DrawnRoutes = Array<DrawnPoint[] | null>;

/** Drop invalid points, clamp to the field, snap to whole yards and cap lengths. Returns undefined when nothing is left. */
export function sanitizeRoutes(input: unknown): DrawnRoutes | undefined {
  if (!Array.isArray(input)) return undefined;
  const out: DrawnRoutes = [];
  for (const rt of input.slice(0, ROUTE_MAX_RECEIVERS)) {
    if (!Array.isArray(rt)) {
      out.push(null);
      continue;
    }
    const pts: DrawnPoint[] = [];
    for (const p of rt) {
      if (pts.length >= ROUTE_MAX_POINTS) break;
      const o = p as { x?: unknown; y?: unknown } | null;
      if (!o || typeof o !== "object" || typeof o.x !== "number" || typeof o.y !== "number" || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      pts.push({ x: Math.round(Math.min(ROUTE_X_MAX, Math.max(-ROUTE_X_MAX, o.x))), y: Math.round(Math.min(ROUTE_Y_MAX, Math.max(ROUTE_Y_MIN, o.y))) });
    }
    out.push(pts.length ? pts : null);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out.length ? out : undefined;
}

export interface RouteSlot { label: string; x: number; y: number }

/** Eligible receivers for a formation and personnel, in the order the animation assigns routes (WRs first, then TEs). */
export function routeReceivers(formation: string, personnel: string): RouteSlot[] {
  const rb = Number(personnel[0]) || 1;
  const te = Number(personnel[1]) || 0;
  const wr = Math.max(0, 5 - rb - te);
  const slots: RouteSlot[] = [];
  const wrX = [-22, 22, 9, -9];
  const wrY = [-0.7, -0.7, -1.4, -1.4];
  for (let i = 0; i < wr; i++) slots.push({ label: `WR ${i + 1}`, x: wrX[i % 4], y: wrY[i % 4] });
  for (let i = 0; i < te; i++) slots.push({ label: `TE ${i + 1}`, x: i % 2 === 0 ? 4 : -4, y: -0.9 });
  void formation;
  return slots.slice(0, ROUTE_MAX_RECEIVERS);
}

/**
 * Closest existing concept for drawn routes, so the engine can simulate by concept. The primary receiver is the one
 * whose route goes deepest: depth short < 8, medium 8-18, deep > 18; the break is in (toward the middle), out, or straight.
 * The result is always a concept legal for `type`.
 */
export function conceptFromRoutes(type: string, routes: unknown): string {
  const rs = sanitizeRoutes(routes) ?? [];
  const fallback: Record<string, string> = { run: "Inside Zone", short: "Slant-Flat", medium: "Curl-Flat", deep: "Verticals", playaction: "Deep Shot", screen: "RB Screen" };
  const fb = fallback[type] ?? "Slant-Flat";
  let best: DrawnPoint[] | null = null;
  let bestDepth = -Infinity;
  for (const rt of rs) {
    if (!rt) continue;
    const d = Math.max(...rt.map((p) => p.y));
    if (d > bestDepth) {
      bestDepth = d;
      best = rt;
    }
  }
  if (!best || type === "run") return fb;
  const first = best[0];
  const last = best[best.length - 1];
  const dx = Math.abs(last.x) - Math.abs(first.x);
  const dir: "in" | "out" | "straight" = best.length < 2 ? "straight" : dx <= -2 ? "in" : dx >= 2 ? "out" : "straight";
  const cls = bestDepth < 8 ? "short" : bestDepth <= 18 ? "medium" : "deep";
  switch (type) {
    case "short":
      if (dir === "in") return bestDepth <= 5 && Math.abs(dx) >= 8 ? "Mesh" : "Slant-Flat";
      if (dir === "out") return "Quick Out";
      return cls === "short" && bestDepth <= 6 ? "Stick" : "Hitch-Seam";
    case "medium":
      if (dir === "in") return bestDepth >= 14 ? "Y-Cross" : "Dig";
      if (dir === "out") return "Smash";
      return "Curl-Flat";
    case "deep":
      if (dir === "in") return "Deep Cross";
      if (dir === "out") return "Post-Wheel";
      return "Verticals";
    case "playaction":
      if (dir === "in") return "PA Cross";
      if (dir === "out") return "Flood";
      return cls === "deep" ? "Deep Shot" : "Bootleg";
    case "screen":
      return Math.abs(first.x) > 12 ? "Bubble" : "RB Screen";
    default:
      return fb;
  }
}
