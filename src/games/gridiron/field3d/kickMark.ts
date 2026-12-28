/** Where a kick is aimed, on the grass, and the way the ball will take to get there. */
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import type { BootState } from "../sim/play/boot";
import type { Drop } from "../sim/play/manual";
import type { Pt } from "../sim/plan/types";

const DOTS = 30;
export class KickMark {
  readonly group = new THREE.Group();
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#FFE14A", transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true }));
  private readonly dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: "#FFE14A", transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), DOTS);
  private readonly m = new THREE.Matrix4();
  constructor() { this.ring.renderOrder = this.dots.renderOrder = 6; this.dots.frustumCulled = false; this.group.add(this.ring, this.dots); this.group.visible = false; }
  set(b: BootState | null | undefined, place: (p: Pt) => [number, number]) {
    this.group.visible = !!b && b.phase !== "gone";
    if (!b || !this.group.visible) return;
    const up = b.use === "fg" || b.use === "pat", back = up ? 7 : 0, a = (b.loft * Math.PI) / 180, far = b.far + (up ? 0 : 0), aside = (y: number) => (up ? b.aim * 0.21 * (y + back) : b.aim * 26.67 * ((y + 0.01) / Math.max(1, far))), bend = (u: number) => b.curve * (up ? 3.5 : 7.5) * u * (1 - u) * (up ? 1 : 1.4);
    for (let i = 0; i < DOTS; i++) {
      const u = (i + 0.5) / DOTS, y = u * (far + back) - back, [x, z] = place({ x: aside(Math.max(0, y)) + (up && y < 0 ? 0 : 0) + bend(u), y });
      // Over the bar is as high as it has to be at the posts; downfield it comes back to the grass.
      const d = u * (far + back) * YARD, h = up ? d * Math.tan(a) - d * d * ((Math.tan(a) * (far + back) * YARD - 5.4) / ((far + back) * YARD) ** 2) : 4 * u * (1 - u) * ((far * YARD * Math.tan(a)) / 4) * 0.86, k = 0.075 + 0.1 * u;
      this.dots.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(x, Math.max(0.12, h), z));
    }
    this.dots.instanceMatrix.needsUpdate = true;
    const [x, z] = place({ x: aside(far), y: far });
    this.ring.position.set(x, up ? 5.4 : 0.07, z);
    this.ring.rotation.z = up ? Math.PI / 2 : 0;
    this.ring.scale.setScalar(up ? 0.55 : 1);
  }
  dispose() { this.ring.geometry.dispose(); this.dots.geometry.dispose(); (this.ring.material as THREE.Material).dispose(); (this.dots.material as THREE.Material).dispose(); }
}

/**
 * Where the ball in the air comes down: a wide ring that closes in as it falls, and is a solid circle when it gets there. Between two
 * words from the game it runs on by itself, so that it closes smoothly.
 */
const WIDE = 3.1, SHUT = 0.62;
export class DropMark {
  readonly group = new THREE.Group();
  private readonly ink = (opacity: number) => new THREE.MeshBasicMaterial({ color: "#FFE14A", transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 56).rotateX(-Math.PI / 2), this.ink(0.95));
  private readonly core = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), this.ink(0.2));
  private readonly edge = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.12, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#10130F", transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true }));
  private left = 0;
  private told = "";
  private fade = 0;
  private readonly at = new THREE.Vector3();
  constructor() { [this.edge, this.core, this.ring].forEach((m, i) => { m.renderOrder = 5 + i; this.group.add(m); }); this.group.visible = false; }
  /** 0 when it has just gone up, 1 when it is there. */
  static closed(left: number, whole: number): number { return 1 - Math.min(1, Math.max(0, left / Math.max(0.35, whole))); }
  set(d: Drop | null | undefined, place: (p: Pt) => [number, number], dt: number) {
    if (!d) { this.fade = Math.max(0, this.fade - dt * 6); this.group.visible = this.fade > 0.02; if (!this.group.visible) { this.told = ""; return; } } else {
      const key = `${d.x}|${d.y}|${d.left}`, [x, z] = place({ x: d.x, y: d.y }), first = !this.told;
      if (key !== this.told) { this.told = key; this.left = d.left; } else this.left = Math.max(0, this.left - dt);
      if (first) this.at.set(x, 0.06, z); else this.at.lerp(new THREE.Vector3(x, 0.06, z), 1 - Math.exp(-dt * 14));
      this.fade = Math.min(1, this.fade + dt * 8);
      const u = DropMark.closed(this.left, d.whole), big = d.kick ? 1.25 : 1, r = (WIDE + (SHUT - WIDE) * u) * big;
      this.group.visible = true;
      this.group.position.copy(this.at);
      this.ring.scale.setScalar(r);
      this.core.scale.setScalar(SHUT * big); this.edge.scale.setScalar(SHUT * big);
      (this.core.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.79 * u * u * u;
    }
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.95 * this.fade;
    (this.edge.material as THREE.MeshBasicMaterial).opacity = 0.6 * this.fade;
    if (!d) (this.core.material as THREE.MeshBasicMaterial).opacity = 0.95 * this.fade;
  }
  dispose() { for (const m of [this.ring, this.core, this.edge]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
