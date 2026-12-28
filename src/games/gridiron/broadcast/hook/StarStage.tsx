/**
 * The stars themselves, in 3D and in what they wear on Sunday, in front of whatever the package puts behind them. The picture has no
 * background of its own. Cuts fall on the bars of the music: a new angle and a new pose at each one.
 */
import { fit } from "../../field3d/fit";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Wear } from "../../gmGear";
import { hashSeed } from "../../gmRandom";
import type { Team } from "../../gmTypes";
import { hands, writePose, type Pose } from "../../field3d/ceremonyPlan";
import { buildScreen, STUDIO } from "./sets";
import type { Package } from "./plan";
import { borrow, lights } from "./studio";
import { drawCrest } from "../../field3d/paint";
import { roomOf } from "./room";
import { forge } from "./forge";
import { drawBoth, drawWall, WALL, type Screen } from "./wall";
import { curtain } from "../../field3d/curtain";
import { loadModels } from "../../field3d/film";
import { kitOf } from "../../field3d/kit";
import { PlayerView } from "../../field3d/playerView";
import { P, PART_COUNT, scaleOf } from "../../sim/physics/body";

export interface Actor { man: { num: number; heightIn: number; weightLb: number }; wear: Wear; team: Team; away: boolean; /** The lights behind him. */ glow: [string, string]; /** What the big screen shows while he is on. */ screen?: Screen }
/** The middle of a field at night: grass with the club's mark on it, stands full of people in its colors, and the lights. */
function fieldOf(team: Team) {
  const group = new THREE.Group(), a = document.createElement("canvas"), b = document.createElement("canvas"), g = a.getContext("2d")!, s = b.getContext("2d")!;
  a.width = a.height = 1024; b.width = 2048; b.height = 512;
  const grass = new THREE.CanvasTexture(a), crowd = new THREE.CanvasTexture(b); grass.colorSpace = crowd.colorSpace = THREE.SRGBColorSpace; grass.anisotropy = 8;
  const paint = () => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#2f7a35" : "#286c2f"; g.fillRect(0, i * 128, 1024, 128); }
    g.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 4; i++) g.fillRect(0, 128 + i * 256, 1024, 7);
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.04)"; g.fillRect((i * 397) % 1024, (i * 7919) % 1024, 2, 5); }
    drawCrest(g, team, 512, 560, 620); grass.needsUpdate = true;
  };
  paint();
  const sky = s.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, "#060a14"); sky.addColorStop(0.4, "#122036"); s.fillStyle = sky; s.fillRect(0, 0, 2048, 512);
  s.fillStyle = "#0b1018"; s.fillRect(0, 170, 2048, 342);
  for (let i = 0; i < 26000; i++) { const y = 176 + ((i * 131) % 300); s.fillStyle = [team.colors[0], team.colors[1], "#d9dde2", "#1a212c", team.colors[0]][(i * 7) % 5]; s.globalAlpha = 0.45 + ((i * 13) % 50) / 100; s.fillRect((i * 977) % 2048, y, 4, 5); }
  s.globalAlpha = 1; s.fillStyle = team.colors[0]; s.fillRect(0, 300, 2048, 18); s.fillStyle = "#fff"; s.shadowColor = "#dcebff"; s.shadowBlur = 46; for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) s.fillRect(80 + i * 230 + k * 26, 120 + (i % 2) * 16, 18, 10);
  const mats = [new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }), new THREE.MeshBasicMaterial({ map: crowd, side: THREE.BackSide, fog: false }), new THREE.MeshStandardMaterial({ color: "#2b7233", roughness: 1 })], geos = [new THREE.PlaneGeometry(13, 13), new THREE.CylinderGeometry(30, 30, 15, 48, 1, true, Math.PI, Math.PI), new THREE.PlaneGeometry(90, 90)];
  const mid = new THREE.Mesh(geos[0], mats[0]), bowl = new THREE.Mesh(geos[1], mats[1]), wide = new THREE.Mesh(geos[2], mats[2]);
  mid.rotation.set(-Math.PI / 2, 0, Math.PI / 2); mid.position.set(1.6, 0.004, 0); bowl.position.y = 6.2; wide.rotation.x = -Math.PI / 2; group.add(mid, bowl, wide);
  let n = 0;
  // The club's picture may come in after the grass is painted.
  return { group, look: (_c: THREE.Camera) => { if (++n % 20 === 0 && n < 90) paint(); }, dispose: () => { for (const x of [...mats, ...geos, grass, crowd]) x.dispose(); } };
}
/** Him, in what he wears. */
export function dressed(model: THREE.Object3D, a: Actor): PlayerView {
  const t = a.team, own = t.uniform || t.logo.design || t.wear !== undefined ? `w${t.wear ?? "-"}${hashSeed("kit", JSON.stringify([t.uniform, t.logo, t.colors, t.nfl]))}` : t.colors.join("");
  const v = new PlayerView(model, { team: a.away ? 1 : 0, ...a.man }, { ...kitOf(t, a.away), crest: t }, `${a.away ? "a" : "h"}${t.id}${own}`, a.wear, true);
  v.group.visible = false;
  return v;
}
/** The palm of his right hand. */
function palmOf(d: Float32Array, k: number): [number, number, number] { const o = P.foreR * 7, [x, y, z, w] = [d[o + 3], d[o + 4], d[o + 5], d[o + 6]], r = -0.24 * k; return [d[o] + r * (1 - 2 * (y * y + z * z)), d[o + 1] + r * 2 * (x * y + z * w), d[o + 2] + r * 2 * (x * z - y * w)]; }
/** For the screenshot page: one moment, held still. */
export const held: { at: number | null } = { at: null };
/** One angle: who is in it and how, from when, and where the camera goes while it lasts. */
export interface Take { at: number; men: Array<{ who: number; pose: Pose; x: number; yaw: number; from?: number }>; /** Height, distance, how far round, height looked at, sideways: at the start and at the end. */ from: Angle; to: Angle; fov?: number; /** When his film on the big screen began, if that was before this angle. */ since?: number }
/** Draws the big screen instead of the clubs' own film: `s` seconds in, `beat` quarter notes in. */
export type Film = (c: CanvasRenderingContext2D, s: number, beat: number) => void;
/** Something else that stands in the room. */
export interface Extra { tick: (s: number) => void; dispose: () => void }
export type Angle = [high: number, far: number, round: number, look: number, side: number];

