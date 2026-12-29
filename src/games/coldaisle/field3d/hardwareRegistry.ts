/**
 * Instanced hardware kinds registry ready for all 40 bulk hardware kinds (4 per era).
 * Places racks neatly on the room's expansion plots using roomLayout.ts spots,
 * exposes matching AABBs for walk collision, and allocates nothing per frame.
 */
import * as THREE from "three";
import type { AABB } from "./collision";
import { hardwareSpotFor } from "./roomLayout";
import type { HardwareId } from "../types";

export interface HardwarePlacement {
  id: HardwareId;
  count: number;
  heat: number;
}

const MAX_INSTANCES_PER_KIND = 64;
const DEFAULT_KINDS = 40;

interface KindSpec {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly color: number;
  readonly accent: number;
}

/** Deterministic silhouette table for 40 hardware kinds (era 1..10, 4 ranks per era). */
export function specForHardwareKind(rankIndex: number): KindSpec {
  const era = Math.floor(rankIndex / 4);
  const sub = rankIndex % 4;
  const palette = [0x3d4f5c, 0x32424e, 0x2c3c48, 0x455663, 0x384a57, 0x283640, 0x526470, 0x1d2b35, 0x5f7382, 0x6b5a49];
  const accents = [0xb8743a, 0x2f7fd1, 0x4891d8, 0x62a4e2, 0xd49456, 0x2f7fd1, 0xe4572e, 0x7cb9f0, 0xb8743a, 0xf5f2ea];
  return {
    width: 0.56 + sub * 0.04,
    height: 1.15 + Math.min(era, 4) * 0.22 + sub * 0.14,
    depth: 0.62 + (sub % 2) * 0.12,
    color: palette[era % palette.length],
    accent: accents[era % accents.length],
  };
}

export class HardwareRegistry {
  readonly group = new THREE.Group();
  readonly totalKinds = DEFAULT_KINDS;
  private readonly meshes = new Map<HardwareId, THREE.InstancedMesh>();
  private readonly vents = new Map<HardwareId, THREE.InstancedMesh>();
  private readonly geometries = new Map<HardwareId, THREE.BufferGeometry>();
  private readonly ventGeometries = new Map<HardwareId, THREE.BufferGeometry>();
  private readonly materials = new Map<HardwareId, THREE.MeshStandardMaterial>();
  private readonly ventMat: THREE.MeshStandardMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly hotColor = new THREE.Color("#E4572E");
  private readonly boxes: AABB[] = [];
  private lastSignature = "";
  /** Machines just bought, on their way down to the floor. */
  private readonly landing: { id: HardwareId; i: number; x: number; z: number; yaw: number; t: number }[] = [];
  private readonly counts = new Map<HardwareId, number>();
  private filled = false;

  constructor(rackFaceMap?: THREE.Texture) {
    this.group.name = "ca-hardware-instances";
    this.ventMat = new THREE.MeshStandardMaterial({
      color: rackFaceMap ? 0xffffff : 0x1a2730,
      map: rackFaceMap ?? null,
      roughness: 0.52,
      metalness: 0.35,
    });
  }

