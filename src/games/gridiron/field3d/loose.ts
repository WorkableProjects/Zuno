/** A helmet that has come off: taken apart from the man who wore it, and where it goes. Plain falling, bouncing and rolling, worked out once. */
import * as THREE from "three";
import { rng } from "./look";
import { Z } from "./gear3d";
import type { Suit } from "./suit";
import { ZONE } from "./uniforms";
import { CENTRE, P } from "../sim/physics/body";

/** Whether a corner of the model belongs to the helmet, padding, mask and strap included. */
export function ofHelmet(zone: number, y: number, dark: number): boolean {
  return y > 1.44 && (zone === ZONE.shell || zone === Z.strap || zone === Z.mask || (zone === Z.keep && dark < 0.02 && dark > 0.0065));
}
/** Just the triangles that `keep` picks, moved so that the middle of the head is at nothing. */
function lift(from: THREE.BufferGeometry, place: string, names: string[], keep: (v: number) => boolean): THREE.BufferGeometry {
  const list: number[] = [];
  for (let v = 0; v < from.getAttribute(place).count; v += 3) if (keep(v) && keep(v + 1) && keep(v + 2)) list.push(v, v + 1, v + 2);
  const out = new THREE.BufferGeometry(), c = CENTRE[P.head];
  for (const name of names) {
    const a = from.getAttribute(name), data = new Float32Array(list.length * a.itemSize);
    list.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(v, k); });
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  const at = from.getAttribute(place), pos = new Float32Array(list.length * 3);
  list.forEach((v, i) => pos.set([at.getX(v) - c[0], at.getY(v) - c[1], at.getZ(v) - c[2]], i * 3));
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return out;
}
export function helmetOf(suit: Suit): THREE.BufferGeometry {
  const y = suit.geo.getAttribute("rest"), dark = suit.geo.getAttribute("color");
  const g = lift(suit.geo, "rest", ["normal", "rest", "zone"], (v) => ofHelmet(suit.zones[v], y.getY(v), dark.getX(v)));
  // The shell is painted by its material. Padding and strap bring their own color.
  const n = g.getAttribute("position").count, zone = g.getAttribute("zone"), ink = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) ink.fill(zone.getX(v) === Z.keep ? 0.008 : zone.getX(v) === Z.strap ? 0.85 : 1, v * 3, v * 3 + 3);
  g.setAttribute("color", new THREE.BufferAttribute(ink, 3));
  return g;
}
const onFace = (p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, v: number) => Math.hypot(p.getX(v), p.getZ(v)) < 0.118;
/** The mask and whatever else is bolted to the shell, out of a man's own gear; and his gear without it. */
export function maskOf(own: THREE.BufferGeometry, head: number): { mask: THREE.BufferGeometry; rest: THREE.BufferGeometry } {
  const bone = own.getAttribute("skinIndex"), at = own.getAttribute("position");
  const bolted = (v: number) => bone.getX(v) === head && !onFace(at, v);
  const mask = lift(own, "position", ["normal", "color"], bolted), rest = own.clone(), pos = rest.getAttribute("position") as THREE.BufferAttribute;
  for (let v = 0; v < pos.count; v += 3) if (bolted(v) && bolted(v + 1) && bolted(v + 2)) for (let k = 1; k < 3; k++) pos.setXYZ(v + k, pos.getX(v), pos.getY(v), pos.getZ(v));
  return { mask, rest };
}

const HZ = 60, SECONDS = 6;
/** Where a loose helmet is, `t` seconds after it came off. */
export class Tumble {
  private readonly at: Float32Array;
  private readonly turn: THREE.Quaternion[] = [];
  /** `from` and `vel` in metres and metres a second; `r` how far its middle is off the grass when it lies still. */
  constructor(from: THREE.Vector3, face: THREE.Quaternion, vel: THREE.Vector3, r: number, seed: number) {
    const roll = rng(seed), n = HZ * SECONDS, dt = 1 / HZ;
    this.at = new Float32Array(n * 3);
    const p = from.clone(), v = vel.clone(), q = face.clone(), spin = new THREE.Vector3((roll() - 0.5) * 14, (roll() - 0.5) * 10, (roll() - 0.5) * 14), step = new THREE.Quaternion(), axis = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      this.at.set([p.x, p.y, p.z], i * 3);
      this.turn.push(q.clone());
      v.y -= 9.81 * dt;
      p.addScaledVector(v, dt);
      // A helmet is no ball: it lands on its edge or its mask, and hops off a different way.
      const low = r * (1 + 0.16 * Math.abs(axis.set(0, 1, 0).applyQuaternion(q).x));
      if (p.y < low) {
        p.y = low;
        if (v.y < -0.7) { v.y *= -0.36 - 0.12 * roll(); v.x = v.x * 0.72 + (roll() - 0.5) * 0.7; v.z = v.z * 0.72 + (roll() - 0.5) * 0.7; spin.set(v.z / r, spin.y * 0.5, -v.x / r).multiplyScalar(0.75); }
        else { v.y = 0; const drag = Math.max(0, 1 - 2.4 * dt - (0.55 * dt) / Math.max(0.05, Math.hypot(v.x, v.z))); v.x *= drag; v.z *= drag; spin.set(v.z / r, spin.y * drag, -v.x / r); }
      }
      const w = spin.length();
      if (w > 1e-3) q.premultiply(step.setFromAxisAngle(axis.copy(spin).divideScalar(w), w * dt)).normalize();
    }
  }
  read(t: number, at: THREE.Vector3, turn: THREE.Quaternion) {
    const n = this.turn.length, f = Math.min(n - 1.001, Math.max(0, t * HZ)), i = Math.floor(f), u = f - i, a = this.at;
    at.set(a[i * 3] + (a[i * 3 + 3] - a[i * 3]) * u, a[i * 3 + 1] + (a[i * 3 + 4] - a[i * 3 + 1]) * u, a[i * 3 + 2] + (a[i * 3 + 5] - a[i * 3 + 2]) * u);
    turn.copy(this.turn[i]).slerp(this.turn[i + 1], u);
  }
}
