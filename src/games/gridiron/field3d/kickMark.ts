/** Where a kick is aimed, on the grass, and the way the ball will take to get there. */
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import type { BootState } from "../sim/play/boot";
import type { Pt } from "../sim/plan/types";

const DOTS = 30;
export class KickMark {
  readonly group = new THREE.Group();
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#FFE14A", transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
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
