/** Test bed for the physics and the stadium: pick a play, a team, the weather and a camera. The play is worked out in a worker first and only played back here. */
import "./lab.css";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import ballUrl from "../field3d/models/american-football.glb?url";
import playerUrl from "../field3d/models/gridiron-player.glb?url";
import { PlayerView, type TeamLook } from "../field3d/playerView";
import { bestAngle, project, shotAt, trackOf, type CameraKind, type Preset, type ReplayAngle, type Shot, type Track } from "../field3d/cameras";
import type { Quality, TimeOfDay } from "../field3d/look";
import { readable, rng } from "../field3d/look";
import { StadiumStage, type Spot } from "../field3d/menuStage";
import { FieldStage } from "../field3d/stage";
import { weatherFor, type Sky } from "../field3d/weather";
import { BallPose, centered } from "../field3d/ballPose";
import { DEFAULT_TEAMS } from "../gmLeague";
import type { LogoSpec, Team } from "../gmTypes";
import { frameSize, PART_FLOATS, type PlayLogEvent } from "../sim/log/playlog";
import { PART_COUNT } from "../sim/physics/body";
import { SCENES, type SceneInfo } from "../sim/physics/scenes";
import type { SimFailure, SimReply, SimRequest } from "../sim/worker";

type LabTeam = Pick<Team, "id" | "city" | "name" | "abbr" | "colors" | "logo" | "market" | "dome">;
const DOMES = ["ATL", "DET", "MIN", "NO", "IND", "LV", "ARI", "HOU", "DAL", "LAS", "LAT"];
const BIG = ["NYE", "NYK", "LAS", "LAT", "DAL", "CHI", "PHI", "HOU", "SF", "WAS", "MIA", "ATL"];
const LITTLE = ["GB", "BUF", "JAX", "CAR", "NO", "CIN", "KC", "TEN"];
const SHAPES: LogoSpec["shape"][] = ["shield", "circle", "diamond", "hex", "star", "bolt"];
const TEAMS: LabTeam[] = DEFAULT_TEAMS.map((t, id) => {
  const words = t.name.split(" ");
  return {
    ...t, id, logo: { shape: SHAPES[Math.floor(rng(id + 40)() * 6)], glyph: words.length > 1 ? words.map((w) => w[0]).join("") : t.name[0] },
    market: BIG.includes(t.abbr) ? "Large" : LITTLE.includes(t.abbr) ? "Small" : "Medium", dome: DOMES.includes(t.abbr),
  };
});
const lookOf = (t: LabTeam, away: boolean): TeamLook => {
  const [a, b] = t.colors;
  return away
    ? { crest: t, jersey: "#E9EAE5", pants: a, helmet: a, stripe: readable(a, b), number: readable("#E9EAE5", a) }
    : { crest: t, jersey: a, pants: readable(a, "#D8DAD4"), helmet: a, stripe: readable(a, b), number: readable(a, b) };
};
const SPEEDS: Array<[string, number]> = [["Full speed", 1], ["Half", 0.5], ["Quarter", 0.25]];
const CAMERAS = { behind: "Behind", sideline: "Broadcast", all22: "All 22", kickoff: "Kickoff", orbit: "Orbit", replay: "Best replay" } as const;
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
      <button data-act="cheer">Cheer</button>
      <button data-act="bodies" aria-pressed="false">Physics bodies</button></div>
    <div class="row picks"></div>
    <p class="facts"></p>
  </section>`;
const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>("canvas");
const slider = $<HTMLInputElement>("input");
const clock = $<HTMLOutputElement>("output");
const say = $<HTMLElement>(".say");

// ---------- 3D ----------
let home = TEAMS[19];
let away = TEAMS[13];
let sky: Sky = "clear";
let time: TimeOfDay = "night";
let quality: Quality | "auto" = "high";
let wear = 0.3;
let dome: boolean | null = null;
let spot: Spot | "" = "";
let preset: Preset = "standard";
const forced = new URLSearchParams(location.search);
if (forced.has("quality")) quality = forced.get("quality") as Quality;
const hasDome = () => dome ?? home.dome;
const setup = () => ({ home, away, dome: hasDome(), seed: home.id, timeOfDay: time, weather: weatherFor(sky, home.id, hasDome()), quality, wear });
const stage = new FieldStage(canvas, { ...setup(), onLost: () => (say.textContent = "The graphics were interrupted. They come back by themselves.") });
stage.onRestored = () => (say.textContent = "");
/** The menu backdrop runs on its own canvas, the way the game will use it. */
let menu: StadiumStage | null = null;
let free: Shot | null = null;
const loader = new GLTFLoader();
const models = Promise.all([loader.loadAsync(playerUrl), loader.loadAsync(ballUrl)]);
const ball = new THREE.Group();
const ballPose = new BallPose();
stage.add(ball);
void models.then(([, b]) => {
  b.scene.traverse((o) => (o.castShadow = true));
  ball.add(centered(b.scene));
});

// ---------- State ----------
let scene: SceneInfo["id"] = "run";
let seed = 1;
let speed = 1;
let cam: Cam = "behind";
let playing = true;
let bodies = false;
let now = 0;
let shown: SimReply | null = null;
let views: PlayerView[] = [];
let asked = 0;
let orbit = { yaw: 0.35, pitch: 0.2, zoom: 1 };
let track: Track | null = null;
let angle: ReplayAngle | null = null;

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
  track = trackOf(shown.log);
  angle = bestAngle(track);
  orbit = { yaw: 0.35, pitch: 0.2, zoom: 1 };
  dress(p.scene);
  situation();
  now = 0;
  playing = true;
  slider.max = String((shown.log.frames - 1) / shown.log.hz);
  facts();
  paint();
};

/** Down, distance and player marks, made up from where the play starts. */
function situation() {
  if (!track || !shown) return;
  const [x, , z] = track.ball;
  stage.setSituation({ losX: x, firstX: x + track.dir * 9.144, dir: track.dir, ballZ: z, down: 1, dist: 10, playClock: 12, color: home.colors[0] });
  const offense = shown.log.players.flatMap((p, i) => (p.team === 0 ? [i] : []));
  const far = offense.filter((i) => [81, 10, 17, 18, 19].includes(shown!.log.players[i].num));
  stage.setMarks([{ index: offense[offense.length - 1], kind: "star" }, ...far.map((index, n) => ({ index, kind: "receiver" as const, label: "XYABR"[n] }))], (i) => views[i]?.at ?? null);
}
/** Rearranges the 22 of the last play into a still formation, to judge the live camera. `dir` -1 drives the other way. */
function formation(dir: 1 | -1 = 1, losYd = 35, ballZ = 26.67) {
  if (!shown || shown.log.players.length < 22) return;
  const Y = 0.9144;
  const spots: Array<[number, number]> = [
    [-0.6, 16], [-0.9, -3.1], [-0.7, -1.6], [-0.85, 0], [-0.7, 1.6], [-0.9, 3.1], [-0.9, 4.7], [-1.4, 9.5], [-0.6, -15], [-5.2, 2], [-4.6, 0],
    [7, 15.5], [1, -3.6], [1, -1.2], [1, 1.2], [1, 3.8], [4.6, -2.8], [4.6, 1], [4.8, 4.8], [6, 9], [7, -14.6], [13, 0],
  ];
  const { log } = shown;
  const size = frameSize(22);
  const q = new THREE.Quaternion();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const first = log.data.slice(0, size);
  for (let f = 0; f < log.frames; f++) {
    const to = log.data.subarray(f * size, (f + 1) * size);
    to.set(first);
    for (let p = 0; p <= 22; p++) {
      const o = p * PART_COUNT * PART_FLOATS;
      const [dx, dz] = p < 22 ? spots[p] : [-0.1, 0];
      const mx = first[o];
      const mz = first[o + 2];
      for (let i = 0; i < (p < 22 ? PART_COUNT : 1); i++) {
        const k = o + i * PART_FLOATS;
        const x = to[k] - mx;
        const z = to[k + 2] - mz;
        to[k] = losYd * Y + dir * (dx * Y + x);
        to[k + 2] = ballZ * Y + dir * (dz * Y + z);
        if (p === 22) to[k + 1] = 0.12;
        if (dir < 0) {
          q.set(to[k + 3], to[k + 4], to[k + 5], to[k + 6]).premultiply(turn);
          to.set([q.x, q.y, q.z, q.w], k + 3);
        }
      }
    }
  }
  track = trackOf(log, dir);
  stage.setSituation({ losX: losYd * Y, firstX: (losYd + dir * 10) * Y, dir, ballZ: ballZ * Y, down: 1, dist: 10, playClock: 12, color: home.colors[0] });
  stage.setMarks([{ index: 9, kind: "star" }, ...[8, 0, 7, 6].map((index, n) => ({ index, kind: "receiver" as const, label: "XYAB"[n] }))], (i) => views[i]?.at ?? null);
}

/** Puts both teams in their colours. */
function dress(model: THREE.Object3D) {
  if (!shown) return;
  stage.remove(...views.map((v) => v.group));
  views = shown.log.players.map((info) => new PlayerView(model, info, lookOf(info.team ? away : home, !!info.team), `${info.team ? "a" + away.id : "h" + home.id}`));
  for (const v of views) {
    v.bodies(bodies);
    stage.add(v.group);
  }
}
/** Rebuilds the stadium after a change of team. */
async function rebuild() {
  stage.setTeams(home, away, { dome: hasDome(), seed: home.id });
  stage.setWeather(weatherFor(sky, home.id, hasDome()));
  menu?.setTeams(home, away, { dome: hasDome(), seed: home.id });
  dress((await models)[0].scene);
  situation();
  paint();
}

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
  const { calls, triangles } = stage.renderer.info.render;
  $<HTMLElement>(".facts").innerHTML = `
    <span>Physics step <b>${shown.stepMs.toFixed(2)} ms</b> (limit 4)</span>
    <span>Whole play worked out in <b>${(shown.totalMs / 1000).toFixed(2)} s</b> for ${s.toFixed(1)} s of football</span>
    <span>Drawing <b>${calls}</b> calls, <b>${Math.round(triangles / 1000)}k</b> triangles, <b>${stage.quality}</b> quality</span>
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
    free = null;
    orbit = { yaw: 0.35, pitch: 0.2, zoom: 1 };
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
$<HTMLElement>('[data-act="cheer"]').onclick = () => {
  stage.stadium.cheer(1);
  menu?.field.stadium.cheer(1);
  menu?.invalidate();
};

