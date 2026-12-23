/** The uniformed body: one shared, smoothed model, shaped and shaded for each man, and painted for each club by the material. */
import * as THREE from "three";
import type { Wear } from "../gmGear";
import { morph, pieceOf, type Piece, type Shape } from "./bodyShape";
import { paintsOf, Z, zoneOf } from "./gear3d";
import type { TeamLook } from "./playerView";
import { BODIES, inkHex, PAINT_FRAGMENT, PAINT_FRAGMENT_HEAD, PAINT_ROUGHNESS, PAINT_VERTEX_HEAD, PANTS, SHELLS, SLEEVES, ZONE, type Ink } from "./uniforms";

export interface Suit {
  geo: THREE.BufferGeometry;
  zones: Uint8Array;
  /** Which way each corner is shaped, by the bone that moves it most. */
  pieces: Piece[];
  /** How far out the shirt is at a place on his chest (or, `back`, between his shoulder blades). */
  cloth(x: number, y: number, back: boolean): number;
}

/** Marks every triangle with what it is, going by the model's own colours. */
export function zoned(m: THREE.SkinnedMesh): Float32Array {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
  const [ink, at, weight] = [g.getAttribute("color"), g.getAttribute("skinIndex"), g.getAttribute("skinWeight")];
  const out = new Float32Array(ink.count);
  const c = new THREE.Vector3();
  for (let v = 0; v < ink.count; v++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (weight.getComponent(v, k) > weight.getComponent(v, best)) best = k;
    out[v] = v % 3 ? out[v - (v % 3)] : zoneOf(m.name, m.skeleton.bones[at.getComponent(v, best)].name, c.set(ink.getX(v), ink.getY(v), ink.getZ(v)));
  }
  return out;
}

