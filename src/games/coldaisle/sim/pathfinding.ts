/**
 * Cold Aisle 0.2 dynamic 2D A* pathfinding grid (0.25-0.30 m cells, default 0.28 m).
 * Pure deterministic TypeScript (zero three.js, zero Math.hypot).
 * Rebuilds in < 1 ms when furniture/racks move and rescues trapped staff/entities to the loading bay.
 */
import { sqrt } from "./math";
import type { RoomObjectPose } from "./schema";

export const DEFAULT_CELL_M = 0.28;
export const DEFAULT_AGENT_RADIUS_M = 0.28;

export interface GridPoint {
  x: number;
  z: number;
}

export interface GridBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SolidRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function poseToSolidRect(obj: RoomObjectPose): SolidRect {
  const cosAbs = Math.abs(obj.yaw) < 0.001 ? 1 : Math.abs(Math.abs(obj.yaw) - Math.PI / 2) < 0.05 ? 0 : 1;
  const hw = (cosAbs === 0 ? obj.d : obj.w) / 2;
  const hd = (cosAbs === 0 ? obj.w : obj.d) / 2;
  return {
    id: obj.id,
    minX: obj.x - hw,
    maxX: obj.x + hw,
    minZ: obj.z - hd,
    maxZ: obj.z + hd,
  };
}

export class NavGrid {
  readonly cellSize: number;
  readonly minX: number;
  readonly minZ: number;
  readonly cols: number;
  readonly rows: number;
  /** 0 = walkable, 1 = blocked. */
  readonly cells: Uint8Array;

