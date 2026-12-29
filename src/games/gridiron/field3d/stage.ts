/** The drawing side of a game: one renderer, one scene, the lights and the stadium. Give it things to show and a camera. */
import { mainBank, wayTo } from "./lampLight";
import { gpuNow, START, type Gpu } from "./gpu";
import { GUST } from "./suit";
import { OUT } from "./caught";
import { BLOWN, SOAKED } from "./wet";
import * as THREE from "three";
import type { Shot } from "./cameras";
import { clamp, FIELD, mix, type V3, type Quality, type StadiumTeam, type TimeOfDay, STRIPES, LYING, DRENCHED, WHITEOUT } from "./look";
import { Contacts, Finish, standsAt, sunWalls } from "./finish";
import type { Sun } from "../gmSun";
import { partOf } from "../gmSun";
import { Stadium, SUN } from "./stadium";
import { Marks, type Mark, type Where } from "./marks";
import { Turf, type Situation } from "./turf";
import { YARD } from "../sim/physics/units";
import { Atmosphere } from "./atmosphere";
import { airFor, Falling, weatherFor, type Weather, softOf } from "./weather";

export interface StageOptions {
  home: StadiumTeam;
  away?: StadiumTeam;
  dome?: boolean;
  seed?: number;
  timeOfDay?: TimeOfDay;
  weather?: Weather;
  /** "auto" starts high and steps down when frames take too long. */
  quality?: Quality | "auto";
  wear?: number;
  onLost?: () => void;
}

/** What automatic quality moves through, best first. */
export const STEPS: Array<{ quality: Quality; ratio: number; shadow: number; /** Samples for smooth edges in the finished picture; left out, the picture goes straight to the screen. */ finish?: number; /** The most pixels it draws, in millions, however sharp the screen is. */ most: number }> = [
  { quality: "high", ratio: 2, shadow: 2048, finish: 4, most: 2.6 }, { quality: "high", ratio: 1.5, shadow: 2048, finish: 4, most: 2 }, { quality: "medium", ratio: 1.25, shadow: 1536, finish: 4, most: 1.7 },
  { quality: "medium", ratio: 1, shadow: 1024, finish: 2, most: 1.3 }, { quality: "low", ratio: 1.2, shadow: 1024, most: 1.5 }, { quality: "low", ratio: 0.75, shadow: 512, most: 0.9 },
];
const FIXED: Record<Quality, number> = { high: 0, medium: 2, low: 4 };

/** Drawn pixels for every pixel of the page: as sharp as the screen, up to what the step allows. A sharp laptop screen would ask for four times the work. */
export function ratioFor(w: number, h: number, screen: number, step: (typeof STEPS)[number], share = 1): number {
  const room = Math.sqrt((step.most * 1e6) / Math.max(1, w * h));
  return Math.max(0.5, Math.min(screen, step.ratio, room) * share);
}
/** How much of that a detail somebody chose himself is drawn at when the device falls behind: the picture gets softer, nothing is left out of it. */
export const SHARES = [1, 0.84, 0.7, 0.58];

