/** Phase 1 physics proof: pick a scene, watch it, scrub it. The play is worked out in a worker first and only played back here. */
import "./lab.css";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import ballUrl from "../field3d/models/american-football.glb?url";
import playerUrl from "../field3d/models/gridiron-player.glb?url";
import { PlayerView, type TeamLook } from "../field3d/playerView";
import { makeTurf } from "../field3d/turf";
import { frameSize, PART_FLOATS, type PlayLogEvent } from "../sim/log/playlog";
import { PART_COUNT } from "../sim/physics/body";
import { SCENES, type SceneInfo } from "../sim/physics/scenes";
import type { SimFailure, SimReply, SimRequest } from "../sim/worker";

const LOOKS: TeamLook[] = [
  { jersey: "#1E3A5F", pants: "#D8DAD4", helmet: "#1E3A5F", stripe: "#D8DAD4", number: "#F2F3EF" },
  { jersey: "#E9EAE5", pants: "#7A2B2B", helmet: "#7A2B2B", stripe: "#E9EAE5", number: "#7A2B2B" },
];
const SPEEDS: Array<[string, number]> = [["Full speed", 1], ["Half", 0.5], ["Quarter", 0.25]];
const CAMERAS = { side: "Sideline", behind: "Behind", above: "Above" } as const;
type Cam = keyof typeof CAMERAS;

const root = document.getElementById("lab")!;
root.innerHTML = `
  <main class="view"><canvas aria-label="3D view of the play. Drag to look around, scroll to zoom."></canvas>
    <div class="note"><h1></h1><p></p></div><p class="say" role="status"></p></main>
  <section class="desk" aria-label="Controls">
    <div class="row"><div class="pick" data-pick="scene" role="group" aria-label="Scene"></div><button data-act="again">New try</button></div>
    <div class="row"><button class="play" data-act="play">Pause</button>
      <label class="time"><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Time in the play" /><output>0.00 s</output></label>
      <div class="pick" data-pick="speed" role="group" aria-label="Speed"></div>
      <div class="pick" data-pick="cam" role="group" aria-label="Camera"></div>
      <button data-act="bodies" aria-pressed="false">Physics bodies</button></div>
    <p class="facts"></p>
  </section>`;
const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>("canvas");
const slider = $<HTMLInputElement>("input");
const clock = $<HTMLOutputElement>("output");
const say = $<HTMLElement>(".say");

