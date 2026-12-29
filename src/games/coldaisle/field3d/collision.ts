/**
 * Pure first-person walking physics, capsule-vs-AABB collision with sliding,
 * spatial grid broad phase, and 2D A* pathfinding for walkTo().
 * Zero three.js imports so it runs directly in Node/vitest.
 */

export const EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.28;
export const WALK_SPEED = 1.6;
export const RUN_SPEED = 3.2;
export const ACCEL_TIME = 0.12;
export const STEP_UP = 0.2;
export const DEFAULT_FOV = 70;
export const MIN_FOV = 60;
export const MAX_FOV = 90;
export const HEAD_BOB_AMP_Y = 0.022;
export const HEAD_BOB_AMP_X = 0.01;
export const HEAD_BOB_FREQ = 9.4;

export interface AABB {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** False for decorative or already-openable volumes (e.g. open door). */
  readonly solid?: boolean;
}

export interface RoomBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface WalkKinematics {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  running: boolean;
  bobX: number;
  bobY: number;
  bobPhase: number;
  groundY: number;
  moving: boolean;
}

const MIN_PITCH = -1.25;
const MAX_PITCH = 1.25;
const GRID_CELL = 1.0;

/** Lightweight broad-phase grid over static + dynamic room AABBs. */
export class SpatialGrid {
  private readonly cells = new Map<number, AABB[]>();
  private all: AABB[] = [];
  private readonly scratch: AABB[] = [];
  private readonly seen = new Set<AABB>();

  rebuild(boxes: readonly AABB[]): void {
    this.cells.clear();
    this.all = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.solid === false) continue;
      this.all.push(b);
      const x0 = Math.floor(b.minX / GRID_CELL);
      const x1 = Math.floor(b.maxX / GRID_CELL);
      const z0 = Math.floor(b.minZ / GRID_CELL);
      const z1 = Math.floor(b.maxZ / GRID_CELL);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = cellKey(gx, gz);
          let list = this.cells.get(k);
          if (!list) {
            list = [];
            this.cells.set(k, list);
          }
          list.push(b);
        }
      }
    }
  }

  /** Returns nearby solid AABBs in a reused scratch array (no allocation). */
  query(x: number, z: number, radius: number): readonly AABB[] {
    this.scratch.length = 0;
    this.seen.clear();
    const x0 = Math.floor((x - radius) / GRID_CELL);
    const x1 = Math.floor((x + radius) / GRID_CELL);
    const z0 = Math.floor((z - radius) / GRID_CELL);
    const z1 = Math.floor((z + radius) / GRID_CELL);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const list = this.cells.get(cellKey(gx, gz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (!this.seen.has(b)) {
            this.seen.add(b);
            this.scratch.push(b);
          }
        }
      }
    }
    return this.scratch;
  }

  boxes(): readonly AABB[] {
    return this.all;
  }

  /** True if a circle of given radius at (x, z) overlaps any box taller than stepHeight. */
  isBlocked(x: number, z: number, radius: number, groundY = 0): boolean {
    const near = this.query(x, z, radius);
    for (let i = 0; i < near.length; i++) {
      const b = near[i];
      if (b.maxY <= groundY + STEP_UP) continue;
      if (circleIntersectsAABB(x, z, radius, b)) return true;
    }
    return false;
  }
}

function cellKey(gx: number, gz: number): number {
  return ((gx + 512) << 11) | (gz + 512);
}