/** Decides when to step down or back up from measured frame times. No drawing in here, so it can be tested. */
/** Milliseconds a picture may take before something has to give. */
const SMOOTH = 18.8;
export class Pace {
  step: number;
  private mean = 16;
  private bad = 0;
  private good = 0;
  /** Steps that turned out too heavy are not tried again. */
  private floor = 0;
  /** The first pictures: how many, and what they took. They settle where to begin, before anybody has seen it. */
  private first = { n: 0, ms: 0 };
  /** Pictures over 400 ms on end. */
  private stuck = 0;
  constructor(start = 0, readonly last = STEPS.length - 1, /** Look at the first second and jump, instead of finding out a step at a time. */ private readonly quick = false, /** Slower than this on average is too slow: about 53 pictures a second when smooth is what counts. */ private readonly slow = 24) {
    this.step = start;
  }
  /** One frame took `ms`. Returns true when the step changed. */
  frame(ms: number): boolean {
    // A tab coming back from the background is not a slow frame. Four of them on end is a device that cannot carry this at all:
    // straight to the lightest step, or it would stand there at full detail for good, with nobody able to press anything.
    if (ms > 400) {
      if (++this.stuck < 4 || this.step >= this.last) return false;
      this.stuck = 0; this.first.n = -1; this.bad = 0; this.mean = 18;
      this.floor = this.step = this.last;
      return true;
    }
    this.stuck = 0;
    if (this.quick && this.first.n >= 0) {
      // Pictures while things are still being loaded say nothing about the ones that come after.
      if (++this.first.n > 6) this.first.ms += ms;
      if (this.first.n < 22 && this.first.ms < 900) return false;
      const each = this.first.ms / Math.max(1, this.first.n - 6), by = each > 70 ? 3 : each > 42 ? 2 : each > 26 ? 1 : 0;
      this.first.n = -1;
      this.mean = 18;
      if (!by || this.step >= this.last) return false;
      this.floor = this.step = Math.min(this.last, this.step + by);
      return true;
    }
    this.mean += (ms - this.mean) * 0.08;
    this.bad = this.mean > this.slow ? this.bad + ms : 0;
    this.good = this.mean < 17.4 ? this.good + ms : 0;
    if (this.bad > 900 && this.step < this.last) {
      this.step++;
      this.floor = this.step;
      this.bad = 0;
      this.mean = 18;
      return true;
    }
    if (this.good > 20000 && this.step > this.floor) {
      this.step--;
      this.good = 0;
      return true;
    }
    return false;
  }
}

