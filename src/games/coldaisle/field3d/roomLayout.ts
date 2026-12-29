/**
 * Single source of truth for Cold Aisle's real-size garage room dimensions,
 * furniture footprints, collision AABBs, plot positions, and station poses.
 * Pure TypeScript (no three.js) so tests and the 3D builder always agree.
 */
import type { PickTarget } from "./api";
import type { AABB, RoomBounds } from "./collision";
import type { PlotId } from "../types";

export const ROOM_W = 8.4; // interior X: -4.2 .. +4.2
export const ROOM_D = 7.0; // interior Z: -3.5 .. +3.5
export const WALL_H = 3.1; // real garage ceiling >= 2.7 m
export const WALL_T = 0.24;
export const EXPAND_W = 2.4; // pushes left wall from -4.2 to -6.6

export const DOOR_X = 2.15;
export const DOOR_W = 0.96;
export const DOOR_H = 2.1;

export const WINDOW_X = -1.1;
export const WINDOW_Y = 2.28;
export const WINDOW_W = 2.6;
export const WINDOW_H = 0.96;

export const BENCH_POS = { x: -1.15, z: -2.62, w: 2.24, d: 0.98, h: 0.88 } as const;
export const HERO_LOCAL = { x: -0.18, z: -0.04 } as const; // relative to bench top center
export const MODEL_POS = { x: 0.62, z: -2.62, w: 0.52, d: 0.52, plinthH: 0.92 } as const;
export const DESK_POS = { x: 2.08, z: -2.66, w: 1.72, d: 0.82, h: 0.76 } as const;
export const SHELF_POS = { x: -3.84, z: -0.15, w: 0.56, d: 2.2, h: 2.05 } as const;
export const STOOL_POS = { x: 3.42, z: -2.72, r: 0.24, h: 0.52 } as const;
export const BOX_STACK_POS = { x: -3.55, z: 2.35, w: 0.72, d: 0.72, h: 0.88 } as const;
export const BREAKER_POS = { x: 4.18, z: -0.95, y: 1.52 } as const;
export const THERM_POS = { x: 4.18, z: -1.95, y: 1.52 } as const;

/** Where deliveries are put down: beside the desk, seen when you stand up. */
export const CRATE_POS = { x: 3.3, z: -1.2, w: 0.62, d: 0.5 } as const;

/**
 * How far back to stand at the bench, and how high to look, so that the case and its open lid lie between `top` and `bottom` of a picture
 * of this size (pixels). `tan` is that of half the angle of view.
 */
export function benchFrame(width: number, height: number, tan: number, top: number, bottom: number): { back: number; look: number } {
  const free = Math.max(80, bottom - top), back = Math.max((0.86 * height) / (free * 2 * tan), 0.8 / (2 * tan * (width / height)));
  return { back, look: 0.2 + (((top + bottom) / 2 - height / 2) / height) * 2 * back * tan };
}
const BENCH_BACK = 1.9;

export const SPAWN_POSE = {
  x: 1.25,
  z: 2.25,
  yaw: 0.34, // look north-northwest toward bench, model, and old computer
  pitch: -0.06,
} as const;

export interface PlotLayout {
  readonly id: PlotId;
  readonly altId: PlotId;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly sizeX: number;
  readonly sizeZ: number;
}

export const PLOT_LAYOUTS: readonly PlotLayout[] = [
  { id: "plot-1", altId: "plot-east", label: "PLOT 1", x: 2.25, z: 0.15, sizeX: 1.65, sizeZ: 1.65 },
  { id: "plot-2", altId: "plot-south", label: "PLOT 2", x: -1.15, z: 0.72, sizeX: 1.9, sizeZ: 1.5 },
  { id: "plot-3", altId: "plot-se", label: "PLOT 3", x: 2.25, z: 1.95, sizeX: 1.65, sizeZ: 1.2 },
];

export interface HardwareSpot {
  x: number;
  z: number;
  yaw: number;
}

/** Deterministic floor grid for bulk hardware units so they stand neatly on plots and never block doors/bench. */
export function hardwareSpotFor(index: number): HardwareSpot {
  const spots: readonly HardwareSpot[] = [
    // East zone (Plot 1) — front louvers face +Z so both entrance and overview see real racks
    { x: 1.85, z: -0.25, yaw: 0 },
    { x: 2.65, z: -0.25, yaw: 0 },
    { x: 1.85, z: 0.62, yaw: 0 },
    { x: 2.65, z: 0.62, yaw: 0 },
    // Center-west aisle (Plot 2)
    { x: -1.78, z: 0.42, yaw: 0 },
    { x: -1.06, z: 0.42, yaw: 0 },
    { x: -0.34, z: 0.42, yaw: 0 },
    { x: -1.78, z: 1.26, yaw: 0 },
    { x: -1.06, z: 1.26, yaw: 0 },
    { x: -0.34, z: 1.26, yaw: 0 },
    // Expanded west wing
    { x: -4.95, z: -1.5, yaw: Math.PI / 2 },
    { x: -5.85, z: -1.5, yaw: Math.PI / 2 },
    { x: -4.95, z: -0.5, yaw: Math.PI / 2 },
    { x: -5.85, z: -0.5, yaw: Math.PI / 2 },
    { x: -4.95, z: 0.5, yaw: Math.PI / 2 },
    { x: -5.85, z: 0.5, yaw: Math.PI / 2 },
    { x: -4.95, z: 1.5, yaw: Math.PI / 2 },
    { x: -5.85, z: 1.5, yaw: Math.PI / 2 },
  ];
  if (index < spots.length) return spots[index];
  const extra = index - spots.length;
  const col = extra % 4;
  const row = Math.floor(extra / 4);
  return { x: -4.65 - col * 0.72, z: 2.25 - row * 0.9, yaw: Math.PI / 2 };
}