  constructor(bounds: GridBounds, cellSize = DEFAULT_CELL_M) {
    this.cellSize = cellSize < 0.25 ? 0.25 : cellSize > 0.3 ? 0.3 : cellSize;
    this.minX = bounds.minX;
    this.minZ = bounds.minZ;
    this.cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / this.cellSize));
    this.rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / this.cellSize));
    this.cells = new Uint8Array(this.cols * this.rows);
  }

  /** Rebuilds blocked cells in place (zero allocation). */
  rebuild(obstacles: readonly SolidRect[], agentRadius = DEFAULT_AGENT_RADIUS_M): void {
    this.cells.fill(0);
    const pad = agentRadius * 0.85;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const c0 = this.clampCol(Math.floor((o.minX - pad - this.minX) / this.cellSize));
      const c1 = this.clampCol(Math.floor((o.maxX + pad - this.minX) / this.cellSize));
      const r0 = this.clampRow(Math.floor((o.minZ - pad - this.minZ) / this.cellSize));
      const r1 = this.clampRow(Math.floor((o.maxZ + pad - this.minZ) / this.cellSize));
      for (let r = r0; r <= r1; r++) {
        const base = r * this.cols;
        for (let c = c0; c <= c1; c++) this.cells[base + c] = 1;
      }
    }
  }

  private clampCol(c: number): number {
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  private clampRow(r: number): number {
    return r < 0 ? 0 : r >= this.rows ? this.rows - 1 : r;
  }

  toCell(x: number, z: number): { c: number; r: number } {
    return {
      c: this.clampCol(Math.floor((x - this.minX) / this.cellSize)),
      r: this.clampRow(Math.floor((z - this.minZ) / this.cellSize)),
    };
  }

  toWorld(c: number, r: number): GridPoint {
    return {
      x: this.minX + (c + 0.5) * this.cellSize,
      z: this.minZ + (r + 0.5) * this.cellSize,
    };
  }

  isWalkable(c: number, r: number): boolean {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return false;
    return this.cells[r * this.cols + c] === 0;
  }

  /** Nearest walkable cell to (c, r) via expanding BFS ring. Returns null only if entire grid is solid. */
  nearestWalkable(c: number, r: number): { c: number; r: number } | null {
    const sc = this.clampCol(c);
    const sr = this.clampRow(r);
    if (this.isWalkable(sc, sr)) return { c: sc, r: sr };
    const maxDist = Math.max(this.cols, this.rows);
    for (let rad = 1; rad <= maxDist; rad++) {
      let best: { c: number; r: number } | null = null;
      let bestD2 = Infinity;
      for (let dc = -rad; dc <= rad; dc++) {
        const candidates: [number, number][] = [
          [sc + dc, sr - rad],
          [sc + dc, sr + rad],
        ];
        for (const [nc, nr] of candidates) {
          if (this.isWalkable(nc, nr)) {
            const d2 = dc * dc + rad * rad;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = { c: nc, r: nr };
            }
          }
        }
      }
      for (let dr = -rad + 1; dr < rad; dr++) {
        const candidates: [number, number][] = [
          [sc - rad, sr + dr],
          [sc + rad, sr + dr],
        ];
        for (const [nc, nr] of candidates) {
          if (this.isWalkable(nc, nr)) {
            const d2 = rad * rad + dr * dr;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = { c: nc, r: nr };
            }
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** Anti-trap safeguard: rescues an enclosed entity to the nearest walkable cell near the loading bay. */
  rescueToLoadingBay(loadingBay: GridPoint): GridPoint {
    const target = this.toCell(loadingBay.x, loadingBay.z);
    const open = this.nearestWalkable(target.c, target.r);
    return open ? this.toWorld(open.c, open.r) : { x: loadingBay.x, z: loadingBay.z };
  }
}

const DIRS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142135623730951],
  [-1, 1, 1.4142135623730951],
  [1, -1, 1.4142135623730951],
  [-1, -1, 1.4142135623730951],
];

/**
 * Deterministic 8-way A* on NavGrid.
 * Uses corner-cut prevention and falls back to rescuing to loadingBay if enclosed and supplied.
 */
export function findGridPath(
  grid: NavGrid,
  from: GridPoint,
  to: GridPoint,
  loadingBay?: GridPoint,
): GridPoint[] {
  const startRaw = grid.toCell(from.x, from.z);
  const goalRaw = grid.toCell(to.x, to.z);
  const start = grid.nearestWalkable(startRaw.c, startRaw.r);
  const goal = grid.nearestWalkable(goalRaw.c, goalRaw.r);
  if (!start || !goal) return loadingBay ? [grid.rescueToLoadingBay(loadingBay)] : [];

  const total = grid.cols * grid.rows;
  const gScore = new Float64Array(total);
  gScore.fill(Infinity);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const closed = new Uint8Array(total);

  const idxOf = (c: number, r: number) => r * grid.cols + c;
  const startIdx = idxOf(start.c, start.r);
  const goalIdx = idxOf(goal.c, goal.r);
  if (startIdx === goalIdx) return [grid.toWorld(goal.c, goal.r)];

  const heuristic = (c: number, r: number) => {
    const dc = c - goal.c;
    const dr = r - goal.r;
    return sqrt(dc * dc + dr * dr);
  };

  gScore[startIdx] = 0;
  // Deterministic flat open list (grids for a room are small, ~30x25 = 750 cells).
  const openIdx: number[] = [startIdx];
  const openF: number[] = [heuristic(start.c, start.r)];

  while (openIdx.length > 0) {
    let bestPos = 0;
    let bestF = openF[0];
    let bestId = openIdx[0];
    for (let i = 1; i < openIdx.length; i++) {
      const f = openF[i];
      if (f < bestF || (f === bestF && openIdx[i] < bestId)) {
        bestF = f;
        bestId = openIdx[i];
        bestPos = i;
      }
    }
    openIdx.splice(bestPos, 1);
    openF.splice(bestPos, 1);

    if (bestId === goalIdx) {
      const path: GridPoint[] = [];
      let cur = goalIdx;
      while (cur !== -1 && cur !== startIdx) {
        const r = Math.floor(cur / grid.cols);
        const c = cur - r * grid.cols;
        path.push(grid.toWorld(c, r));
        cur = parent[cur];
      }
      path.reverse();
      return path;
    }

    if (closed[bestId]) continue;
    closed[bestId] = 1;
    const cr = Math.floor(bestId / grid.cols);
    const cc = bestId - cr * grid.cols;

    for (let d = 0; d < DIRS.length; d++) {
      const [dc, dr, stepCost] = DIRS[d];
      const nc = cc + dc;
      const nr = cr + dr;
      if (!grid.isWalkable(nc, nr)) continue;
      // Prevent diagonal corner clipping.
      if (dc !== 0 && dr !== 0 && (!grid.isWalkable(cc + dc, cr) || !grid.isWalkable(cc, cr + dr))) continue;
      const nIdx = idxOf(nc, nr);
      if (closed[nIdx]) continue;
      const tentative = gScore[bestId] + stepCost;
      if (tentative < gScore[nIdx]) {
        parent[nIdx] = bestId;
        gScore[nIdx] = tentative;
        const f = tentative + heuristic(nc, nr);
        const exist = openIdx.indexOf(nIdx);
        if (exist >= 0) openF[exist] = f;
        else {
          openIdx.push(nIdx);
          openF.push(f);
        }
      }
    }
  }

  // Trapped/enclosed safeguard: send back toward loading bay if provided.
  return loadingBay ? [grid.rescueToLoadingBay(loadingBay)] : [];
}

/** Builds a NavGrid directly from movable room objects. */
export function buildNavGridFromObjects(
  bounds: GridBounds,
  objects: readonly RoomObjectPose[],
  cellSize = DEFAULT_CELL_M,
  agentRadius = DEFAULT_AGENT_RADIUS_M,
): NavGrid {
  const grid = new NavGrid(bounds, cellSize);
  const solids: SolidRect[] = [];
  for (let i = 0; i < objects.length; i++) {
    if (objects[i].solid) solids.push(poseToSolidRect(objects[i]));
  }
  grid.rebuild(solids, agentRadius);
  return grid;
}
