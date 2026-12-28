/**
 * Shows who the dangerous men are while everybody is lined up. A ring lies on the grass under every player with an ability and
 * an icon beside his heels says what he is good at. Takeovers are gold, and on fire while they are active. At the snap it all goes.
 */
import * as THREE from "three";
import { BADGES, type Badge, type Star } from "../gmStars";
import { canvas } from "./paint";

const MAX = 22;
const CELL = 96;
/** One picture each, drawn on a square from -1 to 1. */
const DRAW: Record<Badge, (g: CanvasRenderingContext2D) => void> = {
  arm: (g) => { g.save(); g.rotate(-0.6); g.beginPath(); g.ellipse(0, 0, 0.56, 0.32, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 0.1; for (const y of [-0.05, 0.22, 0.48]) { g.beginPath(); g.moveTo(-0.78, y + 0.28); g.lineTo(-0.5, y + 0.1); g.stroke(); } },
  speed: (g) => { g.beginPath(); g.moveTo(0.16, -0.72); g.lineTo(-0.46, 0.12); g.lineTo(-0.04, 0.12); g.lineTo(-0.18, 0.74); g.lineTo(0.48, -0.16); g.lineTo(0.06, -0.16); g.closePath(); g.fill(); },
  hands: (g) => { g.lineWidth = 0.2; g.lineCap = "round"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.2, 0.62); g.quadraticCurveTo(s * 0.72, 0.4, s * 0.62, -0.2); g.stroke(); g.beginPath(); g.moveTo(s * 0.4, 0.3); g.lineTo(s * 0.26, -0.12); g.stroke(); } g.beginPath(); g.ellipse(0, -0.36, 0.2, 0.3, 0, 0, 7); g.fill(); },
  wall: (g) => { g.beginPath(); g.moveTo(0, -0.72); g.lineTo(0.56, -0.48); g.lineTo(0.5, 0.2); g.quadraticCurveTo(0.34, 0.56, 0, 0.76); g.quadraticCurveTo(-0.34, 0.56, -0.5, 0.2); g.lineTo(-0.56, -0.48); g.closePath(); g.fill(); },
  hit: (g) => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.34 : 0.76, a = (i / 16) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  eyes: (g) => { g.lineWidth = 0.14; g.beginPath(); g.moveTo(-0.74, 0); g.quadraticCurveTo(0, -0.74, 0.74, 0); g.quadraticCurveTo(0, 0.74, -0.74, 0); g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 0, 0.23, 0, 7); g.fill(); },
  moves: (g) => { g.lineWidth = 0.18; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(-0.3, 0.68); g.lineTo(-0.3, 0.16); g.lineTo(0.3, -0.1); g.lineTo(0.3, -0.6); g.stroke(); g.beginPath(); g.moveTo(0.02, -0.36); g.lineTo(0.3, -0.7); g.lineTo(0.58, -0.36); g.stroke(); },
  boot: (g) => { g.beginPath(); g.moveTo(-0.5, -0.66); g.lineTo(-0.08, -0.66); g.lineTo(-0.02, 0); g.lineTo(0.62, 0.26); g.lineTo(0.62, 0.54); g.lineTo(-0.5, 0.54); g.closePath(); g.fill(); },
};

const RING_V = /* glsl */ `
attribute vec4 at; // x, z, level, fade
attribute vec3 tint;
varying vec2 vQ; varying vec4 vAt; varying vec3 vTint;
void main() {
  vQ = position.xy * 1.35; vAt = at; vTint = tint;
  float size = at.z > 2.5 ? 1.12 : at.z > 1.5 ? .98 : .86;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x + position.x * 1.35 * size, .03, at.y + position.y * 1.35 * size, 1.);
}`;
const RING_F = /* glsl */ `
uniform float uTime;
varying vec2 vQ; varying vec4 vAt; varying vec3 vTint;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cover(float d, float w) { return clamp(.5 - d / w, 0., 1.); }
void main() {
  float r = length(vQ), w = max(fwidth(r), .004), a = atan(vQ.y, vQ.x);
  float level = vAt.z;
  vec3 c = vTint;
  float o;
  if (level < 2.5) {
    float turn = a + uTime * (level > 1.5 ? .7 : .35);
    float parts = level > 1.5 ? 6. : 3.;
    float gap = abs(fract(turn / 6.28318 * parts) - .5);
    float ring = cover(abs(r - .84) - .085, w) * smoothstep(0., .03, .43 - gap);
    float dark = cover(abs(r - .84) - .13, w) * .62;
    float inner = level > 1.5 ? cover(abs(r - .68) - .018, w) : 0.;
    o = max(max(ring, inner), dark);
    c *= max(max(ring, inner), .34 * smoothstep(.85, .1, r)) + .02;
    o = max(o, .3 * smoothstep(.85, .2, r));
  } else {
    // Embers inside, tongues of flame running round and outward.
    float rise = noise(vec2(a * 3.2, r * 5. - uTime * 2.4)) * .6 + noise(vec2(a * 7.5 + 9., r * 9. - uTime * 3.8)) * .4;
    float lick = smoothstep(1.3, .82, r - rise * .2) * smoothstep(.5, .86, r);
    float ember = smoothstep(.86, .0, r) * (.35 + .65 * noise(vQ * 5. + uTime * .5));
    float ring = cover(abs(r - .84) - .06, w);
    float heat = clamp(lick * (.45 + rise) + ring, 0., 1.4);
    c = mix(vec3(.55, .025, .002), vec3(1., .2, .008), smoothstep(.15, .75, heat));
    c = mix(c, vec3(1., .55, .09), smoothstep(.85, 1.35, heat));
    o = clamp(heat + ember * .45, 0., 1.);
  }
  gl_FragColor = vec4(c, o * vAt.w);
  #include <colorspace_fragment>
}`;
const BADGE_V = /* glsl */ `
attribute vec4 at; // x, y, z, fade
attribute vec4 tint; // colour, cell
varying vec2 vUv2; varying vec4 vTint; varying float vFade; varying float vLevel;
uniform float uDir;
void main() {
  // Flat on the grass, upright for whoever is looking from behind the offense.
  vUv2 = position.xy; vTint = tint; vFade = at.w; vLevel = at.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x + position.y * .62 * uDir, .04, at.z + position.x * .62 * uDir, 1.);
}`;
const BADGE_F = /* glsl */ `
uniform sampler2D uArt; uniform float uTime;
varying vec2 vUv2; varying vec4 vTint; varying float vFade; varying float vLevel;
void main() {
  vec2 p = vUv2;
  // A hexagon for a takeover, a square for an ability: told apart by shape as well as colour.
  vec2 q = abs(p);
  float d = vLevel > 1.5 ? max(q.x * .866 + q.y * .5, q.y) - .8 : max(q.x, q.y) - .74;
  float w = max(fwidth(d), .004);
  float body = clamp(.5 - d / w, 0., 1.), edge = clamp(.5 - (abs(d + .07) - .06) / w, 0., 1.) * body;
  float art = texture2D(uArt, vec2((vTint.w + .5 + p.x * .62) / ${BADGES.length}., .5 + (p.y - .06) * .62)).a;
  vec3 c = mix(vec3(.006, .008, .007), vTint.rgb, max(edge, art));
  gl_FragColor = vec4(c, body * vFade * .96);
  #include <colorspace_fragment>
}`;
const TINT = [new THREE.Color("#5FE3FF"), new THREE.Color("#FFC93A"), new THREE.Color("#FF6A1A")];

