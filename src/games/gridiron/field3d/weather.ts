/** Weather: the numbers the physics uses, and what you see of them. */
import * as THREE from "three";
import type { Day } from "../gmSky";
import { clamp, mix, rng, type Quality, type TimeOfDay, type V3 } from "./look";

/** Shared with the physics. Wind is the direction the air moves, in metres a second. */
export interface Conditions {
  wind: V3;
  wet: number;
  snow: number;
}
export type Sky = "clear" | "cloudy" | "rain" | "snow" | "fog" | "wind";
export interface Weather extends Conditions {
  sky: Sky;
  /** Falling right now, 0 to 1. */
  fall: number;
  /** 0 is a clear view, 1 hides the far stand. */
  fog: number;
  /** Cloud cover, 0 to 1. Left out, it goes by the sky. */
  cloud?: number;
  gust?: number;
  cold?: number;
  heat?: number;
  thunder?: boolean;
}

/** A believable set of numbers for each kind of day. The seed varies strength and wind direction. */
export function weatherFor(sky: Sky, seed = 1, dome = false): Weather {
  if (dome) return { sky: "clear", wind: [0, 0, 0], wet: 0, snow: 0, fall: 0, fog: 0 };
  const r = rng(seed * 131 + 7);
  const turn = r() * Math.PI * 2;
  const k = r();
  const speed = { clear: 0.4 + k, cloudy: 0.5 + 1.5 * k, rain: 0.8 + 1.4 * k, snow: 0.8 + 1.4 * k, fog: 0.3 + 0.4 * k, wind: 2.7 + 1.7 * k }[sky];
  const amount = 0.55 + 0.45 * r();
  return {
    sky,
    wind: [Math.cos(turn) * speed, 0, Math.sin(turn) * speed],
    wet: sky === "rain" ? 0.6 + 0.4 * amount : sky === "snow" ? 0.35 : sky === "fog" ? 0.25 : 0,
    snow: sky === "snow" ? amount : 0,
    fall: sky === "rain" || sky === "snow" ? amount : 0,
    fog: sky === "fog" ? 0.75 : sky === "rain" ? 0.22 : sky === "snow" ? 0.3 : sky === "cloudy" ? 0.06 : 0,
  };
}

/** The picture for a real game day: the kind of day it is, and the numbers the physics uses. */
export function weatherOn(day: Day, air: Conditions): Weather {
  const sky: Sky = day.fall > 0.03 && (day.kind === "sunny" || day.kind === "cloudy") ? "rain" : ({ sunny: "clear", heat: "clear", cold: "clear", dome: "clear", cloudy: "cloudy", fog: "fog", breezy: "wind", gale: "wind", drizzle: "rain", rain: "rain", downpour: "rain", storm: "rain", flurries: "snow", snow: "snow", blizzard: "snow" } as const)[day.kind];
  return { ...air, sky, fall: day.fall, fog: day.fog, cloud: day.cloud, gust: day.gust, cold: day.cold, heat: day.heat, thunder: day.thunder };
}

/** Snow that falls also settles: about four minutes from bare to white at full strength. */
export function settle(w: Weather, seconds: number): Weather {
  if (w.sky === "snow") return { ...w, snow: clamp(w.snow + (w.fall * seconds) / 240, 0, 1) };
  if (w.sky === "rain") return { ...w, wet: clamp(w.wet + (w.fall * seconds) / 180, 0, 1) };
  return w;
}

