/** The live 3D field. Same contract as the flat FieldView: it plays the film it is given and reports time and events. */
import { curtain } from "./curtain";
import type { CoachLook } from "../gmCoachLook";
import { Jolt } from "./jolt";
import { felt as onAir } from "../broadcast/air/bus";
import { loudness, pulseOf } from "./pulse";
import { advance, felt, FELT, impactsOf, seen, type Impact } from "../sim/log/impacts";
import type { UnitCue } from "./between";
import { hashSeed } from "../gmRandom";
import { useEffect, useRef, useState } from "react";
import type { PlayScript } from "../gmTypes";
import type { PlayLogEvent } from "../sim/log/playlog";
import { rateAt, type Pace } from "../gmTracking";
import { YARD } from "../sim/physics/units";
import { sidelineNews, type News } from "./sideline";
import { FilmPlayer, loadModels, type Film, type FilmCamera } from "./film";
import { kitsFor } from "./kit";
import type { StadiumTeam, TimeOfDay, Quality } from "./look";
import type { Holiday } from "./traditionArt";
import { ornamentArt, type Ornament } from "./holiday";
import { waitShot, type Preset } from "./cameras";
import { FieldStage } from "./stage";
import type { Mark } from "./marks";
import type { Situation } from "./turf";
import { settle, type Weather } from "./weather";
import { bowlArt, Ceremony } from "./ceremony";
import type { ShowCue, ShowRound } from "./ceremonyPlan";
import type { SceneCue } from "./scenePlan";

/** A walk from the bench to the huddle takes about six seconds; this much of it happens while they are presented. */
const WALK_MS = 7600;

export interface Field3DProps {
  film: Film | null;
  home: StadiumTeam & { dome?: boolean };
  away: StadiumTeam;
  weather: Weather;
  timeOfDay: TimeOfDay;
  sun?: import("../gmSun").Sun;
  quality: Quality | "auto";
  speed: number;
  /** Speed by the part of the play, for replays. Takes the place of `speed`. */
  pace?: Pace[];
  /** Field tracking drawn over the play. */
  tracking?: boolean;
  /** The clock, the camera and the ground react to big hits. */
  impact?: boolean;
  /** A moment people feel has just happened. */
  onImpact?: (x: Impact) => void;
  paused: boolean;
  camera: FilmCamera;
  preset?: Preset;
  /** Between plays: show how the last one ended instead of running it again. */
  hold?: boolean;
  /** Waiting on a call: the camera walks up to the next snap. */
  waiting?: boolean;
  /** The live game: between plays the men get up, huddle and line up. Off for replays, reviews and reduced motion. */
  alive?: boolean;
  /** A possession that is about to start: its two elevens come on. */
  /** Goes up when time was skipped: nobody walks off from where he was before. */
  cuts?: number;
  unit?: UnitCue | null;
  /** The broadcast is presenting that offense. */
  /** The broadcast presents them, for this many ms. */
  intro?: number;
  /** No huddle: they go straight to the line. */
  hurry?: boolean;
  /** The two head coaches: home, then away. */
  coaches?: readonly [CoachLook, CoachLook];
  /** Which crew works this game. */
  crew?: number;
  /** Somebody is hurt, or the referee is talking. */
  scene?: SceneCue | null;
  /** Holiday or championship paint. */
  paint?: { ornament: Ornament; colour: string };
  /** What the ground is dressed for, and the ceremony on the field right now. */
  round?: ShowRound;
  holiday?: Holiday;
  neutral?: boolean;
  show?: ShowCue | null;
  /** Routes on the grass before the snap. */
  routes: boolean;
  /** Down, distance and lines, or null between plays. */
  situation: Omit<Situation, "color"> | null;
  offense: 0 | 1;
  marks?: Mark[];
  /** Rings and badges for players with abilities. On unless told otherwise. */
  stars?: boolean;
  /** Pixels covered by the scorebug. */
  covered?: number;
  /** Minutes of football played, for wear and settling snow. */
  minutes?: number;
  seek?: { key: number; t: number };
  /** Turns the crowd up, 0 to 1. Change `key` to do it again. */
  cheer?: { key: number; level: number };
  screen?: HTMLCanvasElement | null;
  /** Something the benches react to that the film does not show. Change `key` to do it again. */
  news?: News & { key: number };
  /** Late in a close game. */
  tense?: boolean;
  /** A down the home crowd wants to win. Something new each time, so each one is answered once. */
  loud?: string;
  onReady?: () => void;
  onTime?: (t: number, len: number) => void;
  onEvent?: (e: PlayLogEvent) => void;
  /** Captioned moments of the same play, reported through `onCue` as they go by. */
  cues?: PlayScript["events"];
  onCue?: (e: PlayScript["events"][number]) => void;
  onEnd?: () => void;
  /** No WebGL2, or the graphics card gave up: the caller shows the flat view from `t`. */
  onLost?: (t: number) => void;
  label?: string;
}

