/**
 * Instanced hardware kinds registry ready for all 40 bulk hardware kinds (4 per era).
 * One InstancedMesh per active kind; zero per-frame allocations via shared scratch matrices.
 */
import * as THREE from "three";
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
  const palette = [0xd8d3c8, 0xb8c6d1, 0x3b4d5a, 0x2f3f4a, 0x4b5f6c, 0x283640, 0x607380, 0x1d2b35, 0x8ea4b5, 0xc7a37e];
  const accents = [0xb8743a, 0x2f7fd1, 0x4891d8, 0x62a4e2, 0xd49456, 0x2f7fd1, 0xe4572e, 0x7cb9f0, 0xb8743a, 0xf5f2ea];
  return {
    width: 0.42 + sub * 0.08,
    height: 0.42 + Math.min(era, 5) * 0.16 + sub * 0.08,
    depth: 0.44 + (sub % 2) * 0.14,
    color: palette[era % palette.length],
    accent: accents[era % accents.length],
  };
}

export class HardwareRegistry {
  readonly group = new THREE.Group();
  readonly totalKinds = DEFAULT_KINDS;
  private readonly meshes = new Map<HardwareId, THREE.InstancedMesh>();
  private readonly geometries = new Map<HardwareId, THREE.BufferGeometry>();
  private readonly materials = new Map<HardwareId, THREE.MeshStandardMaterial>();
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly hotColor = new THREE.Color("#E4572E");
  private readonly coldColor = new THREE.Color("#2F7FD1");

  constructor() {
    this.group.name = "ca-hardware-instances";
  }

  /** Updates instanced placements without allocating geometries on repeated calls. */
  sync(items: readonly HardwarePlacement[]): void {
    const active = new Set<HardwareId>();
    let slotCursor = 0;

    items.forEach((item, idx) => {
      if (item.count <= 0) return;
      active.add(item.id);
      let mesh = this.meshes.get(item.id);
      if (!mesh) {
        const spec = specForHardwareKind(idx % DEFAULT_KINDS);
        const geo = new THREE.BoxGeometry(spec.width, spec.height, spec.depth);
        geo.translate(0, spec.height / 2, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: spec.color,
          roughness: 0.56,
          metalness: 0.25,
        });
        mesh = new THREE.InstancedMesh(geo, mat, MAX_INSTANCES_PER_KIND);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.pickTarget = { kind: "hardware", hardwareId: item.id };
        this.geometries.set(item.id, geo);
        this.materials.set(item.id, mat);
        this.meshes.set(item.id, mesh);
        this.group.add(mesh);
      }

      const shown = Math.min(item.count, MAX_INSTANCES_PER_KIND);
      const spec = specForHardwareKind(idx % DEFAULT_KINDS);
      mesh.count = shown;
      for (let i = 0; i < shown; i++) {
        const row = Math.floor(slotCursor / 5);
        const col = slotCursor % 5;
        // Place neatly in aisles along the right-rear expansion zone, never overlapping the hero desk.
        const x = 1.9 + col * 0.72;
        const z = -1.75 + row * 0.86;
        this.dummy.position.set(x, 0, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
        this.color.setHex(spec.color);
        if (item.heat > 0.65) {
          this.color.lerp(this.hotColor, Math.min(0.45, (item.heat - 0.65) * 1.1));
        } else {
          this.color.lerp(this.coldColor, 0.04);
        }
        mesh.setColorAt(i, this.color);
        slotCursor++;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });

    // Hide inactive kinds cleanly (keeping pooled resources ready unless disposed).
    for (const [id, mesh] of this.meshes) {
      if (!active.has(id)) mesh.count = 0;
    }
  }

  kindCount(): number {
    return this.meshes.size;
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) this.group.remove(mesh);
    for (const geo of this.geometries.values()) geo.dispose();
    for (const mat of this.materials.values()) mat.dispose();
    this.meshes.clear();
    this.geometries.clear();
    this.materials.clear();
  }
}