function circleIntersectsAABB(cx: number, cz: number, r: number, b: AABB): boolean {
  const closestX = Math.max(b.minX, Math.min(cx, b.maxX));
  const closestZ = Math.max(b.minZ, Math.min(cz, b.maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < r * r;
}

/**
 * Resolves a vertical capsule (circle on XZ) against nearby boxes, sliding smoothly
 * along faces and corners and tracking step-up height for low sills/platforms.
 */
export function resolveCollision(
  x: number,
  z: number,
  groundY: number,
  radius: number,
  grid: SpatialGrid,
  bounds: RoomBounds,
): { x: number; z: number; groundY: number; hitX: boolean; hitZ: boolean } {
  let px = x;
  let pz = z;
  let hitX = false;
  let hitZ = false;
  let bestGround = 0;

  // 3 solver passes keep corners crisp and prevent sticking/tunneling.
  for (let pass = 0; pass < 3; pass++) {
    const near = grid.query(px, pz, radius + 0.08);
    for (let i = 0; i < near.length; i++) {
      const b = near[i];
      if (b.minY > groundY + EYE_HEIGHT) continue;
      const closestX = Math.max(b.minX, Math.min(px, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      // Low platform: step smoothly up onto it instead of blocking horizontal travel.
      if (b.maxY <= groundY + STEP_UP) {
        if (b.maxY > bestGround) bestGround = b.maxY;
        continue;
      }

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        px += nx * push;
        pz += nz * push;
        if (Math.abs(nx) > 0.35) hitX = true;
        if (Math.abs(nz) > 0.35) hitZ = true;
      } else {
        // Center landed inside box: push out through the nearest face.
        const toLeft = px - b.minX;
        const toRight = b.maxX - px;
        const toBack = pz - b.minZ;
        const toFront = b.maxZ - pz;
        const minPen = Math.min(toLeft, toRight, toBack, toFront);
        if (minPen === toLeft) {
          px = b.minX - radius;
          hitX = true;
        } else if (minPen === toRight) {
          px = b.maxX + radius;
          hitX = true;
        } else if (minPen === toBack) {
          pz = b.minZ - radius;
          hitZ = true;
        } else {
          pz = b.maxZ + radius;
          hitZ = true;
        }
      }
    }

    // Hard interior bounds safeguard so the player can never leave the room.
    const limMinX = bounds.minX + radius;
    const limMaxX = bounds.maxX - radius;
    const limMinZ = bounds.minZ + radius;
    const limMaxZ = bounds.maxZ - radius;
    if (px < limMinX) {
      px = limMinX;
      hitX = true;
    } else if (px > limMaxX) {
      px = limMaxX;
      hitX = true;
    }
    if (pz < limMinZ) {
      pz = limMinZ;
      hitZ = true;
    } else if (pz > limMaxZ) {
      pz = limMaxZ;
      hitZ = true;
    }
  }

  return { x: px, z: pz, groundY: bestGround, hitX, hitZ };
}

/**
 * Lightweight 2D A* pathfinder on a 0.25 m nav grid around room obstacles.
 * Returns smoothed world-space waypoints ending near (goalX, goalZ).
 */
export function findPath(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  grid: SpatialGrid,
  bounds: RoomBounds,
  radius = PLAYER_RADIUS,
): Vec2[] {
  const step = 0.25;
  const cols = Math.max(2, Math.floor((bounds.maxX - bounds.minX) / step));
  const rows = Math.max(2, Math.floor((bounds.maxZ - bounds.minZ) / step));

  const toCol = (x: number) => Math.max(0, Math.min(cols - 1, Math.floor((x - bounds.minX) / step)));
  const toRow = (z: number) => Math.max(0, Math.min(rows - 1, Math.floor((z - bounds.minZ) / step)));
  const toX = (c: number) => bounds.minX + (c + 0.5) * step;
  const toZ = (r: number) => bounds.minZ + (r + 0.5) * step;

  const isFree = (c: number, r: number) => {
    const x = toX(c);
    const z = toZ(r);
    if (x < bounds.minX + radius || x > bounds.maxX - radius) return false;
    if (z < bounds.minZ + radius || z > bounds.maxZ - radius) return false;
    return !grid.isBlocked(x, z, radius + 0.02, 0);
  };

  let sc = toCol(startX);
  let sr = toRow(startZ);
  let gc = toCol(goalX);
  let gr = toRow(goalZ);

  // If goal lands inside furniture, snap to the nearest walkable cell.
  if (!isFree(gc, gr)) {
    let bestD = Infinity;
    let bc = gc;
    let br = gr;
    for (let rad = 1; rad <= 6; rad++) {
      for (let dc = -rad; dc <= rad; dc++) {
        for (let dr = -rad; dr <= rad; dr++) {
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          if (!isFree(nc, nr)) continue;
          const d = dc * dc + dr * dr;
          if (d < bestD) {
            bestD = d;
            bc = nc;
            br = nr;
          }
        }
      }
      if (bestD < Infinity) break;
    }
    gc = bc;
    gr = br;
  }

  if (!isFree(sc, sr)) {
    // Find nearest open start cell if nudged right against a corner.
    let bestD = Infinity;
    let bc = sc;
    let br = sr;
    for (let dc = -2; dc <= 2; dc++) {
      for (let dr = -2; dr <= 2; dr++) {
        const nc = sc + dc;
        const nr = sr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (!isFree(nc, nr)) continue;
        const d = dc * dc + dr * dr;
        if (d < bestD) {
          bestD = d;
          bc = nc;
          br = nr;
        }
      }
    }
    sc = bc;
    sr = br;
  }

  if (sc === gc && sr === gr) return [{ x: toX(gc), z: toZ(gr) }];

  const total = cols * rows;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);
  const open: number[] = [];

  const idx = (c: number, r: number) => r * cols + c;
  const startId = idx(sc, sr);
  const goalId = idx(gc, gr);
  gScore[startId] = 0;
  fScore[startId] = Math.hypot(gc - sc, gr - sr);
  open.push(startId);
  inOpen[startId] = 1;

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [-1, 1, 1.414],
    [1, -1, 1.414],
    [-1, -1, 1.414],
  ];

  let found = false;
  let guard = 0;
  while (open.length > 0 && guard++ < total * 2) {
    let bestPos = 0;
    let bestF = fScore[open[0]];
    for (let i = 1; i < open.length; i++) {
      const f = fScore[open[i]];
      if (f < bestF) {
        bestF = f;
        bestPos = i;
      }
    }
    const cur = open.splice(bestPos, 1)[0];
    inOpen[cur] = 0;
    if (cur === goalId) {
      found = true;
      break;
    }
    closed[cur] = 1;
    const cc = cur % cols;
    const cr = Math.floor(cur / cols);

    for (let d = 0; d < dirs.length; d++) {
      const nc = cc + dirs[d][0];
      const nr = cr + dirs[d][1];
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nid = idx(nc, nr);
      if (closed[nid]) continue;
      if (!isFree(nc, nr)) continue;
      // Prevent cutting diagonally across an obstacle corner.
      if (dirs[d][0] !== 0 && dirs[d][1] !== 0) {
        if (!isFree(cc + dirs[d][0], cr) || !isFree(cc, cr + dirs[d][1])) continue;
      }
      const tentative = gScore[cur] + dirs[d][2];
      if (tentative < gScore[nid]) {
        cameFrom[nid] = cur;
        gScore[nid] = tentative;
        fScore[nid] = tentative + Math.hypot(gc - nc, gr - nr);
        if (!inOpen[nid]) {
          open.push(nid);
          inOpen[nid] = 1;
        }
      }
    }
  }

  if (!found) return [];

  const raw: Vec2[] = [];
  let cur = goalId;
  while (cur !== -1) {
    const c = cur % cols;
    const r = Math.floor(cur / cols);
    raw.push({ x: toX(c), z: toZ(r) });
    if (cur === startId) break;
    cur = cameFrom[cur];
  }
  raw.reverse();
  if (raw.length <= 2) return raw.slice(1);

  // Drop intermediate waypoints that share a clear straight line.
  const out: Vec2[] = [];
  let anchor = 0;
  while (anchor < raw.length - 1) {
    let farthest = anchor + 1;
    for (let j = raw.length - 1; j > anchor + 1; j--) {
      if (hasLineOfSight(raw[anchor], raw[j], grid, radius)) {
        farthest = j;
        break;
      }
    }
    out.push(raw[farthest]);
    anchor = farthest;
  }
  return out;
}

function hasLineOfSight(a: Vec2, b: Vec2, grid: SpatialGrid, radius: number): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const steps = Math.ceil(dist / 0.12);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (grid.isBlocked(a.x + dx * t, a.z + dz * t, radius + 0.02, 0)) return false;
  }
  return true;
}