export { canDraw3D } from "./canDraw";

export function Field3D(p: Field3DProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const props = useRef(p);
  props.current = p;
  const stage = useRef<FieldStage | null>(null);
  const player = useRef<FilmPlayer | null>(null);
  const ceremony = useRef<Ceremony | null>(null);
  const [ready, setReady] = useState(false);
  const orbit = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const run = useRef({ t: 0, fired: 0, cued: 0, ended: false, /** It ended before this film came back on screen. */ stale: false });
  const brought = useRef("");
  /** They are being presented, and when their walk was last moved on. */
  const presenting = useRef(false), walked = useRef(0);
  const jolt = useRef(new Jolt());
  /** Who the lens stays on for a moment, and who is about to land. */
  const held = useRef<{ who: number; until: number } | null>(null), landings = useRef<Array<{ t: number; who: number; hard: number }>>([]);
  /** The moments of a play that is still being made, worked out again when something has happened. */
  const hits = useRef<{ n: number; list: Impact[] }>({ n: -1, list: [] });
  /** Where the ball was snapped, x in metres. */
  const snapX = useRef(0);

  useEffect(() => {
    const o = props.current;
    let gone = false;
    let s: FieldStage;
    try {
      s = new FieldStage(canvas.current!, { home: o.home, away: o.away, dome: o.home.dome, seed: o.home.id, timeOfDay: o.timeOfDay, weather: o.weather, quality: o.quality, onLost: () => props.current.onLost?.(run.current.t) });
    } catch {
      props.current.onLost?.(0);
      return;
    }
    stage.current = s;
    // Heard from where the picture is taken: near ones close, and the rest of the field hardly.
    s.atmosphere.onGround = (what, ground, power, x, z) => { const at = s.aimed, off = Math.hypot(x - at.x, z - at.z); if (off < 24) window.dispatchEvent(new CustomEvent("gridiron:ground", { detail: { what, ground, power: power / (1 + (off / 7) ** 2), pan: Math.max(-0.8, Math.min(0.8, (x - at.x) / 16)) } })); };
    s.atmosphere.onThunder = (after) => window.dispatchEvent(new CustomEvent("gridiron:thunder", { detail: after }));
    if (import.meta.env.DEV) Object.assign(window, { gridiron3d: s });
    loadModels().then(([man, ball]) => {
      if (gone) return;
      const worn = kitsFor(o.home, o.away);
      const looks: ConstructorParameters<typeof FilmPlayer>[3] = [{ ...worn[0], crest: o.home }, { ...worn[1], crest: o.away }];
      /** Paint is kept from game to game, so the name says exactly which paint. */
      const named = (t: StadiumTeam, away: boolean) => `${away ? "a" : "h"}${t.id}${hashSeed("kit", JSON.stringify([t.uniform, t.logo, t.colors, t.nfl, t.wear]))}`;
      const keys: [string, string] = [named(o.home, !!worn[0].away), named(o.away, !!worn[1].away)];
      player.current = new FilmPlayer(s, man, ball, looks, keys);
      player.current.life.crewSeed = o.crew ?? 0;
      if (o.coaches) {
        const bosses = player.current.life.hire(o.coaches, [o.home, o.away]);
        s.stadium.sidelines.onNews = (n) => bosses.hear(n);
        s.stadium.sidelines.stand = (side) => bosses.men[side].view.group.visible;
      }
      ceremony.current = new Ceremony(s, man, [o.home, o.away], looks, keys);
      setReady(true);
      props.current.onReady?.();
    }, () => !gone && props.current.onLost?.(run.current.t));
    let last = performance.now();
    s.renderer.setAnimationLoop((now) => {
      // A replay is timed with the words over it, so a slow device drops pictures rather than falling behind.
      const dt = Math.min(props.current.pace ? 0.6 : 0.1, (now - last) / 1000);
      last = now;
      if (curtain.down) return;
      if (import.meta.env.DEV && "__still" in window) return;
      try {
        frame(dt);
      } catch (e) {
        // A picture that cannot be drawn must not stop the game: the flat view carries on from here.
        console.error("The 3D field stopped:", e);
        s.renderer.setAnimationLoop(null);
        props.current.onLost?.(run.current.t);
      }
    });
    // For the screenshot page: stops time and draws exactly one moment.
    if (import.meta.env.DEV) Object.assign(window, { gridironReady: () => !!player.current?.film, gridironStill: (t: number) => { run.current = { ...run.current, t, ended: false, fired: 1e9, cued: 1e9 }; frame(0); }, gridironRun: (sec: number) => { const real = s.render.bind(s); s.render = (_shot, dt) => s.atmosphere.update(dt ?? 0, s.aimed); for (let i = 0; i < sec * 30; i++) frame(1 / 30); s.render = real; }, gridironDraw: () => frame(0), gridironSpray: s.atmosphere.spray, gridironAt: () => [run.current.t, player.current?.film ? impactsOf(player.current.film.log) : []] });
    return () => {
      gone = true;
      s.renderer.setAnimationLoop(null);
      ceremony.current?.dispose();
      ceremony.current = null;
      player.current?.dispose();
      player.current = null;
      s.dispose();
      stage.current = null;
    };
    // The stage lives as long as the game does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [ornament, colour] = [p.paint?.ornament ?? "none", p.paint?.colour ?? ""];
  useEffect(() => {
    // The Zuno Bowl belongs to nobody, so its own mark takes the place of the home crest.
    if (ornament === "trophy") stage.current?.turf.setMark(bowlArt(colour), "midfield");
    else stage.current?.turf.setMark(ornamentArt(ornament, colour), "twenties");
  }, [ornament, colour, ready]);
  useEffect(() => {
    if (ready) ceremony.current?.dressFor(p.round ?? null, p.holiday ?? "none", p.neutral);
  }, [p.round, p.holiday, p.neutral, ready]);
  useEffect(() => {
    const x = ceremony.current;
    if (!ready || !x || !p.show) return;
    player.current?.show(false);
    stage.current?.setSituation(null);
    x.play(p.show);
    return () => {
      x.clear();
      player.current?.show(true);
      const { situation, offense, home, away } = props.current;
      stage.current?.setSituation(situation ? { ...situation, color: (offense === 0 ? home : away).colors[0] } : null);
    };
    // A cue is played once. Its key says when there is a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, p.show?.key]);

  useEffect(() => { if (p.cuts) player.current?.life.cutAway(); }, [p.cuts]);
  useEffect(() => player.current?.showStars(p.stars !== false), [ready, p.stars]);

  const frame = (dt: number) => {
    const s = stage.current;
    const f = player.current;
    const q = props.current;
    if (!s) return;
    if (ceremony.current?.active) {
      const step = q.paused ? 0 : dt;
      s.render(ceremony.current.update(step), step);
      return;
    }
    ceremony.current?.idle(q.paused ? 0 : dt);
    s.cinema(q.camera === "show", dt);
    const r = run.current;
    if (f?.film && q.alive) {
      const h = s.canvas.clientHeight || 1;
      const bottom = (q.covered ?? 0) / h;
      const spot = q.situation ? { x: q.situation.losX, z: q.situation.ballZ, dir: q.situation.dir } : null;
      const step = q.paused ? 0 : dt * Math.max(1, q.speed);
      if (f.life.arriving) {
        // They run to their spots; the film starts when everybody is set.
        if (f.film.live?.rush) f.life.stop();
        else f.between(step, spot, q.offense);
        if (!f.life.arriving) f.film.live?.ready();
        const shot = f.hands(s.aspect, bottom, dt) ?? f.shot({ kind: q.camera, preset: q.preset, bottom });
        s.live(f.everyone, 31, step);
        if (shot) s.render(shot, step);
        return;
      }
      if (r.ended) {
        const again = f.over(r.stale);
        // While they are presented they come out of the tunnel again, whatever they were doing: the picture has cut to it.
        const unit = q.unit ? `${q.unit.key}${q.intro ? " presented" : ""}` : null;
        if (q.unit && unit && spot && brought.current !== unit && brought.current !== `${unit} presented`) { brought.current = unit; f.bring(q.unit, spot, !!q.intro); }
        // A replay or a cutscene came in between and left the last play on the field: the unit is back where it was.
        else if (again && q.unit && spot && !q.intro) f.bring({ ...q.unit, huddled: true }, spot);
        f.life.play(q.scene ?? null);
        if (q.intro && !q.paused) {
          // Their walk fits the time they are on air, at any pace and on any machine: real time, in steps small enough to run in.
          const go = (presenting.current ? Math.min(2, (performance.now() - walked.current) / 1000) : step) * (WALK_MS / q.intro), n = Math.max(1, Math.ceil(go / 0.05));
          for (let i = 0; i < n; i++) f.between(go / n, spot, q.offense, q.hurry);
          presenting.current = true;
        } else {
          if (presenting.current && !q.intro) { presenting.current = false; f.life.settled(); }
          f.between(step, spot, q.offense, q.hurry);
        }
        walked.current = performance.now();
        s.live(f.everyone, 31, step);
        s.stadium.sidelines.ball(f.ballAt.x, f.ballAt.z, false);
        const shot = f.life.shot(s.aspect) ?? (q.impact !== false && !q.hold && !q.waiting && q.speed <= 2 ? f.life.starShot(s.aspect) : null) ?? (q.intro ? f.life.introShot(s.aspect) : null) ?? (q.camera === "behind" && q.situation && (q.hold || q.waiting) ? waitShot(q.situation, { aspect: s.aspect, preset: q.preset, bottom }) : f.shot({ kind: q.camera, preset: q.preset, bottom }));
        if (shot) s.render(shot, step);
        return;
      }
    } else if (f) f.life.hide();
    if (f?.film) {
      if (!q.paused && !r.ended) {
        const before = r.t;
        // Live, the clock catches for an instant when two men really meet.
        const now = f.film.live;
        f.grow();
        if (now && hits.current.n !== f.film.log.events.length) hits.current = { n: f.film.log.events.length, list: impactsOf({ ...f.film.log }) };
        const list = now ? hits.current.list : q.alive && !q.pace ? impactsOf(f.film.log) : [], show = q.impact !== false;
        // Live, the picture stays two frames behind the bodies: near enough to feel at once, far enough to be smooth.
        if (now) { const want = Math.max(0, f.length - (now.over ? 0 : 0.034)), late = want - r.t; r.t = late > 0.3 || late < 0 ? Math.max(r.t, want) : Math.min(want, r.t + dt * (1 + Math.max(-0.5, Math.min(1, late * 8 - 0.13)))); }
        else r.t = Math.min(f.length, q.pace ? r.t + dt * rateAt(q.pace, r.t) : advance(show ? felt(list) : [], r.t, dt, q.speed));
        for (const x of list) if (x.t > before && x.t <= r.t && q.speed <= 2) {
          const at = f.where(x.on ?? x.who), won = f.film.sides[x.who < 11 ? 0 : 1];
          q.onImpact?.(x);
          if (show) { const by = f.where(x.who), on = x.on === undefined ? null : f.where(x.on), look = seen(x, by, on, f.ballAt); if (look.knock) jolt.current.hit(look.knock, look.closer && !now ? at : null, by && on ? { x: on.x - by.x, z: on.z - by.z } : null); }
          if (at) s.atmosphere.blast(at.x, at.z, x.power);
          // Everybody is on his feet for one of their own. For the other side it is a sharp breath.
          if (x.power >= 0.4) s.stadium.cheer(won === 0 || q.neutral ? 0.35 + 0.6 * x.power : 0.25 + 0.2 * x.power);
          if (x.power >= FELT) s.stadium.sidelines.react({ kind: "big", side: won });
        }
        const ev = f.film.log.events;
        while (r.fired < ev.length && ev[r.fired].t <= r.t) {
          const e = ev[r.fired++];
          if (!now && (e.kind === "snap" || e.kind === "kick")) s.fadeMarks();
          if (e.kind === "snap" || e.kind === "kick") snapX.current = f.ballAt.x;
          const kicking = /^(Punt|Kickoff)$/.test(f.film.plan?.formation ?? "") && !f.film.plan?.trick;
          const news = sidelineNews(e, f.film.log, f.film.sides, ((f.ballAt.x - snapX.current) * f.film.dir) / YARD, kicking);
          if (news) s.stadium.sidelines.react(news);
          if (e.kind === "touchdown" && e.who !== undefined) { const by = f.film.sides[e.who < 11 ? 0 : 1]; ceremony.current?.celebrate(by); if (by === 0 && !props.current.neutral) s.stadium.sing("score"); }
          if (e.kind === "down" && e.who !== undefined) { const at = f.where(e.who); if (at) { s.atmosphere.thud(at.x, at.z); s.turf.press(at.x, at.z, 0.85, 0.36, e.t * 7, 150); } }
          // The same moment for the stands, the benches, the camera and the grass (./pulse.ts).
          const pulse = q.speed <= 2 ? pulseOf(e) : null;
          if (pulse) {
            const side = f.film.sides[pulse.who < 11 ? 0 : 1], loud = loudness(pulse, side === 0, !!q.neutral);
            if (q.alive && loud) s.stadium.cheer(loud);
            if (q.alive && pulse.worth) onAir(pulse.worth, pulse.good ? side : side === 0 ? 1 : 0);
            if (q.alive && pulse.worth >= 0.6) s.stadium.sidelines.react({ kind: "big", side: pulse.good ? side : side === 0 ? 1 : 0 });
            if (pulse.knock && q.impact !== false) jolt.current.hit(pulse.knock, null);
            if (pulse.hold) held.current = { who: pulse.who, until: r.t + pulse.hold };
            if (pulse.lands) landings.current.push({ t: e.t + pulse.lands[0], who: pulse.who, hard: pulse.lands[1] });
          }
          q.onEvent?.(e);
        }
        const cues = q.cues ?? [];
        while (r.cued < cues.length && cues[r.cued].t <= r.t) { const cue = cues[r.cued++]; q.onCue?.(cue); }
        if (Math.floor(before * 10) !== Math.floor(r.t * 10)) q.onTime?.(r.t, f.length);
        if (now ? now.over && r.t >= f.length - 0.001 : r.t >= f.length) {
          r.ended = true;
          q.onEnd?.();
        }
      }
      f.pose(r.t);
      // Whoever left his feet comes down on real grass.
      landings.current = landings.current.filter((x) => { if (x.t > r.t) return x.t < r.t + 3; const at = f.where(x.who); if (at && r.t - x.t < 0.2) { s.atmosphere.thud(at.x, at.z); s.turf.press(at.x, at.z, 0.7 * x.hard + 0.2, 0.34, x.t * 5, 150); } return false; });
      const star = held.current && r.t < held.current.until && r.t > held.current.until - 3 ? f.where(held.current.who) : null;
      if (star) s.star = { x: star.x, z: star.z }; else { s.star = null; held.current = null; }
      if (q.alive) f.officials(q.paused ? 0 : dt * q.speed);
      s.live(f.everyone, 31, q.paused || r.ended ? 0 : dt);
      s.stadium.sidelines.ball(f.ballAt.x, f.ballAt.z, !r.ended && r.fired > 0);
      const h = s.canvas.clientHeight || 1;
      const bottom = (q.covered ?? 0) / h;
      // Between plays the camera has already walked up to the next snap.
      const next = (q.hold || q.waiting) && r.ended && q.camera === "behind" && q.situation ? waitShot(q.situation, { aspect: s.aspect, preset: q.preset, bottom }) : null;
      const sees = f.film.live;
      const steady = next ?? (sees ? f.hands(s.aspect, bottom, dt) : null) ?? f.shot({ kind: q.camera, preset: q.preset, bottom, zoom: orbit.current.zoom, yaw: orbit.current.yaw, pitch: orbit.current.pitch });
      const shot = steady && !next ? jolt.current.apply(steady, q.paused ? 0 : dt) : steady;
      f.tracking(!!q.tracking, shot?.fov);
      const from = import.meta.env.DEV ? (window as unknown as { __cam?: (at: { x: number; z: number } | null) => typeof shot }).__cam : undefined;
      if (from) s.render(from(f.where((window as unknown as { __who: number }).__who))!, 0);
      else if (curtain.fly) { const a = performance.now() / 5200; s.render({ eye: [60 * YARD + Math.sin(a) * 58, 30, 24.4 + Math.cos(a) * 46], target: [60 * YARD, 0, 24.4], fov: 52 }, dt); }
      else if (shot) s.render(shot, q.paused ? 0 : dt);
      return;
    }
    // Before the first play: a slow look around the ground.
    const a = performance.now() / 14000;
    s.render({ eye: [60 * YARD + Math.sin(a) * 34, 13, 26 + Math.cos(a) * 40], target: [60 * YARD, 1, 24.4], fov: 42 }, dt);
  };

  // Between plays the last one is over, even when it was skipped halfway: it must not play on under the next call.
  useEffect(() => {
    if (p.hold && player.current?.film && !run.current.ended) run.current = { t: player.current.length, fired: 1e9, cued: 1e9, ended: true, stale: true };
  }, [p.hold]);
  useEffect(() => {
    if (!ready || !p.film) return;
    jolt.current.clear();
    player.current?.load(p.film, p.routes, !!p.alive && !p.hold && !p.film.watched);
    if (p.film.live && !player.current?.life.arriving) p.film.live.ready();
    if (p.film.watched) { const end = Math.max(0, (player.current?.length ?? 0) - 0.02); run.current = { t: end, fired: 1e9, cued: 1e9, ended: false, stale: false }; return; }
    run.current = p.hold ? { t: player.current?.length ?? 0, fired: 1e9, cued: 1e9, ended: true, stale: true } : { t: 0, fired: 0, cued: 0, ended: false, stale: false };
    orbit.current = { yaw: 0, pitch: 0, zoom: 1 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.film, ready]);
  useEffect(() => {
    if (!p.seek) return;
    const ev = player.current?.film?.log.events ?? [];
    run.current = { t: p.seek.t, fired: ev.filter((e) => e.t < p.seek!.t).length, cued: (props.current.cues ?? []).filter((e) => e.t < p.seek!.t).length, ended: false, stale: false };
    player.current?.life.stop();
    player.current?.recall();
    player.current?.pose(p.seek.t);
  }, [p.seek?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The film that lay on the field when a replay came on air. */
  const beneath = useRef<Film | null>(null), onTape = useRef(false);
  useEffect(() => {
    // The replay is over and the same play is back on the field: it has been played. Left where the replay stopped, or put back to its start, it
    // would run on, or all over again, as if it were live. A new play brings a film of its own.
    if (onTape.current && !p.pace && p.film && p.film === beneath.current && !p.film.live) {
      run.current = { t: player.current?.length ?? 0, fired: 1e9, cued: 1e9, ended: true, stale: true };
      player.current?.pose(run.current.t);
    }
    onTape.current = !!p.pace;
    if (!p.pace) beneath.current = p.film ?? null;
  }, [p.pace, p.film]);
  useEffect(() => {
    if (!ready) return;
    stage.current?.setSituation(p.situation ? { ...p.situation, color: (p.offense === 0 ? p.home : p.away).colors[0] } : null);
  }, [ready, p.situation, p.offense, p.home, p.away]);
  useEffect(() => {
    if (ready) stage.current?.setMarks(p.marks ?? [], (i) => player.current?.where(i) ?? null);
  }, [ready, p.marks, p.film]);
  useEffect(() => stage.current?.setQuality(p.quality), [p.quality]);
  useEffect(() => {
    if (p.news) stage.current?.stadium.sidelines.react(p.news);
  }, [p.news?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stage.current?.stadium.sidelines.setTense(!!p.tense), [p.tense, ready]);
  // On their feet for a third down.
  useEffect(() => { if (ready && p.loud && !p.neutral) stage.current?.stadium.sing("stand"); }, [p.loud, p.neutral, ready]);
  useEffect(() => {
    if (ready) stage.current?.stadium.sidelines.possession();
  }, [p.offense]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (p.cheer) stage.current?.stadium.cheer(p.cheer.level);
  }, [p.cheer?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stage.current?.stadium.setScreen(p.screen ?? null), [p.screen, ready]);
  const quarter = Math.floor((p.minutes ?? 0) / 5);
  useEffect(() => {
    stage.current?.turf.setWear(Math.min(1, 0.12 + (p.minutes ?? 0) / 80));
    // With a sun of its own the game keeps the weather too: it has already soaked in.
    stage.current?.turf.played(p.minutes ?? 0);
    const w = p.sun ? p.weather : settle(p.weather, (p.minutes ?? 0) * 6);
    stage.current?.setWeather(w);
  }, [quarter, p.weather, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.sun) stage.current?.setSun(p.sun); }, [p.sun, ready]);

  const drag = useRef<[number, number] | null>(null);
  return (
    <canvas
      ref={canvas}
      className="gr-field3d"
      role="img"
      aria-label={p.label}
      style={{ display: "block", width: "100%", height: "100%", touchAction: p.camera === "orbit" ? "none" : "manipulation" }}
      onPointerDown={(e) => {
        if (props.current.camera !== "orbit") return;
        drag.current = [e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        orbit.current.yaw -= (e.clientX - drag.current[0]) * 0.006;
        orbit.current.pitch = Math.min(1.2, Math.max(0.02, orbit.current.pitch + (e.clientY - drag.current[1]) * 0.005));
        drag.current = [e.clientX, e.clientY];
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onWheel={(e) => {
        if (props.current.camera === "orbit") orbit.current.zoom = Math.min(3, Math.max(0.35, orbit.current.zoom * Math.exp(e.deltaY * 0.001)));
      }}
    />
  );
}
