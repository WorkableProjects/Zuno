/** Dev only: finds a real play of the wanted kind and puts its replay on air. ?reel=td|int|sack|big|any&seed=3&theme=...&at=4.2 */
import { OFF_CATALOG } from "../../gmPlayCatalog";
import { useMemo, useState } from "react";
import type { Root } from "react-dom/client";
import { trackPlay } from "../../gmTracking";
import { physicsPlay, type Options, type Snap } from "../../gmPhysics";
import { climateOf, dayAt, dayOf } from "../../gmSky";
import { airOf } from "../../gmSnap";
import { OUT } from "../../field3d/caught";
import { weatherOn } from "../../field3d/weather";
import { createGame } from "../../gmEngine";
import type { Career } from "../../gmTypes";
import { PlayRoom } from "../../sim/client";
import { YARD } from "../../sim/physics/units";
import { makeShow, replayOf } from "../director";
import { PlayField } from "../PlayField";
import { themeVars } from "../Scorebug";
import { SegmentLayer } from "../segments/SegmentLayer";
import { matchupColors } from "../situation";
import { conditions, getTheme, type ThemeId } from "../themes";

export async function reel(root: Root, q: URLSearchParams, c: Career) {
  const want = q.get("reel") || "any";
  const [home, away] = [c.teams[Number(q.get("home") ?? 0)], c.teams[Number(q.get("away") ?? 1)]];
  // ?hs=1: the home side plays where a high school does.
  if (q.has("hs")) Object.assign(home, { level: "hs", dome: false, market: "Small", arena: { shape: "sidelines", lower: 12, club: 0, upper: 0, dip: 0, roof: "open", facade: "brick", steel: "s", seats: "grey", seatA: "s", seatB: "a", wall: "a", lights: "towers", screens: "one", screenSize: 60, landmark: "pines", mow: "bands", grass: "natural", zones: "bare", mid: "none" } });
  const g = createGame({ home, away, players: c.players, seed: Number(q.get("seed") ?? 3), rules: c.rules });
  const room = new PlayRoom();
  let prev: Options["prev"] = null;
  let hit: Snap | null = null;
  for (let i = 0; i < 45 && g.phase !== "final"; i++) {
    // ?play=tush-push runs that play whenever there is a snap.
    const ask = q.get("play") && g.phase === "play" ? OFF_CATALOG.find((p) => p.id === q.get("play")) : undefined;
    const r = await physicsPlay(g, {}, ask && { id: ask.id, name: ask.name, call: { ...ask.call, side: 1 } } as never, { room, week: 3, prev });
    if (!r?.rec) continue;
    prev = r.script ? { spec: r.rec.spec, script: r.script } : null;
    const o = r.rec.spec.outcome;
    if (!r.film || r.rec.spec.special) continue;
    hit = r;
    if (want === "any" || (want === "td" && o.touchdown) || (want === "int" && o.kind === "interception") || (want === "sack" && o.kind === "sack") || (want === "big" && o.yards >= 18) || (want === "pass" && o.kind === "complete" && o.yards > 8)) break;
  }
  const { rec, film, script } = hit as { rec: NonNullable<Snap["rec"]>; film: NonNullable<Snap["film"]>; script: NonNullable<Snap["script"]> };
  // ?hat=1: whoever is tackled loses his helmet.
  if (q.has("hat")) { const e = film.log.events.find((x) => x.kind === "whistle" || x.kind === "sack" || x.kind === "down"); if (e) film.log.events.push({ t: e.t - 0.35, kind: "move", move: "helmetoff", who: Math.max(0, film.log.holder[Math.round((e.t - 0.4) * film.log.hz)]), clean: 1 }); }
  const track = trackPlay(film);
  const item = { ...replayOf(rec, script, "Dev replay", [], track), id: 1, queuedAt: 0 };
  const theme = getTheme((q.get("theme") as ThemeId) ?? "regular", 0, (q.get("net") as never) ?? "zuno", (q.get("tv") as never) ?? undefined);
  const show = makeShow(c, c.schedule[0], theme, conditions(g.weather, 5, 3), null);
  const s = rec.spec;
  const x = (yd: number) => (s.dir > 0 ? 10 + yd : 110 - yd);
  const sky = (q.get("wx") as never) ?? "Clear";
  // ?day=12&min=40&city=Dallas: the weather of one seed, so many minutes into the game, in one place.
  const seed = Number(q.get("day") ?? 5), min = Number(q.get("min") ?? 0);
  const skyAt = (sky: never, seed: number, min: number, city: string, hard = 0) => {
    const w = weatherOn(dayAt(dayOf(sky, seed, 3), seed, 3, min), airOf(sky, seed, 3, min), !!climateOf(city)[3]);
    return hard ? { ...w, ...(w.fall ? { fall: hard } : {}), gust: hard, ...(w.dust ? { dust: hard } : {}) } : w;
  };
  const first = weatherOn(dayAt(dayOf(sky, seed, 3), seed, 3, min), airOf(sky, seed, 3, min), !!climateOf(q.get("city") ?? "Buffalo")[3]);
  function Page() {
    const d = item.payload as Extract<typeof item.payload, { lane: "replay" }>;
    const [n, again] = useState(1);
    const [now, setNow] = useState(0), [weather, turn] = useState(first);
    // Another day without loading everything again: __sky("Snow", 9, 30, "Buffalo").
    Object.assign(window, { __sky: (...a: Parameters<typeof skyAt>) => turn(skyAt(...a)), __fresh: () => OUT.day++ });
    const seek = useMemo(() => ({ key: n, t: q.has("at") ? Number(q.get("at")) : d.pace[0].from }), [n]);
    const look = useMemo(() => ({ losX: x(s.los) * YARD, firstX: x(s.firstDownAt) * YARD, dir: s.dir, ballZ: 24, down: rec.down, dist: rec.dist, playClock: null }), []);
    Object.assign(window, { __again: () => again((v) => v + 1), __reel: { now, events: film.log.events, track, pace: d.pace, ms: item.ms, how: d.how } });
    return (
      <div className="gr-app"><div className="gr-gameday gd" style={themeVars(theme)}><div className="gd-main">
        <div className="gd-stage"><PlayField film={film} filmed look={{ home, away, weather, time: (q.get("time") as never) ?? "day", camera: (q.get("cam") as never) ?? "show", preset: "standard", quality: (q.get("quality") as never) ?? "high", situation: look, offense: s.offTeam === home.id ? 0 : 1, marks: [], routes: true, stars: true, waiting: false, covered: 40, minutes: 20, tracking: !q.has("plain") }}
          onLost={() => console.error("lost")} script={script} teams={{ left: home, right: away }} offColors={home.colors} defColors={away.colors} losX={x(s.los)} firstX={x(s.firstDownAt)} speed={1} pace={d.pace} paused={q.has("at")} mode="broadcast" overlays={{ routes: true, coverage: false, blocks: false, names: false }} seek={seek} onTime={(t) => setNow(t)} label="" /></div>
        {!q.has("bare") && <SegmentLayer key={n} item={item} stage={{ show, teams: [home, away], colors: matchupColors(home, away) }} theme={theme} reduced={false} clear="left" onSkip={() => {}} />}
      </div></div></div>
    );
  }
  root.render(<Page />);
  window.__ready = true;
}
