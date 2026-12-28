/**
 * Two men facing each other before a game, each in what his club will wear, with the clubs' crests between them in solid metal. A new
 * uniform is put on while he turns round once. The picture has no background: the page behind it is the place.
 */
import { fit } from "./fit";
import * as THREE from "three";
import type { Wear } from "../gmGear";
import type { Team } from "../gmTypes";
import { borrow, lights } from "../broadcast/hook/studio";
import { dressed } from "../broadcast/hook/StarStage";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { writePose, type Pose } from "./ceremonyPlan";
import { loadModels } from "./film";
import { reducedMotion } from "../shell/motion";
import { logosReady } from "../gmLogoImage";
import { drawCrest } from "./paint";
import type { PlayerView } from "./playerView";

export interface Side { man: { num: number; heightIn: number; weightLb: number }; wear: Wear; team: Team; away: boolean }
const kitKey = (s: Side) => JSON.stringify([s.team.id, s.team.wear, s.away, s.team.colors, s.team.uniform, s.man.num]);
const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); }, out = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 4;
/** How large the crest is, and how thick. */
const SIZE = 1.86;
const BLOCK_V = `varying vec2 vUv; varying vec3 vRay;
void main() { vUv = uv; vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vRay = position - eye; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BLOCK_F = `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vRay;
void main() {
  vec4 face = texture2D(uMap, vUv);
  vec3 color = face.rgb; float alpha = face.a;
  if (face.a < .98 && vRay.z < 0.) {
    vec2 step1 = vRay.xy / -vRay.z * ${(0.17 / 10 / 1.86).toFixed(6)};
    for (int k = 1; k <= 10; k++) {
      vec4 side = texture2D(uMap, vUv + step1 * float(k));
      if (side.a > .5) { float deep = float(k) / 10.; vec3 metal = side.rgb * (.5 - .34 * deep); color = mix(metal, face.rgb, face.a); alpha = 1.; break; }
    }
  }
  if (alpha < .01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

export class Duel {
  private readonly loan;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
  private model: THREE.Object3D | null = null;
  private readonly men: Array<{ view: PlayerView | null; next: PlayerView | null; key: string; turned: number; data: Float32Array; k: number; x: number }> = [];
  private readonly crests: Array<{ group: THREE.Group; canvas: HTMLCanvasElement; maps: THREE.CanvasTexture[]; mats: THREE.Material[]; geo: THREE.PlaneGeometry; team: Team }> = [];
  private born = -1;
  private want: [Side, Side];
  private gone = false;
  private last = 0;
  static at(host: HTMLElement, sides: [Side, Side], ready: () => void, none: () => void): Duel | null {
    const loan = borrow(host);
    return loan ? new Duel(host, loan, sides, ready, none) : null;
  }
  private constructor(private readonly host: HTMLElement, loan: NonNullable<ReturnType<typeof borrow>>, sides: [Side, Side], ready: () => void, none: () => void) {
    this.loan = loan; this.want = sides;
    // The lamp that is off here and the haze a kilometre away are still worked out for every point of them: neither is hung up.
    this.scene.remove(lights(this.scene, loan.room).spill);
    this.scene.fog = null;
    this.scene.background = null;
    const front = new THREE.DirectionalLight("#fff6e6", 1.6); front.position.set(6, 5, 1); this.scene.add(front);
    sides.forEach((s, i) => { this.men.push({ view: null, next: null, key: "", turned: -9, data: new Float32Array(PART_COUNT * 7 + 7), k: 1, x: i ? 1.98 : -1.98 }); this.crest(s.team, i); });
    loadModels().then(async ([model]) => {
      if (this.gone) return;
      this.model = model;
      this.dress(this.want, true);
      try { this.cam.position.set(7, 1.2, 0); this.cam.lookAt(0, 1, 0); await loan.r.compileAsync(this.scene, this.cam); } catch { /* the first picture is the slow one, then */ }
      if (!this.gone) ready();
    }, () => !this.gone && none());
    let bad = 0;
    loan.r.setAnimationLoop((ms) => { try { this.draw(ms); bad = 0; } catch { if (++bad > 30) { loan.r.setAnimationLoop(null); none(); } } });
  }
  /** The crest as a block of metal: one surface, and a ray that looks for its side behind every hole in the picture. */
  private crest(team: Team, i: number) {
    const canvas = document.createElement("canvas"), group = new THREE.Group(), geo = new THREE.PlaneGeometry(SIZE, SIZE);
    canvas.width = canvas.height = 640;
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map } }, vertexShader: BLOCK_V, fragmentShader: BLOCK_F, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
    group.add(new THREE.Mesh(geo, mat));
    group.position.set(-0.6, 1.7, i ? 0.98 : -0.98);
    this.scene.add(group);
    this.crests[i] = { group, canvas, maps: [map], mats: [mat], geo, team };
    const paint = () => { const g = canvas.getContext("2d")!; g.clearRect(0, 0, 640, 640); drawCrest(g, team, 320, 320, 520); map.needsUpdate = true; };
    paint();
    // A picture that was still on its way is put on when it is there.
    void logosReady().then(() => !this.gone && paint());
  }
  /** Something is lying over all of it. */
  covered = false;
  /** Puts on whatever has changed. The first time it is simply there. */
  dress(sides: [Side, Side], first = false) {
    this.want = sides;
    if (!this.model) return;
    sides.forEach((s, i) => {
      const m = this.men[i], key = kitKey(s);
      if (m.key === key) return;
      m.key = key; m.k = scaleOf({ heightIn: s.man.heightIn, weightLb: s.man.weightLb, speed: 0, strength: 0, agility: 0 });
      const v = dressed(this.model!, { ...s, glow: s.team.colors });
      this.scene.add(v.group);
      if (first || !m.view || reducedMotion()) { m.view?.dispose(); if (m.view) this.scene.remove(m.view.group); m.view = v; } else { if (m.next) { this.scene.remove(m.next.group); m.next.dispose(); } m.next = v; m.turned = performance.now(); }
    });
  }
  private draw(ms: number) {
    const w = this.host.clientWidth, h = this.host.clientHeight, { r } = this.loan;
    if (!w || !h || !this.model || this.covered || document.hidden) return;
    if (this.born < 0) this.born = ms;
    const t = (ms - this.born) / 1000, calm = reducedMotion(), now = performance.now();
    // Coming in and turning round are drawn sixty times a second, two men who only breathe thirty times, also on a screen that could show 120.
    const lively = t < 2.4 || this.men.some((m) => m.next || now - m.turned < 800);
    if (ms - this.last < (lively ? 14 : 30)) return;
    this.last = ms;
    this.men.forEach((m, i) => {
      const s = i ? 1 : -1, u = (now - m.turned) / 760, turning = u < 1;
      // Halfway round, with his back to us, he is wearing the other one.
      if (m.next && u >= 0.5) { if (m.view) { this.scene.remove(m.view.group); m.view.dispose(); } m.view = m.next; m.next = null; }
      const v = m.view;
      if (!v) return;
      const walk = calm ? 1 : out((t - 0.25 - i * 0.12) / 0.9), poses: Pose[] = ["stand", "fold", "stand", "flex"], beat = Math.floor((t + i * 5) / 9) % 4, pose: Pose = calm || turning ? "stand" : poses[beat];
      const side = m.x + s * (1 - walk) * 2.6, spin = turning ? ease(u) * Math.PI * 2 : 0;
      writePose(m.data, { x: 0, z: side, yaw: -s * 0.42 + spin * s, pose: walk < 0.97 ? "run" : pose, t: walk < 0.97 ? t : ((t + i * 5) % 9), speed: 5 }, m.k);
      m.data.set([8, 1.7, 0, 0, 0, 0, 1], PART_COUNT * 7);
      v.group.visible = true; v.pose(m.data, m.data, 0, 0);
      if (m.next) m.next.group.visible = false;
    });
    this.crests.forEach((c, i) => {
      const u = calm ? 1 : out((t - 0.05 - i * 0.1) / 1.1), s = i ? 1 : -1;
      c.group.scale.setScalar(Math.max(0.001, u)); c.group.rotation.y = Math.PI / 2 - s * 0.16 + (1 - u) * s * 5 + (calm ? 0 : Math.sin(t * 0.5 + i) * 0.07); c.group.position.y = 1.62 + (calm ? 0 : Math.sin(t * 0.8 + i * 2) * 0.03);
    });
    fit(r, w, h); r.setClearColor(0x000000, 0);
    this.cam.aspect = w / h;
    const back = 6.1 * Math.max(1, 1.62 / this.cam.aspect), sway = calm ? 0 : Math.sin(t * 0.22) * 0.1;
    this.cam.position.set(back - (calm ? 0 : 0.5 * (1 - Math.exp(-t * 0.5))), 1.12, sway); this.cam.lookAt(0, 0.98, 0); this.cam.updateProjectionMatrix();
    r.render(this.scene, this.cam);
  }
  dispose() {
    this.gone = true;
    this.loan.back();
    for (const m of this.men) { m.view?.dispose(); m.next?.dispose(); }
    for (const c of this.crests) { c.geo.dispose(); c.maps.forEach((x) => x.dispose()); c.mats.forEach((x) => x.dispose()); }
  }
}
