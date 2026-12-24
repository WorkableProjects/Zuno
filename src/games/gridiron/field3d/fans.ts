/** What the crowd holds up: painted signs, foam hands and flags. A few hundred things in two draw calls, and they move with the noise. */
import * as THREE from "three";
import { decksAt, outward, rowAt, type BowlPlan, type Post } from "./bowl";
import { readable, rng, type StadiumTeam } from "./look";
import { canvas, fitText } from "./paint";

const COLS = 4, ROWS = 8;
/** Signs people paint at home. {n} is the club, {c} the city, {o} the other side. */
const SIGNS = ["GO {n}", "DE-FENSE", "WE ARE {c}", "HI MOM", "LOUDER", "{n} FOREVER", "BEAT THE {o}", "12TH FAN", "MY 1ST GAME", "RUN IT", "NOT TODAY", "{c} STRONG", "ROW 1 CREW", "PUT ME IN", "TOUCHDOWN?", "I SKIPPED WORK", "SACK LUNCH", "{n} {n} {n}", "CAN'T STOP US", "BIRTHDAY GAME", "MAKE NOISE", "GO FOR IT", "DAD SAID YES", "ALL DAY"];

function sheet(home: StadiumTeam, away: StadiumTeam, seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 1024), r = rng(seed * 71 + 3), W = 1024 / COLS, H = 1024 / ROWS;
  const [a, b] = home.colors, on = readable(a, b);
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
    g.save();
    g.translate(x, y);
    if (i < SIGNS.length) {
      const paper = ["#F4F1E6", "#FFFFFF", a, "#F7E27A", "#F4F1E6", "#CDE4F5"][i % 6], ink = paper === a ? on : i % 5 === 0 ? "#1A1A1A" : i % 5 === 1 ? "#B3201E" : a;
      g.fillStyle = paper;
      g.fillRect(8, 8, W - 16, H - 16);
      g.strokeStyle = ink;
      g.lineWidth = 4;
      if (i % 3 === 0) g.strokeRect(15, 15, W - 30, H - 30);
      g.fillStyle = ink;
      g.translate(W / 2, H / 2);
      g.rotate((r() - 0.5) * 0.06);
      fitText(g, SIGNS[i].replaceAll("{n}", home.name.toUpperCase()).replaceAll("{c}", home.city.toUpperCase()).replaceAll("{o}", away.name.toUpperCase()), 0, 0, W - 48, 60, "tall", 0.04);
    } else if (i < 28) {
      // A foam hand with one finger up, in either club colour.
      const col = i % 2 ? a : b;
      g.translate(W / 2, H);
      g.fillStyle = col; g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-20, -120, 17, 74, 8); g.fill(); g.stroke();
      g.beginPath(); g.roundRect(-24, -70, 50, 62, 12); g.fill(); g.stroke();
      for (let k = 0; k < 3; k++) { g.beginPath(); g.roundRect(-3 + k * 9, -72, 10, 30, 5); g.fill(); g.stroke(); }
      g.beginPath(); g.roundRect(22, -52, 13, 30, 6); g.fill(); g.stroke();
      g.fillStyle = readable(col, i % 2 ? b : a); fitText(g, "#1", 0, -26, 34, 24, "block", 0);
    } else {
      // A flag: stripes, halves, a cross or the plain colour with the short name.
      g.fillStyle = a; g.fillRect(6, 6, W - 12, H - 12); g.fillStyle = b;
      if (i === 28) g.fillRect(6, H / 3, W - 12, H / 3); else if (i === 29) g.fillRect(6, 6, (W - 12) / 2, H - 12); else if (i === 30) { g.fillRect(W * 0.28, 6, 22, H - 12); g.fillRect(6, H / 2 - 11, W - 12, 22); } else { g.fillStyle = on; fitText(g, home.abbr, W / 2, H / 2, W - 60, 74, "block", 0.05); }
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const VERT = /* glsl */ `
attribute vec4 place;  // where the holder stands
attribute vec4 how;    // out along x and z, picture, seed
attribute float kind;  // 0 sign, 1 foam hand, 2 flag
uniform float uTime, uCheer;
varying vec2 vUv;
varying float vShade;
#include <fog_pars_vertex>
void main() {
  vec3 back = vec3(how.x, 0., how.y), along = vec3(-how.y, 0., how.x);
  float s = how.w, wave = sin(uTime * (3. + 3. * s) + s * 40.);
  // Down in their laps when it is quiet, up in the air when it is not.
  float up = smoothstep(s * .75, s * .75 + .3, uCheer + .28);
  vec2 q = position.xy;
  vec3 p = place.xyz;
  if (kind < .5) { p += along * q.x * place.w + vec3(0., q.y * place.w * .5, 0.); p.y += mix(.75, 1.85, up) + wave * .07 * up; p -= back * (.25 + q.y * .08); p += along * wave * .1 * up; }
  else if (kind < 1.5) { p += along * (q.x * .62 + (q.y + .5) * wave * .28 * up) + vec3(0., q.y * .62, 0.); p.y += mix(.8, 1.75, up); p -= back * .2; }
  else {
    float u = q.x + .5, fly = sin(u * 5. - uTime * (6. + s * 3.) + s * 20.) * .22 * u;
    float swing = sin(uTime * (1.6 + s) + s * 30.) * .6;
    p += along * (u * 1.9 * cos(swing) ) + back * (fly - u * 1.9 * sin(swing) * .5) + vec3(0., q.y * 1.15 + 3.1 - u * .25, 0.);
  }
  vUv = (vec2(mod(how.z, ${COLS}.), floor(how.z / ${COLS}.)) + vec2(uv.x, 1. - uv.y)) / vec2(${COLS}., ${ROWS}.);
  vShade = kind > 1.5 ? .82 + .5 * (sin((q.x + .5) * 5. - uTime * (6. + s * 3.) + s * 20.)) * .3 : 1.;
  vec4 mvPosition = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
uniform sampler2D uArt;
uniform vec3 uLight;
varying vec2 vUv;
varying float vShade;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uArt, vec2(vUv.x, 1. - vUv.y));
  if (t.a < .5) discard;
  gl_FragColor = vec4(t.rgb * uLight * vShade * .72, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Fans {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private all = 0;
  constructor(plan: BowlPlan, posts: Post[], home: StadiumTeam, away: StadiumTeam, seed: number) {
    const place: number[] = [], how: number[] = [], kind: number[] = [], r = rng(seed * 53 + 11), n = posts.length;
    for (let k = 0; k < 420; k++) {
      const i = Math.floor(r() * n), p = posts[i], q = posts[(i + 1) % n], what = r();
      if (p.tunnel || q.tunnel || (p.nx > 0.35 && p.nz > 0.35)) continue; // the visitors sit there
      const d = decksAt(plan, p), e = decksAt(plan, q), upper = r() < 0.22 && d.upper && e.upper, a = upper ? d.upper! : d.lower, b = upper ? e.upper! : e.lower;
      const rows = Math.min(a.rows, b.rows), row = Math.floor(a.first + 1 + r() ** 1.7 * Math.max(1, rows - a.first - 4)), u = 0.12 + r() * 0.76;
      const [o, h] = rowAt(a, row + 0.4), x = outward(p, o, h), y = outward(q, o, h);
      const type = what < 0.5 ? 0 : what < 0.87 ? 1 : 2;
      place.push(x[0] + (y[0] - x[0]) * u, h, x[2] + (y[2] - x[2]) * u, 1.1 + r() * 0.75);
      how.push(p.nx, p.nz, type === 0 ? Math.floor(r() * SIGNS.length) : type === 1 ? 24 + Math.floor(r() * 4) : 28 + Math.floor(r() * 4), r());
      kind.push(type);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, 0, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 1, 0, 1, 1, 0.5, 1, 0, 1], 2));
    g.setIndex([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4]);
    g.setAttribute("place", new THREE.InstancedBufferAttribute(Float32Array.from(place), 4));
    g.setAttribute("how", new THREE.InstancedBufferAttribute(Float32Array.from(how), 4));
    g.setAttribute("kind", new THREE.InstancedBufferAttribute(Float32Array.from(kind), 1));
    this.all = g.instanceCount = kind.length;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uArt: { value: sheet(home, away, seed) }, uLight: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uCheer: { value: 0 } } }));
    this.mesh.frustumCulled = false;
    this.mesh.name = "fans";
  }
  light(c: THREE.Color) { (this.mesh.material.uniforms.uLight.value as THREE.Color).copy(c); }
  /** Weak machines draw half of them. */
  share(k: number) { this.mesh.geometry.instanceCount = Math.ceil(this.all * k); }
  update(dt: number, cheer: number) { const u = this.mesh.material.uniforms; u.uTime.value = (u.uTime.value + dt) % 600; u.uCheer.value = cheer; }
  /** The lettering arrives after the stadium does. */
  redraw(home: StadiumTeam, away: StadiumTeam, seed: number) { const u = this.mesh.material.uniforms.uArt; (u.value as THREE.Texture).dispose(); u.value = sheet(home, away, seed); }
  dispose() { (this.mesh.material.uniforms.uArt.value as THREE.Texture).dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