/** Smooth first-person walk controller with acceleration, head bob, and auto-walk pathing. */
export class WalkController {
  readonly state: WalkKinematics;
  private strideRight = 0;
  private strideForward = 0;
  private strideRun = false;
  private path: Vec2[] = [];
  /** Faces where it walks, until the player looks somewhere else. */
  private steers = true;
  /** What to look at once the walk is over. */
  private face: { x: number; y: number; z: number } | null = null;
  private lookSensitivity = 0.0024;
  private invertY = false;

  constructor(startX = 0, startZ = 0, startYaw = 0, startPitch = 0) {
    this.state = {
      x: startX,
      z: startZ,
      y: 0,
      vx: 0,
      vz: 0,
      yaw: startYaw,
      pitch: startPitch,
      running: false,
      bobX: 0,
      bobY: 0,
      bobPhase: 0,
      groundY: 0,
      moving: false,
    };
  }

  setLookOptions(sensitivity: number, invertY: boolean): void {
    this.lookSensitivity = Math.max(0.0005, Math.min(0.01, sensitivity));
    this.invertY = invertY;
  }

  setStride(right: number, forward: number, run: boolean): void {
    this.strideRight = Math.max(-1, Math.min(1, right));
    this.strideForward = Math.max(-1, Math.min(1, forward));
    this.strideRun = run;
    if (Math.abs(this.strideRight) > 0.05 || Math.abs(this.strideForward) > 0.05) {
      this.path.length = 0;
      this.face = null;
    }
  }

