/**
 * Unified camera rig supporting first-person walk mode (eye 1.65 m, FOV 70),
 * elevated diorama overview mode (closer home framing with hero/desk as subject),
 * and smooth unbroken transitions between walk, overview, and station step-up poses.
 */
import * as THREE from "three";
import type { CameraMove } from "./api";
import { DEFAULT_FOV, EYE_HEIGHT, MAX_FOV, MIN_FOV, type WalkKinematics } from "./collision";

export interface CameraPose {
  target: THREE.Vector3;
  yaw: number;
  pitch: number;
  distance: number;
}

const MIN_PITCH = 0.28;
const MAX_PITCH = 1.24;
const MIN_DIST = 2.6;
const MAX_DIST = 24;

export class DioramaCamera {
  readonly camera = new THREE.PerspectiveCamera(DEFAULT_FOV, 1, 0.08, 220);
  readonly current: CameraPose;
  readonly goal: CameraPose;
  readonly home: CameraPose;
  private maxPan = 9;
  private walkFov = DEFAULT_FOV;
  private aspect = 16 / 9;
  private readonly offset = new THREE.Vector3();

  // Transition state for unbroken walk <-> overview <-> station moves
  private transition: {
    active: boolean;
    t: number;
    duration: number;
    fromPos: THREE.Vector3;
    fromQuat: THREE.Quaternion;
    fromFov: number;
  } = {
    active: false,
    t: 0,
    duration: 0.42,
    fromPos: new THREE.Vector3(),
    fromQuat: new THREE.Quaternion(),
    fromFov: DEFAULT_FOV,
  };

  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly scratchMat = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly walkEuler = new THREE.Euler(0, 0, 0, "YXZ");

  constructor() {
    this.home = {
      target: new THREE.Vector3(-0.05, 0.85, -1.35),
      yaw: 0.48,
      pitch: 0.54,
      distance: 7.4,
    };
    this.current = clonePose(this.home);
    this.goal = clonePose(this.home);
    this.applyOverview();
  }

  setWalkFov(fov: number): void {
    this.walkFov = Math.max(MIN_FOV, Math.min(MAX_FOV, fov));
  }

