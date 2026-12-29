/**
 * Scale group factory. Each scale is built on demand as a THREE.Group and fully
 * disposed when switching away so entering and leaving never leaks GPU memory.
 */
import * as THREE from "three";
import type { ScaleId } from "../types";
import type { StageTextures } from "./textures";
import type { HardwareRegistry } from "./hardwareRegistry";
import { buildHeroRoom, type HeroRoom } from "./heroRoom";

export interface BuiltScale {
  scale: ScaleId;
  group: THREE.Group;
  hero: HeroRoom | null;
  homeDistance: number;
  homeTarget: THREE.Vector3;
  maxPan: number;
  dispose: () => void;
}

export function buildScale(scale: ScaleId, tex: StageTextures, hardware: HardwareRegistry): BuiltScale {
  if (scale === "bench" || scale === "rack") {
    const hero = buildHeroRoom(tex, hardware);
    return {
      scale,
      group: hero.group,
      hero,
      homeDistance: scale === "rack" ? 11.4 : 10.2,
      homeTarget: new THREE.Vector3(0.05, 0.52, 0.15),
      maxPan: 8,
      dispose: () => hero.dispose(),
    };
  }

  // Macro scales (aisle .. sunRing): crisp instanced architectural massing with shared material.
  const group = new THREE.Group();
  group.name = `ca-scale-${scale}`;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const padGeo = new THREE.BoxGeometry(10, 0.25, 8);
  const padMat = new THREE.MeshStandardMaterial({ color: scale === "orbit" || scale === "moon" || scale === "sunRing" ? "#1E2D38" : "#DCE3E6", roughness: 0.85 });
  geos.push(padGeo);
  mats.push(padMat);
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = -0.125;
  pad.receiveShadow = true;
  group.add(pad);

  const count = scale === "aisle" ? 8 : scale === "hall" ? 24 : scale === "building" ? 36 : 48;
  const rackGeo = new THREE.BoxGeometry(0.65, 1.5, 0.9);
  rackGeo.translate(0, 0.75, 0);
  const rackMat = new THREE.MeshStandardMaterial({ color: "#2E3D48", roughness: 0.5, metalness: 0.35 });
  geos.push(rackGeo);
  mats.push(rackMat);

  const inst = new THREE.InstancedMesh(rackGeo, rackMat, count);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cols = Math.ceil(Math.sqrt(count));
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const hScale = scale === "sunRing" ? 0.5 + (i % 4) * 0.4 : 0.8 + ((i * 13) % 5) * 0.12;
    dummy.position.set((c - (cols - 1) / 2) * 1.15, 0, (r - (Math.ceil(count / cols) - 1) / 2) * 1.25);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    color.set(i === 0 ? "#B8743A" : i % 3 === 0 ? "#2F7FD1" : "#3A4B58");
    inst.setColorAt(i, color);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);

  return {
    scale,
    group,
    hero: null,
    homeDistance: scale === "sunRing" ? 16 : 12.5,
    homeTarget: new THREE.Vector3(0, 0.8, 0),
    maxPan: 14,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
