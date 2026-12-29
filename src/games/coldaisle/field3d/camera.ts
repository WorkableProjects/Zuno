/**
 * Eased tilt-diorama camera controller. Never snaps, stays above the floor,
 * and supports orbit, pan, zoom, keyboard/pad steps, and framed focus targets.
 */
import * as THREE from "three";
import type { CameraMove } from "./api";

export interface CameraPose {
  target: THREE.Vector3;
  yaw: number;
  pitch: number;
  distance: number;
}

const MIN_PITCH = 0.28;
const MAX_PITCH = 1.24;
const MIN_DIST = 3.2;
const MAX_DIST = 26;

export class DioramaCamera {
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.15, 220);
  readonly current: CameraPose;
  readonly goal: CameraPose;
  readonly home: CameraPose;
  private maxPan = 9;
  private readonly offset = new THREE.Vector3();

  constructor() {
    this.home = {
      target: new THREE.Vector3(0.1, 0.72, -0.1),
      yaw: 0.68,
      pitch: 0.60,
      distance: 9.2,
    };
    this.current = clonePose(this.home);
    this.goal = clonePose(this.home);
    this.apply();
  }

  setAspect(width: number, height: number): void {
    const aspect = Math.max(0.3, width / Math.max(1, height));
    this.camera.aspect = aspect;
    // Slightly widen FOV on narrow upright phones so the whole desk & hero stay in frame.
    this.camera.fov = aspect < 0.75 ? 46 : aspect < 1.1 ? 39 : 34;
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

  update(dt: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.snap();
      return;
    }
    const k = 1 - Math.exp(-Math.min(0.1, dt) * 8.5);
    this.current.target.lerp(this.goal.target, k);
    this.current.yaw += (this.goal.yaw - this.current.yaw) * k;
    this.current.pitch += (this.goal.pitch - this.current.pitch) * k;
    this.current.distance += (this.goal.distance - this.current.distance) * k;
    this.apply();
  }

  snap(): void {
    this.current.target.copy(this.goal.target);
    this.current.yaw = this.goal.yaw;
    this.current.pitch = this.goal.pitch;
    this.current.distance = this.goal.distance;
    this.apply();
  }

  private clampGoal(): void {
    this.goal.target.x = Math.max(-this.maxPan, Math.min(this.maxPan, this.goal.target.x));
    this.goal.target.z = Math.max(-this.maxPan, Math.min(this.maxPan, this.goal.target.z));
    this.goal.target.y = Math.max(0.1, Math.min(4.0, this.goal.target.y));
  }

  private apply(): void {
    const cosP = Math.cos(this.current.pitch);
    const sinP = Math.sin(this.current.pitch);
    const sinY = Math.sin(this.current.yaw);
    const cosY = Math.cos(this.current.yaw);
    this.offset.set(sinY * cosP, sinP, cosY * cosP).multiplyScalar(this.current.distance);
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
