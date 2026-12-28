/**
 * The hall of Colossus: the only studio that is alive. Two giants of stone hold the roof, wheels turn behind the screen, braziers burn, chains
 * swing and embers go up from the river of fire in the floor. Everything is a handful of merged or instanced shapes, so it costs little.
 */
import * as THREE from "three";
import { hashSeed } from "../../gmRandom";
import type { Extra } from "./StarStage";

const r = (k: number) => hashSeed("forge", k) / 4294967296;
export function forge(scene: THREE.Scene, colors: readonly [string, string]): Extra {
  const all = new THREE.Group(), geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], g = <T extends THREE.BufferGeometry>(x: T) => { geos.push(x); return x; }, m = <T extends THREE.Material>(x: T) => { mats.push(x); return x; };
  const stone = m(new THREE.MeshStandardMaterial({ color: "#9C8A72", roughness: 0.92, flatShading: true })), dark = m(new THREE.MeshStandardMaterial({ color: "#4A3C2F", roughness: 0.95, flatShading: true })), bronze = m(new THREE.MeshStandardMaterial({ color: "#C98B3E", roughness: 0.38, metalness: 0.85 })), hot = m(new THREE.MeshBasicMaterial({ color: "#FF8A2A", toneMapped: false }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = all) => { const q = new THREE.Mesh(g(geo), mat); q.position.set(x, y, z); to.add(q); return q; };
  // The giants, one either side, each with his club's color on the shield and a head that turns to whoever talks.
  const heads: THREE.Object3D[] = [], arms: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const man = new THREE.Group(); man.position.set(-2.7, 0, s * 6.1); man.rotation.y = s * 0.34; all.add(man);
    add(new THREE.CylinderGeometry(0.42, 0.62, 2.4, 7), dark, 0, 1.2, -0.42, man); add(new THREE.CylinderGeometry(0.42, 0.62, 2.4, 7), dark, 0, 1.2, 0.42, man); add(new THREE.CylinderGeometry(1.15, 0.72, 1.9, 8), stone, 0, 3.3, 0, man); add(new THREE.BoxGeometry(1.2, 0.34, 1.7), bronze, 0, 2.42, 0, man);
    const head = new THREE.Group(); head.position.y = 4.75; man.add(head); heads.push(head); add(new THREE.DodecahedronGeometry(0.62), stone, 0, 0, 0, head); add(new THREE.BoxGeometry(0.12, 0.09, 0.62), hot, 0.55, 0.06, 0, head); add(new THREE.BoxGeometry(1.1, 0.5, 0.1), bronze, -0.05, 0.62, 0, head);
    const arm = new THREE.Group(); arm.position.set(0.2, 4.05, -s * 1.15); man.add(arm); arms.push(arm); add(new THREE.CylinderGeometry(0.28, 0.34, 1.6, 7), stone, 0.35, -0.75, 0, arm);
    const face = m(new THREE.MeshStandardMaterial({ color: colors[s < 0 ? 0 : 1], roughness: 0.42, metalness: 0.35 })); add(new THREE.CylinderGeometry(1.02, 1.02, 0.14, 28).rotateZ(Math.PI / 2), face, 0.75, -1.3, 0, arm); add(new THREE.TorusGeometry(1.04, 0.12, 8, 32).rotateY(Math.PI / 2), bronze, 0.78, -1.3, 0, arm);
    add(new THREE.CylinderGeometry(0.09, 0.09, 6.4, 8), bronze, 0.5, 3.2, s * 1.55, man); add(new THREE.ConeGeometry(0.22, 0.85, 4), bronze, 0.5, 6.7, s * 1.55, man);
  }
  // Wheels with teeth, driving each other.
  const wheels: Array<[THREE.Object3D, number]> = [], tooth = g(new THREE.BoxGeometry(0.3, 0.42, 0.34));
  for (const [R, y, z, turn] of [[1.9, 5.6, -2.6, 0.22], [1.25, 6.5, 0.45, -0.334], [2.3, 5.2, 3.7, 0.182]] as const) {
    const w = new THREE.Group(); w.position.set(-5.2, y, z); all.add(w); wheels.push([w, turn]); add(new THREE.TorusGeometry(R, 0.17, 8, 44).rotateY(Math.PI / 2), bronze, 0, 0, 0, w); for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.16, R * 2, 0.2).rotateX((i * Math.PI) / 3), bronze, 0, 0, 0, w);
    const n = Math.round(R * 11), t = new THREE.InstancedMesh(tooth, bronze, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.position.set(0, Math.cos(a) * (R + 0.26), Math.sin(a) * (R + 0.26)); o.rotation.x = a; o.updateMatrix(); t.setMatrixAt(i, o.matrix); } w.add(t);
  }
  // Fire: in bowls on posts, and in two channels in the floor.
  const flames: THREE.Mesh[] = [], flame = g(new THREE.ConeGeometry(0.26, 1.05, 7).translate(0, 0.5, 0)), gold = m(new THREE.MeshBasicMaterial({ color: "#FFD27A", toneMapped: false }));
  for (const [x, z] of [[-1.7, -3.5], [-1.7, 3.5], [1.1, -4.5], [1.1, 4.5]]) { add(new THREE.CylinderGeometry(0.06, 0.13, 1.5, 7), dark, x, 0.75, z); add(new THREE.CylinderGeometry(0.42, 0.18, 0.34, 10), bronze, x, 1.6, z); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(flame, i ? hot : gold); f.position.set(x + (i - 1) * 0.12, 1.68, z + (i % 2) * 0.12); all.add(f); flames.push(f); } }
  const river = m(new THREE.MeshBasicMaterial({ color: "#FF6A18", toneMapped: false })); for (const z of [-2.55, 2.55]) add(new THREE.BoxGeometry(7, 0.03, 0.22), river, -0.4, 0.02, z);
  // Chains from the roof.
  const link = g(new THREE.TorusGeometry(0.1, 0.03, 6, 12)), chains: THREE.Object3D[] = [];
  for (const z of [-4.9, -1.5, 1.6, 4.8]) { const c = new THREE.Group(); c.position.set(-2.2, 8.2, z); all.add(c); chains.push(c); const n = 18, t = new THREE.InstancedMesh(link, dark, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.y = -i * 0.17; o.rotation.y = (i % 2) * (Math.PI / 2); o.updateMatrix(); t.setMatrixAt(i, o.matrix); } c.add(t); }
  const N = 170, at = new Float32Array(N * 3), dust = g(new THREE.BufferGeometry()); dust.setAttribute("position", new THREE.BufferAttribute(at, 3)); const sparks = new THREE.Points(dust, m(new THREE.PointsMaterial({ color: "#FFB04A", size: 0.055, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }))); sparks.frustumCulled = false; all.add(sparks);
  const glow = new THREE.PointLight("#FF7A26", 26, 14, 1.7); glow.position.set(-0.6, 0.7, 0); all.add(glow);
  scene.add(all);
  return {
    tick: (s) => {
      const beat = Math.max(0, Math.sin(s * Math.PI * 1.85)) ** 6;
      wheels.forEach(([w, t]) => { w.rotation.x = s * t; });
      heads.forEach((h, i) => { h.rotation.y = Math.sin(s * 0.5 + i * 2) * 0.24; }); arms.forEach((a, i) => { a.rotation.z = 0.05 * Math.sin(s * 0.8 + i) - 0.1 * beat; });
      flames.forEach((f, i) => { f.scale.set(1, 0.72 + 0.34 * Math.sin(s * (7 + (i % 5)) + i * 1.9) + 0.22 * beat, 1); f.rotation.z = 0.14 * Math.sin(s * 5 + i); });
      chains.forEach((c, i) => { c.rotation.x = 0.07 * Math.sin(s * 0.9 + i * 1.4); });
      for (let i = 0; i < N; i++) { const u = (r(i) + s * (0.06 + 0.09 * r(i + 400))) % 1; at[i * 3] = -4 + 5.4 * r(i + 800) + Math.sin(s + i) * 0.12; at[i * 3 + 1] = u * 6.6; at[i * 3 + 2] = (r(i + 1200) - 0.5) * 13 + Math.sin(s * 0.7 + i) * 0.2; }
      dust.attributes.position.needsUpdate = true; glow.intensity = 22 + 5 * Math.sin(s * 9) + 14 * beat; river.color.setRGB(1, 0.36 + 0.1 * beat, 0.08);
    },
    dispose: () => { scene.remove(all); geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); all.traverse((x) => { if (x instanceof THREE.InstancedMesh) x.dispose(); }); },
  };
}
