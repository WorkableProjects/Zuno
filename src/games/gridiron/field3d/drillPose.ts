/** Bodies for the drills: a stance, a jump and a bench press, on top of the plain poses a man on a field has. */
import { add, norm, qAxis, qMul, qNorm, qRot, scale, smooth, sub, twoBone, type Quat, type V3 } from "../sim/math";
import { armFrames, CENTRE, complete, P, PIVOT } from "../sim/physics/body";
import { writePose } from "./ceremonyPlan";
import { partAt, putPart } from "./motionFilm";
import type { Actor } from "../rtg/drills";

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const LEG = { L: [P.thighL, P.shinL, P.footL], R: [P.thighR, P.shinR, P.footR] } as const, ARM = { L: [P.armL, P.foreL, 1], R: [P.armR, P.foreR, -1] } as const;
/** One leg by hip and knee, forward positive, `out` to the side. */
function leg(d: Float32Array, k: number, side: "L" | "R", hipBend: number, knee: number, out = 0) {
  const pelvis = partAt(d, 0, P.pelvis), [th, sh, ft] = LEG[side];
  const hip = add(pelvis.at, qRot(pelvis.turn, scale(sub(PIVOT[th], CENTRE[P.pelvis]), k)));
  const a = qNorm(qMul(qMul(pelvis.turn, qAxis([0, 0, 1], side === "L" ? out : -out)), qAxis([1, 0, 0], -hipBend))), b = qNorm(qMul(a, qAxis([1, 0, 0], knee))), c = qNorm(qMul(b, qAxis([1, 0, 0], hipBend - knee)));
  const kneeAt = add(hip, qRot(a, scale(sub(PIVOT[sh], PIVOT[th]), k))), ankle = add(kneeAt, qRot(b, scale(sub(PIVOT[ft], PIVOT[sh]), k)));
  putPart(d, 0, th, add(hip, qRot(a, scale(sub(CENTRE[th], PIVOT[th]), k))), a);
  putPart(d, 0, sh, add(kneeAt, qRot(b, scale(sub(CENTRE[sh], PIVOT[sh]), k))), b);
  putPart(d, 0, ft, add(ankle, qRot(c, scale(sub(CENTRE[ft], PIVOT[ft]), k))), c);
}
/** One hand to a place in front of the chest: to the side, up, and away from him. */
function reach(d: Float32Array, k: number, side: "L" | "R", to: V3) {
  const [ar, fo, s] = ARM[side], chest = partAt(d, 0, P.chest), root = sub(PIVOT[ar], CENTRE[P.chest]), shoulder = add(chest.at, qRot(chest.turn, scale(root, k)));
  const { mid, end } = twoBone([0, 0, 0], scale(sub([to[0] * s, to[1], to[2]], root), k), 0.255 * k, 0.278 * k, [0.8 * s, -0.5, -0.4]);
  const [x, y] = armFrames(s, norm(mid), norm(sub(end, mid))), a = qNorm(qMul(chest.turn, x)), b = qNorm(qMul(chest.turn, y));
  putPart(d, 0, ar, add(shoulder, qRot(a, scale(sub(CENTRE[ar], PIVOT[ar]), k))), a);
  putPart(d, 0, fo, add(add(shoulder, qRot(a, scale(sub(PIVOT[fo], PIVOT[ar]), k))), qRot(b, scale(sub(CENTRE[fo], PIVOT[fo]), k))), b);
}
/** Leans the trunk, and what hangs on it, around the hips. */
function lean(d: Float32Array, by: number, yaw: number) {
  const hip = partAt(d, 0, P.pelvis).at, q = qAxis([Math.sin(yaw), 0, -Math.cos(yaw)] as V3, by);
  for (const i of [P.spine, P.chest, P.head, P.armL, P.foreL, P.armR, P.foreR]) { const x = partAt(d, 0, i); putPart(d, 0, i, add(hip, qRot(q, sub(x.at, hip))), qNorm(qMul(q, x.turn))); }
}
const ground = (d: Float32Array, k: number, y: number) => { const low = Math.min(d[P.footL * 7 + 1], d[P.footR * 7 + 1]), by = 0.05 * k + y - low; for (let i = 0; i < d.length / 7; i++) if (d[i * 7 + 3] || d[i * 7 + 6] || d[i * 7 + 4] || d[i * 7 + 5]) d[i * 7 + 1] += by; };

