/**
 * Dev page for looking at every graphic on its own. Not part of the app build (vite.config lists the pages it builds).
 *   ?show=<kind>&theme=<id>&home=0&away=1&wx=Rain&week=12   one graphic from a real seeded game
 *   ?editor=offense|defense|punt|kickret...                              the play maker
 *   ?game=coach|watch&theme=<id>                            the whole game day screen
 * window.__at(ms) freezes every animation at that moment; window.__kinds lists what can be shown.
 */
import { giveMind, type MindId } from "../../gmPersona";
import { cloneElement, useEffect, useState, type ReactElement } from "react";
import { GearTab } from "../../shell/GearTab";
import "../../shell/shell.css";
import { createRoot } from "react-dom/client";
import "../../../../styles/tokens.css";
import "../../../../styles/base.css";
import "../../../../styles/themes.css";
import "../../../../styles/a11y.css";
import "../../gridiron.css";
import "../gameday.css";
import { draftFromBuiltIn, newCustomPlayDraft } from "../../gmCustomPlays";
import { PlayEditor } from "../../plays/PlayEditor";
import { USES } from "../../sim/plan/special";
import { newCareer } from "../../gmCareer";
import type { ScheduledGame, Weather } from "../../gmTypes";
import { Playbook } from "../../screens/Playbook";
import { GameDay } from "../../screens/GameDay";
import { Ctx } from "../../screens/ui";
import { eventItem, finalEvent, rulingEvent, timeoutEvent, type BugEvent } from "../bugEvents";
import { bugState, type Seen } from "../bugState";
import { isSegment, kickoffCard, makeShow, overtime, playoffRace, pregame, sponsorRead, timeoutCard, twoMinute, unitIntro, walkOn, type OnAir } from "../director";
import type { NewItem, QItem } from "../eventQueue";
import { leagueGame, otherGames, scoreAt } from "../league";
import { Burst } from "../fx/Fx";
import { PlayField } from "../PlayField";
import { Scorebug, themeVars } from "../Scorebug";
import { Ticker } from "../segments/Stands";
import { ownStats } from "../tickers";
import { SegmentLayer } from "../segments/SegmentLayer";
import { SETTINGS_KEY } from "../settings";
import { matchupColors } from "../situation";
import type { NetworkId } from "../networks/networks";
import type { Station } from "../networks/stations";
import { conditions, getTheme as themeOf, type ThemeId } from "../themes";
import { type View } from "../view";
import { offenseUnit } from "../../sim/fast/lineups";
import { watch } from "./watch";
import { wardrobe } from "./wardrobe";
import { reel } from "./reel";
import { life } from "./life";
import { bugs } from "./bugs";
import { hud } from "./hud";

function Again({ children }: { children: ReactElement<{ n?: number }> }) {
  const [n, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); window.addEventListener("again", f); return () => window.removeEventListener("again", f); }, []);
  return cloneElement(children, { n } as object);
}
const q = new URLSearchParams(location.search);
const getTheme = (id: ThemeId, conf: 0 | 1 = 0) => themeOf(id, conf, (q.get("net") as NetworkId) ?? "zuno", (q.get("tv") as Station | null) ?? undefined);
const real = q.has("nfl") ? await import("../../nfl/league") : null;
const career = newCareer({ seed: 7, teamId: Number(q.get("user") ?? 2), coachName: "Dutch", slot: 9, ...(real ? { league: real.nflLeague(await real.loadNfl(), 7) } : {}) });
// ?powers=1: with God Mode on.
if (q.has("powers")) career.god = { on: true, since: career.year, edits: 0, noCap: false, relief: {} };
if (q.has("flags")) career.rules = { ...career.rules!, penaltyRate: 3 };
if (q.get("style")) { const { PRESETS } = await import("../../gmMotion"); for (const p of Object.values(career.players)) if (p.pos === "QB") p.motion = PRESETS.find((x) => x.id === q.get("style"))!.motion; }
if (q.has("lefty")) for (const p of Object.values(career.players)) if (p.pos === "QB") p.gear = { ...p.gear, throws: "left" };
const root = createRoot(document.getElementById("root")!);
declare global {
  interface Window {
    __at: (ms: number) => void;
    __ready: boolean;
  }
}
window.__at = (ms) => {
  for (const a of document.getAnimations()) {
    a.pause();
    a.currentTime = ms;
  }
};

