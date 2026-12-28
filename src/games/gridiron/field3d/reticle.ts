/** The mark under the man a replay is about: a target of light on the grass, ticks round the outside, arrows running round the inside, and a tag tied to him that says what is being measured. */
import * as THREE from "three";
import { drawCrest, canvas } from "./paint";
import type { StadiumTeam } from "./look";

export const LIME = "#A4E034";
const plate = (r0: number, r1: number, n = 64, from = 0, long = Math.PI * 2) => new THREE.RingGeometry(r0, r1, n, 1, from, long).rotateX(-Math.PI / 2);
const glow = (opacity: number) => new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5 });
export class Reticle {
  readonly group = new THREE.Group();
  private readonly outer = new THREE.Group();
  private readonly inner = new THREE.Group();
  private readonly mats = [glow(1), glow(0.5), glow(0.85), new THREE.MeshBasicMaterial({ color: "#0A1206", transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })];
  private readonly geos: THREE.BufferGeometry[] = [];
  constructor() {
    const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.renderOrder = 5; x.frustumCulled = false; to.add(x); this.geos.push(g); };
    const [line, soft, arrow, dark] = this.mats;
    put(this.group, plate(0, 1.32), dark, 0.036); put(this.group, plate(1.26, 1.32), line, 0.041); put(this.group, plate(0.66, 0.7), line, 0.041);
    for (let i = 0; i < 48; i++) put(this.outer, plate(1.14, 1.21, 1, (i / 48) * Math.PI * 2, 0.045), soft, 0.042);
    // Ten arrowheads chasing each other.
    const tip = new THREE.Shape([[-0.1, -0.12], [0.02, -0.12], [0.12, 0], [0.02, 0.12], [-0.1, 0.12], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, g = new THREE.ShapeGeometry(tip).rotateZ(Math.PI / 2).translate(0.93, 0, 0).rotateZ(a).rotateX(-Math.PI / 2); put(this.inner, g, i % 5 ? soft : arrow, 0.043); }
    this.group.add(this.outer, this.inner);
  }
  tint(c: THREE.Color) { for (const m of this.mats.slice(0, 3)) m.color.copy(c); }
  /** `since` seconds on him: it locks on, wide first. */
  at(x: number, z: number, t: number, since = 1) { const u = Math.min(1, since / 0.35), k = 1 + (1 - u) ** 3 * 1.6; this.group.position.set(x, 0, z); this.group.scale.set(k, 1, k); this.outer.rotation.y = -t * 0.5; this.inner.rotation.y = t * 1.5; }
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); }
}

const FONT = "'Saira Variable', 'Arial Narrow', Arial, sans-serif";
/** Club, what is measured, and the number: in a dial when it has a limit. */
export class StatTag {
  readonly sprite: THREE.Sprite;
  readonly tether = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  private readonly art: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly map: THREE.CanvasTexture;
  private shown = "";
  constructor() {
    [this.art, this.g] = canvas(1024, 192);
    this.map = new THREE.CanvasTexture(this.art); this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, alphaTest: 0.3, depthFunc: THREE.AlwaysDepth, depthWrite: true, toneMapped: false, sizeAttenuation: false }));
    this.sprite.center.set(0.5, 0); this.sprite.renderOrder = 41; this.tether.renderOrder = 40;
  }
  say(team: StadiumTeam | undefined, name: string, what: string, value: string, unit: string, dial: number | null, color: string) {
    const key = `${team?.abbr}|${name}|${what}|${value}|${color}`;
    if (key === this.shown) return;
    this.shown = key;
    const { g } = this, H = 132, y = 20, lean = 34;
    g.clearRect(0, 0, 1024, 192);
    g.font = `800 38px ${FONT}`; const a = g.measureText(name).width; g.font = `600 32px ${FONT}`; const b = g.measureText(what).width, words = Math.max(a, b) + 46, num = dial === null ? 176 : 150, crest = team ? 124 : 20, all = crest + words + num + 30;
    let x = (1024 - all) / 2;
    const slab = (from: number, to: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.moveTo(from + lean, y); g.lineTo(to + lean, y); g.lineTo(to, y + H); g.lineTo(from, y + H); g.fill(); };
    // An arrow in the color of the measurement, then steel, then the number on black.
    g.fillStyle = color; g.beginPath(); g.moveTo(x + all - 40, y); g.lineTo(x + all - 4, y); g.lineTo(x + all + 26, y + H / 2); g.lineTo(x + all - 4, y + H); g.lineTo(x + all - 74, y + H); g.fill();
    const steel = g.createLinearGradient(0, y, 0, y + H); steel.addColorStop(0, "#F3F5F6"); steel.addColorStop(0.55, "#D3D8DB"); steel.addColorStop(1, "#AEB6BB");
    slab(x + crest - 26, x + crest + words, steel as unknown as string); slab(x + crest + words, x + crest + words + num - 6, "#14181B");
    if (team) { g.fillStyle = team.colors[0]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + crest + 8, y); g.lineTo(x + crest - 26, y + H); g.lineTo(x - 0, y + H); g.fill(); drawCrest(g, team, x + 50, y + H / 2, 100); }
    x += crest; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#0E1214"; g.font = `800 38px ${FONT}`; g.fillText(name, x + 26, y + 44); g.font = `600 32px ${FONT}`; g.fillText(what, x + 14, y + 92);
    const cx = x + words + num / 2 + 10, cy = y + H / 2; g.textAlign = "center"; g.fillStyle = "#fff";
    if (dial !== null) { g.lineWidth = 12; g.strokeStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.arc(cx, cy, 53, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.strokeStyle = color; g.beginPath(); g.arc(cx, cy, 53, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.min(1, Math.max(0.02, dial)))); g.stroke(); g.font = `800 40px ${FONT}`; g.fillText(value, cx, cy); g.font = `600 20px ${FONT}`; g.fillText(unit, cx, cy + 38); }
    else { g.font = `800 66px ${FONT}`; g.fillText(value, cx - 4, cy + 2); if (unit) { g.font = `600 20px ${FONT}`; g.fillText(unit, cx - 6, cy + 46); } }
    this.map.needsUpdate = true;
  }
  at(x: number, z: number, fov: number, share: number) { const h = 2 * Math.tan((fov * Math.PI) / 360) * share * 1.75; this.sprite.position.set(x, 2.5, z); this.sprite.scale.set(h * (1024 / 192), h, 1); this.tether.position.set(x, 2, z); this.tether.scale.set(1, 0.55, 1); }
  set visible(on: boolean) { this.sprite.visible = this.tether.visible = on; }
  dispose() { this.map.dispose(); this.sprite.material.dispose(); this.tether.geometry.dispose(); (this.tether.material as THREE.Material).dispose(); }
}
