/** Everything beyond the seats: the sky, the city or hills on the horizon and the ground between. */
import * as THREE from "three";
import { FIELD, rng, type TimeOfDay } from "./look";
import type { Market } from "./bowl";
import { Mesher, tone } from "./mesher";
import { canvas } from "./paint";
import { softOf, type Air, type Weather } from "./weather";

const SKY_V = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.);
  gl_Position = p.xyww;
}`;
const SKY_F = /* glsl */ `
uniform vec3 uTop, uLow, uGlow, uSun, uSunColor;
uniform float uStars, uCloud, uTime, uFlash, uKind; uniform vec2 uDrift; uniform vec3 uMoon;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.);
  vec3 c = mix(uLow, uTop, pow(smoothstep(0., .75, h), .6));
  c = mix(c, uGlow, exp(-h * 9.) * .75);
  float s = max(dot(d, normalize(uSun)), 0.);
  c += uSunColor * (pow(s, 900.) * 6. + pow(s, 24.) * .18);
  if (uStars > 0.) {
    vec2 q = d.xz / (1. + h) * 90.;
    vec2 i = floor(q), l = fract(q) - .5;
    float n = hash(i);
    c += vec3(.75, .82, 1.) * smoothstep(.12, .0, length(l + (hash(i + 7.) - .5) * .5)) * step(.93, n) * (n - .9) * 5. * uStars * smoothstep(.1, .5, h);
  }
  float mo = dot(d, uMoon);
  if (uStars > 0. && mo > .99985) { vec2 q = d.xz * 90.; c = mix(c, vec3(.92, .93, .88) * (.82 + .3 * noise(q)), smoothstep(.99985, .9999, mo) * uStars); }
  c += vec3(.5, .56, .7) * pow(max(mo, 0.), 700.) * .35 * uStars;
  if (d.y > .015) {
    vec2 p = d.xz / (d.y + .16) * 1.5 - uDrift * uTime + uTime * .002;
    // Heaps, long streaks combed out by the wind, or a quilt of small ones: every game has its own.
    if (uKind > 1.5) p *= 2.5; else if (uKind > .5) p = vec2(p.x * .42 + p.y * .2, p.y * 1.9 - p.x * .5);
    float k = smoothstep(.62 - uCloud * .45, .95 - uCloud * .3, fbm(p) + .1);
    vec3 lit = mix(uGlow, uLow, .35) * (1. + .35 * fbm(p * 2.3 + 5.));
    // Thick parts are dark underneath and bright where the sun gets round the edge.
    float deep = fbm(p * 1.7 - 3.);
    lit *= mix(1.08, .62, smoothstep(.35, .8, deep) * uCloud);
    lit += uSunColor * pow(s, 6.) * .3 * (1. - k * .7);
    lit += vec3(.62, .7, 1.) * uFlash * (.35 + deep);
    c = mix(c, lit, k * smoothstep(.015, .16, d.y) * .88);
  }
  // A little noise hides banding in dark skies.
  c += (hash(gl_FragCoord.xy) - .5) / 300.;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Surroundings {
  readonly group = new THREE.Group();
  private sky: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private town: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private land: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private windows: THREE.CanvasTexture;
  /** The same buildings by day: stone, brick and glass with nobody's lamps on. */
  private daylit: THREE.CanvasTexture;
  private ground: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private maps: THREE.CanvasTexture[];

  constructor(seed: number, market: Market) {
    this.group.name = "surroundings";
    this.sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
      vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false,
      uniforms: { uKind: { value: seed % 3 }, uMoon: { value: new THREE.Vector3(Math.cos(seed * 1.7), 0.55 + (seed % 5) * 0.06, Math.sin(seed * 1.7)).normalize() }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uSunColor: { value: new THREE.Color() }, uStars: { value: 0 }, uCloud: { value: 0 }, uTime: { value: (seed * 137) % 4000 }, uFlash: { value: 0 }, uDrift: { value: new THREE.Vector2() } },
    }));
    this.sky.frustumCulled = false;
    // Lies at the very back whatever the order, so it comes last and only fills what nothing else covers.
    this.sky.renderOrder = 3;
    this.group.add(this.sky);

    const r = rng(seed * 311 + 1);
    // One texture holds eight facades: dark glass, some windows lit.
    const [c, g] = canvas(512, 512);
    for (let f = 0; f < 8; f++) {
      const x0 = (f % 4) * 128;
      const y0 = Math.floor(f / 4) * 256;
      const base = 20 + r() * 24;
      g.fillStyle = `rgb(${base},${base + 3},${base + 8})`;
      g.fillRect(x0, y0, 128, 256);
      const w = 6 + Math.floor(r() * 3) * 2;
      const h = 7 + Math.floor(r() * 3);
      const share = 0.2 + r() * 0.35;
      for (let y = 4; y < 250; y += h) for (let x = 3; x < 124; x += w) {
        const on = r() < share;
        g.fillStyle = on ? ["#FFD9A0", "#FFE9C4", "#DCE9F5", "#F5C983"][Math.floor(r() * 4)] : `rgb(${base + 12},${base + 17},${base + 26})`;
        g.globalAlpha = on ? 0.35 + r() * 0.6 : 0.7;
        g.fillRect(x0 + x, y0 + y, w - 2, h - 3);
      }
      g.globalAlpha = 1;
    }
    this.windows = new THREE.CanvasTexture(c);
    this.windows.colorSpace = THREE.SRGBColorSpace;
    this.windows.anisotropy = 4;
    const [dc, dg] = canvas(512, 512);
    for (let f = 0; f < 8; f++) {
      const x0 = (f % 4) * 128, y0 = Math.floor(f / 4) * 256, glass = f % 3 === 1;
      dg.fillStyle = ["#A8A296", "#5E7C94", "#9A7B66", "#B9B4A8", "#54708A", "#8C8478", "#C3BBAA", "#6B8296"][f];
      dg.fillRect(x0, y0, 128, 256);
      const w = glass ? 9 : 11 + (f % 3) * 3, h = glass ? 9 : 12 + (f % 2) * 3;
      for (let y = 5; y < 250; y += h) for (let x = 4; x < 122; x += w) {
        const c = 0.7 + r() * 0.5;
        dg.fillStyle = glass ? `rgb(${120 * c},${158 * c},${186 * c})` : `rgb(${52 * c},${64 * c},${76 * c})`;
        dg.fillRect(x0 + x, y0 + y, glass ? w - 1.5 : w - 5, glass ? h - 1.5 : h - 5);
      }
    }
    this.daylit = new THREE.CanvasTexture(dc);
    this.daylit.colorSpace = THREE.SRGBColorSpace;
    this.daylit.anisotropy = 4;
    const m = new Mesher();
    const many = { Small: 26, Medium: 85, Large: 150 }[market];
    const centre = r() * Math.PI * 2;
    for (let i = 0; i < many; i++) {
      // Downtown is thick in one direction, low buildings are everywhere.
      const down = i < many * 0.6 && market !== "Small";
      const a = down ? centre + (r() + r() - 1) * 0.75 : r() * Math.PI * 2;
      const far = down ? 420 + r() * 260 : 330 + r() * 260;
      const tall = down ? 45 + r() ** 2 * (market === "Large" ? 190 : 95) : 9 + r() * 20;
      const w = 18 + r() * 26;
      const deep = 18 + r() * 26;
      const at = [FIELD.midX + Math.cos(a) * far, FIELD.midZ + Math.sin(a) * far];
      const f = Math.floor(r() * 8);
      const u0 = (f % 4) / 4;
      const v0 = 1 - (Math.floor(f / 4) + 1) / 2;
      const uv = (wide: number) => [u0, v0, u0 + 0.25 * Math.min(1, wide / 40), v0, u0 + 0.25 * Math.min(1, wide / 40), v0 + 0.5 * Math.min(1, tall / 130), u0, v0 + 0.5 * Math.min(1, tall / 130)];
      const k = 0.75 + r() * 0.5;
      const c1 = Math.cos(-a);
      const s1 = Math.sin(-a);
      const p = (x: number, y: number, z: number): [number, number, number] => [at[0] + x * c1 + z * s1, y, at[1] - x * s1 + z * c1];
      const col: [number, number, number] = [k, k, k];
      const [x, z] = [w / 2, deep / 2];
      m.quad(p(-x, 0, z), p(x, 0, z), p(x, tall, z), p(-x, tall, z), col, uv(w));
      m.quad(p(x, 0, -z), p(-x, 0, -z), p(-x, tall, -z), p(x, tall, -z), col, uv(w));
      m.quad(p(x, 0, z), p(x, 0, -z), p(x, tall, -z), p(x, tall, z), col, uv(deep));
      m.quad(p(-x, 0, -z), p(-x, 0, z), p(-x, tall, z), p(-x, tall, -z), col, uv(deep));
      m.quad(p(-x, tall, z), p(x, tall, z), p(x, tall, -z), p(-x, tall, -z), [0.3, 0.3, 0.3], [0, 0, 0, 0, 0, 0, 0, 0]);
    }
    this.town = new THREE.Mesh(m.geometry(), new THREE.MeshBasicMaterial({ map: this.windows, vertexColors: true }));
    this.town.name = "town";
    this.group.add(this.town);

    // Ground out to the horizon, with trees and hills where there is no city.
    const [lc, lg] = canvas(1024, 1024);
    const [ec, eg] = canvas(1024, 1024);
    const green = market === "Small" ? 0.7 : market === "Medium" ? 0.4 : 0.22;
    lg.fillStyle = "#55594F";
    lg.fillRect(0, 0, 1024, 1024);
    eg.fillStyle = "#000";
    eg.fillRect(0, 0, 1024, 1024);
    // City blocks: roofs, car parks and gardens, with street lamps at the corners. One picture covers 800 metres.
    for (let x = 0; x < 1024; x += 128) for (let y = 0; y < 1024; y += 64) {
      const park = r() < green;
      lg.fillStyle = park ? ["#4B6236", "#55693B", "#43592F"][Math.floor(r() * 3)] : ["#777A73", "#6A6D68", "#838075"][Math.floor(r() * 3)];
      lg.fillRect(x + 7, y + 7, 114, 50);
      if (park) for (let k = 0; k < 26; k++) {
        lg.fillStyle = r() < 0.5 ? "#33482A" : "#3C5330";
        lg.beginPath();
        lg.arc(x + 12 + r() * 104, y + 11 + r() * 42, 2.5 + r() * 3.5, 0, 7);
        lg.fill();
      } else if (r() < 0.45) for (let a = 0; a < 26; a++) for (let b = 0; b < 5; b++) {
        if (r() < 0.25) continue;
        lg.fillStyle = ["#B9BDBE", "#3D4144", "#7A2F2B", "#33475E", "#D9DBD8"][Math.floor(r() * 5)];
        lg.fillRect(x + 12 + a * 4.1, y + 11 + b * 9, 2.4, 5);
      } else for (let k = 0; k < 7; k++) {
        lg.fillStyle = ["#8F8B80", "#5F5A55", "#A29E92", "#74584C"][Math.floor(r() * 4)];
        lg.fillRect(x + 11 + k * 15, y + 12 + r() * 6, 12, 26 + r() * 12);
      }
      for (const [u, v] of [[3, 3], [35, 3], [67, 3], [99, 3], [3, 35]]) {
        const f = eg.createRadialGradient(x + u, y + v, 0, x + u, y + v, 11);
        f.addColorStop(0, "rgba(255,196,120,0.85)");
        f.addColorStop(0.18, "rgba(255,176,96,0.3)");
        f.addColorStop(1, "rgba(255,160,80,0)");
        eg.fillStyle = f;
        eg.fillRect(x + u - 11, y + v - 11, 22, 22);
      }
    }
    const tiled = (c1: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c1);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    this.maps = [tiled(lc), tiled(ec)];
    const flat = new THREE.RingGeometry(1, 1600, 64, 4).rotateX(-Math.PI / 2);
    const fp = flat.getAttribute("position");
    const fu = flat.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) fu.setXY(i, fp.getX(i) / 800, fp.getZ(i) / 800);
    flat.rotateY(seed * 0.7).translate(FIELD.midX, -0.4, FIELD.midZ);
    this.ground = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ map: this.maps[0], emissiveMap: this.maps[1], emissive: "#FFFFFF" }));
    this.ground.name = "ground";
    this.group.add(this.ground);
    const g2 = new Mesher();
    for (let row = 0; row < 2; row++) {
      const n = 90;
      const far = 1000 + row * 260;
      const high = (market === "Small" ? 95 : 42) * (1 + row * 0.7);
      const h = Array.from({ length: n }, (_, i) => high * (0.45 + 0.3 * Math.sin(i * 0.41 + seed) + 0.2 * Math.sin(i * 0.97 + seed * 2) + 0.12 * r()));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const p = (k: number, y: number): [number, number, number] => [FIELD.midX + Math.cos((k / n) * Math.PI * 2) * far, y, FIELD.midZ + Math.sin((k / n) * Math.PI * 2) * far];
        g2.quad(p(i, -1), p(j, -1), p(j, h[j]), p(i, h[i]), tone(row ? "#5A6B74" : "#44564A"));
      }
    }
    this.land = new THREE.Mesh(g2.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.land.name = "land";
    this.group.add(this.land);
  }

  set(time: TimeOfDay, w: Weather, air: Air, sun: THREE.Vector3, dome: boolean, m: readonly number[] = { day: [1, 0, 0], dusk: [0, 1, 0], night: [0, 0, 1] }[time]) {
    const num = (a: number, b: number, c: number) => a * m[0] + b * m[1] + c * m[2];
    const u = this.sky.material.uniforms as Record<string, THREE.IUniform>;
    (u.uTop.value as THREE.Color).set(air.top);
    (u.uLow.value as THREE.Color).set(air.low);
    (u.uGlow.value as THREE.Color).set(air.glow);
    (u.uSun.value as THREE.Vector3).copy(sun);
    const soft = softOf(w), clear = soft < 0.6;
    (u.uSunColor.value as THREE.Color).set("#FFF2D8").lerp(new THREE.Color("#FF9A50"), Math.min(1, m[1] * 1.3)).multiplyScalar(dome || sun.y < -0.04 ? 0 : 1 - soft / 0.85);
    u.uStars.value = clear ? Math.max(0, m[2] - 0.45) * 1.8 * (1 - soft) : 0;
    u.uCloud.value = w.cloud ?? (clear ? 0.25 : 1);
    u.uKind.value = Math.floor(Math.abs(w.wind[0] * 977 + w.wind[2] * 571)) % 3;
    u.uDrift.value.set(w.wind[0], w.wind[2]).multiplyScalar(0.0016);
    this.town!.material.color.setScalar(num(1.05, 1.15, 1));
    this.town!.material.map = m[0] > 0.45 ? this.daylit : this.windows;
    this.ground.material.emissiveIntensity = num(0, 0.7, 1.2);
    this.ground.material.color.setScalar(num(1, 0.6, 0.16));
    this.land.material.color.setScalar(num(1, 0.6, 0.2));
    this.town!.visible = this.land.visible = this.ground.visible = !dome;
  }
  flash(k: number) {
    this.sky.material.uniforms.uFlash.value = k;
  }
  update(dt: number) {
    this.sky.material.uniforms.uTime.value += dt;
  }
  dispose() {
    this.windows.dispose();
    this.daylit.dispose();
    for (const m of this.maps) m.dispose();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
}