/** One labelled drop-down. */
function choose(label: string, items: Array<[string, string]>, get: () => string, set: (v: string) => void) {
  const l = document.createElement("label");
  l.textContent = label;
  const s = document.createElement("select");
  for (const [v, name] of items) s.add(new Option(name, v));
  s.value = get();
  s.onchange = () => set(s.value);
  l.append(s);
  $<HTMLElement>(".picks").append(l);
}
const names = TEAMS.map((t) => [String(t.id), `${t.city} ${t.name}`] as [string, string]);
choose("Home", names, () => String(home.id), (v) => ((home = TEAMS[+v]), void rebuild()));
choose("Away", names, () => String(away.id), (v) => ((away = TEAMS[+v]), void rebuild()));
choose("Weather", [["clear", "Clear"], ["cloudy", "Cloudy"], ["rain", "Rain"], ["snow", "Snow"], ["fog", "Fog"], ["wind", "Wind"]], () => sky, (v) => {
  sky = v as Sky;
  stage.setWeather(weatherFor(sky, home.id, hasDome()));
  menu?.field.setWeather(weatherFor(sky, home.id, hasDome()));
  menu?.invalidate();
});
choose("Time", [["day", "Day"], ["dusk", "Dusk"], ["night", "Night"]], () => time, (v) => {
  time = v as TimeOfDay;
  stage.setTime(time);
  menu?.field.setTime(time);
  menu?.invalidate();
});
choose("Roof", [["", "As built"], ["1", "Dome"], ["0", "Open"]], () => "", (v) => ((dome = v ? v === "1" : null), void rebuild()));
choose("Wear", [["0", "New"], ["0.3", "Used"], ["1", "Chewed up"]], () => String(wear), (v) => stage.turf.setWear((wear = +v)));
choose("Zoom", [["standard", "Standard"], ["wide", "Wide"], ["tight", "Tight"]], () => preset, (v) => (preset = v as Preset));
choose("Quality", [["auto", "Automatic"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]], () => quality, (v) => stage.setQuality((quality = v as Quality)));
choose("Menu backdrop", [["", "Off"], ["midfield", "Midfield"], ["tunnel", "Tunnel"], ["locker", "Locker room"], ["high", "Above the bowl"], ["press", "Press box"], ["kickoff", "Fly to kickoff"]], () => spot, (v) => {
  if (v === "kickoff") void menu?.flyToKickoff();
  else setSpot(v as Spot);
});
function setSpot(v: Spot | "", instant = false) {
  spot = v;
  if (!v) {
    menu?.field.canvas.remove();
    menu?.dispose();
    menu = null;
    canvas.hidden = false;
    return;
  }
  if (menu) return void menu.goTo(v, instant);
  const c = document.createElement("canvas");
  canvas.after(c);
  canvas.hidden = true;
  menu = new StadiumStage(c, { ...setup(), spot: v });
}