const MAX = { low: 1400, medium: 3200, high: 6000 } as const;
const VERT = /* glsl */ `
attribute vec3 at;
attribute vec2 kind;
uniform vec3 uMove, uSize, uFallDir;
uniform float uTime, uShare, uSnow, uPixel;
varying vec2 vQ;
varying float vA;
void main() {
  // One box of drops travels with the camera. Drops leaving one side come back on the other.
  vec3 drop = at * uSize + uMove * (.85 + .3 * kind.x);
  if (uSnow > .5) drop.xz += vec2(sin(uTime * 1.3 + kind.y * 40.), cos(uTime * 1.1 + kind.x * 40.)) * .35;
  vec3 low = cameraPosition - uSize * .5;
  low.y = max(cameraPosition.y - uSize.y * .6, 0.);
  drop = mod(drop - low, uSize) + low;
  vec4 v = viewMatrix * vec4(drop, 1.);
  float d = -v.z;
  vec2 q = position.xy;
  vec3 along = (viewMatrix * vec4(uFallDir, 0.)).xyz;
  if (uSnow > .5) {
    float r = max((.012 + .02 * kind.y), d * uPixel * .9);
    v.xy += q * r;
    vA = min(1., (.012 + .02 * kind.y) / (d * uPixel * .9)) * .95;
  } else {
    vec2 side = normalize(vec2(-along.y, along.x) + 1e-5);
    float w = max(.004, d * uPixel * .7);
    v.xyz += along * q.y * (.26 + .22 * kind.y);
    v.xy += side * q.x * w;
    vA = .55 * min(1., .012 / (d * uPixel) + .4);
  }
  // Under a long lens a drop close by would hang across the picture like a curtain. A real camera does not see it either.
  float wide = (uSnow > .5 ? .022 : .004) / (d * uPixel);
  vA *= uSnow > .5 ? 1. - smoothstep(11., 20., wide) : 1. - smoothstep(1.8, 3.6, wide);
  vA *= smoothstep(.6, 1.8, d) * (1. - smoothstep(uSize.x * .36, uSize.x * .5, d)) * step(kind.x, uShare) * step(.02, drop.y);
  vQ = q;
  gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uSnow;
varying vec2 vQ;
varying float vA;
void main() {
  float a = uSnow > .5 ? smoothstep(1., .35, length(vQ)) : (1. - abs(vQ.x)) * smoothstep(1., .2, abs(vQ.y));
  gl_FragColor = vec4(uColor, a * vA);
  #include <colorspace_fragment>
}`;

/** The rain or snow in the air. One draw call. */
export class Falling {
  readonly mesh: THREE.InstancedMesh | THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private geo = new THREE.InstancedBufferGeometry();
  private move = new THREE.Vector3();
  private speed = new THREE.Vector3();

  constructor() {
    const r = rng(3);
    const n = MAX.high;
    this.geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute("at", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, r), 3));
    this.geo.setAttribute("kind", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 2 }, r), 2));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: {
        uMove: { value: this.move }, uSize: { value: new THREE.Vector3(34, 20, 34) }, uFallDir: { value: new THREE.Vector3(0, -1, 0) }, uTime: { value: 0 }, uShare: { value: 1 },
        uSnow: { value: 0 }, uPixel: { value: 0.001 }, uColor: { value: new THREE.Color("#DDE6EE") },
      },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    this.mesh.name = "falling";
    this.quality("high");
  }
  quality(q: Quality) {
    this.geo.instanceCount = MAX[q];
  }
  set(w: Weather, time: TimeOfDay) {
    const snow = w.sky === "snow";
    this.mesh.visible = w.fall > 0.01;
    this.speed.set(w.wind[0] * (snow ? 0.8 : 0.6), snow ? -1.7 : -11, w.wind[2] * (snow ? 0.8 : 0.6));
    const u = this.mat.uniforms;
    (u.uFallDir.value as THREE.Vector3).copy(this.speed).normalize();
    u.uSnow.value = snow ? 1 : 0;
    u.uShare.value = clamp(w.fall, 0, 1);
    (u.uColor.value as THREE.Color).set(time === "night" ? (snow ? "#EEF3FA" : "#C9D6E4") : snow ? "#FFFFFF" : "#CDD6DC");
  }
  update(dt: number, camera: THREE.PerspectiveCamera, height: number) {
    if (!this.mesh.visible) return;
    this.move.addScaledVector(this.speed, dt);
    const s = (this.mat.uniforms.uSize.value as THREE.Vector3);
    this.move.set(this.move.x % (s.x * 1000), this.move.y % (s.y * 1000), this.move.z % (s.z * 1000));
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, height);
  }
  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