/** Rounds the low-poly corners off with light: neighbours share a normal unless they meet at a real edge or belong to different things. */
export function soften(g: THREE.BufferGeometry, zones: Uint8Array, crease = 0.42) {
  const p = g.getAttribute("position");
  const flat = new Float32Array(p.count * 3);
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const near = new Map<string, number[]>();
  /** Things that touch without being one surface. */
  const kind = (z: number) => (z === ZONE.shell ? 1 : z === ZONE.jersey ? 2 : z === ZONE.pants ? 3 : z === Z.shoe || z === Z.sole ? 4 : z === Z.sock ? 5 : z === Z.strap ? 6 : 0);
  for (let v = 0; v < p.count; v += 3) {
    a.fromBufferAttribute(p, v); b.fromBufferAttribute(p, v + 1); c.fromBufferAttribute(p, v + 2);
    // Not normalised: bigger faces have more say.
    n.crossVectors(b.sub(a), c.sub(a));
    for (let k = v; k < v + 3; k++) {
      flat.set([n.x, n.y, n.z], k * 3);
      const key = `${kind(zones[k])},${Math.round(p.getX(k) * 2000)},${Math.round(p.getY(k) * 2000)},${Math.round(p.getZ(k) * 2000)}`;
      const l = near.get(key);
      if (l) l.push(k); else near.set(key, [k]);
    }
  }
  const out = new Float32Array(p.count * 3);
  const mine = new THREE.Vector3();
  for (const list of near.values()) for (const k of list) {
    mine.fromArray(flat, k * 3).normalize();
    n.set(0, 0, 0);
    for (const j of list) {
      a.fromArray(flat, j * 3);
      const l = a.length();
      if (l > 0 && a.dot(mine) / l > crease) n.add(a);
    }
    (n.lengthSq() ? n : mine).normalize().toArray(out, k * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}

/** Finishes the merged model: zones out of the way, smooth light, and the starting place of every corner kept for the paint. */
export function suitOf(all: THREE.BufferGeometry, bones: string[]): Suit {
  const zone = all.getAttribute("zone");
  const zones = Uint8Array.from({ length: zone.count }, (_, i) => zone.getX(i));
  soften(all, zones);
  all.setAttribute("rest", all.getAttribute("position"));
  const [at, weight] = [all.getAttribute("skinIndex"), all.getAttribute("skinWeight")];
  const pieces: Piece[] = [];
  for (let v = 0; v < zone.count; v++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (weight.getComponent(v, k) > weight.getComponent(v, best)) best = k;
    pieces.push(pieceOf(bones[at.getComponent(v, best)] ?? ""));
  }
  const p = all.getAttribute("position");
  const tris: number[][] = [];
  for (let v = 0; v < zone.count; v += 3) if (zones[v] === ZONE.jersey && Math.abs(p.getX(v)) < 0.3 && p.getY(v) > 0.95) tris.push([0, 1, 2].flatMap((k) => [p.getX(v + k), p.getY(v + k), p.getZ(v + k)]));
  const cloth = (x: number, y: number, back: boolean) => {
    let best = 0.1;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
      const w = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
      if (u < -0.001 || w < -0.001 || u + w > 1.001) continue;
      const z = (u * az + w * bz + (1 - u - w) * cz) * (back ? -1 : 1);
      if (z > best) best = z;
    }
    return best;
  };
  return { geo: all, zones, pieces, cloth };
}

const smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Where light has a hard time getting in: armpits, under the pads, between the legs, inside the helmet and at every hem. */
function shade(zone: number, x: number, y: number, z: number): number {
  const s = Math.abs(x);
  if (zone === ZONE.shell) return 1 - 0.3 * smooth(1.52, 1.46, y);
  if (zone === ZONE.jersey) return (1 - 0.42 * smooth(0.13, 0.02, Math.hypot(s - 0.215, (y - 1.24) * 0.9))) * (1 - 0.22 * smooth(1, 0.94, y)) * (1 - 0.16 * smooth(0.12, 0, Math.abs(y - 1.225)) * smooth(0.02, 0.12, Math.abs(z)));
  if (zone === ZONE.pants) return (1 - 0.45 * smooth(0.075, 0.01, s) * smooth(0.94, 0.84, y)) * (1 - 0.24 * smooth(0.985, 1.03, y)) * (1 - 0.2 * smooth(0.06, 0, Math.abs(y - 0.485)) * smooth(0, -0.07, z));
  if (y > 1.44 && s < 0.13) return zone === Z.strap ? 1 : 0.66 + 0.34 * smooth(0.02, 0.1, z);
  if (y > 1.1) return 1 - 0.35 * smooth(0.27, 0.2, s);
  return 1 - 0.2 * smooth(0.05, 0, s);
}

/** His own body in his own gear: shaped, coloured and shaded. Everything else is shared with the other men. */
export function dress(suit: Suit, wear: Wear, look: TeamLook, shape: Shape): THREE.BufferGeometry {
  const { geo, zones, pieces } = suit;
  const g = wear.gear;
  const ink = paintsOf(look);
  const skin = new THREE.Color(wear.skin);
  const lip = skin.clone().multiplyScalar(0.42);
  const on = (v: string, s: 1 | -1) => v === "both" || v === (s > 0 ? "left" : "right");
  const [rest, from] = [geo.getAttribute("rest"), geo.getAttribute("color")];
  const n = rest.count;
  const pos = new Float32Array(n * 3);
  const to = new Uint16Array(n * 3);
  const c = new THREE.Color();
  const q: [number, number, number] = [0, 0, 0];
  const sock = look.kit ? new THREE.Color(inkHex(look.kit.socks, look.colors!)) : ink.team;
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [rest.getX(v), rest.getY(v), rest.getZ(v)];
    morph(shape, pieces[v], x, y, z, q);
    pos.set(q, v * 3);
    const zone = zones[v];
    if (zone >= ZONE.shell) c.setRGB(1, 1, 1);
    else switch (zone) {
      case Z.skin: c.copy(skin); break;
      case Z.lip: c.copy(lip); break;
      case Z.armL: case Z.foreL: c.copy(on(g.sleeves, 1) ? ink[g.sleeveColor] : skin); break;
      case Z.armR: case Z.foreR: c.copy(on(g.sleeves, -1) ? ink[g.sleeveColor] : skin); break;
      case Z.handL: c.copy(on(g.gloves, 1) ? ink[g.gloveColor] : skin); break;
      case Z.handR: c.copy(on(g.gloves, -1) ? ink[g.gloveColor] : skin); break;
      case Z.strap: c.copy(ink[g.strapColor]); break;
      case Z.shoe: c.copy(g.cleats === "taped" ? ink.white : ink[g.cleatColor]); break;
      case Z.sole: c.copy(ink[g.accent]); break;
      case Z.sock: c.copy(g.socks === "low" ? skin : g.socks === "stripes" ? ink.white : g.socks === "team" ? sock : ink[g.socks]); break;
      default: c.setRGB(from.getX(v), from.getY(v), from.getZ(v));
    }
    c.multiplyScalar(zone === Z.keep || zone === Z.lip ? 1 : shade(zone, x, y, z));
    // Sixteen bits: eight are not enough for dark colours in linear light.
    to[v * 3] = c.r * 65535;
    to[v * 3 + 1] = c.g * 65535;
    to[v * 3 + 2] = c.b * 65535;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) if (name !== "color" && name !== "position") out.setAttribute(name, a);
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.BufferAttribute(to, 3, true));
  return out;
}

const GLOSS = { matte: 0.6, gloss: 0.24, metal: 0.32 } as const;
const cloth = new Map<string, THREE.MeshStandardMaterial>();
/** One material a club and a kit. */
export function clothOf(look: TeamLook, key: string): THREE.MeshStandardMaterial {
  const seen = cloth.get(key);
  if (seen) return seen;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  const [u, kit] = [look.uni, look.kit];
  if (u && kit) {
    const three = (l: readonly Ink[]) => l.map((i) => new THREE.Color(inkHex(i, look.colors!)));
    const cut = new THREE.Vector4(SHELLS.indexOf(u.paint), BODIES.indexOf(u.body), SLEEVES.indexOf(u.sleeve), PANTS.indexOf(u.leg));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uShell: { value: three(u.shell) }, uJersey: { value: three(kit.jersey) }, uPants: { value: three(kit.pants) }, uCut: { value: cut }, uGloss: { value: GLOSS[u.finish] }, uMetal: { value: u.finish === "metal" ? 0.45 : 0 } });
      s.vertexShader = PAINT_VERTEX_HEAD + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = rest;\nvZone = zone;");
      s.fragmentShader = PAINT_FRAGMENT_HEAD.replace("uniform float uGloss;", "uniform float uGloss;\nuniform float uMetal;") + s.fragmentShader
        .replace("#include <color_fragment>", `#include <color_fragment>\n${PAINT_FRAGMENT}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${PAINT_ROUGHNESS}`)
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif (vZone > 19.5 && vZone < 20.5) metalnessFactor = uMetal;");
    };
    m.customProgramCacheKey = () => "gridiron-uniform";
  }
  cloth.set(key, m);
  return m;
}