// ---------- 3D ----------
const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
gl.shadowMap.enabled = true;
gl.toneMapping = THREE.NeutralToneMapping;
const world = new THREE.Scene();
world.background = new THREE.Color("#B9C4C4");
world.fog = new THREE.Fog("#B9C4C4", 45, 110);
world.add(new THREE.HemisphereLight("#F3F6F2", "#47603F", 1.5));
const sun = new THREE.DirectionalLight("#FFF6E4", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
sun.shadow.normalBias = 0.03;
world.add(sun, sun.target, makeTurf());
const eye = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
const loader = new GLTFLoader();
const models = Promise.all([loader.loadAsync(playerUrl), loader.loadAsync(ballUrl)]);
const ball = new THREE.Group();
world.add(ball);
void models.then(([, b]) => {
  b.scene.traverse((o) => (o.castShadow = true));
  ball.add(b.scene);
});

// ---------- State ----------
let scene: SceneInfo["id"] = "run";
let seed = 1;
let speed = 1;
let cam: Cam = "side";
let playing = true;
let bodies = false;
let now = 0;
let shown: SimReply | null = null;
let views: PlayerView[] = [];
let asked = 0;
let orbit = { yaw: 0, pitch: 0, zoom: 1 };
const focus = new THREE.Vector3();
let snap = true;

const worker = new Worker(new URL("../sim/worker.ts", import.meta.url), { type: "module" });
const ask = () => {
  asked++;
  say.textContent = "Working out the play…";
  worker.postMessage({ id: asked, scene, seed } satisfies SimRequest);
};
const failed = (what: string) => (say.textContent = `${what} could not load in this browser. Reload to try again.`);
worker.onerror = () => failed("The physics engine");
models.catch(() => failed("The player models"));
worker.onmessage = async (e: MessageEvent<SimReply | SimFailure>) => {
  const got = e.data;
  if (got.id !== asked) return;
  if ("error" in got) {
    console.error(got.error);
    failed("The physics engine");
    return;
  }
  const [p] = await models;
  if (got.id !== asked) return;
  shown = got;
  for (const v of views) world.remove(v.group);
  views = shown.log.players.map((info) => new PlayerView(p.scene, info, LOOKS[info.team], String(info.team)));
  for (const v of views) {
    v.bodies(bodies);
    world.add(v.group);
  }
  now = 0;
  snap = true;
  playing = true;
  slider.max = String((shown.log.frames - 1) / shown.log.hz);
  facts();
  paint();
};

const SAY: Partial<Record<PlayLogEvent["kind"], (e: PlayLogEvent) => string>> = {
  throw: (e) => `Throw, ${Math.round(e.value! * 2.237)} mph`,
  catch: () => "Caught",
  drop: () => "Dropped",
  contact: (e) => (e.value! > 3 ? `Hit at ${Math.round(e.value! * 2.237)} mph` : ""),
  grip: () => "Tackler has a grip",
  break: () => "Grip broken",
  down: () => "Down",
};

function facts() {
  if (!shown) return;
  const s = shown.log.frames / shown.log.hz;
  $<HTMLElement>(".facts").innerHTML = `
    <span>Physics step <b>${shown.stepMs.toFixed(2)} ms</b> (limit 4)</span>
    <span>Whole play worked out in <b>${(shown.totalMs / 1000).toFixed(2)} s</b> for ${s.toFixed(1)} s of football</span>
    <span>Seed <b>${seed}</b></span><span>Fingerprint <b>${shown.print}</b></span>
    <span>Models: <a href="https://polyfork.dev/asset/gridiron-player-9d4168">Gridiron Player by Polyfork</a> (recoloured) and <a href="https://vinish.dev/free-3d-models/">American Football by vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></span>`;
}

function group(name: string, items: Array<[string, string]>, get: () => string, set: (v: string) => void) {
  const box = $<HTMLElement>(`[data-pick="${name}"]`);
  for (const [value, label] of items) {
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset.value = value;
    b.onclick = () => {
      set(value);
      paint();
    };
    box.append(b);
  }
  return () => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === get())));
}
const marks = [
  group("scene", SCENES.map((s) => [s.id, s.name]), () => scene, (v) => {
    scene = v as SceneInfo["id"];
    shown = null;
    ask();
  }),
  group("speed", SPEEDS.map(([l, v]) => [String(v), l]), () => String(speed), (v) => (speed = Number(v))),
  group("cam", Object.entries(CAMERAS), () => cam, (v) => {
    cam = v as Cam;
    orbit = { yaw: 0, pitch: 0, zoom: 1 };
    snap = true;
  }),
];
function paint() {
  for (const m of marks) m();
  const info = SCENES.find((s) => s.id === scene)!;
  $<HTMLElement>(".note h1").textContent = info.name;
  $<HTMLElement>(".note p").textContent = info.about;
  $<HTMLElement>('[data-act="play"]').textContent = playing ? "Pause" : "Play";
  $<HTMLElement>('[data-act="bodies"]').setAttribute("aria-pressed", String(bodies));
}
const toggle = () => {
  if (shown && now >= Number(slider.max) - 0.01) now = 0;
  playing = !playing;
  paint();
};
$<HTMLElement>('[data-act="play"]').onclick = toggle;
$<HTMLElement>('[data-act="again"]').onclick = () => {
  seed++;
  shown = null;
  ask();
};
$<HTMLElement>('[data-act="bodies"]').onclick = () => {
  bodies = !bodies;
  for (const v of views) v.bodies(bodies);
  paint();
};
slider.oninput = () => {
  now = Number(slider.value);
  playing = false;
  paint();
};
let drag: [number, number] | null = null;
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  orbit.yaw -= (e.clientX - drag[0]) * 0.006;
  orbit.pitch = Math.min(1.2, Math.max(-0.25, orbit.pitch + (e.clientY - drag[1]) * 0.005));
  drag = [e.clientX, e.clientY];
};
canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  orbit.zoom = Math.min(3, Math.max(0.35, orbit.zoom * Math.exp(e.deltaY * 0.001)));
}, { passive: false });