export function getRoomBounds(expandX = 0): RoomBounds {
  return {
    minX: -ROOM_W / 2 + expandX,
    maxX: ROOM_W / 2,
    minZ: -ROOM_D / 2,
    maxZ: ROOM_D / 2,
  };
}

/** Builds all solid collision boxes from the exact same constants as the 3D meshes. */
export function buildRoomBoxes(expandX = 0, hardwareBoxes: readonly AABB[] = []): AABB[] {
  const minX = -ROOM_W / 2 + expandX;
  const maxX = ROOM_W / 2;
  const minZ = -ROOM_D / 2;
  const maxZ = ROOM_D / 2;

  const boxes: AABB[] = [
    // Perimeter walls (thick outside so fast steps never slip through)
    { id: "wall-north", minX: minX - WALL_T, maxX: maxX + WALL_T, minY: 0, maxY: WALL_H, minZ: minZ - WALL_T, maxZ: minZ },
    { id: "wall-south", minX: minX - WALL_T, maxX: maxX + WALL_T, minY: 0, maxY: WALL_H, minZ: maxZ, maxZ: maxZ + WALL_T },
    { id: "wall-west", minX: minX - WALL_T, maxX: minX, minY: 0, maxY: WALL_H, minZ: minZ - WALL_T, maxZ: maxZ + WALL_T },
    { id: "wall-east", minX: maxX, maxX: maxX + WALL_T, minY: 0, maxY: WALL_H, minZ: minZ - WALL_T, maxZ: maxZ + WALL_T },

    // Workbench
    {
      id: "bench",
      minX: BENCH_POS.x - BENCH_POS.w / 2,
      maxX: BENCH_POS.x + BENCH_POS.w / 2,
      minY: 0,
      maxY: BENCH_POS.h,
      minZ: BENCH_POS.z - BENCH_POS.d / 2,
      maxZ: BENCH_POS.z + BENCH_POS.d / 2,
    },
    // Model plinth
    {
      id: "model-plinth",
      minX: MODEL_POS.x - MODEL_POS.w / 2,
      maxX: MODEL_POS.x + MODEL_POS.w / 2,
      minY: 0,
      maxY: MODEL_POS.plinthH,
      minZ: MODEL_POS.z - MODEL_POS.d / 2,
      maxZ: MODEL_POS.z + MODEL_POS.d / 2,
    },
    // Old computer desk
    {
      id: "desk",
      minX: DESK_POS.x - DESK_POS.w / 2,
      maxX: DESK_POS.x + DESK_POS.w / 2,
      minY: 0,
      maxY: DESK_POS.h,
      minZ: DESK_POS.z - DESK_POS.d / 2,
      maxZ: DESK_POS.z + DESK_POS.d / 2,
    },
    // Storage shelf on west wall (moves with the left wall? No, stays clear inside original footprint)
    {
      id: "shelf",
      minX: SHELF_POS.x - SHELF_POS.w / 2,
      maxX: SHELF_POS.x + SHELF_POS.w / 2,
      minY: 0,
      maxY: SHELF_POS.h,
      minZ: SHELF_POS.z - SHELF_POS.d / 2,
      maxZ: SHELF_POS.z + SHELF_POS.d / 2,
    },
    // Stool beside desk
    {
      id: "stool",
      minX: STOOL_POS.x - STOOL_POS.r,
      maxX: STOOL_POS.x + STOOL_POS.r,
      minY: 0,
      maxY: STOOL_POS.h,
      minZ: STOOL_POS.z - STOOL_POS.r,
      maxZ: STOOL_POS.z + STOOL_POS.r,
    },
    // Cardboard box stack in SW corner
    {
      id: "box-stack",
      minX: BOX_STACK_POS.x - BOX_STACK_POS.w / 2,
      maxX: BOX_STACK_POS.x + BOX_STACK_POS.w / 2,
      minY: 0,
      maxY: BOX_STACK_POS.h,
      minZ: BOX_STACK_POS.z - BOX_STACK_POS.d / 2,
      maxZ: BOX_STACK_POS.z + BOX_STACK_POS.d / 2,
    },
  ];

  for (let i = 0; i < hardwareBoxes.length; i++) {
    boxes.push(hardwareBoxes[i]);
  }
  return boxes;
}