  /** Updates instanced placements without allocating geometries on repeated calls. Returns true if layout changed. */
  sync(items: readonly HardwarePlacement[]): boolean {
    const active = new Set<HardwareId>();
    const nextBoxes: AABB[] = [];
    let slotCursor = 0;
    let sig = "";

    items.forEach((item, idx) => {
      if (item.count <= 0) return;
      sig += `${item.id}:${item.count}|`;
      active.add(item.id);
      let mesh = this.meshes.get(item.id);
      let vent = this.vents.get(item.id);
      if (!mesh || !vent) {
        const spec = specForHardwareKind(idx % DEFAULT_KINDS);
        const geo = new THREE.BoxGeometry(spec.width, spec.height, spec.depth);
        geo.translate(0, spec.height / 2, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.48,
          metalness: 0.32,
        });
        mesh = new THREE.InstancedMesh(geo, mat, MAX_INSTANCES_PER_KIND);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.pickTarget = { kind: "hardware", hardwareId: item.id };
        this.geometries.set(item.id, geo);
        this.materials.set(item.id, mat);
        this.meshes.set(item.id, mesh);
        this.group.add(mesh);

        const vGeo = new THREE.PlaneGeometry(spec.width * 0.90, spec.height * 0.92);
        vGeo.translate(0, spec.height * 0.5, spec.depth / 2 + 0.004);
        vent = new THREE.InstancedMesh(vGeo, this.ventMat, MAX_INSTANCES_PER_KIND);
        this.ventGeometries.set(item.id, vGeo);
        this.vents.set(item.id, vent);
        this.group.add(vent);
      }

      const shown = Math.min(item.count, MAX_INSTANCES_PER_KIND);
      const spec = specForHardwareKind(idx % DEFAULT_KINDS);
      mesh.count = shown;
      const had = this.counts.get(item.id) ?? 0;
      this.counts.set(item.id, shown);
      vent.count = shown;
      for (let i = 0; i < shown; i++) {
        const spot = hardwareSpotFor(slotCursor);
        this.dummy.position.set(spot.x, 0, spot.z);
        this.dummy.rotation.set(0, spot.yaw, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
        vent.setMatrixAt(i, this.dummy.matrix);
        this.color.setHex(spec.color);
        if (item.heat > 0.65) {
          this.color.lerp(this.hotColor, Math.min(0.45, (item.heat - 0.65) * 1.1));
        }
        mesh.setColorAt(i, this.color);
        if (this.filled && i >= had && i >= shown - 8) this.landing.push({ id: item.id, i, x: spot.x, z: spot.z, yaw: spot.yaw, t: -0.05 * (shown - 1 - i) });

        const rot90 = Math.abs(Math.sin(spot.yaw)) > 0.5;
        const hx = (rot90 ? spec.depth : spec.width) / 2;
        const hz = (rot90 ? spec.width : spec.depth) / 2;
        nextBoxes.push({
          id: `hw-${item.id}-${i}`,
          minX: spot.x - hx,
          maxX: spot.x + hx,
          minY: 0,
          maxY: spec.height,
          minZ: spot.z - hz,
          maxZ: spot.z + hz,
        });
        slotCursor++;
      }
      mesh.instanceMatrix.needsUpdate = true;
      vent.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });

    for (const [id, mesh] of this.meshes) {
      if (!active.has(id)) {
        mesh.count = 0;
        const v = this.vents.get(id);
        if (v) v.count = 0;
      }
    }

    this.filled = true;
    const changed = sig !== this.lastSignature;
    this.lastSignature = sig;
    this.boxes.length = 0;
    for (let i = 0; i < nextBoxes.length; i++) this.boxes.push(nextBoxes[i]);
    return changed;
  }

  /** Runs after sync and before the picture; true while something moves. */
  update(dt: number, reduced: boolean): boolean {
    if (!this.landing.length) return false;
    for (let n = this.landing.length - 1; n >= 0; n--) {
      const l = this.landing[n], mesh = this.meshes.get(l.id), vent = this.vents.get(l.id);
      l.t = reduced ? 1 : l.t + dt / 0.42;
      const k = Math.max(0, Math.min(1, l.t)), fall = Math.min(1, k / 0.7);
      this.dummy.position.set(l.x, 1.1 * (1 - fall * fall), l.z);
      this.dummy.rotation.set(0, l.yaw, 0);
      // Gives a little when it lands.
      const give = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.06 : 0;
      this.dummy.scale.set(1 + give * 0.5, l.t <= 0 ? 0.001 : 1 - give, 1 + give * 0.5);
      this.dummy.updateMatrix();
      if (mesh && l.i < mesh.count) { mesh.setMatrixAt(l.i, this.dummy.matrix); mesh.instanceMatrix.needsUpdate = true; }
      if (vent && l.i < vent.count) { vent.setMatrixAt(l.i, this.dummy.matrix); vent.instanceMatrix.needsUpdate = true; }
      if (k >= 1) this.landing.splice(n, 1);
    }
    return true;
  }

  collisionBoxes(): readonly AABB[] {
    return this.boxes;
  }

  kindCount(): number {
    return this.meshes.size;
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) this.group.remove(mesh);
    for (const vent of this.vents.values()) this.group.remove(vent);
    for (const geo of this.geometries.values()) geo.dispose();
    for (const geo of this.ventGeometries.values()) geo.dispose();
    for (const mat of this.materials.values()) mat.dispose();
    this.ventMat.dispose();
    this.meshes.clear();
    this.vents.clear();
    this.geometries.clear();
    this.ventGeometries.clear();
    this.materials.clear();
    this.boxes.length = 0;
  }
}
