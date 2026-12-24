/** The medical cart and the ambulance. Few enough corners to stand on the field all day; they only come out when somebody is badly hurt. */
import * as THREE from "three";
import type { Ride } from "./scenePlan";

export interface Vehicle { group: THREE.Group; wheels: THREE.Mesh[]; radius: number; lamps: THREE.MeshStandardMaterial[]; /** Where he sits or lies, forward and up. */ seat: [number, number] }

export function buildVehicle(kind: Exclude<Ride, "walk">): Vehicle {
  const group = new THREE.Group();
  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  const mat = (color: string, rough = 0.5, metal = 0) => (mats[`${color}${rough}`] ??= new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  /** Forward is +x. */
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
    return b;
  };
  const wheels: THREE.Mesh[] = [];
  const lamps: THREE.MeshStandardMaterial[] = [];
  const wheel = (x: number, z: number, r: number, w: number) => {
    const g = new THREE.CylinderGeometry(r, r, w, 18).rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat("#101214", 0.9));
    m.position.set(x, r, z);
    m.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 6).rotateX(Math.PI / 2), mat("#B9BEC4", 0.35, 0.7));
    m.add(hub);
    group.add(m);
    wheels.push(m);
  };
  const lamp = (color: string, x: number, y: number, z: number, w = 0.24, d = 0.5) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
    lamps.push(m);
    box(w, 0.12, d, m, x, y, z);
  };
  const white = mat("#EDEFEF", 0.4);
  const dark = mat("#171A1D", 0.6);
  const red = mat("#C9202E", 0.45);
  const glass = mat("#1B2A35", 0.12, 0.3);
  if (kind === "cart") {
    for (const x of [-0.95, 0.95]) for (const z of [-0.5, 0.5]) wheel(x, z, 0.24, 0.18);
    box(2.5, 0.16, 1.1, dark, 0, 0.36);
    box(0.62, 0.42, 1.08, white, 1.02, 0.62);
    box(0.1, 0.1, 1.1, red, 1.33, 0.56);
    box(0.5, 0.16, 1.0, dark, 0.3, 0.66);
    box(0.12, 0.5, 1.0, dark, 0.03, 0.95);
    // The bed behind the seats.
    box(1.25, 0.14, 0.98, white, -0.68, 0.62);
    for (const z of [-0.52, 0.52]) { box(1.25, 0.16, 0.05, red, -0.68, 0.75, z); for (const x of [0.62, -0.02]) box(0.05, 1.15, 0.05, mat("#C5CACF", 0.3, 0.8), x, 1.28, z); }
    box(0.86, 0.06, 1.14, white, 0.3, 1.86);
    box(0.02, 0.62, 1.0, glass, 0.68, 1.4);
    box(0.3, 0.02, 0.09, red, 0.3, 1.9);
    box(0.09, 0.02, 0.3, red, 0.3, 1.9);
    lamp("#FFB020", 0.3, 1.97, 0, 0.16, 0.16);
    return { group, wheels, radius: 0.24, lamps, seat: [-0.72, 0.7] };
  }
  for (const x of [-1.55, 1.75]) for (const z of [-0.88, 0.88]) wheel(x, z, 0.39, 0.26);
  box(3.5, 2.05, 2.1, white, -0.95, 1.6);
  box(1.35, 1.35, 1.95, white, 1.46, 1.22);
  box(0.95, 0.72, 1.92, white, 2.45, 0.88);
  const shield = box(0.04, 0.72, 1.76, glass, 2.1, 1.55);
  shield.rotation.z = 0.28;
  for (const z of [-0.985, 0.985]) box(0.72, 0.52, 0.02, glass, 1.5, 1.56, z);
  for (const z of [-1.06, 1.06]) {
    box(3.5, 0.24, 0.02, red, -0.95, 1.22, z);
    box(0.62, 0.17, 0.03, red, -0.95, 1.95, z);
    box(0.17, 0.62, 0.03, red, -0.95, 1.95, z);
  }
  box(0.02, 1.6, 0.9, mat("#D9DDDE", 0.45), -2.71, 1.5, -0.46);
  box(0.02, 1.6, 0.9, mat("#D9DDDE", 0.45), -2.71, 1.5, 0.46);
  box(0.12, 0.22, 2.0, dark, 2.92, 0.55);
  for (const z of [-0.7, 0.7]) lamp("#FFF3D0", 2.93, 0.85, z, 0.04, 0.3);
  lamp("#FF2436", 1.35, 1.98, -0.55, 0.24, 0.8);
  lamp("#2A62FF", 1.35, 1.98, 0.55, 0.24, 0.8);
  lamp("#FF2436", -2.55, 2.7, -0.8, 0.2, 0.3);
  lamp("#2A62FF", -2.55, 2.7, 0.8, 0.2, 0.3);
  return { group, wheels, radius: 0.39, lamps, seat: [-2.2, 0.9] };
}
export function flashLamps(v: Vehicle, t: number) {
  v.lamps.forEach((m, i) => {
    const head = m.color.r > 0.95 && m.color.g > 0.85;
    m.emissiveIntensity = head ? 3 : Math.sin(t * 13 + (i % 2) * Math.PI) > 0 ? 9 : 0.2;
  });
}
export function dropVehicle(v: Vehicle) {
  v.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
}
