/** The play drawn on the grass before the snap: each man's line in the colour of his job, fading as it is run. */
import * as THREE from "three";
import type { DefPlan, PlayPlan, Pt } from "../sim/plan/types";

const COLORS = { primary: "#2F6BFF", clear: "#F2F4F1", checkdown: "#8FB4FF", screen: "#2F6BFF", run: "#D6303F", motion: "#F2F4F1" } as const;

export class RouteLines {
  readonly group = new THREE.Group();
  private mats: THREE.MeshBasicMaterial[] = [];
  private geos: THREE.BufferGeometry[] = [];

  /** `x`, `z` in metres for a point of the plan. */
  set(plan: PlayPlan | null, place: (p: Pt) => [number, number]) {
    this.clear();
    if (!plan) return;
    plan.players.forEach((p, i) => {
      if (p.motion) this.ribbon([p.at, ...p.motion.path].map(place), COLORS.motion, 0.07, true, false);
      const from = p.motion ? p.motion.path[p.motion.path.length - 1] : p.at;
      if (p.job.do === "route") this.ribbon([from, ...p.job.pts].map(place), plan.reads[0] === i ? COLORS.primary : p.job.role === "checkdown" ? COLORS.checkdown : COLORS.clear, plan.reads[0] === i ? 0.17 : 0.11, false, true);
      else if (p.job.do === "carry") this.ribbon([from, ...p.job.pts].map(place), COLORS.run, 0.17, false, true);
    });
  }

  /** Where each defender is going: rushers forward, men in coverage to their man, zones to their spot. */
  defense(def: DefPlan, place: (p: Pt) => [number, number], where: (i: number) => { x: number; z: number } | null) {
    this.clear();
    for (const p of def.players) {
      const from = place(p.at), j = p.job, man = j.do === "man" || j.do === "spy" ? where(j.on) : null;
      const to = j.do === "rush" ? place({ x: j.lane.x, y: Math.max(-4, j.lane.y) }) : j.do === "zone" ? place(j.at) : man ? ([man.x, man.z] as [number, number]) : null;
      if (!to || Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.8) continue;
      this.ribbon([from, to], j.do === "rush" ? COLORS.run : (j.do === "zone" ? COLORS.checkdown : COLORS.clear), 0.1, j.do !== "rush", true);
    }
  }

  private ribbon(pts: Array<[number, number]>, color: string, half: number, dashed: boolean, arrow: boolean) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "chordal", 0.35);
    const n = Math.max(8, Math.round(curve.getLength() * 3));
    const at = curve.getSpacedPoints(n);
    const pos: number[] = [];
    const idx: number[] = [];
    const side = (i: number) => {
      const a = at[Math.max(0, i - 1)];
      const b = at[Math.min(n, i + 1)];
      const d = new THREE.Vector3().subVectors(b, a).normalize();
      return new THREE.Vector3(-d.z, 0, d.x);
    };
    for (let i = 0; i <= n; i++) {
      const s = side(i).multiplyScalar(half);
      pos.push(at[i].x + s.x, 0, at[i].z + s.z, at[i].x - s.x, 0, at[i].z - s.z);
      if (i < n && !(dashed && i % 4 > 1)) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    if (arrow) {
      const d = new THREE.Vector3().subVectors(at[n], at[n - 1]).normalize();
      const s = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(half * 3.4);
      const tip = at[n].clone().addScaledVector(d, half * 6);
      const k = pos.length / 3;
      pos.push(at[n].x + s.x, 0, at[n].z + s.z, tip.x, 0, tip.z, at[n].x - s.x, 0, at[n].z - s.z);
      idx.push(k, k + 1, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.y = 0.028;
    mesh.renderOrder = 3;
    this.mats.push(m);
    this.geos.push(g);
    this.group.add(mesh);
  }
  fade(k: number) {
    for (const m of this.mats) m.opacity = 0.85 * k;
    this.group.visible = k > 0.01;
  }
  clear() {
    this.group.clear();
    for (const m of this.mats) m.dispose();
    for (const g of this.geos) g.dispose();
    this.mats = [];
    this.geos = [];
    this.group.visible = true;
  }
}