export class AbilityMarks {
  readonly group = new THREE.Group();
  private ringAt = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private ringTint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private badgeAt = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private badgeTint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private rings: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private badges: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private art: THREE.CanvasTexture;
  private list: Array<{ i: number; star: Star }> = [];

  constructor() {
    const [c, g] = canvas(CELL * BADGES.length, CELL);
    BADGES.forEach((b, i) => {
      g.save();
      g.translate((i + 0.5) * CELL, CELL / 2);
      g.scale(CELL * 0.44, CELL * 0.44);
      g.fillStyle = g.strokeStyle = "#FFFFFF";
      DRAW[b](g);
      g.restore();
    });
    this.art = new THREE.CanvasTexture(c);
    this.art.anisotropy = 4;
    const quad = (at: THREE.InstancedBufferAttribute, tint: THREE.InstancedBufferAttribute) => {
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      at.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("at", at);
      geo.setAttribute("tint", tint);
      geo.instanceCount = 0;
      return geo;
    };
    this.rings = new THREE.Mesh(quad(this.ringAt, this.ringTint), new THREE.ShaderMaterial({ vertexShader: RING_V, fragmentShader: RING_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: { uTime: { value: 0 } } }));
    this.badges = new THREE.Mesh(quad(this.badgeAt, this.badgeTint), new THREE.ShaderMaterial({ vertexShader: BADGE_V, fragmentShader: BADGE_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { uArt: { value: this.art }, uTime: { value: 0 }, uDir: { value: 1 } } }));
    this.badges.renderOrder = 6;
    for (const m of [this.rings, this.badges]) { m.frustumCulled = false; this.group.add(m); }
    this.group.name = "abilities";
  }
  /** Who has one, by place in the film. */
  set(stars: ReadonlyArray<Star | null | undefined>) {
    this.list = stars.flatMap((star, i) => (star ? [{ i, star }] : [])).slice(0, MAX);
    this.list.forEach(({ star }, n) => {
      const c = TINT[star.level - 1];
      this.ringTint.setXYZ(n, c.r, c.g, c.b);
      this.badgeTint.setXYZW(n, c.r, c.g, c.b, BADGES.indexOf(star.badge));
    });
    this.ringTint.needsUpdate = this.badgeTint.needsUpdate = true;
    this.rings.geometry.instanceCount = this.badges.geometry.instanceCount = this.list.length;
  }
  /** Only for the look before the play: the moment the ball moves, `after` 0, every mark is gone. */
  update(where: (i: number) => { x: number; z: number } | null, after: number, dir: 1 | -1, clock: number) {
    const on = after < 0;
    this.rings.visible = this.badges.visible = on;
    if (!on) return;
    this.rings.material.uniforms.uTime.value = this.badges.material.uniforms.uTime.value = clock % 1000;
    this.badges.material.uniforms.uDir.value = dir;
    this.list.forEach(({ i, star }, n) => {
      const p = where(i);
      this.ringAt.setXYZW(n, p?.x ?? 0, p?.z ?? 0, star.level, p ? 1 : 0);
      // Beside his heels, clear of the letter a receiver has behind him.
      this.badgeAt.setXYZW(n, p ? p.x - dir * 0.95 : 0, star.level, p ? p.z + dir * 0.95 : 0, p ? 1 : 0);
    });
    this.ringAt.needsUpdate = this.badgeAt.needsUpdate = true;
  }
  dispose() {
    for (const m of [this.rings, this.badges]) { m.geometry.dispose(); m.material.dispose(); }
    this.art.dispose();
  }
}