/** Writes a man of a drill at his place. Returns where the bar is, for the one on the bench. */
export function drillPose(d: Float32Array, m: Actor, k: number, t: number): V3 | null {
  d.fill(0);
  if (m.pose === "run") { writePose(d, { x: m.x, z: m.z, yaw: m.yaw, pose: "run", t: m.run / Math.max(1, m.speed || 1), speed: Math.max(1, m.speed || 1) }, k); return null; }
  if (m.pose === "bench") {
    writePose(d, { x: 0, z: 0, yaw: 0, pose: "stand", t: 1 }, k);
    leg(d, k, "L", -0.2, 1.36, 0.3); leg(d, k, "R", -0.2, 1.36, 0.3);
    const up = 0.23 + 0.27 * smooth(m.u), hand: V3 = [0.36, 0.08, up];
    reach(d, k, "L", hand); reach(d, k, "R", hand);
    complete(d, k);
    // On his back: what was up points away from us along the bench, what was in front of him points at the roof.
    const c = partAt(d, 0, P.chest), q = qAxis([0, 0, 1], Math.PI / 2), bar = add(c.at, qRot(c.turn, scale([0, 0.08, up + 0.06], k)));
    const lay = (at: V3): V3 => { const r = qRot(q, sub(at, c.at)); return [m.x + r[0], 0.62 + r[1], m.z + r[2]]; };
    for (let i = 0; i * 7 + 6 < d.length - 7; i++) { const x = partAt(d, 0, i); putPart(d, 0, i, lay(x.at), qNorm(qMul(q, x.turn)) as Quat); }
    return lay(bar);
  }
  writePose(d, { x: m.x, z: m.z, yaw: m.yaw, pose: "stand", t: m.pose === "stand" ? t : 1 }, k);
  if (m.pose === "set") {
    const b = 0.5 + Math.sin(t * 3) * 0.03;
    lean(d, 0.34, m.yaw);
    leg(d, k, "L", b, b * 1.9, 0.12); leg(d, k, "R", b * 0.75, b * 1.8, 0.12);
    reach(d, k, "L", [0.17, -0.12, 0.3]); reach(d, k, "R", [0.17, -0.12, 0.3]);
  } else if (m.pose === "jump") {
    // Down and loaded, long in the air with his knees coming through, and down again softly.
    const load = m.u < 0 ? -m.u : m.u > 1 ? Math.sin((m.u - 1) * Math.PI) * 0.9 : 0, air = m.u > 0 && m.u <= 1 ? m.u : 0;
    lean(d, load * 0.62 + (air ? 0.18 + air * 0.3 : 0), m.yaw);
    const hip = load * 1.05 + (air ? mix(-0.35, 1.25, smooth(air)) : 0), knee = load * 1.75 + (air ? mix(0.5, 0.95, Math.sin(air * Math.PI)) : 0);
    leg(d, k, "L", hip + 0.06, knee + 0.1, 0.08); leg(d, k, "R", hip, knee + 0.1, 0.08);
    const h: V3 = load > 0 && m.u < 0 ? [0.3, -0.25, mix(0.1, -0.28, load)] : air ? [0.24, mix(0.5, 0.05, air), 0.42] : [0.26, -0.1, 0.34];
    reach(d, k, "L", h); reach(d, k, "R", h);
  } else return null;
  complete(d, k);
  ground(d.subarray(0, d.length - 7), k, m.y ?? 0);
  return null;
}
