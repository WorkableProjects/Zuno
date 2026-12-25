/**
 * How a quarterback moves: his feet in the pocket, when he leaves it, whether he runs or keeps looking, when a pump fake is
 * worth the time it takes, and when to get down. Plain sums over what he can see, so every choice can be tested on its own.
 * Distances are metres from him: x downfield, z to the offense's right.
 */
import { clamp } from "../math";

/** What the coach told him before the snap. Left out, he plays it by his own judgement. */
export interface QbOrders {
  /** `stay`: throw it or throw it away. `go`: run as soon as there is room. */
  run?: "stay" | "go";
  /** Show the throw once before he makes it. */
  pump?: boolean;
  /** `early`: get down before anyone is near. `fight`: every yard, no slides. */
  slide?: "early" | "fight";
}

export interface Man {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Top speed, m/s. */
  speed: number;
  /** A blocker has his hands on him. */
  held: boolean;
  /** Running away with his back turned: in man coverage he does not see the passer go. */
  blind?: boolean;
}

/**
 * Which way his feet should take him, as a direction with a length of 0 to 1. Pressure off the edge sends him up, pressure up
 * the middle sends him sideways. He only gives ground when there is nowhere else.
 */
export function pocketStep(rush: Man[]): { x: number; z: number } {
  let x = 0;
  let z = 0;
  let front = false;
  for (const r of rush) {
    const gap = Math.sqrt(r.x * r.x + r.z * r.z);
    if (r.x > 0 && r.x < 2.6 && Math.abs(r.z) < 1.1) front = true;
    // Where he will be in a third of a second matters more than where he is.
    const nx = r.x + r.vx * 0.3;
    const nz = r.z + r.vz * 0.3;
    const near = Math.max(0.4, Math.min(gap, Math.sqrt(nx * nx + nz * nz)));
    if (near > 4) continue;
    const u = 1 - near / 4;
    const w = u * u * (r.held ? 0.4 : 1);
    x -= (nx / near) * w;
    z -= (nz / near) * w;
  }
  // Edge rushers run past a man who climbs. Drifting back runs him into them.
  if (x < 0) x *= front ? 0.55 : 0.2;
  const push = Math.sqrt(x * x + z * z);
  if (!front && push > 0.05) x += 0.5 * Math.min(1, push * 2);
  // Straight in his face: pick the side with fewer men.
  if (front && Math.abs(z) < 0.12 && push > 0.1) z += rush.reduce((n, r) => n + (r.z > 0 ? 1 : -1), 0) > 0 ? -0.5 : 0.5;
  const l = Math.sqrt(x * x + z * z);
  return l > 1 ? { x: x / l, z: z / l } : { x, z };
}

export interface Lane {
  /** Direction, a unit vector. */
  x: number;
  z: number;
  /** Metres downfield from where he stands before somebody gets to him. */
  gain: number;
  /** Seconds until then. */
  time: number;
}
/** Looks down a fan of running lanes and says how far each one gets him. `left` and `right` are metres to the sidelines. */
export function bestLane(speed: number, men: Man[], left: number, right: number, react = 0.3): Lane {
  let best: Lane = { x: 1, z: 0, gain: -9, time: 0 };
  for (let a = -7; a <= 7; a++) {
    // Rational stand-ins for a cosine and a sine.
    const h = a * 0.1;
    const ux = (1 - h * h) / (1 + h * h);
    const uz = (2 * h) / (1 + h * h);
    let t = 0;
    let caught = false;
    while (t < 3.2 && !caught) {
      t += 0.2;
      // Half a second to get up to speed.
      const run = speed * Math.max(0.35 * t, t - 0.35);
      const px = ux * run;
      const pz = uz * run;
      if (pz > right || pz < -left) break;
      for (const m of men) {
        // Men dropping into coverage have to see it, stop and come back.
        const wait = m.blind ? 1.25 : m.held ? 1 : react + (m.x > 4 ? 0.25 : 0) + clamp(m.vx * 0.12, 0, 0.4);
        const mx = m.x + m.vx * Math.min(t, wait) * (m.held ? 0.3 : 1);
        const mz = m.z + m.vz * Math.min(t, wait) * (m.held ? 0.3 : 1);
        const d = Math.sqrt((mx - px) * (mx - px) + (mz - pz) * (mz - pz));
        // A held man can still reach out for somebody who runs right past him.
        if (d < (m.held ? 0.75 : 1.05) + Math.max(0, t - wait) * m.speed * (m.held ? 0.45 : 0.92)) {
          caught = true;
          break;
        }
      }
    }
    const gain = ux * speed * Math.max(0.35 * t, t - 0.35);
    // All else equal, straight ahead: every cut costs a step.
    if (gain - Math.abs(uz) * 0.5 > best.gain) best = { x: ux, z: uz, gain, time: t };
  }
  return best;
}

