/** Dev only: men side by side, to compare uniforms and builds. */
import { useEffect, useRef } from "react";
import type { Root } from "react-dom/client";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { writePose } from "../../field3d/ceremonyPlan";
import { loadModels } from "../../field3d/film";
import { layersOf } from "../../field3d/layers";
import { coachWear } from "../../field3d/coachBody";
import { inventLook, PRESETS as COACHES } from "../../gmCoachLook";
import { kitOf } from "../../field3d/kit";
import { swayOf } from "../../field3d/suit";
import { PlayerView } from "../../field3d/playerView";
import { AbilityMarks } from "../../field3d/abilityMarks";
import { BADGES } from "../../gmStars";
import { wearFor } from "../../field3d/gear3d";
import { generateLeague } from "../../gmLeague";
import { logoPicture, logosReady } from "../../gmLogoImage";
import { NFL_CLUBS } from "../../nfl/clubs";
import { NFL_SETS } from "../../nfl/uniforms";
import { PART_COUNT, scaleOf } from "../../sim/physics/body";

const TEAMS = generateLeague(1).teams;
const MEN = [[70, 178, 21], [71, 195, 24], [70, 225, 28], [75, 220, 9], [77, 250, 88], [74, 245, 54], [76, 275, 95], [78, 315, 74], [76, 345, 99]] as const;
export async function wardrobe(root: Root, q: URLSearchParams) {
  const [model] = await loadModels();
  (window as never as { __tris: unknown }).__tris = async () => { const { suitFor } = await import("../../field3d/playerView"); return [false, true].map((f) => suitFor(model, f).geo.getAttribute("position").count / 3); };
  (window as never as { __zones: unknown }).__zones = async () => {
    const { suitFor } = await import("../../field3d/playerView");
    const s = suitFor(model), p = s.geo.getAttribute("rest"), out: Record<string, number[]> = {};
    for (let v = 0; v < p.count; v++) { const z = s.zones[v], x = Math.abs(p.getX(v)), y = p.getY(v), arm = z > 1.5 && z < 7.5, k = `${z}:${(arm ? Math.round(x * 25) / 25 : Math.round(y * 20) / 20).toFixed(2)}`; const b = (out[k] ??= [9, -9, 9, -9, 0]); b[0] = Math.min(b[0], arm ? y : x); b[1] = Math.max(b[1], arm ? y : x); b[2] = Math.min(b[2], p.getZ(v)); b[3] = Math.max(b[3], p.getZ(v)); b[4]++; }
    return Object.fromEntries(Object.entries(out).map(([k, b]) => [k, b.map((n) => +n.toFixed(3)).join(" ")]));
  };
  const bodies = q.get("wardrobe") === "bodies";
  const away = q.get("wardrobe") === "away";
  // ?wardrobe&nfl=KC.0,KC.1,SEA.3 : real clubs, set by set.
  const real = q.get("nfl")?.split(",").map((x) => { const [abbr, set] = x.split("."), k = NFL_CLUBS.find((t) => t.abbr === abbr)!; return { ...TEAMS[0], ...k, nfl: true, wear: Number(set), logo: { ...TEAMS[0].logo, image: { data: `nfl/${abbr}.webp` } } }; });
  if (real) { real.forEach((t) => { logoPicture(t.logo.image); const m = NFL_SETS[t.abbr][t.wear]?.crest; if (m) logoPicture({ data: `nfl/${m}.webp` }); }); await logosReady(); }
  const from = Number(q.get("from") ?? 0), n = real ? real.length : bodies ? MEN.length : Number(q.get("n") ?? 8), turn = Number(q.get("turn") ?? 0.5);
  function Row() {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
      const r = new THREE.WebGLRenderer({ canvas: ref.current!, antialias: true, preserveDrawingBuffer: true });
      r.setSize(innerWidth, innerHeight, false);
      r.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#3f6f47");
      scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.5;
      const sun = new THREE.DirectionalLight("#fff4e0", 3);
      sun.position.set(3, 5, 6);
      scene.add(sun, new THREE.HemisphereLight("#eaf2ff", "#39443c", 0.8));
      const rings = new AbilityMarks();
      scene.add(rings.group);
      for (let i = 0; i < n; i++) {
        const [heightIn, weightLb, num] = bodies ? MEN[i] : [74, 218, 10 + ((from + i) * 7) % 80];
        const team = real ? real[i] : TEAMS[bodies ? 3 : (from + i) % 32];
        const info = { team: 0 as const, num, heightIn, weightLb };
        // ?wardrobe=coach : the presets of the creator, then whoever comes up.
        const boss = q.get("wardrobe") === "coach" ? coachWear(COACHES[from + i]?.look ?? inventLook("dev", from + i), team) : null;
        const v = boss ? new PlayerView(model, { ...info, heightIn: boss.heightIn, weightLb: boss.weightLb }, boss.look, boss.key, boss.wear, q.has("fine")) : new PlayerView(model, info, { ...kitOf(team, away), crest: team }, `${away}${team.abbr}${real ? team.wear : ""}`, { ...wearFor(info), name: team.name, ...(q.has("visor") ? { gear: { ...wearFor(info).gear, visor: (["clear", "smoke", "ice"] as const)[i % 3] }, key: `v${i}` } : {}), ...(q.has("braids") ? { hair: ["#1B1410", "#5A4632", "#C9A66B"][i % 3], key: `b${i}` } : {}) }, q.has("fine"));
        const d = new Float32Array(PART_COUNT * 7 + 7);
        writePose(d, { x: 0, z: 0, yaw: 0, pose: "stand", t: 1 }, scaleOf({ heightIn, weightLb, speed: 0, strength: 0, agility: 0 }));
        d.set([6, 1.7, 0, 0, 0, 0, 1], PART_COUNT * 7);
        v.pose(d, d, 0, 0);
        // ?pull=0.03 : as if he had just stopped running.
        if (q.has("pull")) { const m = (v as never as { body: THREE.SkinnedMesh }).body.material as THREE.Material; swayOf(m).set(0, 0.004, -Number(q.get("pull")), 0.006); (v as never as { swing: { x: number } }).swing.x = 0.5; v.pose(d, d, 0, 0); swayOf(m).set(0, 0.004, -Number(q.get("pull")), 0.006); }
        // ?worn=0.8 : late in a hard game.
        if (q.has("worn")) { const w = Number(q.get("worn")), l = layersOf((v as never as { body: THREE.SkinnedMesh }).body.material as THREE.Material); l.life.w = w; l.marks.x = w; l.marks.y = w * 0.8; l.face.set(i === 1 ? 1 : 0, w * 0.8, w); if (i === 2) { l.grab.set(0.1, 1.2, 0.15, 1); l.pull.set(0.02, -0.01, 0.055); } }
        const spin = new THREE.Group();
        spin.add(v.group);
        // Bones are placed in the world by hand, so the camera goes round each man instead.
        scene.add(spin);
        v.group.visible = false;
        const w = innerWidth / n;
        const cam = new THREE.PerspectiveCamera(26, w / innerHeight, 0.1, 30);
        cam.position.set(Math.cos(turn) * (bodies ? 6 : 4.9), bodies ? 2.6 : 1.15, Math.sin(turn) * (bodies ? 6 : 4.9));
        cam.lookAt(0, bodies ? 1.15 : 0.98, 0);
        if (q.has("zoom")) { const [y, far] = q.get("zoom")!.split(":").map(Number); cam.position.set(Math.cos(turn) * far, y + far * 0.1, Math.sin(turn) * far); cam.lookAt(0, y, 0); }
        if (i === 0) r.autoClear = false;
        r.setScissorTest(true);
        r.setViewport(i * w, 0, w, innerHeight);
        r.setScissor(i * w, 0, w, innerHeight);
        v.group.visible = true;
        rings.set([{ badge: BADGES[i % BADGES.length], level: ((i % 3) + 1) as 1, name: "" }]);
        rings.update(() => v.place(), -1, -1, 3.3 + i);
        rings.group.visible = bodies;
        r.render(scene, cam);
        v.group.visible = false;
      }
      window.__ready = true;
      document.title = "drawn";
    }, []);
    return <canvas ref={ref} style={{ width: "100vw", height: "100vh", display: "block" }} />;
  }
  root.render(<Row />);
}