let drag: [number, number] | null = null;
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  if (cam !== "orbit") {
    if (cam === "replay" && angle) orbit = { yaw: angle.options.yaw!, pitch: angle.options.pitch!, zoom: 1 };
    cam = "orbit";
    paint();
  }
  orbit.yaw -= (e.clientX - drag[0]) * 0.006;
  orbit.pitch = Math.min(1.45, Math.max(-0.1, orbit.pitch + (e.clientY - drag[1]) * 0.005));
  drag = [e.clientX, e.clientY];
};
canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  orbit.zoom = Math.min(6, Math.max(0.35, orbit.zoom * Math.exp(e.deltaY * 0.001)));
}, { passive: false });

function draw(dt: number) {
  if (!shown || !track || menu) return;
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
  ballPose.pose(ball.quaternion, log, i, u);

  const { aspect } = stage;
  const shot = free ?? (cam === "replay" && angle ? shotAt("orbit", track, now, { ...angle.options, aspect }) : shotAt(cam as CameraKind, track, now, { aspect, ...(cam === "orbit" ? orbit : { zoom: orbit.zoom, preset, bottom: 64 / Math.max(300, canvas.clientHeight) }) }));

  let words = "";
  for (const e of log.events) if (e.t <= now && now - e.t < 0.9) {
    words = SAY[e.kind]?.(e) || words;
    if (playing && now - e.t < 0.05) stage.stadium.cheer(e.kind === "catch" ? 0.9 : e.kind === "contact" ? 0.5 : 0.2);
  }
  say.textContent = words;
  slider.value = String(now);
  clock.textContent = `${now.toFixed(2)} s`;
  stage.render(shot, dt);
}

