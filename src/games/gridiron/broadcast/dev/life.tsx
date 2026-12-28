/** Dev only: two plays in a row with everything between them. ?life=1&seed=3&skip=2; drive it with gridironRun(seconds), __next() and __scene(cue). */
import { useMemo, useState } from "react";
import type { Root } from "react-dom/client";
import { physicsPlay, type Options, type Snap } from "../../gmPhysics";
import { createGame } from "../../gmEngine";
import { dayOf } from "../../gmSky";
import { airOf } from "../../gmSnap";
import { weatherOn } from "../../field3d/weather";
import type { SceneCue } from "../../field3d/scenePlan";
import { bodyOfMan } from "../../gmGear";
import { PRESETS } from "../../gmMotion";
import { defenseUnit, offenseUnit } from "../../sim/fast/lineups";
import type { UnitCue } from "../../field3d/between";
import type { Career } from "../../gmTypes";
import { PlayRoom } from "../../sim/client";
import { YARD } from "../../sim/physics/units";
import { headLook } from "../../gmCoachLook";
import { PlayField } from "../PlayField";

export async function life(root: Root, q: URLSearchParams, c: Career) {
  const [home, away] = [c.teams[Number(q.get("home") ?? 0)], c.teams[Number(q.get("away") ?? 1)]];
  // ?stance=powerlifter: every quarterback stands like that.
  const own = q.get("stance") && PRESETS.find((m) => m.id === q.get("stance"));
  if (own) for (const p of Object.values(c.players)) if (p.pos === "QB") p.motion = own.motion;
  const g = createGame({ home, away, players: c.players, seed: Number(q.get("seed") ?? 3), rules: c.rules });
  const room = new PlayRoom();
  let prev: Options["prev"] = null;
  const list: Array<{ s: Snap; spot: { losX: number; firstX: number; dir: 1 | -1; ballZ: number; down: number; dist: number; playClock: null }; off: 0 | 1 }> = [];
  for (let i = 0; i < 30 && list.length < 3; i++) {
    const s = await physicsPlay(g, {}, undefined, { room, week: 3, prev });
    if (!s?.rec) continue;
    prev = s.script ? { spec: s.rec.spec, script: s.script } : null;
    if (!s.film || (s.rec.spec.special && !(q.has("kicks") && !list.length)) || (list.length === 1 && q.has("kicks") && s.rec.spec.offTeam === list[0].s.rec!.spec.offTeam && s.rec.spec.special) || (!q.has("kicks") && list.length === 0 && i < Number(q.get("skip") ?? 2))) continue;
    if (q.has("kicks") && !list.length && !s.rec.spec.special) continue;
    const p = s.rec.spec;
    const x = (yd: number) => (p.dir > 0 ? 10 + yd : 110 - yd) * YARD;
    list.push({ s, off: p.offTeam === home.id ? 0 : 1, spot: { losX: x(p.los), firstX: x(p.firstDownAt), dir: p.dir, ballZ: (p.dir > 0 ? p.ballY! : 160 / 3 - p.ballY!) * YARD, down: s.rec.down, dist: s.rec.dist, playClock: null } });
  }
  const sky = (q.get("wx") as never) ?? "Clear";
  const weather = weatherOn(dayOf(sky, Number(q.get("day") ?? 9), 3), airOf(sky, 5, 3));
  function Page() {
    const [n, set] = useState(0);
    const [ended, end] = useState(false);
    const [introOn, setIntro] = useState(true);
    const [show, present] = useState<never>(null as never);
    const [scene, cue] = useState<SceneCue | null>(null);
    const it = list[n];
    const spot = useMemo(() => (ended ? list[n + 1] : list[n]).spot, [n, ended]);
    Object.assign(window, { __next: () => { set((v) => v + 1); end(false); cue(null); }, __scene: (s: SceneCue | null) => cue(s), __ended: ended, __show: (s: never) => present(s), __intro: (v: boolean) => setIntro(v), __n: n });
    const after = list[n + 1];
    const unit = useMemo<UnitCue | null>(() => {
      if (!ended || !after || (!it.s.rec!.spec.special && after.off === it.off)) return null;
      const men = [...offenseUnit(g, after.off, "11").players, ...defenseUnit(g, after.off === 0 ? 1 : 0, "Base").players];
      return { key: `${n}`, ...(q.has("huddled") ? { huddled: true } : {}), offense: after.off, men: men.map((p) => ({ ...bodyOfMan(p) })) };
    }, [ended, n]); // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div className="gr-app"><div className="gr-gameday gd"><div className="gd-main"><div className="gd-stage"><PlayField film={it.s.film} filmed look={{ coaches: [headLook(c, home), headLook(c, away)], home, away, weather, time: (q.get("time") as never) ?? "day", camera: (q.get("cam") as never) ?? "behind", preset: "standard", quality: (q.get("quality") as never) ?? "medium", situation: spot, offense: (ended ? list[n + 1] : it).off, marks: [], routes: true, stars: true, waiting: ended && !q.has("free"), covered: 100, minutes: 20, alive: true, show, scene, unit, intro: unit && introOn ? 6800 : undefined, hurry: q.has("hurry") }}
        onLost={() => console.error("lost")} script={it.s.script} teams={{ left: home, right: away }} offColors={home.colors} defColors={away.colors} losX={50} firstX={60} speed={1} paused={false} mode="broadcast" overlays={{ routes: true, coverage: false, blocks: false, names: false }} onEnd={() => end(true)} label="" /></div></div></div></div>
    );
  }
  root.render(<Page />);
  Object.assign(window, { __life: list.map((l) => l.s.rec!.text) });
}