const VIEW: Record<Cam, { yaw: number; pitch: number; far: number }> = {
  side: { yaw: 0.25, pitch: 0.14, far: 8.5 },
  behind: { yaw: -1.35, pitch: 0.24, far: 9 },
  above: { yaw: 0, pitch: 1.35, far: 24 },
};

function draw() {
  if (!shown) return;
  const { log } = shown;
  const size = frameSize(log.players.length);
  const f = Math.min(log.frames - 1, now * log.hz);
  const i = Math.min(log.frames - 2, Math.floor(f));
  const a = log.data.subarray(i * size, (i + 1) * size);
  const b = log.data.subarray((i + 1) * size, (i + 2) * size);
  const u = f - i;
  views.forEach((v, n) => v.pose(a, b, u, n * PART_COUNT * PART_FLOATS));
  const o = size - PART_FLOATS;
  ball.position.set(a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + (b[o + 2] - a[o + 2]) * u);
  ball.quaternion.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]);

  // Follow the ball where there is one in play, otherwise the middle of everyone.
  const want = new THREE.Vector3();
  const withBall = scene !== "block" && scene !== "lines";
  if (withBall) want.copy(ball.position).setY(0.95);
  else {
    for (const v of views) want.add(v.at);
    want.divideScalar(views.length).setY(0.9);
  }
  if (snap) focus.copy(want);
  else focus.lerp(want, 0.12);
  snap = false;
  const base = VIEW[cam];
  const far = base.far * orbit.zoom * (scene === "lines" ? 1.8 : scene === "catch" ? 1.15 : scene === "block" ? 0.65 : 1) * Math.max(1, 1.25 / eye.aspect);
  const yaw = base.yaw + orbit.yaw;
  const pitch = Math.min(1.5, base.pitch + orbit.pitch);
  eye.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * far, focus.y + Math.sin(pitch) * far, focus.z + Math.cos(yaw) * Math.cos(pitch) * far);
  eye.position.y = Math.max(0.3, eye.position.y);
  eye.lookAt(focus);
  sun.target.position.copy(focus);
  sun.position.set(focus.x + 9, 20, focus.z + 11);

  let words = "";
  for (const e of log.events) if (e.t <= now && now - e.t < 0.9) words = SAY[e.kind]?.(e) || words;
  say.textContent = words;
  slider.value = String(now);
  clock.textContent = `${now.toFixed(2)} s`;
  gl.render(world, eye);
}

function fit() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
  gl.setPixelRatio(Math.min(2, devicePixelRatio));
  gl.setSize(w, h, false);
  eye.aspect = w / Math.max(1, h);
  eye.updateProjectionMatrix();
}
new ResizeObserver(fit).observe(canvas.parentElement!);

let last = performance.now();
gl.setAnimationLoop((t) => {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (shown && playing) {
    now += dt * speed;
    if (now >= Number(slider.max)) {
      now = Number(slider.max);
      playing = false;
      paint();
    }
  }
  draw();
});

// For automated checks: jump straight to a scene, seed, time and camera.
Object.assign(window, {
  lab: {
    show: (s: SceneInfo["id"], n: number) => { scene = s; seed = n; shown = null; ask(); paint(); },
    seek: (t: number, c?: Cam) => { playing = false; now = t; if (c) cam = c; snap = true; draw(); paint(); },
    get ready() { return shown; },
  },
});
paint();
ask();