  look(dx: number, dy: number): void {
    if (dx || dy) { this.steers = false; this.face = null; }
    this.state.yaw -= dx * this.lookSensitivity;
    const sign = this.invertY ? 1 : -1;
    this.state.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.state.pitch + dy * this.lookSensitivity * sign));
  }

  setYawPitch(yaw: number, pitch: number): void {
    this.state.yaw = yaw;
    this.state.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch));
  }

  setPath(waypoints: Vec2[], face: { x: number; y: number; z: number } | null = null): void {
    this.path = waypoints.slice();
    this.face = face;
    this.steers = true;
  }

  clearPath(): void {
    this.path.length = 0;
  }

  hasPath(): boolean {
    return this.path.length > 0;
  }

  teleport(x: number, z: number, yaw?: number, pitch?: number): void {
    this.state.x = x;
    this.state.z = z;
    this.state.vx = 0;
    this.state.vz = 0;
    this.state.bobX = 0;
    this.state.bobY = 0;
    this.path.length = 0;
    if (yaw !== undefined) this.state.yaw = yaw;
    if (pitch !== undefined) this.state.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch));
  }

  release(): void {
    this.strideRight = 0;
    this.strideForward = 0;
    this.strideRun = false;
    this.path.length = 0;
  }

  update(dt: number, grid: SpatialGrid, bounds: RoomBounds, reducedMotion: boolean): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    let targetVx = 0;
    let targetVz = 0;
    let running = false;

    const hasManual = Math.abs(this.strideRight) > 0.01 || Math.abs(this.strideForward) > 0.01;
    if (hasManual) {
      const mag = Math.hypot(this.strideRight, this.strideForward);
      const nr = mag > 1 ? this.strideRight / mag : this.strideRight;
      const nf = mag > 1 ? this.strideForward / mag : this.strideForward;
      // Forward vector matches Three.js camera facing -Z when yaw = 0.
      const sinY = Math.sin(this.state.yaw);
      const cosY = Math.cos(this.state.yaw);
      const fwdX = -sinY;
      const fwdZ = -cosY;
      const rightX = cosY;
      const rightZ = -sinY;
      running = this.strideRun;
      const speed = running ? RUN_SPEED : WALK_SPEED;
      targetVx = (fwdX * nf + rightX * nr) * speed;
      targetVz = (fwdZ * nf + rightZ * nr) * speed;
    } else if (this.path.length > 0) {
      const next = this.path[0];
      const dx = next.x - this.state.x;
      const dz = next.z - this.state.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        this.path.shift();
      } else {
        targetVx = (dx / dist) * WALK_SPEED;
        targetVz = (dz / dist) * WALK_SPEED;
        // Gently face walking direction while auto-walking.
        const desiredYaw = Math.atan2(-dx, -dz);
        const diff = wrapAngle(desiredYaw - this.state.yaw);
        if (this.steers) this.state.yaw += diff * Math.min(1, safeDt * 6.5);
      }
    }

    else if (this.face && this.steers) {
      // There: turn to what it was about, down to the floor if that is where it stands.
      const dx = this.face.x - this.state.x, dz = this.face.z - this.state.z, turn = wrapAngle(Math.atan2(-dx, -dz) - this.state.yaw);
      const tilt = Math.max(MIN_PITCH, Math.min(MAX_PITCH, Math.atan2(this.face.y - EYE_HEIGHT, Math.hypot(dx, dz)))) - this.state.pitch;
      const k = reducedMotion ? 1 : Math.min(1, safeDt * 7);
      this.state.yaw += turn * k;
      this.state.pitch += tilt * k;
      if (Math.abs(turn) + Math.abs(tilt) < 0.01) this.face = null;
    }

    // ~0.12 s to speed and to stop (tau = ACCEL_TIME / 3 reaches ~95% in ACCEL_TIME).
    const blend = 1 - Math.exp(-safeDt / (ACCEL_TIME / 3));
    this.state.vx += (targetVx - this.state.vx) * blend;
    this.state.vz += (targetVz - this.state.vz) * blend;
    if (Math.hypot(this.state.vx, this.state.vz) < 0.005 && Math.hypot(targetVx, targetVz) < 0.005) {
      this.state.vx = 0;
      this.state.vz = 0;
    }

    this.state.running = running;
    const rawX = this.state.x + this.state.vx * safeDt;
    const rawZ = this.state.z + this.state.vz * safeDt;
    const res = resolveCollision(rawX, rawZ, this.state.groundY, PLAYER_RADIUS, grid, bounds);
    this.state.x = res.x;
    this.state.z = res.z;
    if (res.hitX) this.state.vx *= 0.25;
    if (res.hitZ) this.state.vz *= 0.25;

    // Smooth vertical step-up easing.
    this.state.groundY = res.groundY;
    const yBlend = 1 - Math.exp(-safeDt * 18);
    this.state.y += (this.state.groundY - this.state.y) * yBlend;

    const speedNow = Math.hypot(this.state.vx, this.state.vz);
    this.state.moving = speedNow > 0.08;

    if (reducedMotion || speedNow < 0.08) {
      const calm = reducedMotion ? 1 : Math.min(1, safeDt * 12);
      this.state.bobX += (0 - this.state.bobX) * calm;
      this.state.bobY += (0 - this.state.bobY) * calm;
    } else {
      const freq = running ? HEAD_BOB_FREQ * 1.32 : HEAD_BOB_FREQ;
      const ampScale = Math.min(1, speedNow / WALK_SPEED);
      this.state.bobPhase += safeDt * freq;
      this.state.bobY = Math.sin(this.state.bobPhase) * HEAD_BOB_AMP_Y * ampScale;
      this.state.bobX = Math.cos(this.state.bobPhase * 0.5) * HEAD_BOB_AMP_X * ampScale;
    }
  }
}

export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