export interface Escape {
  lane: Lane;
  /** Metres from him to the line of scrimmage, and to the marker. */
  behind: number;
  toMarker: number;
  down: number;
  /** Distance to the nearest man who can get to him. */
  gap: number;
  /** Seconds since the snap past the moment the play wanted the throw. */
  late: number;
  /** 0 to 1: legs, and head. */
  legs: number;
  awr: number;
  /** Room to the outside on his better side, metres of clear grass. */
  outside: number;
  /** A play he would rather make with his legs: now and then for a runner, hardly ever for anybody else. */
  restless?: boolean;
  /** 0 to 1: how much he likes to run through people. Half when nobody says. */
  grit?: number;
  orders?: QbOrders;
}
/** Tuck it and go, get outside and keep looking, or stay where he is. */
export function escape(s: Escape): "run" | "extend" | "stay" {
  const go = s.orders?.run === "go";
  const stay = s.orders?.run === "stay";
  const past = s.lane.gain - s.behind;
  // What the run has to be worth. Fast men take less, patient ones wait longer, and nobody wants three yards on third and nine.
  let price = 5 - 3.2 * s.legs + (s.late < 0 ? (go ? 0 : 2 * (0.4 + s.awr)) : -Math.min(2.4, s.late * 1.5));
  if (s.gap < 2.6) price -= 1.6;
  if (s.down >= 3) price += past >= s.toMarker - s.behind ? -2.5 : s.gap < 2 ? 0 : 2;
  else if (past >= s.toMarker - s.behind) price -= 1;
  price -= 1.6 * ((s.grit ?? 0.5) - 0.5);
  if (go) price -= 3;
  if (stay) price += s.gap < 1.6 && s.legs > 0.35 ? 3 : 20;
  if (past > Math.max(go ? 1 : 1.8, price)) return "run";
  // Outside, both are still possible.
  // On a restless play he goes a step sooner, or when time is gone and nobody is open.
  const uneasy = s.gap < 2.7 + (s.restless ? 1 : 0) || (!!s.restless && s.late > 0.6);
  if (!stay && uneasy && s.outside > 3.2 + 2 * (1 - s.legs) && s.legs + 0.3 * s.awr > 0.38) return "extend";
  return "stay";
}

export interface Pump {
  /** Nearest rusher. */
  gap: number;
  /** Metres from the man he would show it to, to the defender who might jump it. */
  sitting: number;
  /** Somebody is breaking deep behind that defender. */
  deep: boolean;
  /** Seconds until the throw should be out. */
  spare: number;
  awr: number;
  wet: number;
  orders?: QbOrders;
}
/** Chance, each time he looks, that he shows the throw and pulls it back. It costs him half a second he may not have. */
export function pumpChance(s: Pump): number {
  if (s.gap < (s.orders?.pump ? 1.9 : 2.3)) return 0;
  if (s.orders?.pump) return 1;
  if (s.spare < 0.25 || s.sitting > 5.5) return 0;
  return clamp((s.deep ? 0.055 : 0.016) * (0.5 + 0.8 * s.awr) * (1 - 0.6 * s.wet), 0, 0.45);
}
/** Chance that a defender who saw it believes it. `far` is his distance from where the ball seemed to be going. */
export function pumpBite(s: { awr: number; far: number; rusher: boolean; man: boolean }): number {
  if (s.rusher) return clamp(0.42 - 0.34 * s.awr, 0.05, 0.42);
  return clamp((0.78 - 0.6 * s.awr) * clamp(1.25 - s.far / 14, 0, 1) * (s.man ? 0.55 : 1), 0, 0.75);
}

export interface Slide {
  /** Metres to the nearest man who is not blocked, and how fast that is shrinking. */
  gap: number;
  closing: number;
  /** Metres that man is in front of him. */
  ahead: number;
  toGoal: number;
  toMarker: number;
  down: number;
  /** Behind late: yards matter more than his ribs. */
  behind: boolean;
  /** Ahead late: the clock matters more than yards. */
  protect: boolean;
  awr: number;
  str: number;
  speed: number;
  /** Metres past the line of scrimmage. */
  gained?: number;
  /** Metres his best way through still gives him before anybody gets there. */
  lane?: number;
  /** Free men near him besides the nearest. */
  others?: number;
  /** 0 to 1: gets down when the grass runs out, or fights for every yard. Half when nobody says. */
  grit?: number;
  orders?: QbOrders;
}
/**
 * Get down now? Not while there is grass: he runs until somebody has him, and only then does it matter who he is. A careful
 * man slides just before the hit. A tougher one takes on the last man, the toughest goes through a crowd. He gives up yards,
 * never a first down he can reach.
 */
export function slideNow(s: Slide): boolean {
  if (s.speed < 2.6 || s.toGoal < 4.6) return false;
  if (s.orders?.slide === "fight" && !s.protect) return false;
  const early = s.orders?.slide === "early";
  if (s.toMarker > 0 && !s.protect) {
    if (s.toMarker < (early ? 1.4 : 2.6)) return false;
    if (s.down >= 4 || (!early && (s.down === 3 || (s.behind && s.down >= 2)))) return false;
  }
  // Someone chasing from behind only matters once he is close enough to grab.
  if (s.ahead < -0.4 && s.gap > 1.5) return false;
  const until = (s.gap - 0.7) / Math.max(1.2, s.closing);
  if (early || s.protect) return until < (early ? 1.05 : 0.7) + 0.32 * s.awr - 0.14 * s.str;
  const grit = s.grit ?? 0.5;
  // Room to run: a tougher man goes for a smaller hole.
  if ((s.lane ?? 0) > 4.2 - 2.6 * grit) return false;
  // Nobody slides for a yard, unless he always looks after himself first.
  if ((s.gained ?? 9) < 3 && grit > 0.35) return false;
  const others = s.others ?? 0;
  if (grit > 0.85 ? others < 3 : grit > 0.7 ? others < 2 : grit > 0.55 && others < 1) return false;
  // The slide itself takes about four tenths of a second, so it starts just before the hit would.
  return until < 0.4 + 0.12 * s.awr - 0.1 * grit;
}
