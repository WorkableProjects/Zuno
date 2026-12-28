/** Around the league on a map of the country: the states fly in and lock together, and the camera goes from game to game, each on a pin over the city it is played in. State shapes: us-atlas (ISC, from the U.S. Census Bureau). */
import { fit } from "../../field3d/fit";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Team } from "../../gmTypes";
import { drawCrest } from "../../field3d/paint";
import { borrow } from "../hook/studio";
import type { SegmentOf } from "../director";
import type { Theme } from "../themes";
import { eachFor, MAP_EACH, MAP_GAMES, MAP_IN } from "./mapTime";
import type { Stage } from "./parts";
import "./stands.css";

interface Country { states: Array<{ n: string; r: number[][] }>; cities: Record<string, [number, number]> }
let kept: Promise<Country> | null = null;
const country = () => (kept ??= fetch(`${import.meta.env.BASE_URL}nfl/us.json`).then((r) => { if (!r.ok) throw new Error("no map"); return r.json() as Promise<Country>; }).catch((e) => { kept = null; throw e; }));
const at = (x: number, y: number): [number, number] => [(x - 487) / 60, (y - 305) / 60];
const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };

export function CountryMap({ s, d, theme, onNone }: { s: Stage; d: SegmentOf<"league">; theme: Theme; onNone: () => void }) {
  const el = useRef<HTMLDivElement>(null), [now, setNow] = useState(-1), games = d.games.slice(0, MAP_GAMES);
  useEffect(() => {
    let gone = false;
    const loan = borrow(el.current!);
    if (!loan) { onNone(); return; }
    const { r } = loan;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100), own = new THREE.Color(theme.trim), base = own.r * 0.3 + own.g * 0.59 + own.b * 0.11 > 0.55 ? new THREE.Color("#3358F0") : own, dark = base.clone().lerp(new THREE.Color("#0a1a6a"), 0.35).multiplyScalar(0.7), pale = base.clone().lerp(new THREE.Color("#ffffff"), 0.3), sun = new THREE.DirectionalLight("#fff", 2.2), trash: Array<{ dispose: () => void }> = [];
    scene.background = new THREE.Color("#04050a"); sun.position.set(-4, 9, 5); scene.add(sun, new THREE.HemisphereLight("#fff", "#334", 1.5));
    const grid = new THREE.GridHelper(60, 40, pale, pale); (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.22; grid.position.y = -0.5; scene.add(grid);
    // The clock starts when there is a map to look at.
    const came = performance.now(); let born = came, each = MAP_EACH;
    const pieces: Array<{ g: THREE.Mesh; from: THREE.Vector3; spin: THREE.Vector3; late: number; box: THREE.Box2 }> = [], find = (abbr: string) => s.show.c.teams.find((t) => t.abbr === abbr);
    const pins = games.map((g) => {
      const c = document.createElement("canvas"); c.width = 512; c.height = 360;
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }), sprite = new THREE.Sprite(mat); sprite.center.set(0.5, 0); sprite.visible = false; sprite.renderOrder = 9; scene.add(sprite); trash.push(map, mat);
      const paint = () => {
        const p = c.getContext("2d")!, half = (t: Team | undefined, x: number, score: number, up: boolean) => { p.fillStyle = t?.colors[0] ?? "#222"; p.fillRect(x, 0, 250, 200); if (t) drawCrest(p, t, x + 125, 98, 160); p.fillStyle = up ? "#fff" : "#14181b"; p.fillRect(x, 200, 250, 82); p.fillStyle = up ? "#0c0f12" : "#fff"; p.font = "900 70px 'Saira Variable', sans-serif"; p.textAlign = "center"; p.textBaseline = "middle"; p.fillText(String(score), x + 125, 244); };
        p.clearRect(0, 0, 512, 360); half(find(g.away), 6, g.score[1], g.score[1] > g.score[0]); half(find(g.home), 256, g.score[0], g.score[0] > g.score[1]);
        p.fillStyle = "#fff"; p.beginPath(); p.moveTo(206, 286); p.lineTo(306, 286); p.lineTo(256, 356); p.fill(); map.needsUpdate = true;
      };
      return { sprite, paint, done: 0 };
    });
    let where: Record<string, [number, number]> = {}, last = -2;
    country().then((u) => {
      if (gone) return;
      where = u.cities; born = performance.now(); each = eachFor(games.length, (born - came) / 1000);
      if (!games.every((g) => where[g.home])) { onNone(); return; }
      u.states.forEach((st, i) => {
        const shapes = st.r.map((ring) => { const q = new THREE.Shape(); for (let k = 0; k < ring.length; k += 2) { const [x, y] = at(ring[k], ring[k + 1]); if (k) q.lineTo(x, -y); else q.moveTo(x, -y); } return q; });
        const geo = new THREE.ExtrudeGeometry(shapes, { depth: 0.22, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 1 }).rotateX(-Math.PI / 2), mat = new THREE.MeshStandardMaterial({ color: [dark, dark, pale, dark, pale][(i * 7) % 5], roughness: 0.55 }), g = new THREE.Mesh(geo, mat), h = Math.sin(i * 91.7) * 43758.5, k = h - Math.floor(h);
        trash.push(geo, mat); scene.add(g); geo.computeBoundingBox();
        pieces.push({ g, from: new THREE.Vector3((k - 0.5) * 16, 5 + k * 9, 4 + ((k * 7) % 1) * 7), spin: new THREE.Vector3(k * 4 - 2, k * 5 - 2.5, 2 - k * 4), late: 0.1 + ((k * 13) % 1) * 0.75, box: new THREE.Box2(new THREE.Vector2(geo.boundingBox!.min.x, geo.boundingBox!.min.z), new THREE.Vector2(geo.boundingBox!.max.x, geo.boundingBox!.max.z)) });
      });
    }, () => !gone && onNone());
    const spot = (i: number) => { const g = games[Math.min(games.length - 1, Math.max(0, i))], [x, y] = at(...(where[g.home] ?? [487, 305])); return new THREE.Vector3(x, 0.24, y); }, eye = new THREE.Vector3(), aim = new THREE.Vector3(), far = new THREE.Vector3(0, 13.5, 9), mid = new THREE.Vector3(0, 0, 0.6);
    r.setAnimationLoop((ms) => {
      const w = el.current!.clientWidth, h = el.current!.clientHeight, t = (ms - born) / 1000, n = (t - MAP_IN) / each, i = Math.floor(n), end = ease((t - MAP_IN - games.length * each) / 1.5);
      if (!w || !h) return;
      const on = t < MAP_IN || !pieces.length ? -1 : Math.min(games.length - 1, i);
      if (on !== last) { last = on; setNow(on); }
      for (const p of pieces) { const u = ease((t - p.late) / 0.75); p.g.position.copy(p.from).multiplyScalar(1 - u); p.g.rotation.set(p.spin.x * (1 - u), p.spin.y * (1 - u), p.spin.z * (1 - u)); }
      if (on >= 0) { const at0 = spot(on), up = ease((n - on) * 2.4); for (const p of pieces) if (at0.x >= p.box.min.x && at0.x <= p.box.max.x && at0.z >= p.box.min.y && at0.z <= p.box.max.y) p.g.position.y += 0.1 * up; }
      const near = (k: number, e: THREE.Vector3, a: THREE.Vector3) => { const q = spot(k); a.copy(q).add(new THREE.Vector3(0, 0.6, 0)); e.copy(q).add(new THREE.Vector3((k % 2 ? 1 : -1) * 1.5, 3.1, 4.3)); }, e0 = new THREE.Vector3(), a0 = new THREE.Vector3();
      if (on < 0) { eye.copy(far).multiplyScalar(1 - 0.06 * Math.min(1, t / MAP_IN)); aim.copy(mid); }
      else { near(on, eye, aim); if (on > 0) near(on - 1, e0, a0); else { e0.copy(far).multiplyScalar(0.94); a0.copy(mid); } const u = ease((n - on) / 0.38); eye.lerpVectors(e0, eye, u); aim.lerpVectors(a0, aim, u); eye.x += 0.25 * Math.min(1, n - on);
        // Back out over the whole country, with every score on it.
        if (end > 0) { eye.lerp(e0.copy(far).multiplyScalar(0.86), end); aim.lerp(a0.copy(mid), end); } }
      pins.forEach((p, k) => { p.sprite.visible = on >= 0 && k <= on; if (!p.sprite.visible) return; if (p.done++ % 12 === 0 && p.done < 200) p.paint(); const q = spot(k), u = Math.min(1, Math.max(0, (n - k) / 0.2)), size = ((k === on ? 1 : 0.62) * (1 - end) + 1.5 * end) * (u < 1 ? 1 + 0.35 * Math.sin(u * Math.PI) : 1) * Math.max(0.01, ease(u)); p.sprite.position.set(q.x, 0.3, q.z); p.sprite.scale.set(1.75 * size, 1.23 * size, 1); });
      fit(r, w, h); cam.aspect = w / h; cam.fov = 34 * Math.max(1, 1.3 / cam.aspect); cam.position.copy(eye); cam.lookAt(aim); cam.updateProjectionMatrix(); r.render(scene, cam);
    });
    return () => { gone = true; loan.back(); trash.forEach((x) => x.dispose()); grid.geometry.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const g = games[now];
  return (
    <div className="cm">
      <div className="cm-view" ref={el} aria-hidden="true" />
      <header><strong>{d.title}</strong>{!s.show.game.round && <span>Week {s.show.game.week}</span>}</header>
      {g && <p key={g.id}><b>{g.away} {g.score[1]}</b><b>{g.home} {g.score[0]}</b><span>{g.state}</span></p>}
    </div>
  );
}