export interface StationPose {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  walkGoalX: number;
  walkGoalZ: number;
}

/** Framed camera & floor approach poses for stepUp(target) and walkTo(target). */
export function stationPoseFor(target: PickTarget): StationPose {
  switch (target.kind) {
    case "server":
    case "powerButton":
    case "slot":
    case "cable": {
      // Frames the open machine in the upper part of the picture: the parts lie on the lower edge.
      const hx = BENCH_POS.x + HERO_LOCAL.x;
      const hz = BENCH_POS.z + HERO_LOCAL.z;
      return {
        camX: hx + 0.04,
        camY: BENCH_POS.h + 0.56,
        camZ: hz + BENCH_BACK,
        lookX: hx,
        lookY: BENCH_POS.h + 0.17,
        lookZ: hz - 0.02,
        walkGoalX: hx,
        walkGoalZ: BENCH_POS.z + 1.18,
      };
    }
    case "crates":
      return {
        camX: CRATE_POS.x - 0.5,
        camY: 1.6,
        camZ: CRATE_POS.z + 1.2,
        lookX: CRATE_POS.x,
        lookY: 0.35,
        lookZ: CRATE_POS.z,
        // From the aisle in front of the desk: the floor on the other side fills up with machines.
        walkGoalX: CRATE_POS.x - 1.15,
        walkGoalZ: CRATE_POS.z - 0.12,
      };
    case "model":
      return {
        camX: MODEL_POS.x + 0.28,
        camY: 1.48,
        camZ: MODEL_POS.z + 1.38,
        lookX: MODEL_POS.x,
        lookY: 1.24,
        lookZ: MODEL_POS.z,
        walkGoalX: MODEL_POS.x,
        walkGoalZ: MODEL_POS.z + 1.18,
      };
    case "plot": {
      const plot = PLOT_LAYOUTS.find((p) => p.id === target.plotId || p.altId === target.plotId) ?? PLOT_LAYOUTS[0];
      return {
        camX: plot.x + 0.8,
        camY: 1.65,
        camZ: Math.min(2.9, plot.z + 2.0),
        lookX: plot.x,
        lookY: 0.25,
        lookZ: plot.z,
        walkGoalX: plot.x,
        walkGoalZ: Math.min(2.6, plot.z + plot.sizeZ * 0.65),
      };
    }
    case "secret":
      if (target.secret === "thermostat") {
        return {
          camX: THERM_POS.x - 0.92,
          camY: 1.56,
          camZ: THERM_POS.z,
          lookX: THERM_POS.x,
          lookY: THERM_POS.y,
          lookZ: THERM_POS.z,
          walkGoalX: THERM_POS.x - 1.0,
          walkGoalZ: THERM_POS.z,
        };
      }
      if (target.secret === "oldLaptop") {
        return {
          camX: DESK_POS.x + 0.05,
          camY: 1.42,
          camZ: DESK_POS.z + 1.25,
          lookX: DESK_POS.x,
          lookY: DESK_POS.h + 0.26,
          lookZ: DESK_POS.z - 0.06,
          walkGoalX: DESK_POS.x,
          walkGoalZ: DESK_POS.z + 1.18,
        };
      }
      if (target.secret === "window" || target.secret === "duck") {
        return {
          camX: WINDOW_X,
          camY: 1.65,
          camZ: -1.1,
          lookX: WINDOW_X,
          lookY: WINDOW_Y - 0.2,
          lookZ: -ROOM_D / 2,
          walkGoalX: WINDOW_X,
          walkGoalZ: -1.35,
        };
      }
      return {
        camX: SPAWN_POSE.x,
        camY: 1.65,
        camZ: SPAWN_POSE.z,
        lookX: 0,
        lookY: 1.1,
        lookZ: -2.0,
        walkGoalX: SPAWN_POSE.x,
        walkGoalZ: SPAWN_POSE.z,
      };
    case "note":
      return {
        camX: BENCH_POS.x + 0.85,
        camY: 1.68,
        camZ: -1.7,
        lookX: BENCH_POS.x + 0.85,
        lookY: 1.72,
        lookZ: -ROOM_D / 2,
        walkGoalX: BENCH_POS.x + 0.85,
        walkGoalZ: -1.65,
      };
    case "hardware":
      return {
        camX: 0.4,
        camY: 1.65,
        camZ: 1.8,
        lookX: 1.8,
        lookY: 0.9,
        lookZ: 0.2,
        walkGoalX: 0.4,
        walkGoalZ: 1.4,
      };
    default:
      return {
        camX: DESK_POS.x,
        camY: 1.65,
        camZ: -1.2,
        lookX: DESK_POS.x,
        lookY: 1.1,
        lookZ: DESK_POS.z,
        walkGoalX: DESK_POS.x,
        walkGoalZ: -1.1,
      };
  }
}