if (q.has("wardrobe")) {
  // Every uniform, or a row of builds: ?wardrobe=home|away|bodies&from=0&n=8&turn=0.5
  void wardrobe(root, q);
} else if (q.has("hud")) {
  localStorage.setItem("gridiron.pad", q.get("kind") ?? "ps");
  hud(root, q);
} else if (q.has("front") || q.has("matchup") || q.has("hall")) {
  void import("./front").then((m) => m.front(root, q, career));
} else if (q.has("cards")) {
  void import("./cards").then((m) => m.cards(root, q, career, getTheme("regular")));
} else if (q.has("film")) {
  void import("./films").then((m) => m.films(root, q, career));
} else if (q.has("life")) {
  void life(root, q, career);
} else if (q.has("reel")) {
  void reel(root, q, career);
} else if (q.has("bugs")) {
  root.render(bugs(career, getTheme((q.get("theme") ?? "regular") as ThemeId), q));
} else if (q.has("arena")) {
  // Stadiums: __arena(team index, view, time, design).
  const { FieldStage } = await import("../../field3d/stage");
  const { FIELD } = await import("../../field3d/look");
  // ?arena&school=hs|college: team n is the school with n + 1 stars.
  if (q.get("school")) {
    const { makeWorld } = await import("../../rtg/world"), { COLLEGES, rollSchool, seedOf } = await import("../../rtg/schools"), { rngFor } = await import("../../gmRandom");
    const hs = q.get("school") === "hs", r = rngFor(Number(q.get("seed") ?? 4), "dev"), list = Array.from({ length: 32 }, (_, i) => { const stars = (i % 5) + 1; return { stars, s: hs ? rollSchool(r, stars) : COLLEGES.filter((x) => x.stars === stars)[Math.floor(i / 5) + Number(q.get("seed") ?? 0)] ?? COLLEGES[i] }; });
    career.teams = makeWorld({ seed: 5, year: 2027, coach: "Dev", ages: hs ? [16, 18] : [18, 22], rules: {}, schedule: [], places: list.map((x) => ({ seed: seedOf(x.s), level: 60, stars: x.stars })) }).teams;
  }
  const el = document.createElement("canvas");
  el.style.cssText = "display:block;width:100vw;height:100vh";
  document.body.replaceChildren(el);
  let stage: InstanceType<typeof FieldStage> | null = null;
  (window as never as { __arena: unknown }).__arena = async (n: number, view: string, time = "day", more: { dome?: boolean; arena?: object } = {}) => {
    const t = { ...career.teams[n], ...more }, away = career.teams[(n + 9) % 32];
    if (!stage) stage = new FieldStage(el, { home: t, away, dome: t.dome, seed: t.id, timeOfDay: (time.includes("w") ? "day" : time) as never, quality: "medium" } as never);
    else { stage.setTeams(t, away, { dome: t.dome, seed: t.id }); if (!time.includes("w")) stage.setTime(time as never); }
    if (time.includes("w")) {
      // "16.5w14c0.3r0.4": the hour, the week, clouds and rain.
      const [, h, wk, , cl, , ra] = /^([\d.]+)w(\d+)(c([\d.]+))?(r([\d.]+))?/.exec(time)!;
      const { sunAt } = await import("../../gmSun");
      const { weatherFor } = await import("../../field3d/weather");
      stage.setWeather({ ...weatherFor(ra ? "rain" : "clear", Number(wk)), cloud: Number(cl ?? 0.25), ...(ra ? { fall: Number(ra) } : {}) });
      stage.setSun(sunAt(Number(h), Number(wk), t.city, t.id));
    }
    await new Promise((r) => setTimeout(r, 250));
    (window as never as { __stage: unknown }).__stage = stage;
    const s = stage.stadium, X = FIELD.midX, Z = FIELD.midZ;
    const shot = view === "air" ? { eye: [X - 105, s.rim + 95, Z + 185], target: [X, 8, Z - 6], fov: 42 } : view === "field" ? { eye: [X - 30, 5, Z + 30], target: [X + 14, 15, Z - 40], fov: 66 } : view === "bench" ? { eye: [X - 13, 1.9, 8], target: [X + 2, 1.5, -12], fov: 46 } : view === "crowd" ? { eye: [X - 6, 6, 4], target: [X + 4, 7.5, -22], fov: 38 } : view === "roof" ? { eye: [X - 40, 4, Z + 22], target: [X + 12, 36, Z - 22], fov: 78 } : { eye: [X, 24, Z + 62], target: [X, 7, Z - 20], fov: 60 };
    for (let i = 0; i < 2; i++) stage.render(shot as never, 0.1);
    return [t.name, t.dome, s.design.roof, s.design.indoor, s.rim.toFixed(0)].join(" ");
  };
} else if (q.has("motion")) {
  // One quarterback, held still: __motion(preset id, second, left).
  const { PRESETS } = await import("../../gmMotion");
  const { wearOf } = await import("../../gmGear");
  const GearView = (await import("../../field3d/GearView")).default;
  const qb = Object.values(career.players).find((p) => p.pos === "QB" && p.teamId === Number(q.get("home") ?? 0))!;
  const root = createRoot(document.getElementById("root")!);
  (window as never as { __motion: unknown }).__motion = (id: string, at: number, left = false, how = "pocket") => root.render(
    <div className="gx-gear" style={{ display: "block", position: "relative", height: "100vh" }}><GearView man={{ num: qb.num, heightIn: 76, weightLb: 225 }} wear={wearOf(qb)} team={career.teams[qb.teamId!]} away={false} look="whole" act={{ scene: "all", at, left, how: how as never, motion: PRESETS.find((x) => x.id === id)!.motion }} /></div>);
} else if (q.has("gait")) {
  // One man, held still: __gait(preset id, scene, second).
  const { GAITS } = await import("../../gmGait");
  const { wearOf } = await import("../../gmGear");
  const GearView = (await import("../../field3d/GearView")).default;
  const p = Object.values(career.players).find((x) => x.pos === (q.get("pos") ?? "WR") && x.teamId === 0)!;
  const root = createRoot(document.getElementById("root")!);
  (window as never as { __motion: unknown }).__motion = (id: string, at: number, _l: boolean, scene = "run") => root.render(
    <div className="gx-gear" style={{ display: "block", position: "relative", height: "100vh" }}><GearView man={{ num: p.num, heightIn: 73, weightLb: 208 }} wear={wearOf(p)} team={career.teams[0]} away={false} look="whole" act={{ scene: "all", at, left: false, gait: { dials: GAITS.find((x) => x.id === id)!.gait, scene: scene as never, oneHand: scene === "catch" && id === "dancer" } }} /></div>);
} else if (q.has("gear")) {
  // One player's gear: ?gear=<index on the roster>
  const p = Object.values(career.players).filter((x) => x.teamId === career.userTeam && (!q.get("pos") || x.pos === q.get("pos")))[Number(q.get("gear") || 0)];
  root.render(<Ctx.Provider value={{ c: career, update: () => window.dispatchEvent(new Event("again")), openPlayer: () => {}, go: () => {} }}><div className="gr-app" style={{ padding: 16 }}><Again><GearTab p={p} canEdit /></Again></div></Ctx.Provider>);
  window.__ready = true;
} else if (q.has("who")) {
  // One player's page: ?who=personality
  void Promise.all([import("../../shell/PlayerPage"), Promise.resolve()]).then(([{ Personality }]) => {
    const p = Object.values(career.players).filter((x) => x.teamId === career.userTeam && x.persona!.length > 1).sort((a, b) => b.attrs.awr - a.attrs.awr)[0];
    giveMind(p, "grudge", 9, { team: 4 });
    root.render(<Ctx.Provider value={{ c: career, update: () => window.dispatchEvent(new Event("again")), openPlayer: () => {}, go: () => {} }}><div className="gx" data-section="club" style={{ overflow: "auto", height: "100vh", display: "block", padding: 20 }}><Again><Personality p={p} mine /></Again></div></Ctx.Provider>);
    window.__ready = true;
  });
} else if (q.has("fx")) {
  // Stills of the drawn effects: ?fx=covers | bursts
  void Promise.all([import("../fx/covers"), import("../fx/bursts"), import("../marks"), import("../themes"), import("../fx/network")]).then(([cv, bu, mk, th, nf]) => {
    const box = document.createElement("div");
    box.style.cssText = "display:grid;grid-template-columns:repeat(5,1fr);gap:4px;background:#333";
    document.body.replaceChildren(box);
    const kinds = ["touchdown", "touchdown", "touchdown", "touchdown", "interception", "field-goal", "big-play", "safety", "final"] as const;
    const rows = q.get("fx") === "season" ? th.THEME_IDS.map((id) => ({ theme: th.getTheme(id, 0, "zuno", (q.get("tv") as Station | null) ?? undefined), kind: "touchdown" as const, take: 1 })) : q.get("fx") === "bursts" ? kinds.map((kind, take) => ({ theme: th.getTheme(take === 0 ? "christmas" : take === 2 ? "halloween" : take === 3 ? "stpatricks" : "regular", 0, (q.get("net") as NetworkId) ?? "zuno", (q.get("tv") as Station | null) ?? undefined), kind, take })) : (["regular", "christmas", "halloween", "thanksgiving", "stpatricks", "july4", "wildcard", "divisional", "conference", "bowl"] as const).map((id) => ({ theme: th.getTheme(id, 0, (q.get("net") as NetworkId) ?? "zuno", (q.get("tv") as Station | null) ?? undefined), kind: null, take: 0 }));
    for (const r of rows) for (const at of r.kind ? [0.35, 0.8, 1.4, 2.4, 4] : [0.16, 0.28, 0.44, 0.74, 0.88]) {
      const c = document.createElement("canvas");
      [c.width, c.height] = [480, 270];
      c.style.cssText = "width:100%;background:linear-gradient(#5c7fa8 40%,#3d7a3f 40%)";
      box.append(c);
      const x = c.getContext("2d")!;
      x.scale(0.375, 0.375);
      const k = { w: 1280, h: 720, r: cv.seeds(400, 20261), shape: mk.ORNAMENT[r.theme.id] ? new Path2D(mk.ORNAMENT[r.theme.id]) : null, p: { a: "#0B5B3F", b: "#1D3E9E", trim: r.theme.trim, trim2: r.theme.trim2, flag: r.theme.flag, ink: r.theme.ink, paper: r.theme.plate }, theme: r.theme.id };
      const own = r.theme.tv ?? (r.theme.net === "zuno" ? undefined : r.theme.net);
      if (r.kind && own) nf.drawNetBurst(own, x, { kind: r.kind, take: r.take, dir: 1, theme: r.theme.id }, at, 7.4, k);
      else if (r.kind) bu.drawBurst(x, { kind: r.kind, take: r.take, dir: 1, theme: r.theme.id }, at, 7.4, k);
      else cv.drawCover(x, r.theme.wipe, at, k, own && nf.NET_COVER[own]);
    }
    window.__ready = true;
  });
} else if (q.has("god")) {
  // God Mode on its own: ?god=players|teams
  void import("../../shell/GodScreen").then(({ GodScreen }) => {
    career.god = { ...(career.god ?? {}), on: true } as typeof career.god;
    root.render(<Ctx.Provider value={{ c: career, update: () => window.dispatchEvent(new Event("again")), openPlayer: () => {}, go: () => {} }}><div className="gx" data-section="god" style={{ overflow: "auto", height: "100vh", display: "block" }}><Again><GodScreen /></Again></div></Ctx.Provider>);
    window.__ready = true;
  });
} else if (q.has("book")) {
  // The playbook library.
  root.render(<Ctx.Provider value={{ c: career, update: () => window.dispatchEvent(new Event("again")), openPlayer: () => {}, go: () => {} }}><div className="gr-app"><Again><Playbook /></Again></div></Ctx.Provider>);
  window.__ready = true;
} else if (q.has("editor")) {
  // The play maker on its own: ?editor=offense|defense
  const kind = USES.find((u) => u === q.get("editor"));
  const unit = kind ? "special" as const : q.get("editor") === "defense" ? "defense" as const : "offense" as const;
  root.render(<div className="gr-app"><PlayEditor draft={{ ...(q.get("from") ? draftFromBuiltIn(q.get("from")!)! : newCustomPlayDraft(unit, [], kind)), name: "Test play" }} customs={[]} career={career} onSave={() => {}} onCancel={() => {}} /></div>);
  window.__ready = true;
} else if (q.get("game")) {
  if (q.has("flags")) career.rules = { ...career.rules, penaltyRate: Number(q.get("flags") || 6) } as typeof career.rules;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...(q.get("part") ? { part: q.get("part") } : {}), level: q.get("level") ?? "full", quick: q.has("quick"), network: q.get("net") ?? "auto", station: q.get("tv") ?? "auto", field: q.has("flat") ? "2d" : "3d" }));
  const mine = career.schedule.filter((x) => x.home === career.userTeam || x.away === career.userTeam);
  const g = mine[Number(q.get("n") ?? 0)];
  const side = q.get("game") === "coach" ? (g.home === career.userTeam ? 0 : 1) : null;
  root.render(
    <Ctx.Provider value={{ c: career, update: () => {}, openPlayer: () => {}, go: () => {} }}>
      <div className="gr-app"><GameDay game={g} userSide={side} onDone={(s) => { document.title = `done ${s.score.join("-")}`; }} /></div>
    </Ctx.Provider>,
  );
  window.__ready = true;
} else {
  const kind = q.get("show") ?? "touchdown";
  const id = (q.get("theme") ?? "regular") as ThemeId;
  const [home, away] = [Number(q.get("home") ?? 0), Number(q.get("away") ?? 1)];
  const round = ({ wildcard: "WC", divisional: "DIV", conference: "CONF", bowl: "BOWL" } as const)[id as "bowl"];
  const theme = getTheme(id, career.teams[home].conf);
  const week = Number(q.get("week") ?? (round ? { WC: 19, DIV: 20, CONF: 21, BOWL: 22 }[round] : 1));
  if (week > 1 && !round) for (const g of career.schedule) if (g.week < week) g.result = { ...({} as NonNullable<ScheduledGame["result"]>), score: leagueGame(career, g).final };
  const base: ScheduledGame = { id: 990001, week, home, away, round, neutral: round === "BOWL" };
  let hit: { item: NewItem<OnAir>; view: View; seen: Seen } | null = null;
  const inline = q.get("size");
  for (let seed = Number(q.get("seed") ?? 1); seed < 400 && !hit; seed++) {
    const take = (items: NewItem<OnAir>[], view: View, seen: Seen) => {
      const i = items.find((x) => x.payload.kind === kind && (!inline || !isSegment(x.payload)));
      // ?stats : numbers for a replay whose play had none worth showing.
      if (i && q.has("stats") && i.payload.kind === "replay") (i.payload as { stats: unknown }).stats = [["speed", "Top speed", "20.9", "mph", 0.72], ["throw", "Air distance", "46", "yds", 0.45], ["sep", "Separation", "2.1", "yds", 0.2]].map(([key, label, value, unit, rare]) => ({ key, label, value, unit, rare, at: 0.2 }));
      if (i && !hit && (kind !== "touchdown" || (i.payload as BugEvent).detail)) hit = { item: i, view, seen };
    };
    const out = watch(career, base, { seed: seed * 977, playoff: !!round, neutral: base.neutral }, "full", false, (b) => take(b.items, b.view, b.to), (_d, items, v, s) => take(items, v, s), theme);
    // Somebody to tell a story about, whatever teams were asked for.
    if (kind === "stories") [["grudge", base.home, base.away], ["last-ride", base.away, base.home], ["hot", base.home, base.away]].forEach(([id, team, foe], n) => { const p = Object.values(career.players).filter((x) => x.teamId === team && x.pos === (["QB", "MLB", "WR"] as const)[n]).sort((a, b) => b.attrs.awr - a.attrs.awr)[0]; for (const k in p.attrs) p.attrs[k as "spd"] = Math.max(80, p.attrs[k as "spd"]); giveMind(p, id as MindId, 9, { team: foe as number }); });
    const show = makeShow(career, base, theme, conditions(out.g.weather, 5, week), null);
    const end: Seen = { ...out.view.plays[out.view.plays.length - 1].after!, timeouts: [2, 1], challenges: [2, 2], periodOver: false, phase: "final", quarter: out.g.quarter, clock: 0, score: out.view.score };
    const late: Seen = { ...end, phase: "play", quarter: 4, clock: 120, down: 2, dist: 7, ballOn: 38, poss: 1, score: [20, 17] };
    const made: Record<string, () => NewItem<OnAir> | undefined> = {
      final: () => eventItem(finalEvent(end, out.view)),
      timeout: () => eventItem(timeoutEvent(1, 1, out.view)),
      "timeout-card": () => timeoutCard(show, { ...late, clock: 43 }, 1, 1, "full")[0],
      ruling: () => eventItem(rulingEvent("Call overturned", `${career.teams[away].name} challenged. The ruling on the field was catch. After review: incomplete pass.`, 1)),
      "two-minute": () => twoMinute(show, out.view, late, "full")[0],
      receive: () => kickoffCard(show, 0, "full").find((x) => (x.payload as { kind?: string }).kind === "receive"),
      booth: () => kickoffCard(show, 0, "full").find((x) => (x.payload as { kind?: string }).kind === "booth"),
      five: () => pregame(show, out.view, "full").filter((x) => (x.payload as { kind?: string }).kind === "five")[Number(q.get("turn") ?? 0)],
      // A new league has no rookies yet, so some of the club stand in for them.
      "draft-class": () => ({ rank: 0, ms: 7400, hold: true, payload: { kind: "draft-class", lane: "show", side: 0, year: career.year, say: "", rows: Object.values(career.players).filter((p) => p.teamId === home).slice(0, 7).map((p, n) => ({ round: n + 1, pick: n * 32 + 9, name: `${p.first} ${p.last}`, pos: p.pos, school: p.college })) } }),
      stakes: () => pregame(show, out.view, "full").find((x) => (x.payload as { kind?: string }).kind === "stakes"),
      stories: () => pregame(show, out.view, "full").find((x) => (x.payload as { kind?: string }).kind === "stories"),
      race: () => ({ rank: 0, ms: 5600, hold: true, payload: playoffRace(show)! }),
      overtime: () => overtime(show, out.view, 5, 0, "full")[0],
      unit: () => { const u = offenseUnit(out.g, 1, "11"); return unitIntro(show, 1, u.players.map((p, i) => ({ id: p.id, slot: u.roles[i], num: p.num, name: p.last, rating: p.attrs.awr }))); },
      walkon: () => walkOn(show, out.view, 1, { ...late, ballOn: 25 }, otherGames(career, { ...career.schedule[0], week }).slice(0, 8).map((g) => scoreAt(leagueGame(career, { ...g, result: undefined } as never), 1900)), Number(q.get("turn") ?? 0)),
      sponsor: () => ({ rank: 0, ms: 4200, hold: true, payload: sponsorRead(show) }),
      coin: () => pregame(show, out.view, "full").find((x) => (x.payload as { kind?: string }).kind === "coin"),
      trophy: () => pregame(show, out.view, "full")[0],
      league: () => ({ rank: 0, ms: 5000, hold: true, payload: { kind: "league", lane: "show", title: "Around the league", say: "", games: otherGames(career, { ...career.schedule[0], week }).slice(0, 15).map((g) => scoreAt(leagueGame(career, { ...g, result: undefined }), 1500)) } }),
    };
    if (!hit && made[kind]) {
      const i = made[kind]();
      if (i) hit = { item: i, view: out.view, seen: kind === "final" ? end : late };
    }
    if (kind === "none") hit = { item: { rank: 0, ms: 1, hold: false, payload: null as never }, view: out.view, seen: { ...late, quarter: Number(q.get("q") ?? 2), clock: Number(q.get("clock") ?? 512) } };
  }
  const found = hit!;
  const teams = found.view.teams;
  const wx = (q.get("wx") ?? "Clear") as Weather;
  const cond = conditions(wx, 5, week);
  const show = makeShow(career, base, theme, cond, null);
  const item = kind === "none" ? null : ({ ...found.item, id: Number(q.get("take") ?? 1), queuedAt: 0 } as QItem<OnAir>);
  const colors = matchupColors(teams[0], teams[1]);
  const seg = item && isSegment(item.payload);
  const full = seg && ["trophy", "hook", "open", "stakes", "keys", "lineup", "toss", "holiday", "walkout", "tradition"].includes(kind);
  const reduced = q.has("reduced");
  root.render(
    <div className="gr-app">
      <div className="gr-gameday gd" data-net={theme.tv ?? theme.net} style={themeVars(theme)} data-pregame={full || undefined}>
        <div className="gd-main">
          <div className="gd-stage"><PlayField film={null} filmed={false} look={null} onLost={() => undefined} script={null} teams={{ left: teams[0], right: teams[1] }} offColors={teams[0].colors} defColors={["#f3f3ef", teams[1].colors[0]]} losX={70} firstX={80} speed={1} paused={false} mode="follow" overlays={{ routes: false, coverage: false, blocks: false, names: false }} spot={[70, 26]} /></div>
          <SegmentLayer item={seg ? item : null} stage={{ show, teams, colors }} theme={theme} reduced={reduced} clear="left" onSkip={() => {}} />
          {item && !seg && !reduced && <Burst e={item.payload as BugEvent} id={item.id} ms={item.ms} theme={theme} teams={teams} colors={colors} dir={1} />}
          {q.has("ticker") && <Ticker week={`Week ${week}`} theme={theme} teams={career.teams} games={otherGames(career, { ...career.schedule[0], week }).slice(0, Number(q.get("ticker") || 14)).map((g) => scoreAt(leagueGame(career, { ...g, result: undefined }), 1500))} stats={ownStats(found.view)} />}
          <Scorebug bug={bugState({ seen: found.seen, teams, records: ["4-2", "3-3"], playClock: q.has("pc") ? Number(q.get("pc")) : null })} teams={teams} colors={colors} theme={theme} cond={cond} event={item && !seg ? (item as QItem<BugEvent>) : null} reduced={reduced} />
        </div>
      </div>
    </div>,
  );
  setTimeout(() => (window.__ready = true), 60);
}