export class FieldStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.2, 3200);
  stadium!: Stadium;
  turf!: Turf;
  onLost: (() => void) | null;
  onRestored: (() => void) | null = null;
  /** Told what can be seen before every picture, by whoever would rather not draw the rest. */
  readonly cullers = new Set<(view: THREE.Frustum) => void>();
  private readonly view = new THREE.Frustum();
  private readonly sees = new THREE.Matrix4();
  /** Middle of the sharp shadows. Follows what the camera looks at unless you set it. */
  focus: THREE.Vector3 | null = null;
  /** The man everybody is looking at right now: the lens finds him, and lets go of him, in a third of a second. */
  star: { x: number; z: number } | null = null;
  /** Rain, snow or dust thick enough to hide small things: nobody misses the last pixels, and the device needs the time. */
  private heavy = false;
  private pull = 0;
  private falling = new Falling();
  readonly atmosphere = new Atmosphere();
  private marks = new Marks();
  private finish = new Finish();
  private contacts = new Contacts();
  /** Which bank the main light is, once the sun has gone. */
  private mainLamp = -1;
  private readonly way: [number, number, number] = [0, 1, 0];
  private walls: THREE.Group | null = null;
  private situation: Situation | null = null;
  private hemi = new THREE.HemisphereLight();
  private key = new THREE.DirectionalLight();
  private fill = new THREE.DirectionalLight();
  private rimLight = new THREE.DirectionalLight();
  private pace: Pace;
  /** Through SHARES, for a detail that is not automatic. */
  private share: Pace;
  readonly gpu: Gpu;
  private odd = false;
  private auto: boolean;
  private env: THREE.WebGLRenderTarget | null = null;
  private o: StageOptions;
  private weather: Weather;
  private readonly at = new THREE.Vector3();
  private time: TimeOfDay;
  private seen: ResizeObserver;
  private lost = false;
  private last = 0;
  private aim = new THREE.Vector3();
  /** The sky light before any lightning. */
  private lit = 1;

  constructor(readonly canvas: HTMLCanvasElement, o: StageOptions) {
    this.o = o;
    this.onLost = o.onLost ?? null;
    this.auto = (o.quality ?? "auto") === "auto";
    const small = Math.min(innerWidth, innerHeight) < 500;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    // Asking whether every program is all right makes the browser stop and wait for the graphics chip, in the middle of a play.
    this.renderer.debug.checkShaderErrors = !!import.meta.env?.DEV;
    this.gpu = gpuNow(this.renderer.getContext());
    const from = START[this.gpu];
    this.pace = new Pace(this.auto ? Math.max(small ? 1 : 0, from.step) : FIXED[o.quality as Quality], STEPS.length - 1, this.auto, SMOOTH);
    this.share = new Pace(from.share, SHARES.length - 1, false, SMOOTH);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = true;
    this.time = o.timeOfDay ?? "night";
    this.weather = o.weather ?? weatherFor("clear", o.seed ?? 1, o.dome);
    this.scene.fog = new THREE.Fog(0, 100, 1500);
    this.key.castShadow = true;
    Object.assign(this.key.shadow.camera, { near: 1, far: 160 });
    // Other lights fill in the shadow of this one.
    this.key.shadow.intensity = 0.8;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0003;
    this.scene.add(this.hemi, this.key, this.key.target, this.fill, this.rimLight, this.falling.mesh, this.atmosphere.group, this.marks.mesh, this.contacts.mesh);
    canvas.addEventListener("webglcontextlost", this.lose);
    canvas.addEventListener("webglcontextrestored", this.restore);
    this.build();
    this.applyStep();
    this.seen = new ResizeObserver(() => this.resize());
    this.seen.observe(canvas.parentElement ?? canvas);
    this.resize();
  }
  private lose = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.onLost?.();
  };
  private restore = () => {
    this.lost = false;
    this.light();
    this.onRestored?.();
  };
  get isLost() {
    return this.lost;
  }
  get quality(): Quality {
    return STEPS[this.pace.step].quality;
  }

  private build() {
    STRIPES.value = this.o.home.level ? 1 : 0;
    this.stadium?.dispose();
    if (this.turf) {
      this.scene.remove(this.turf.mesh);
      this.turf.dispose();
    }
    const { home, away, dome, seed } = this.o;
    this.stadium = new Stadium({ team: home, away, dome, seed, quality: this.quality, timeOfDay: this.time, weather: this.weather });
    this.turf = new Turf({ home, away, seed: seed ?? home.id, anisotropy: Math.min(16, this.renderer.capabilities.getMaxAnisotropy()) });
    if (this.o.wear !== undefined) this.turf.setWear(this.o.wear);
    this.scene.add(this.stadium.group, this.turf.mesh);
    this.turf.narrow = this.aspect < 0.8;
    this.setSituation(this.situation);
    this.light();
  }

  /** A new game: rebuilds the stadium for the home team. */
  setTeams(home: StadiumTeam, away?: StadiumTeam, more: { dome?: boolean; seed?: number } = {}) {
    this.o = { ...this.o, home, away, seed: undefined, dome: false, ...more };
    if (this.o.dome) this.weather = weatherFor("clear", this.o.seed, true);
    this.build();
  }
  setWeather(w: Weather) {
    this.weather = this.stadium.dome ? weatherFor("clear", 1, true) : w;
    this.light();
  }
  /** The real sun, when somebody keeps the time. Left out, there is one fixed sun for day and one for dusk. */
  private sky: Sun | null = null;
  /** Moves the sun. Small steps cost nothing until they add up to something you can see. */
  setSun(sun: Sun) {
    const was = this.sky;
    if (was && Math.abs(was.up - sun.up) + Math.abs(was.dir[0] - sun.dir[0]) * 40 < 0.3) return;
    this.sky = sun;
    this.time = partOf(sun);
    this.light();
  }
  private get mixed(): readonly [number, number, number] {
    return this.sky?.mix ?? ({ day: [1, 0, 0], dusk: [0, 1, 0], night: [0, 0, 1] } as const)[this.time];
  }
  /** Where the strongest light comes from: the sun while it clears the stands, the floodlights after that. */
  private get from(): V3 {
    return this.sky ? (this.sky.up > 5 ? this.sky.dir : SUN.night) : SUN[this.time];
  }
  setTime(t: TimeOfDay) {
    this.sky = null;
    this.time = t;
    this.light();
  }
  setQuality(q: Quality | "auto") {
    this.auto = q === "auto";
    this.pace = new Pace(q === "auto" ? this.pace.step : FIXED[q], STEPS.length - 1, false, SMOOTH);
    this.share = new Pace(START[this.gpu].share, SHARES.length - 1, false, SMOOTH);
    this.applyStep();
  }
  /** From the lightest picture, where it was started to see what the device can do, up to what this kind of device normally starts with. */
  open() {
    this.auto = true;
    this.pace = new Pace(Math.max(Math.min(innerWidth, innerHeight) < 500 ? 1 : 0, START[this.gpu].step), STEPS.length - 1, true, SMOOTH);
    this.applyStep();
  }
  /** Milliseconds the last picture asked for still needs until it is really there. */
  wait(): number {
    const t = performance.now(), gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now() - t;
  }
  get conditions(): Weather {
    return this.weather;
  }

  /** Lines, down and distance painted on the grass, and the chains on the sideline. Null hides the paint. */
  setSituation(s: Situation | null) {
    this.situation = s;
    this.turf.setSituation(s);
    if (s) this.stadium.setChains(s.losX, s.firstX ?? (s.dir > 0 ? 110 : 10) * YARD);
  }
  /** Rings and badges at players' feet. `where` is asked for each player's place on every frame. */
  setMarks(list: Mark[], where?: Where) {
    this.marks.set(list, where);
  }
  /** Lets the weather act on the men: breath, spray and tracks in the snow. */
  /** The look of a replay, eased in and out. */
  cinema(on: boolean, dt: number) {
    this.finish.film += ((on ? 1 : 0) - this.finish.film) * Math.min(1, dt * 5);
  }
  /** What the picture is about, for the screenshot page. */
  get aimed() { return this.aim; }
  live(where: Where, count: number, dt: number) {
    this.contacts.set(where, count);
    this.falling.on(where, count);
    // The last field to draw is the one its men are out on.
    OUT.shed = dt > 0 ? this.atmosphere.shed : null;
    this.stadium?.sidelines.breathe(dt, this.atmosphere);
    this.atmosphere.people(where, count, dt, (x, z, k, a, long, wide) => (long ? this.turf.press(x, z, long, wide!, a, 120 * k) : this.turf.track(x, z, k, a)));
  }
  /** The ball is snapped: marks fade away. */
  fadeMarks() {
    this.marks.fade();
  }

  private applyStep() {
    const s = STEPS[this.pace.step];
    this.stadium.quality(s.quality);
    this.falling.quality(s.quality);
    this.turf.setGrass(s.quality);
    this.atmosphere.quality(s.quality);
    if (this.key.shadow.mapSize.x !== s.shadow) {
      this.key.shadow.mapSize.set(s.shadow, s.shadow);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
    this.resize();
  }

  /** Sets every light, the haze and the reflections for the time of day and weather. */
  private light() {
    const dome = this.stadium.dome;
    const w = this.weather;
    const t = this.time;
    const soft = dome ? 0 : softOf(w);
    const m = this.mixed;
    /** One number, or one colour, for the light there is now. */
    const num = (day: number, dusk: number, night: number) => day * m[0] + dusk * m[1] + night * m[2];
    const col = (day: string, dusk: string, night: string) => { const c = new THREE.Color(0, 0, 0); [day, dusk, night].forEach((h, k) => { const x = new THREE.Color(h); c.r += x.r * m[k]; c.g += x.g * m[k]; c.b += x.b * m[k]; }); return c; };
    const air = airFor(t, w, dome, m);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(air.fog);
    fog.near = air.near;
    fog.far = air.far;
    this.scene.background = null;
    this.renderer.setClearColor(air.fog);
    const set = (l: THREE.DirectionalLight, c: string | THREE.Color, k: number) => {
      l.color.set(c);
      l.intensity = k;
    };
    const up = this.sky?.up ?? (t === "day" ? 51 : t === "dusk" ? 25 : -20), sunny = !dome && up > 5;
    if (dome) {
      this.hemi.color.set("#E8EEF4");
      this.hemi.groundColor.set("#A7AEAC");
      this.hemi.intensity = 1.5;
      set(this.key, "#FFFFFF", 2.5);
      set(this.fill, "#E9F0FF", 1.1);
      set(this.rimLight, "#F4F7FF", 0.9);
    } else {
      this.hemi.color.copy(col("#BBD6EF", "#8E9BC4", "#93A6C8")).lerp(new THREE.Color("#D5DDE2"), soft * m[0]);
      this.hemi.groundColor.copy(col("#878A76", "#6E5E4C", "#34463A"));
      this.hemi.intensity = num(1.25 + soft * 1.6, 1.1, 0.56);
      if (sunny) {
        // White overhead, gold in the late afternoon, copper just above the stands.
        const warm = clamp((up - 5) / 40, 0, 1), sun = new THREE.Color("#FF9A55").lerp(new THREE.Color("#FFC98A"), clamp(warm * 2.6, 0, 1)).lerp(new THREE.Color("#FFF1D6"), clamp((warm - 0.3) * 1.6, 0, 1));
        set(this.key, sun, mix(2.7, 5.7, clamp((up - 5) / 26, 0, 1)) * (1 - soft * 0.8));
      } else set(this.key, "#F8FAFF", num(2.2, 2.3, 2.5));
      set(this.fill, col("#CFE2F5", "#C8D8FF", "#DCE7FF"), num(0.35, 1.2, 1.05));
      set(this.rimLight, col("#FFFFFF", "#E6EEFF", "#E9F0FF"), num(0.7, 1.4, 2.7));
    }
    // The stands shade the field while the sun is out, longer as it goes down, from whichever side it is on.
    if (this.walls) this.remove(this.walls);
    this.walls = null;
    this.turf.setStands(null);
    if (sunny && soft < 0.45) {
      const d = this.from, high = (this.sky ? clamp(this.stadium.rim * 0.92, 18, 46) : (t === "day" ? 47 : 27) + ((this.o.seed ?? this.o.home.id ?? 0) % 5) * 2);
      const [sx, sz] = [d[0] >= 0 ? 1 : -1, d[2] >= 0 ? 1 : -1];
      this.scene.add((this.walls = sunWalls(FIELD.long, FIELD.wide, high, sx, sz)));
      const w = standsAt(FIELD.long, FIELD.wide, high);
      const off = (v: number, s: number) => s * Math.max(0.02, Math.abs(v));
      this.turf.setStands([off(d[0], sx), d[1], off(d[2], sz)], sz > 0 ? w.z : -13, w.high, sx > 0 ? w.x : -14, w.tall);
    }
    const { grade } = this.finish;
    const under = sunny && soft < 0.45;
    grade.glow = dome ? 0.45 : num(0.3, 0.6, 0.7);
    grade.contrast = dome ? 0.2 : mix(num(0.24, 0.22, 0.2), 0.1, clamp(soft * 1.5, 0, 1));
    grade.vibrance = mix(0.16, 0.05, clamp(soft * 1.5, 0, 1));
    grade.corners = dome ? 0.36 : num(0.24, 0.26, 0.36);
    grade.low.setRGB(...(dome ? [0, 0.002, 0.008] : [num(0.002, 0.016, 0), 0.004, num(0.012, 0.02, 0.02)]) as [number, number, number], THREE.LinearSRGBColorSpace);
    grade.high.setRGB(...(dome ? [0.004, 0.004, 0] : [num(0.02, 0.045, 0.002), num(0.012, 0.016, 0.006), num(-0.008, -0.02, 0.012)]) as [number, number, number], THREE.LinearSRGBColorSpace);
    this.key.shadow.intensity = under ? 0.86 : 0.8;
    // Banks of lights on the other sides of the ground.
    this.fill.position.set(-0.62, 0.62, 0.5).multiplyScalar(100);
    this.rimLight.position.set(-0.3, 0.6, -0.78).multiplyScalar(100);
    this.renderer.toneMappingExposure = dome ? 1.04 : num(1.08, 1.14, 1.08);
    this.stadium.set(t, w, this.sky ?? undefined);
    this.turf.setWeather(w.wet, w.snow, w.sky === "rain" ? w.fall : 0, dome ? 0 : w.dust ?? 0, w.sky === "snow" ? w.fall : 0);
    this.falling.set(w, t);
    this.finish.wet = w.sky === "rain" ? clamp(w.wet, 0, 1) : 0;
    SOAKED.value.set(w.sky === "rain" ? clamp(w.wet, 0, 1) : 0, w.sky === "snow" ? clamp(w.fall * 0.7 + w.snow * 0.3, 0, 0.9) : 0, w.sky === "rain" ? w.fall : 0, SOAKED.value.w);
    const grit = dome ? 0 : w.dust ?? 0;
    BLOWN.value.set(w.wind[0], w.wind[2], grit, w.snow > 0.1 ? 1 : grit > 0 ? 2 : 0);
    Object.assign(OUT, dome ? { rain: 0, snow: 0, dust: 0, wind: 0, gust: 0, wet: 0, lying: 0 } : { rain: w.sky === "rain" ? w.fall : 0, snow: w.sky === "snow" ? w.fall : 0, dust: grit, wind: Math.hypot(w.wind[0], w.wind[2]), gust: w.gust ?? 0, wet: w.sky === "rain" ? w.wet : 0, lying: w.snow });
    const heavy = !dome && Math.max(w.fall, w.dust ?? 0) > 0.6;
    if (heavy !== this.heavy) { this.heavy = heavy; this.resize(); }
    WHITEOUT.value = dome || w.sky !== "snow" ? 0 : clamp(w.fall * 0.75 + (w.gust ?? 0) * 0.35 - 0.3, 0, 1);
    LYING.value = dome ? 0 : Math.min(1, w.snow); DRENCHED.value = dome || w.sky !== "rain" ? 0 : Math.min(1, w.wet);
    GUST.value.set(dome ? 0 : w.wind[0], dome ? 0 : w.wind[2]);
    this.finish.fall.set(dome ? 0 : clamp(w.fall, 0, 1), w.sky === "snow" ? 1 : 0, clamp(w.wind[0] / 8, -2, 2), this.finish.fall.w);
    this.finish.low = dome ? 0 : clamp(0.05 + w.fog * 0.5 + w.fall * 0.22 + (w.dust ?? 0) * 0.55, 0, 0.62);
    this.finish.haze.copy(airFor(t, w, dome, this.mixed).fog);
    this.atmosphere.set(w, t);
    this.turf.setSky(t === "night" || dome ? 0 : clamp(1.3 - Math.abs((w.cloud ?? (soft ? 1 : 0.25)) - 0.5) * 2.6, 0, 1) * (1 - soft * 0.6) * (sunny ? 1 : 0.15), w.wind);
    // What the floodlights do to the ground: pools under the banks, their shine on the grass, and four shadows for every man.
    const lamps = dome ? 0.6 : clamp(m[2] + m[1] * 0.45, 0, 1);
    this.turf.setLamps(lamps);
    this.contacts.lamps = lamps;
    // The sharp shadow belongs to one bank of this stadium, and the others throw theirs beside it.
    this.contacts.banks = this.stadium.banks;
    this.contacts.main = this.mainLamp = dome || !(this.sky ? this.sky.up > 5 : this.time !== "night") ? mainBank(this.stadium.banks, FIELD.midX, FIELD.midZ, SUN.night) : -1;
    this.lit = this.hemi.intensity;
    this.reflect();
  }

  /** A small picture of the surroundings for helmets and wet grass to reflect. */
  private reflect() {
    const s = new THREE.Scene();
    const dome = this.stadium.dome;
    const air = airFor(this.time, this.weather, dome, this.mixed);
    const mats: THREE.MeshBasicMaterial[] = [];
    const geos: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, c: THREE.Color, side: THREE.Side = THREE.FrontSide) => {
      const m = new THREE.MeshBasicMaterial({ color: c, side, fog: false });
      mats.push(m);
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, m);
      s.add(mesh);
      return mesh;
    };
    add(new THREE.SphereGeometry(50, 24, 12), new THREE.Color(air.top).multiplyScalar(this.time === "day" && !dome ? 1.1 : 1), THREE.BackSide);
    add(new THREE.CylinderGeometry(40, 34, 17, 32, 1, true), new THREE.Color(air.low).multiplyScalar(dome ? 2 : this.time === "day" ? 0.6 : 0.9), THREE.BackSide);
    add(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2).translate(0, -5, 0), new THREE.Color("#2F6B3A").multiplyScalar(this.time === "day" ? 0.9 : 0.5));
    if (this.time !== "day" || dome) for (let i = 0; i < 16; i++) {
      // Eight banks, each of them two rows of lamps: what a helmet, a visor and a gold shirt give back.
      const low = i >= 8, m = add(new THREE.PlaneGeometry(low ? 5 : 6.4, 1.3), low ? new THREE.Color(13, 14, 16) : new THREE.Color(20, 21, 23));
      const a = (((i % 8) + 0.5) / 8) * Math.PI * 2;
      m.position.set(Math.cos(a) * 33, low ? 14.6 : 17.4, Math.sin(a) * 33);
      m.lookAt(0, 0, 0);
    } else {
      const m = add(new THREE.SphereGeometry(3, 12, 8), new THREE.Color(40, 36, 28));
      m.position.set(...this.from).multiplyScalar(44);
    }
    const make = new THREE.PMREMGenerator(this.renderer);
    const next = make.fromScene(s, 0.02);
    make.dispose();
    this.env?.dispose();
    this.env = next;
    this.scene.environment = next.texture;
    this.scene.environmentIntensity = this.time === "day" && !dome ? 0.5 : 0.72;
    for (const m of mats) m.dispose();
    for (const g of geos) g.dispose();
  }

  add(...things: THREE.Object3D[]) {
    this.scene.add(...things);
  }
  /** Takes things out and frees what only they used. Shapes shared with something still shown stay. */
  remove(...things: THREE.Object3D[]) {
    for (const t of things) this.scene.remove(t);
    const used = new Set<object>();
    const walk = (root: THREE.Object3D, each: (o: { dispose(): void }) => void) => root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.geometry) each(m.geometry);
      if (m.isSkinnedMesh) each(m.skeleton);
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        each(mat);
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) each(v);
      }
    });
    walk(this.scene, (o) => used.add(o));
    for (const t of things) walk(t, (o) => used.has(o) || o.dispose());
  }

  resize() {
    if (!this.stadium) return;
    const box = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    this.renderer.setPixelRatio(ratioFor(w, h, devicePixelRatio, STEPS[this.pace.step], (this.auto ? 1 : SHARES[this.share.step]) * (this.heavy ? 0.88 : 1)));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.turf.narrow !== w / h < 0.8) {
      this.turf.narrow = w / h < 0.8;
      this.turf.setSituation(this.situation);
    }
    this.camera.updateProjectionMatrix();
    this.onResize?.();
  }
  onResize: (() => void) | null = null;
  get aspect() {
    return this.camera.aspect;
  }

  /** Points the stage's own camera. */
  aimAt(s: Shot) {
    this.camera.position.set(...s.eye);
    this.aim.set(...s.target);
    this.camera.lookAt(this.aim);
    if (this.camera.fov !== s.fov) {
      this.camera.fov = s.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Draws one frame. `dt` in seconds moves the crowd, flags and rain; 0 draws a still. */
  render(shot: Shot | THREE.PerspectiveCamera, dt: number) {
    if (this.lost) return;
    const now = performance.now();
    if (dt > 0 && this.last) { if (this.auto) { if (this.pace.frame(now - this.last)) this.applyStep(); } else if (this.share.frame(now - this.last)) this.resize(); }
    this.last = dt > 0 ? now : 0;
    let cam = this.camera;
    if (shot instanceof THREE.PerspectiveCamera) {
      cam = shot;
      cam.getWorldDirection(this.aim);
      // Where the view meets the grass.
      const d = this.aim.y < -0.02 ? clamp(cam.position.y / -this.aim.y, 4, 60) : 20;
      this.aim.multiplyScalar(d).add(cam.position);
    } else this.aimAt(shot);
    this.stadium.look(cam.position, this.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)));
    this.stadium.update(dt);
    this.turf.update(dt);
    this.turf.near(cam.position, this.aim, cam.fov, dt);
    this.atmosphere.lens = cam.fov;
    this.atmosphere.update(dt, this.aim, (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, this.renderer.domElement.height));
    const bolt = this.atmosphere.flash;
    this.hemi.intensity = this.lit + bolt * 2.2;
    this.stadium.flash(bolt);
    this.marks.update(dt, this.situation?.dir ?? 1);
    SOAKED.value.w = this.finish.fall.w = (this.finish.fall.w + dt) % 600;
    this.finish.focus = (this.focus ? cam.position.distanceTo(this.at.set(this.focus.x, 1, this.focus.z)) : cam.position.distanceTo(this.aim)) || 20;
    this.pull += ((this.star ? 1 : 0) - this.pull) * Math.min(1, dt * 7);
    if (this.star && this.pull > 0.01) this.finish.focus += (cam.position.distanceTo(this.at.set(this.star.x, 1.2, this.star.z)) - this.finish.focus) * this.pull;
    this.falling.update(dt, cam, this.renderer.domElement.height, this.aim);
    // Shadows every other frame while things move: nobody can tell, and it is almost half of all the shapes there are to draw.
    this.odd = !this.odd;
    this.renderer.shadowMap.autoUpdate = false;
    if (this.cullers.size) {
      cam.updateMatrixWorld();
      this.view.setFromProjectionMatrix(this.sees.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const f of this.cullers) f(this.view);
    }
    if (dt === 0 || this.odd) { this.shadows(cam); this.renderer.shadowMap.needsUpdate = true; }
    const { finish } = STEPS[this.pace.step];
    if (finish) this.finish.render(this.renderer, this.scene, cam, finish);
    else this.renderer.render(this.scene, cam);
  }

  /** Fits the shadow area to what is in view: small and sharp close up, wide from the top row. */
  private shadows(cam: THREE.PerspectiveCamera) {
    const at = this.focus ?? this.aim;
    const x = clamp(at.x, -4, FIELD.long + 4);
    const z = clamp(at.z, -6, FIELD.wide + 6);
    const far = Math.hypot(cam.position.x - x, cam.position.y, cam.position.z - z);
    const half = clamp(Math.ceil((far * Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect * 0.8) * 1.5) / 6) * 6, 12, 60);
    const c = this.key.shadow.camera;
    if (c.right !== half) {
      Object.assign(c, { left: -half, right: half, top: half, bottom: -half });
      c.updateProjectionMatrix();
    }
    // Move in whole shadow pixels so edges do not crawl.
    const cell = (half * 2) / this.key.shadow.mapSize.x * 8;
    const sx = Math.round(x / cell) * cell;
    const sz = Math.round(z / cell) * cell;
    // The sun is the same everywhere on the field. A bank of lamps is not: its shadows turn and grow with the place.
    const s = this.mainLamp >= 0 ? wayTo(this.stadium.banks[this.mainLamp], sx, sz, this.way) : this.from;
    this.key.target.position.set(sx, 0, sz);
    this.key.position.set(sx + s[0] * 80, s[1] * 80, sz + s[2] * 80);
  }

  dispose() {
    this.seen.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.lose);
    this.canvas.removeEventListener("webglcontextrestored", this.restore);
    this.stadium.dispose();
    this.scene.remove(this.turf.mesh);
    this.turf.dispose();
    this.scene.remove(this.falling.mesh, this.atmosphere.group, this.marks.mesh);
    this.atmosphere.dispose();
    this.marks.dispose();
    this.finish.dispose();
    this.contacts.dispose();
    this.falling.dispose();
    this.remove(...this.scene.children.filter((c) => !(c as THREE.Light).isLight));
    this.key.shadow.dispose();
    this.env?.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
  }
}