let last = performance.now();
let told = 0;
// `?hold` leaves the drawing to the hooks below, so slow test machines are not kept busy.
if (!forced.has("hold")) stage.renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (shown && playing) {
    now += dt * speed;
    if (now > 0.9) stage.fadeMarks();
    if (now >= Number(slider.max)) {
      now = Number(slider.max);
      playing = false;
      paint();
    }
  }
  draw(dt);
  if (t - told > 1000) {
    told = t;
    facts();
  }
});

// For automated checks: jump straight to a scene, seed, time and camera.
Object.assign(window, {
  lab: {
    show: (s: SceneInfo["id"], n: number) => { scene = s; seed = n; shown = null; ask(); paint(); },
    seek: (t: number, c?: Cam) => { playing = false; now = t; free = null; if (c) cam = c; draw(0); paint(); },
    get ready() { return shown; },
    /** Dress the ground: any of home, away (by abbreviation), sky, time, quality, dome, wear. */
    set: async (v: { home?: string; away?: string; sky?: Sky; time?: TimeOfDay; quality?: Quality; dome?: boolean | null; wear?: number }) => {
      const find = (a: string) => TEAMS.find((t) => t.abbr === a)!;
      if (v.home) home = find(v.home);
      if (v.away) away = find(v.away);
      if (v.dome !== undefined) dome = v.dome;
      sky = v.sky ?? sky;
      time = v.time ?? time;
      wear = v.wear ?? wear;
      if (v.quality) stage.setQuality((quality = v.quality));
      if (v.home || v.away || v.dome !== undefined) await rebuild();
      await stage.turf.ready;
      stage.setTime(time);
      stage.setWeather(weatherFor(sky, home.id, hasDome()));
      stage.turf.setWear(wear);
    },
    /** Any camera at all, and one drawn picture from it. */
    look: (s: Shot | null, dt = 0) => { playing = false; free = s; draw(dt); return { ...stage.renderer.info.render, ...stage.renderer.info.memory }; },
    preset: (p: Preset) => (preset = p),
    formation, draw, stage, setSpot, project, trackOf, THREE, PlayerView, models,
    get menu() { return menu; },
    get track() { return track; },
  },
});
paint();
ask();