export function StarStage({ actors, takes, beat, pack = "d3", bare = false, turf, film: picked, extra, go = true, onReady, onNone }: { actors: Actor[]; takes: Take[]; /** Seconds in a quarter note. */ beat: number; /** Whose studio it is. */ pack?: Package; /** Only the men, on nothing. */ bare?: boolean; /** Out on the field instead, on this club's mark. */ turf?: Team; film?: Film; extra?: (scene: THREE.Scene) => Extra; /** The clock runs. Until then the men stand ready and nobody sees them. */ go?: boolean; onReady?: () => void; onNone: () => void }) {
  const host = useRef<HTMLDivElement>(null), now = useRef({ actors, takes, beat, go, picked, onReady, onNone }), [ready, setReady] = useState(false);
  now.current = { actors, takes, beat, go, picked, onReady, onNone };
  useEffect(() => {
    const el = host.current!, loan = borrow(el);
    if (!loan) { now.current.onNone(); return; }
    const { r } = loan;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40), { left, right, spill } = lights(scene, loan.room);
    // The studio: a dark room, a floor like black glass, and a wall that is one big screen. The floor shows the screen upside down.
    const paint = document.createElement("canvas"); paint.width = WALL.w; paint.height = WALL.h;
    const pen = paint.getContext("2d")!, film = new THREE.CanvasTexture(paint); film.colorSpace = THREE.SRGBColorSpace; film.anisotropy = 4;
    const lit3 = new THREE.MeshBasicMaterial({ map: film, toneMapped: false, side: THREE.DoubleSide }), glass = new THREE.MeshBasicMaterial({ map: film, toneMapped: false, transparent: true, opacity: STUDIO[pack].gloss, side: THREE.DoubleSide }), look = STUDIO[pack], sheets = buildScreen(look.build), studio = new THREE.Group();
    const wall = new THREE.Group(), under = new THREE.Group(), floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: look.floor, roughness: 0.28, metalness: 0.4, transparent: true, opacity: 0.8 })), place = roomOf(pack), back = new THREE.Mesh(new THREE.PlaneGeometry(84, 11.2), place.sheet), frame = new THREE.Mesh(new THREE.BoxGeometry(10.7, 5.17, 0.14), new THREE.MeshStandardMaterial({ color: "#111319", roughness: 0.5 }));
    for (const g of sheets) { wall.add(new THREE.Mesh(g, lit3)); under.add(new THREE.Mesh(g, glass)); }
    frame.visible = look.build === "slab";
    wall.position.set(-3.4, 2.78, 0); wall.rotation.y = Math.PI / 2; under.position.set(-3.4, -2.78, 0); under.rotation.y = Math.PI / 2; under.scale.y = -1; frame.position.set(-3.5, 2.78, 0); frame.rotation.y = Math.PI / 2; back.position.set(-7, 5.5, 0); back.rotation.y = Math.PI / 2; floor.rotation.x = -Math.PI / 2;
    const blobs = now.current.actors.map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.006; return m; });
    if (!bare && !turf) spill.intensity = 26;
    studio.add(under, floor, back, place.things, frame, wall, ...blobs); scene.add(studio); if (!bare) scene.background = new THREE.Color(look.room);
    const field = turf ? fieldOf(turf) : null;
    if (field) { scene.add(field.group); scene.fog = new THREE.Fog("#0b1320", 14, 46); }
    const ball = new THREE.Group(); ball.visible = false; scene.add(ball);
    const own = pack === "colossus" && !bare && !turf ? forge(scene, [now.current.actors[1]?.glow[0] ?? now.current.actors[0]?.glow[0] ?? "#8A3B1E", now.current.actors[0]?.glow[0] ?? "#33507A"]) : null, more = extra?.(scene);
    const views: PlayerView[] = [], data = now.current.actors.map(() => new Float32Array(PART_COUNT * 7 + 7)), scales = now.current.actors.map((a) => scaleOf({ heightIn: a.man.heightIn, weightLb: a.man.weightLb, speed: 0, strength: 0, agility: 0 }));
    let gone = false, lit = -1, born: number | null = null, shown = false;
    curtain.down = true;
    loadModels().then(async ([model, football]) => {
      if (gone) return;
      ball.add(football.clone());
      for (const a of now.current.actors) { const v = dressed(model, a); views.push(v); scene.add(v.group); }
      // Drawn once behind the scenes with everybody in it: the first picture is the slow one, and it must not be on air.
      try { cam.position.set(6, 1.4, 0); cam.lookAt(0, 1, 0); await r.compileAsync(scene, cam); if (gone) return; r.render(scene, cam); } catch { /* then the first picture on air is the slow one */ }
      if (gone) return;
      shown = true; setReady(true); now.current.onReady?.();
    }, () => !gone && now.current.onNone());
    const picture = (ms: number) => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h || !shown) return;
      if (born === null && now.current.go) born = ms;
      const s = import.meta.env.DEV && held.at !== null ? held.at : born === null ? 0 : Math.max(0, (ms - born) / 1000), all = now.current.takes;
      let i = 0;
      while (i < all.length - 1 && all[i + 1].at <= s) i++;
      const take = all[i], end = all[i + 1]?.at ?? take.at + 5, u = Math.min(1, Math.max(0, (s - take.at) / (end - take.at))), ease = 1 - (1 - u) ** 2, hidden = s < take.at;
      if (lit !== i) { lit = i; const g = now.current.actors[take.men[0]?.who ?? 0]?.glow ?? ["#ffffff", "#ffffff"], o = now.current.actors[take.men[take.men.length - 1]?.who ?? 0]?.glow ?? g; left.color.set(g[0]); right.color.set(take.men.length > 1 ? o[0] : g[1]); }
      const count = s / now.current.beat, cast = take.men.map((m) => now.current.actors[m.who]);
      if (field) field.look(cam);
      const [one, two] = cast.map((x) => x?.screen);
      if (now.current.picked) now.current.picked(pen, s, count); else if (one && two) drawBoth(pen, one, two, count); else if (one) drawWall(pen, one, Math.max(0, s - (take.since ?? take.at)) / now.current.beat + look.start);
      film.needsUpdate = true; spill.color.set(cast[0]?.glow[0] ?? "#fff"); studio.visible = !bare && !field && !hidden && (cast.length > 0 || !!now.current.picked); more?.tick(s); own?.tick(s); ball.visible = false;
      views.forEach((v, k) => {
        const m = take.men.find((x) => x.who === k);
        v.group.visible = !!m && !hidden; blobs[k].visible = !!m;
        if (!m) return;
        writePose(data[k], { x: 0, z: m.x, yaw: m.yaw, pose: m.pose, t: s - take.at + (m.from ?? 0) }, scales[k]);
        data[k].set([8, 1.8, m.x, 0, 0, 0, 1], PART_COUNT * 7);
        v.pose(data[k], data[k], 0, 0);
        blobs[k].position.set(0, 0.006, m.x);
        const at = s - take.at + (m.from ?? 0);
        if (m.pose === "toss" || m.pose === "reach") {
          const [x, y, z] = m.pose === "toss" ? hands(data[k], scales[k]) : palmOf(data[k], scales[k]);
          const swing = Math.sin(at * 3.4);
          ball.visible = true; ball.position.set(x + (m.pose === "toss" ? 0.06 : 0), y + (m.pose === "toss" ? 0.06 + 0.16 * (1 - swing * swing) : 0.12), z + (m.pose === "toss" ? 0.2 * swing : 0)); ball.rotation.set(at * 5, 0.4, at * 3);
        }
      });
      const at = take.from.map((x, k) => x + (take.to[k] - x) * ease) as Angle, narrow = Math.max(1, 1.25 / (w / h));
      fit(r, w, h);
      cam.aspect = w / h; cam.fov = take.fov ?? 30;
      const round = bare || field ? at[2] : at[2] * look.swing, high = bare || field ? at[0] : at[0] * look.low;
      cam.position.set(Math.cos(round) * at[1] * narrow, high, Math.sin(round) * at[1] * narrow + at[4]);
      cam.lookAt(0, at[3], at[4]); if (!bare && !field) cam.rotateZ((look.tilt * Math.PI) / 180); cam.updateProjectionMatrix();
      r.render(scene, cam);
    };
    let bad = 0;
    // One picture that goes wrong is one picture missing. Without this it would be the last one.
    r.setAnimationLoop((ms) => { try { picture(ms); bad = 0; } catch (e) { if (++bad === 1 && import.meta.env.DEV) console.error(e); if (bad > 40) { r.setAnimationLoop(null); now.current.onNone(); } } });
    return () => { more?.dispose(); own?.dispose(); field?.dispose(); film.dispose(); sheets.forEach((g) => g.dispose()); lit3.dispose(); glass.dispose(); place.dispose(); gone = true; curtain.down = false; loan.back(); views.forEach((v) => v.dispose()); };
  }, []);
  return <div ref={host} className="hk-stars" data-ready={ready || undefined} aria-hidden="true" />;
}