  setAspect(width: number, height: number): void {
    this.aspect = Math.max(0.3, width / Math.max(1, height));
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  setHome(pose: Partial<CameraPose>, maxPan = 9, instant = false): void {
    if (pose.target) this.home.target.copy(pose.target);
    if (pose.yaw !== undefined) this.home.yaw = pose.yaw;
    if (pose.pitch !== undefined) this.home.pitch = pose.pitch;
    if (pose.distance !== undefined) this.home.distance = pose.distance;
    this.maxPan = maxPan;
    this.goHome(instant);
  }

  beginTransition(duration = 0.42, reduced = false): void {
    if (reduced) {
      this.transition.active = false;
      return;
    }
    this.transition.active = true;
    this.transition.t = 0;
    this.transition.duration = Math.max(0.18, duration);
    this.transition.fromPos.copy(this.camera.position);
    this.transition.fromQuat.copy(this.camera.quaternion);
    this.transition.fromFov = this.camera.fov;
  }

  isTransitioning(): boolean {
    return this.transition.active;
  }

  cancelTransition(): void {
    this.transition.active = false;
  }

  goHome(instant = false): void {
    this.goal.target.copy(this.home.target);
    this.goal.yaw = this.home.yaw;
    this.goal.pitch = this.home.pitch;
    this.goal.distance = this.home.distance;
    if (instant) this.snap();
  }

  focusPoint(point: THREE.Vector3, distance: number, instant = false): void {
    this.goal.target.copy(point);
    this.goal.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, distance));
    this.clampGoal();
    if (instant) this.snap();
  }

  pullBack(extra: number, instant = false): void {
    this.goal.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.home.distance + extra));
    this.clampGoal();
    if (instant) this.snap();
  }

  orbit(dx: number, dy: number): void {
    this.goal.yaw -= dx * 0.0065;
    this.goal.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.goal.pitch + dy * 0.0055));
  }

  pan(dx: number, dy: number): void {
    const scale = this.goal.distance * 0.0014;
    const cosY = Math.cos(this.goal.yaw);
    const sinY = Math.sin(this.goal.yaw);
    this.goal.target.x -= (dx * cosY + dy * sinY) * scale;
    this.goal.target.z -= (-dx * sinY + dy * cosY) * scale;
    this.clampGoal();
  }

  zoom(factor: number): void {
    if (!(factor > 0) || !Number.isFinite(factor)) return;
    this.goal.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.goal.distance / factor));
  }

  move(move: CameraMove): void {
    switch (move) {
      case "left":
        this.goal.yaw -= 0.16;
        break;
      case "right":
        this.goal.yaw += 0.16;
        break;
      case "up":
        this.goal.pitch = Math.min(MAX_PITCH, this.goal.pitch + 0.09);
        break;
      case "down":
        this.goal.pitch = Math.max(MIN_PITCH, this.goal.pitch - 0.09);
        break;
      case "in":
        this.zoom(1.18);
        break;
      case "out":
        this.zoom(1 / 1.18);
        break;
      case "home":
        this.goHome(false);
        break;
    }
  }

  /** Updates camera for overview mode (or blending into it). */
  updateOverview(dt: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.snap();
    } else {
      const k = 1 - Math.exp(-Math.min(0.1, dt) * 8.5);
      this.current.target.lerp(this.goal.target, k);
      this.current.yaw += (this.goal.yaw - this.current.yaw) * k;
      this.current.pitch += (this.goal.pitch - this.current.pitch) * k;
      this.current.distance += (this.goal.distance - this.current.distance) * k;
    }

    const cosP = Math.cos(this.current.pitch);
    const sinP = Math.sin(this.current.pitch);
    const sinY = Math.sin(this.current.yaw);
    const cosY = Math.cos(this.current.yaw);
    const distScale = this.aspect < 0.75 ? 1.38 : 1.0;
    this.offset.set(sinY * cosP, sinP, cosY * cosP).multiplyScalar(this.current.distance * distScale);
    this.targetPos.copy(this.current.target).add(this.offset);
    if (this.targetPos.y < 0.35) this.targetPos.y = 0.35;
    this.scratchMat.lookAt(this.targetPos, this.current.target, this.up);
    this.targetQuat.setFromRotationMatrix(this.scratchMat);
    const goalFov = this.aspect < 0.75 ? 48 : this.aspect < 1.1 ? 42 : 36;
    this.applyBlended(dt, goalFov, reducedMotion);
  }

  /** Updates camera for first-person walk mode (or blending into it). */
  updateWalk(walk: WalkKinematics, dt: number, reducedMotion: boolean): void {
    const rightX = Math.cos(walk.yaw);
    const rightZ = -Math.sin(walk.yaw);
    this.targetPos.set(
      walk.x + rightX * walk.bobX,
      EYE_HEIGHT + walk.y + walk.bobY,
      walk.z + rightZ * walk.bobX,
    );
    this.walkEuler.set(walk.pitch, walk.yaw, 0, "YXZ");
    this.targetQuat.setFromEuler(this.walkEuler);
    const goalFov = this.aspect < 0.75 ? Math.min(84, this.walkFov + 10) : this.walkFov;
    this.applyBlended(dt, goalFov, reducedMotion);
  }

  /** Updates camera for a stepped-up station view (bench, model, breaker, thermostat). */
  updateStation(
    camX: number,
    camY: number,
    camZ: number,
    lookX: number,
    lookY: number,
    lookZ: number,
    dt: number,
    reducedMotion: boolean,
    exact = false,
  ): void {
    this.targetLook.set(lookX, lookY, lookZ);
    this.targetPos.set(camX, camY, camZ);
    if (this.aspect < 0.75 && !exact) {
      // Pull portrait camera back along sightline so the full chassis/station fits with margin.
      this.offset.subVectors(this.targetPos, this.targetLook).multiplyScalar(1.38);
      this.targetPos.copy(this.targetLook).add(this.offset);
    }
    this.scratchMat.lookAt(this.targetPos, this.targetLook, this.up);
    this.targetQuat.setFromRotationMatrix(this.scratchMat);
    const goalFov = this.aspect < 0.75 ? 62 : this.aspect < 1.1 ? 52 : 44;
    this.applyBlended(dt, goalFov, reducedMotion);
  }

  private applyBlended(dt: number, goalFov: number, reducedMotion: boolean): void {
    if (reducedMotion || !this.transition.active) {
      this.transition.active = false;
      this.camera.position.copy(this.targetPos);
      this.camera.quaternion.copy(this.targetQuat);
      if (Math.abs(this.camera.fov - goalFov) > 0.05) {
        this.camera.fov = goalFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.transition.t += Math.min(0.05, dt);
    const raw = Math.min(1, this.transition.t / this.transition.duration);
    const eased = 1 - Math.pow(1 - raw, 3);
    this.camera.position.lerpVectors(this.transition.fromPos, this.targetPos, eased);
    this.camera.quaternion.slerpQuaternions(this.transition.fromQuat, this.targetQuat, eased);
    const fov = this.transition.fromFov + (goalFov - this.transition.fromFov) * eased;
    if (Math.abs(this.camera.fov - fov) > 0.02) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (raw >= 1) this.transition.active = false;
  }

  snap(): void {
    this.current.target.copy(this.goal.target);
    this.current.yaw = this.goal.yaw;
    this.current.pitch = this.goal.pitch;
    this.current.distance = this.goal.distance;
    this.applyOverview();
  }

  private clampGoal(): void {
    this.goal.target.x = Math.max(-this.maxPan, Math.min(this.maxPan, this.goal.target.x));
    this.goal.target.z = Math.max(-this.maxPan, Math.min(this.maxPan, this.goal.target.z));
    this.goal.target.y = Math.max(0.1, Math.min(3.0, this.goal.target.y));
  }

  private applyOverview(): void {
    const cosP = Math.cos(this.current.pitch);
    const sinP = Math.sin(this.current.pitch);
    const sinY = Math.sin(this.current.yaw);
    const cosY = Math.cos(this.current.yaw);
    const distScale = this.aspect < 0.75 ? 1.38 : 1.0;
    this.offset.set(sinY * cosP, sinP, cosY * cosP).multiplyScalar(this.current.distance * distScale);
    this.camera.position.copy(this.current.target).add(this.offset);
    if (this.camera.position.y < 0.35) this.camera.position.y = 0.35;
    this.camera.lookAt(this.current.target);
  }
}

function clonePose(p: CameraPose): CameraPose {
  return {
    target: p.target.clone(),
    yaw: p.yaw,
    pitch: p.pitch,
    distance: p.distance,
  };
}
