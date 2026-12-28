/** The uniformed body: one shared, smoothed model, shaped and shaded for each man, and painted for each club by the material. */
import { cutOf, faceMorph } from "./coachBody";
import { cutting } from "./tailor";
import { LAYER_FRAGMENT_HEAD, layersOf, LAYER_LIGHT, LAYER_VERTEX, LAYER_VERTEX_HEAD, layerUniforms } from "./layers";
import { BLOWN, SOAKED, WET_HEAD, wetBody } from "./wet";
import { RELIEF_HEAD, RELIEF_NORMAL, RELIEF_ROUGHNESS } from "./creases";
import { LIMB_FRAGMENT, LIMB_HEAD, limbUniforms } from "./limbs";
import * as THREE from "three";
import type { Wear } from "../gmGear";
import { morph, pieceOf, type Piece, type Shape } from "./bodyShape";
import { paintsOf, Z, zoneOf } from "./gear3d";
import type { TeamLook } from "./playerView";
import { BODIES, COLLARS, inkHex, PAINT_FRAGMENT, PAINT_FRAGMENT_HEAD, PAINT_ROUGHNESS, PAINT_VERTEX_HEAD, PANTS, SHELLS, SLEEVES, ZONE, type Ink } from "./uniforms";

export interface Suit {
  geo: THREE.BufferGeometry;
  zones: Uint8Array;
  /** Which way each corner is shaped, by the bone that moves it most. */
  pieces: Piece[];
  /** How far out the shirt is at a place on his chest (or, `back`, between his shoulder blades). */
  cloth(x: number, y: number, back: boolean): number;
  /** How many corners, from the first, make his outline. What comes after them (face, padding, fingers, soles) never shows in a shadow. */
  outline: number;
  /** The outline and his skin: all there is to see of him from across the field. */
  far: number;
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

/** Things that touch without being one surface. */
const SAME = (z: number): number => (z === ZONE.shell ? 1 : z === ZONE.jersey ? 2 : z === ZONE.pants ? 3 : z === Z.shoe || z === Z.sole ? 4 : z === Z.sock ? 5 : z === Z.strap ? 6 : 0);
/** Rounds the low-poly corners off with light: neighbours share a normal unless they meet at a real edge or belong to different things. */
export function soften(g: THREE.BufferGeometry, zones: Uint8Array, crease = 0.42, kind = SAME) {
  const p = g.getAttribute("position");
  const flat = new Float32Array(p.count * 3);
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const near = new Map<string, number[]>();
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
      // Cloth has no hard edges: the folds modelled into the shirt only showed as cracks.
      if (l > 0 && a.dot(mine) / l > (kind === SAME && zones[k] === ZONE.jersey ? -0.35 : crease)) n.add(a);
    }
    (n.lengthSq() ? n : mine).normalize().toArray(out, k * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}

/** The model came with a number built into the front and back of its shirt. Loose pieces that small are folded away to nothing. */
function dropNumber(g: THREE.BufferGeometry, zones: Uint8Array) {
  const p = g.getAttribute("position");
  const root = new Map<string, string>();
  const find = (k: string): string => { let r = k; while (root.get(r) !== r) r = root.get(r)!; root.set(k, r); return r; };
  const name = (v: number) => `${Math.round(p.getX(v) * 2000)},${Math.round(p.getY(v) * 2000)},${Math.round(p.getZ(v) * 2000)}`;
  for (let v = 0; v < p.count; v += 3) {
    if (zones[v] !== ZONE.jersey) continue;
    const k = [name(v), name(v + 1), name(v + 2)];
    for (const x of k) if (!root.has(x)) root.set(x, x);
    root.set(find(k[1]), find(k[0]));
    root.set(find(k[2]), find(k[0]));
  }
  const size = new Map<string, THREE.Box3>();
  const at = new THREE.Vector3();
  for (let v = 0; v < p.count; v++) {
    if (zones[v] !== ZONE.jersey) continue;
    const r = find(name(v));
    if (!size.has(r)) size.set(r, new THREE.Box3());
    size.get(r)!.expandByPoint(at.fromBufferAttribute(p, v));
  }
  const s = new THREE.Vector3();
  for (let v = 0; v < p.count; v += 3) {
    if (zones[v] !== ZONE.jersey) continue;
    const box = size.get(find(name(v)))!;
    box.getSize(s);
    if (s.x > 0.24 || s.y > 0.36 || s.z > 0.16 || Math.abs(box.min.x + box.max.x) > 0.4 || box.min.y < 0.9) continue;
    for (let k = 1; k < 3; k++) p.setXYZ(v + k, p.getX(v), p.getY(v), p.getZ(v));
  }
}

/** Puts the triangles that make a man's outline first. */
function outlineFirst(g: THREE.BufferGeometry): [number, number] {
  const zone = g.getAttribute("zone"), at = g.getAttribute("position"), n = zone.count, first: number[] = [], rest: number[] = [];
  const outer = (v: number) => {
    const z = zone.getX(v), x = Math.abs(at.getX(v));
    return z === ZONE.shell || z === ZONE.jersey || z === ZONE.pants || (z >= Z.armL && z <= Z.foreR) || ((z === Z.handL || z === Z.handR) && x < 0.785) || z === Z.sock || z === Z.shoe;
  };
  const bare: number[] = [];
  for (let v = 0; v < n; v += 3) (outer(v) ? first : zone.getX(v) === Z.skin || zone.getX(v) === Z.handL || zone.getX(v) === Z.handR || zone.getX(v) === Z.sole ? bare : rest).push(v);
  const order = first.concat(bare, rest);
  for (const a of Object.values(g.attributes)) {
    const w = a.itemSize * 3, was = (a.array as Float32Array).slice();
    order.forEach((from, to) => { (a.array as Float32Array).set(was.subarray(from * a.itemSize, from * a.itemSize + w), to * w); });
  }
  return [first.length * 3, (first.length + bare.length) * 3];
}
/** Finishes the merged model: zones out of the way, smooth light, and the starting place of every corner kept for the paint. */
export function suitOf(all: THREE.BufferGeometry, bones: string[]): Suit {
  const [outline, far] = outlineFirst(all);
  const zone = all.getAttribute("zone");
  const zones = Uint8Array.from({ length: zone.count }, (_, i) => zone.getX(i));
  dropNumber(all, zones);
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
  return { geo: all, zones, pieces, cloth, outline, far };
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

/** Men who do not play have ordinary arms and legs. */
export const plainly = (form: Shape): Shape => ({ ...form, arm: form.arm * 0.84, fore: form.fore * 0.86, thigh: form.thigh * 0.9, neck: form.neck * 0.86 });
/** His own body in his own gear: shaped, coloured and shaded. Everything else is shared with the other men. */
export function dress(suit: Suit, wear: Wear, look: TeamLook, form: Shape): THREE.BufferGeometry {
  const shape = wear.civil ? plainly(form) : form;
  const { geo, pieces } = suit;
  /** How far along his arms a coach's clothes go: what is inside them is not drawn. */
  const cut = wear.coach ? cutting(wear.coach) : null, inside = cut ? Math.max(cut.sleeve, cut.underSleeve) - 0.03 : 0;
  // Without a helmet its corners all fold into one point inside the head.
  const zones = suit.zones;
  const eyes = (v: number) => { const x = Math.abs(geo.getAttribute("rest").getX(v)), y = geo.getAttribute("rest").getY(v); return x < 0.066 && y > 1.585 && y < 1.645 && geo.getAttribute("rest").getZ(v) > 0.05; };
  const gone = (v: number, y: number) => (!cut && !!wear.civil && y > 1.44 && (zones[v] === ZONE.shell || zones[v] === Z.strap || zones[v] === Z.mask || (zones[v] === Z.keep && geo.getAttribute("color").getX(v) < 0.02 && geo.getAttribute("color").getX(v) > 0.0065)));
  // A coach wears clothes of his own over this body (tailor.ts), so all of it that is uniform goes, and whatever they cover.
  const unseen = new Uint8Array(cut ? zones.length : 0);
  if (cut) for (let v = 0; v < zones.length; v += 3) {
    const z = zones[v], r = geo.getAttribute("rest"), far = Math.max(Math.abs(r.getX(v)), Math.abs(r.getX(v + 1)), Math.abs(r.getX(v + 2))), brow = z === Z.keep && r.getY(v) > 1.6155 && geo.getAttribute("color").getX(v) < 0.02;
    if (z === ZONE.shell || z === ZONE.jersey || z === ZONE.pants || z === Z.sock || z === Z.strap || z === Z.mask || brow || (z === Z.keep && !eyes(v)) || (z === Z.skin && pieces[v] !== "rigid") || (z >= Z.armL && z <= Z.foreR && far < inside)) unseen[v] = unseen[v + 1] = unseen[v + 2] = 1;
  }
  const g = wear.gear;
  const ink = paintsOf(look);
  const skin = new THREE.Color(wear.skin), iris = wear.coach?.like?.eye || wear.coach?.eyeHex;
  const [rest, from] = [geo.getAttribute("rest"), geo.getAttribute("color")];
  const n = rest.count;
  const [swell, normal] = [geo.getAttribute("swell"), geo.getAttribute("normal")];
  const pos = new Float32Array(n * 3);
  const to = new Uint16Array(n * 3);
  const c = new THREE.Color();
  const q: [number, number, number] = [0, 0, 0];
  for (let v = 0; v < n; v++) {
    let [x, y, z] = [rest.getX(v), rest.getY(v), rest.getZ(v)];
    if (zones[v] === ZONE.jersey) {
      // Tucked in at the belt.
      const tuck = smooth(1.09, 0.955, y), s = Math.abs(x);
      if (s < 0.3) { x *= 1 - 0.06 * tuck; }
    }
    if (wear.civil) {
      // No pads: the shoulders come down and in, and the chest is his own.
      if (zones[v] === ZONE.jersey) { const s = Math.abs(x), top = smooth(1.26, 1.4, y) * smooth(0.09, 0.2, s) * smooth(0.36, 0.28, s); y -= 0.03 * top; const slim = smooth(1.1, 1.24, y) * smooth(0.27, 0.2, s); x *= 1 - 0.07 * slim; z *= 1 - 0.13 * slim; if (s > 0.25) { y = 1.343 + (y - 1.343) * 0.88; z *= 0.88; } }
      else if (zones[v] >= Z.armL && zones[v] <= Z.armR) { const k = 1 - 0.2 * smooth(0.4, 0.3, Math.abs(x)); y = 1.343 + (y - 1.343) * k - 0.012 * smooth(0.34, 0.26, Math.abs(x)); z *= k; }
      if (wear.coach && zones[v] >= Z.armL && zones[v] <= Z.foreR && Math.abs(x) < inside + 0.15) { const k = 1 - 0.2 * smooth(inside + 0.15, inside + 0.04, Math.abs(x)); y = 1.343 + (y - 1.343) * k; z *= k; }
      if (!wear.coach && pieces[v] === "neck" && zones[v] === Z.skin) { const low = smooth(1.53, 1.47, y); x *= 1 - 0.1 * low; z = z * (1 - 0.14 * low) - 0.012 * low - (z > 0 ? 0.03 * smooth(1.465, 1.495, y) : 0); }
      if (wear.coach && zones[v] === Z.sole) y = Math.max(y, 0.016);
      if (wear.coach && y > 1.44 && Math.abs(x) < 0.14 && zones[v] < ZONE.shell) { const f: [number, number, number] = [x, y, z]; faceMorph(wear.coach, f); [x, y, z] = f; }
    }
    morph(shape, pieces[v], x, y, z, q);
    if (gone(v, y)) { q[0] = 0; q[1] = 1.6; q[2] = 0; }
    const more = swell && !wear.civil ? swell.getX(v) * (shape.cut - 0.55) : 0;
    if (more) { q[0] += normal.getX(v) * more; q[1] += normal.getY(v) * more; q[2] += normal.getZ(v) * more; }
    pos.set(q, v * 3);
    const zone = zones[v];
    if (zone >= ZONE.shell) c.setRGB(1, 1, 1);
    else switch (zone) {
      case Z.skin: if (wear.civil && !wear.coach && Math.abs(x) > 0.1) c.setRGB(1, 1, 1); else c.copy(skin); break;
      // Lips are drawn pixel by pixel afterwards, with an edge as sharp as the screen.
      case Z.lip: c.copy(skin); break;
      // Arms, socks and shoes are painted pixel by pixel afterwards.
      case Z.armL: case Z.foreL: case Z.armR: case Z.foreR: case Z.handL: case Z.handR: case Z.shoe: case Z.sole: case Z.sock: c.setRGB(1, 1, 1); break;
      case Z.strap: c.copy(ink[g.strapColor]); break;
      case Z.keep: c.setRGB(from.getX(v), from.getY(v), from.getZ(v)); if (iris && from.getX(v) > 0.045 && from.getX(v) < 0.055 && from.getZ(v) < 0.012) c.set(iris); break;
      default: c.setRGB(from.getX(v), from.getY(v), from.getZ(v));
    }
    c.multiplyScalar(zone === Z.keep || zone === Z.lip ? 1 : wear.coach && zone === Z.skin ? 1 - 0.24 * smooth(1.5, 1.468, y) * smooth(1.4, 1.45, y) : shade(zone, x, y, z));
    // Sixteen bits: eight are not enough for dark colours in linear light.
    to[v * 3] = c.r * 65535;
    to[v * 3 + 1] = c.g * 65535;
    to[v * 3 + 2] = c.b * 65535;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) if (name !== "color" && name !== "position" && name !== "swell") out.setAttribute(name, a);
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  // What is under his clothes is left out altogether.
  if (cut) { const seen: number[] = []; for (let v = 0; v < n; v++) if (!unseen[v]) seen.push(v); out.setIndex(seen); }
  out.setAttribute("color", new THREE.BufferAttribute(to, 3, true));
  return out;
}

/**
 * What a lamp and an even sky leave out. A painted helmet mirrors the sky, the dark of the stands and the bank of lights above
 * them; cloth has a nap that catches light at the edge; skin lets some of it through, and it comes out red.
 */
const SHINE = /* glsl */ `
{
  float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), rim = 1. - nv;
  vec3 room = (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * .35) / max(diffuseColor.rgb, vec3(.06));
  if (vZone > 19.5 && vZone < 20.5) {
    vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz, r = reflect(-normalize(vViewPosition), normal);
    float y = dot(r, up), sharp = mix(.05, .3, smoothstep(.24, .6, uGloss));
    float sky = smoothstep(.1 - sharp, .1 + sharp, y) * (.75 + .25 * y), lamps = smoothstep(.2 - sharp, .24, y) * smoothstep(.42 + sharp, .36, y);
    outgoingLight += room * (.045 + .95 * pow(rim, 5.)) * (sky + lamps * 1.6 + .12) * mix(1.25, .45, smoothstep(.24, .6, uGloss));
    // The banks themselves, small and hard in the lacquer.
    float a = atan(r.x, r.z) * 1.2732, spot = smoothstep(.34, .1, abs(fract(a) - .5)) * smoothstep(.07, .02, abs(y - .46));
    outgoingLight += room * spot * mix(.85, .1, smoothstep(.24, .6, uGloss));
  } else if (vZone > 20.5 && int(uCut.y) > 98) outgoingLight += (diffuseColor.rgb * .7 + .12) * room * pow(rim, 2.) * .85 + diffuseColor.rgb * room * .06;
  else if (vZone > 20.5) outgoingLight += diffuseColor.rgb * room * pow(rim, 2.5) * .34;
  else if (vZone < 7.5 && vZone > .5) outgoingLight += diffuseColor.rgb * room * vec3(1.15, .5, .32) * pow(rim, 2.) * .36;
  // Light that has been on the grass first: from below, and green.
  float below = clamp(-dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), 0., 1.);
  outgoingLight += diffuseColor.rgb * room * vec3(.14, .24, .1) * below;
}
`;
export const FLAP = { value: 0 };
/** What pushes the shirt of whoever wears this material: x, y, z in metres and how much it ripples. */
export const swayOf = (m: THREE.Material): THREE.Vector4 => (m.userData.sway ??= new THREE.Vector4(0, 0, 0, 0));
/** Cloth gives most between the pads and the belt, and a little at the sleeves. */
export const SWAY = /* glsl */ `
if (zone > 20.5 && zone < 21.5) {
  float side = abs(rest.x), loose = smoothstep(1.27, 1.13, rest.y) * smoothstep(.965, 1.04, rest.y) * step(side, .3) + .35 * smoothstep(.28, .35, side);
  // The wind gets into it as well, on the side it blows on.
  float gust = length(uGust.xy) * loose * (.5 + .5 * sin(uFlap * 9. + rest.y * 31. + rest.x * 11.));
  transformed += uSway.xyz * loose + normal * (uSway.w + gust * .0011) * loose * (sin(uFlap * 17. + rest.y * 46. + rest.x * 13.) + .6 * sin(uFlap * 23. + rest.x * 34. + rest.z * 21.));
  // The pads sit on him, not in him: they come a moment late, jump when he lands and rub on each other.
  float pads = smoothstep(1.33, 1.4, rest.y) * smoothstep(.06, .15, side) * smoothstep(.33, .26, side);
  transformed += (uSway.xyz * .42 + vec3(0., uSway.w * 1.1 * sin(uFlap * 19. + rest.x * 6.), 0.)) * pads;
}`;
/** Snow has a thickness: it lies on the pads, on his helmet and along his arms like a cap, highest in the middle. */
export const PILE = /* glsl */ `
if (uAir.y > .08) {
  float onPads = smoothstep(1.3, 1.43, rest.y) * smoothstep(.34, .2, abs(rest.x)) * step(20.5, zone) * step(zone, 21.5), onHat = step(19.5, zone) * step(zone, 20.5) * smoothstep(1.66, 1.76, rest.y);
  float lump = .7 + .3 * sin(rest.x * 61. + rest.z * 47.) * sin(rest.z * 71. - rest.x * 23.);
  transformed += normal * smoothstep(.1, .8, normal.y) * max(onPads, onHat * .8) * smoothstep(.08, .7, uAir.y) * .019 * lump;
}`;
/** The wind on the field, metres a second. */
export const GUST = { value: new THREE.Vector2() };
export const flap = (t: number) => { FLAP.value = t % 600; };
const GLOSS = { matte: 0.6, gloss: 0.24, metal: 0.32 } as const;
const cloth = new Map<string, THREE.MeshStandardMaterial>();
/** One material a man and a kit. They all share one program, so another man costs a few numbers. */
export function clothOf(look: TeamLook, club: string, wear: Wear, cut = 1): THREE.MeshStandardMaterial {
  const tone = Math.round((wear.civil ? 0.2 : cut) * 4) / 4, key = `${club}|${wear.key}|${tone}`;
  const seen = cloth.get(key);
  if (seen) return seen;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  const [u, kit] = [look.uni, look.kit];
  if (u && kit) {
    const three = (l: readonly Ink[]) => l.map((i) => new THREE.Color(inkHex(i, look.colors!)));
    const ink = paintsOf(look);
    const sock = new THREE.Color(inkHex(kit.socks, look.colors!));
    const own = layersOf(m), man = wear.coach ? cutOf(wear.coach, look.colors!) : null;
    own.own.set(man?.age ?? (wear.civil ? 0.5 : 0), man ? 1 : 0, wear.civil ? 1 : 0, 0);
    if (man) { own.beard.set(man.hair.r, man.hair.g, man.hair.b, man.beard); own.more.set(...man.more); own.mark.set(...man.mark); }
    const cut = new THREE.Vector4(SHELLS.indexOf(u.paint), (u.body as string) === "referee" ? 99 : BODIES.indexOf(u.body), SLEEVES.indexOf(u.sleeve), PANTS.indexOf(u.leg));
    const limbs = limbUniforms(wear, ink, sock);
    if (man) { limbs.uInk.value[8] = man.shoe; for (const i of [9, 16, 17]) limbs.uInk.value[i] = man.sole; }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSway: { value: swayOf(m) }, uFlap: FLAP, uGust: GUST }, layerUniforms(m), limbs, { uSoaked: SOAKED, uBlown: BLOWN, uTone: { value: tone }, uShell: { value: three(u.shell) }, uJersey: { value: three(kit.jersey) }, uPants: { value: three(kit.pants) }, uCut: { value: cut }, uGloss: { value: GLOSS[u.finish] }, uCollar: { value: COLLARS.indexOf(u.collar ?? "vee") }, uCollarInk: { value: three([u.collarInk ?? kit.jersey[1]])[0] }, uBelt: { value: u.belt ? three([u.belt])[0] : three([kit.pants[1]])[0].multiplyScalar(0.6) }, uMetal: { value: (u as { metal?: true }).metal ? 0.95 : u.finish === "metal" ? 0.45 : 0 }, uGold: { value: (u as { metal?: true }).metal ? 1 : 0 } });
      s.vertexShader = PAINT_VERTEX_HEAD + "varying vec3 vStand;\nuniform vec4 uSway, uAir;\nuniform float uFlap;\nuniform vec2 uGust;\n" + LAYER_VERTEX_HEAD + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${SWAY}\n${PILE}\n${LAYER_VERTEX}\nvRest = rest;\nvStand = rest;\nvZone = zone;`);
      s.fragmentShader = PAINT_FRAGMENT_HEAD.replace("uniform float uGloss;", "uniform float uGloss;\nuniform float uMetal;\nuniform float uGold;") + LIMB_HEAD + WET_HEAD + "uniform vec4 uAir;\n" + s.fragmentShader
        .replace("#include <common>", `#include <common>\n${LAYER_FRAGMENT_HEAD}${RELIEF_HEAD}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${PAINT_FRAGMENT}\n${LIMB_FRAGMENT}\nif (uOwn.z > .5 && uOwn.y < .5 && ((vZone > 1.5 && vZone < 3.5 && abs(vRest.x) < .33) || (vZone > .5 && vZone < 1.5 && abs(vRest.x) > .1))) diffuseColor.rgb = jerseyPaint(vRest) * min(vec3(1.), vColor.rgb * 3.);\nelse if (isArm() > .5) { gBare = 1. - smoothstep(.02, .09, distance(armPaint(vRest), uInk[0])); }\nlayerColour(diffuseColor.rgb, uInk[0]);
        if (vZone > 19.5 && vZone < 20.5) {
          // Vents: two long ones over the crown, one above each ear, and a row of small holes. The plate over the brow is another colour than the shell.
          float ax = abs(vRest.x), hy = vRest.y - 1.61, slot = band(.044, .054, ax) * band(-.035, .045, vRest.z) * step(.085, hy) + band(.075, .083, hy + ax * .2) * band(-.055, -.005, vRest.z) * step(.07, ax);
          vec2 dots = fract(vec2(vRest.z, hy) * 95.) - .5; slot += (1. - smoothstep(.16, .24, length(dots))) * band(.03, .062, hy) * band(-.075, -.035, vRest.z) * step(.08, ax);
          diffuseColor.rgb *= 1. - .84 * clamp(slot, 0., 1.);
          float brow = band(-.031, .031, vRest.x) * band(.052, .073, hy) * step(.085, vRest.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, uShell[1] * .9 + .04, brow * .92);
        } else if (vZone > 20.5 && vZone < 21.5 && uOwn.z < .5) {
          // Breathing holes, close together down the sides and across the chest: seen from a few metres, gone from ten.
          vec2 grid = vec2(abs(vRest.x) > .2 ? vRest.z : vRest.x, vRest.y) * 105.; grid.x += .5 * mod(floor(grid.y), 2.); vec2 cell = fract(grid) - .5; float fine_ = 1. - smoothstep(.18, .5, max(fwidth(grid.x), fwidth(grid.y)));
          diffuseColor.rgb *= 1. - .3 * fine_ * (1. - smoothstep(.13, .22, length(cell))) * smoothstep(1.42, 1.3, vRest.y);
        }`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${PAINT_ROUGHNESS}${RELIEF_ROUGHNESS}layerShine(roughnessFactor);\n`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${RELIEF_NORMAL}\n${wetBody("(vZone > 19.5 && vZone < 20.5 ? 1. : 0.)", "(vZone < 5.5 ? 1. : 0.)", "(vZone > 5.5 && vZone < 10.5 ? .12 : 1.)", "uAir")}`)
        .replace("#include <opaque_fragment>", `${SHINE}\n${LAYER_LIGHT}\n#include <opaque_fragment>`)
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif (vZone > 19.5 && vZone < 20.5) metalnessFactor = uMetal;\nif (uGold > .5 && isArm() < .5) { float gold_ = 1. - smoothstep(.16, .3, distance(normalize(diffuseColor.rgb + 1e-4), normalize(uJersey[0]))); gold_ *= step(1.5, vZone); metalnessFactor = mix(metalnessFactor, .96, gold_); roughnessFactor = mix(roughnessFactor, vZone > 19.5 ? .1 : .24, gold_); }");
    };
    m.customProgramCacheKey = () => "gridiron-uniform";
  }
  // Men come and go over a career; the ones long gone make room.
  if (cloth.size > 260) { const old = cloth.keys().next().value!; cloth.get(old)!.dispose(); cloth.delete(old); }
  cloth.set(key, m);
  return m;
}
