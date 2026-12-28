/**
 * Two men facing each other before a game, each in what his club will wear, with the club's crest standing behind him in solid metal. A new
 * uniform is put on while he turns round once. The picture has no background: the page behind it is the place.
 */
import * as THREE from "three";
import type { Wear } from "../gmGear";
import type { Team } from "../gmTypes";
import { borrow, lights } from "../broadcast/hook/studio";
import { dressed } from "../broadcast/hook/StarStage";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { writePose, type Pose } from "./ceremonyPlan";
import { loadModels } from "./film";
import { reducedMotion } from "../shell/motion";
import { drawCrest } from "./paint";
import type { PlayerView } from "./playerView";

export interface Side { man: { num: number; heightIn: number; weightLb: number }; wear: Wear; team: Team; away: boolean }
const kitKey = (s: Side) => JSON.stringify([s.team.id, s.team.wear, s.away, s.team.colors, s.team.uniform, s.man.num]);
const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); }, out = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 4;
const SLICES = 12;

export class Duel {
  private readonly loan;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
  private model: THREE.Object3D | null = null;
  private readonly men: Array<{ view: PlayerView | null; next: PlayerView | null; key: string; turned: number; data: Float32Array; k: number; x: number }> = [];
  private readonly crests: Array<{ group: THREE.Group; canvas: HTMLCanvasElement; maps: THREE.CanvasTexture[]; mats: THREE.MeshBasicMaterial[]; geo: THREE.PlaneGeometry; team: Team; drawn: number }> = [];
  private born = -1;
  private want: [Side, Side];
  private gone = false;
  /** Whose uniform is being picked under the list: he walks out to the middle, where he can be seen. */
  aside: 0 | 1 | null = null;
  private readonly step = [0, 0];
  static at(host: HTMLElement, sides: [Side, Side], ready: () => void, none: () => void): Duel | null {
    const loan = borrow(host);
    return loan ? new Duel(host, loan, sides, ready, none) : null;
  }
  private constructor(private readonly host: HTMLElement, loan: NonNullable<ReturnType<typeof borrow>>, sides: [Side, Side], ready: () => void, none: () => void) {
    this.loan = loan; this.want = sides;
    lights(this.scene, loan.room);
    this.scene.background = null;
    const front = new THREE.DirectionalLight("#fff6e6", 1.6); front.position.set(6, 5, 1); this.scene.add(front);
    sides.forEach((s, i) => { this.men.push({ view: null, next: null, key: "", turned: -9, data: new Float32Array(PART_COUNT * 7 + 7), k: 1, x: i ? 1.42 : -1.42 }); this.crest(s.team, i); });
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
  /** The crest, a dozen thin slices deep: the ones behind are its sides, in shadow. */
  private crest(team: Team, i: number) {
    const canvas = document.createElement("canvas"), group = new THREE.Group(), geo = new THREE.PlaneGeometry(2.5, 2.5), maps: THREE.CanvasTexture[] = [], mats: THREE.MeshBasicMaterial[] = [];
    canvas.width = canvas.height = 640;
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; maps.push(map);
    for (let k = 0; k < SLICES; k++) {
      const front = k === SLICES - 1, mat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, forceSinglePass: true, color: new THREE.Color().setScalar(front ? 1 : 0.2 + 0.32 * (k / SLICES)), toneMapped: false }), m = new THREE.Mesh(geo, mat);
      m.position.z = (k - SLICES + 1) * 0.022; mats.push(mat); group.add(m);
    }
    group.position.set(-1.5, 1.5, i ? 2.05 : -2.05);
    this.scene.add(group);
    this.crests[i] = { group, canvas, maps, mats, geo, team, drawn: 0 };
  }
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
    if (!w || !h || !this.model) return;
    if (this.born < 0) this.born = ms;
    const t = (ms - this.born) / 1000, calm = reducedMotion();
    this.men.forEach((m, i) => {
      const s = i ? 1 : -1, u = (performance.now() - m.turned) / 760, turning = u < 1;
      // Halfway round, with his back to us, he is wearing the other one.
      if (m.next && u >= 0.5) { if (m.view) { this.scene.remove(m.view.group); m.view.dispose(); } m.view = m.next; m.next = null; }
      const v = m.view;
      if (!v) return;
      this.step[i] += ((this.aside === i ? 1 : 0) - this.step[i]) * (calm ? 1 : 0.09);
      const walk = calm ? 1 : out((t - 0.25 - i * 0.12) / 0.9), poses: Pose[] = ["stand", "fold", "stand", "flex"], beat = Math.floor((t + i * 5) / 9) % 4, pose: Pose = calm || turning ? "stand" : poses[beat];
      const side = m.x + s * (1 - walk) * 3.2 + (-s * 1.5 * this.step[i]), spin = turning ? ease(u) * Math.PI * 2 : 0;
      writePose(m.data, { x: 0, z: side, yaw: -s * 0.34 + spin * s, pose: walk < 0.97 ? "run" : pose, t: walk < 0.97 ? t : ((t + i * 5) % 9), speed: 5 }, m.k);
      m.data.set([8, 1.7, 0, 0, 0, 0, 1], PART_COUNT * 7);
      v.group.visible = true; v.pose(m.data, m.data, 0, 0);
      if (m.next) m.next.group.visible = false;
    });
    this.crests.forEach((c, i) => {
      // The club's picture may come in after the first look at it.
      if (c.drawn++ % 12 === 0 && c.drawn < 480) { const g = c.canvas.getContext("2d")!; g.clearRect(0, 0, 640, 640); drawCrest(g, c.team, 320, 320, 600); c.maps[0].needsUpdate = true; }
      const u = calm ? 1 : out((t - 0.05 - i * 0.1) / 1.1), s = i ? 1 : -1;
      c.group.scale.setScalar(Math.max(0.001, u)); c.group.rotation.y = Math.PI / 2 - s * 0.3 + (1 - u) * s * 5 + (calm ? 0 : Math.sin(t * 0.5 + i) * 0.07); c.group.position.y = 1.42 + (calm ? 0 : Math.sin(t * 0.8 + i * 2) * 0.03);
    });
    r.setSize(w, h, false); r.setClearColor(0x000000, 0);
    this.cam.aspect = w / h;
    const back = 5.9 * Math.max(1, 1.62 / this.cam.aspect), sway = calm ? 0 : Math.sin(t * 0.22) * 0.1;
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