export interface Air {
  top: string;
  low: string;
  glow: string;
  fog: THREE.Color;
  near: number;
  far: number;
}
/** Sky and haze for a time of day and weather. */
const ONE: Record<TimeOfDay, readonly [number, number, number]> = { day: [1, 0, 0], dusk: [0, 1, 0], night: [0, 0, 1] };
/** How grey the light is: 0 with the sun out, near 1 under a solid lid of cloud. */
export const softOf = (w: Weather): number => { const c = clamp(((w.cloud ?? { clear: 0.2, wind: 0.35, cloudy: 0.8, fog: 0.9, rain: 1, snow: 1 }[w.sky]) - 0.42) / 0.45, 0, 1) * 0.85; return w.sky === "rain" || w.sky === "snow" ? Math.max(c, 0.55 + 0.3 * w.fall) : c; };
/** Between day, dusk and night: the light changes little by little while a game goes on. */
export function airFor(time: TimeOfDay, w: Weather, dome: boolean, blend: readonly [number, number, number] = ONE[time]): Air {
  const parts = (["day", "dusk", "night"] as const).map((t, i) => [airAt(t, w, dome), blend[i]] as const).filter(([, k]) => k > 0.004);
  if (parts.length === 1) return parts[0][0];
  const total = parts.reduce((n, [, k]) => n + k, 0);
  const col = (f: (a: Air) => THREE.Color) => { const c = new THREE.Color(0, 0, 0); for (const [a, k] of parts) { const x = f(a); c.r += (x.r * k) / total; c.g += (x.g * k) / total; c.b += (x.b * k) / total; } return c; };
  const hex = (f: (a: Air) => string) => `#${col((a) => new THREE.Color(f(a))).getHexString()}`;
  const num = (f: (a: Air) => number) => parts.reduce((n, [a, k]) => n + (f(a) * k) / total, 0);
  return { top: hex((a) => a.top), low: hex((a) => a.low), glow: hex((a) => a.glow), fog: col((a) => a.fog), near: num((a) => a.near), far: num((a) => a.far) };
}
function airAt(time: TimeOfDay, w: Weather, dome: boolean): Air {
  if (dome) return { top: "#0B0D10", low: "#14181C", glow: "#1B2026", fog: new THREE.Color("#1A1F24"), near: 120, far: 900 };
  const grey = w.sky === "fog" ? 1 : clamp(softOf(w) * 1.12, 0, 1);
  const base = {
    day: ["#2F6FB5", "#A9C9E2", "#E8EEF0", "#7C8791", "#B4BCC1", "#C9CED1"],
    dusk: ["#1E2F55", "#8A6A78", "#F0A065", "#2F3643", "#6A6A72", "#8D837E"],
    night: ["#050914", "#101A2C", "#2A3345", "#0B0E14", "#1B212A", "#2C323B"],
  }[time];
  const c = (i: number) => new THREE.Color(base[i]).lerp(new THREE.Color(base[i + 3]), grey);
  // Heat washes the sky out and yellows the haze; a hard frost makes it deep and clean.
  const heat = w.heat ?? 0;
  if (heat && time !== "night") base[1] = `#${new THREE.Color(base[1]).lerp(new THREE.Color("#E3D3AC"), heat * 0.6).getHexString()}`;
  // A thunderhead is darker than any other cloud.
  if (w.thunder) for (const i of [3, 4, 5]) base[i] = `#${new THREE.Color(base[i]).multiplyScalar(time === "night" ? 0.8 : 0.5).getHexString()}`;
  const fog = c(1).lerp(c(2), 0.35);
  if (time === "night") fog.lerp(new THREE.Color("#5B6673"), 0.3 * w.fog + 0.08);
  return { top: `#${c(0).getHexString()}`, low: `#${c(1).getHexString()}`, glow: `#${c(2).getHexString()}`, fog, near: mix(240, 6, w.fog ** 0.4), far: 1 / mix(1 / 2400, w.sky === "fog" ? 1 / 82 : 1 / 125, w.fog) };
}
