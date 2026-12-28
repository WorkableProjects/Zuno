/**
 * A snap with you in it, from lining up to the whistle: the controller goes to the physics, the pictures come back to the field,
 * and what the buttons ask of the screen (a timeout, the camera, the crowd) is passed on. What the play comes to is decided by the
 * same rules as any other.
 */
import { useEffect, useRef, useState } from "react";
import { rumble, usePadFeed } from "../control/playPad";
import type { Film, LiveFilm } from "../field3d/film";
import type { Badge, Float } from "../field3d/floats";
import type { Mark } from "../field3d/marks";
import type { InHand } from "../gmPhysics";
import type { PlayRecord } from "../gmEngine";
import type { SnapPlan } from "../gmSnap";
import type { LiveLine, PlayRoom } from "../sim/client";
import { bit, REST, type PadState } from "../sim/control/pad";
import { frameSize, logHead, PART_FLOATS, type PlayLog, type PlayLogEvent } from "../sim/log/playlog";
import type { LiveBit } from "../sim/play/live";
import type { LiveCall, LiveSetup, LiveState } from "../sim/play/manual";
import type { PlayPlan } from "../sim/plan/types";
import type { Played } from "../sim/play/run";
import { restOf, setMeter } from "../control/meter";
import { changeCall, lineCall } from "../gmCaller";

/** Seconds a play can last on film, from lining up to the last man getting up. */
const LONGEST = 75;

export interface Asks {
  /** Things only the game can do. */
  call: (c: LiveCall) => void;
  /** Each thing that happens, as it happens, and where on the field, in yards. */
  event: (e: PlayLogEvent, at: [number, number], look: PlayRecord) => void;
  paused: (toggle: true) => void;
  /** The close camera rather than the standard one. */
  close: boolean;
}
export interface Playing { film: Film; look: PlayRecord; state: LiveState; side: 0 | 1; /** Seconds left at the line, and gone since the snap. */ clock: number; since: number; /** What he can check to, for the pictures in the menus. */ setup: LiveSetup; plan: PlayPlan }

export function useLivePlay(asks: Asks) {
  const [now, setNow] = useState<Playing | null>(null);
  const line = useRef<LiveLine | null>(null);
  const live = useRef<{ film: Film; hands: LiveFilm; going: boolean; held: boolean } | null>(null);
  const ask = useRef(asks);
  ask.current = asks;
  useEffect(() => { if (live.current) live.current.hands.close = asks.close; }, [asks.close]);
  const last = useRef<PadState>(REST);

  usePadFeed(now !== null, (s) => {
    const was = last.current.b;
    last.current = s;
    if (s.b & bit("options") && !(was & bit("options"))) ask.current.paused(true);
    const l = live.current;
    if (l && !l.going && s.b & bit("cross") && !(was & bit("cross"))) l.hands.rush = true;
    if (l?.going && !l.held) line.current?.pad(s);
  });

  const clear = () => { line.current = null; live.current = null; setNow(null); };
  const hold = (on: boolean) => {
    const l = live.current;
    if (!l || l.held === on) return;
    l.held = on;
    if (l.going) { if (on) line.current?.hold(); else line.current?.go(); }
  };

  const play = async (room: PlayRoom, setup: LiveSetup, back: boolean, snap: SnapPlan, look: PlayRecord, filmOf: Parameters<InHand>[2]): Promise<Played | null> => {
    const got = await room.live(snap.input, snap.turn, setup);
    const { hz, players, bit: first } = got.begun, size = frameSize(players.length), room4 = Math.ceil(LONGEST * hz);
    const log: PlayLog = { ...logHead(), hz, frames: 0, players, data: new Float32Array(size * room4), holder: new Int8Array(room4), events: [] };
    const people = [...look.spec.offPlayers, ...look.spec.defPlayers];
    // The middle linebacker is the one the line counts from.
    const mike = setup.side === 0 ? snap.def.players.map((p, i) => ({ i, p })).filter((x) => x.p.role === "LB").sort((a, b) => Math.abs(a.p.at.x) - Math.abs(b.p.at.x))[0]?.i : undefined;
    const signs = (s: LiveState): Float[] => {
      const list: Float[] = [], name = (i: number) => people[i]?.name.replace(/^\S+\s+/, "") ?? "";
      if (s.set) {
        if (setup.side === 0) { s.targets.forEach((index, n) => list.push({ index, badge: s.buttons[n] as Badge, name: name(index) })); if (!s.targets.includes(s.me)) list.push({ index: s.me, name: name(s.me) }); if (mike !== undefined && mike >= 0) list.push({ index: 11 + mike, badge: "mike" }); }
        else list.push({ index: s.me, name: name(s.me) });
      } else if (s.sheet === "passing") s.targets.forEach((index, n) => list.push({ index, badge: s.buttons[n] as Badge }));
      return list;
    };
    const hands: LiveFilm = { me: first.state!.me, floats: signs(first.state!), rush: false, leaves: -1, over: false, plan: setup.side === 0 ? snap.plan : null, def: setup.side === 1 ? snap.def : null, changed: 0, art: false, lit: null, zoom: 1, close: ask.current.close, vision: false, back, ready: () => { const l = live.current; if (l && !l.going) { l.going = true; if (!l.held) got.go(); } } };
    let state = first.state!, snapAt = -1, shown = "", drawn = "";
    const film = { ...filmOf(log, 1e6), live: hands };
    const tell = () => {
      const t = log.frames / hz, clock = Math.max(0, Math.ceil(setup.clock - t)), since = snapAt < 0 ? 0 : Math.max(0, t - snapAt), key = `${clock}:${Math.floor(since)}`;
      return { key, say: () => setNow({ film, look, state, side: setup.side, clock, since, setup, plan: hands.plan ?? snap.plan }) };
    };
    const take = (b: LiveBit) => {
      b.frames.forEach((f, n) => {
        if (log.frames >= room4) return;
        log.data.set(f, log.frames * size);
        log.holder[log.frames] = b.holders[n];
        log.frames++;
      });
      hands.leaves = b.leaves;
      if (b.snap >= 0 && snapAt < 0) { snapAt = b.snap; film.snap = b.snap; }
      if (b.plan && setup.side === 0) { hands.plan = b.plan; hands.changed++; }
      if (b.def && setup.side === 1) { hands.def = b.def; hands.changed++; }
      if (b.state && setup.side === 0 && state.set) {
        // What he changes at the line is shouted: a new play, or the route, the protection or the tempo by its name.
        if (state.menu?.id === "audible" && !b.state.menu && b.state.note && b.state.note !== state.note) changeCall(b.state.note === "Flipped" ? "Flipped" : "audible");
        else if (b.state.note && b.state.note !== state.note) changeCall(b.state.note);
      }
      if (b.state) { state = b.state; hands.art = state.art; hands.lit = state.lit; hands.boot = state.boot; hands.drop = state.drop; hands.me = state.me; hands.floats = signs(state); }
      const o = (log.frames - 1) * size;
      for (const e of b.events) {
        log.events.push(e);
        const who = e.who ?? -1, q = who >= 0 ? o + who * (size - PART_FLOATS) / players.length : o + size - PART_FLOATS;
        ask.current.event(e, [log.data[q] / 0.9144, log.data[q + 2] / 0.9144], look);
        const mine = e.who === state.me || e.by === state.me;
        if (e.kind === "contact" && mine && (e.value ?? 0) > 3) rumble((e.value ?? 0) / 11, 0.3, 140);
        else if (e.kind === "move" && e.move === "bighit" && e.clean) rumble(1, 0.8, 300);
        else if (mine && (e.kind === "catch" || e.kind === "sack" || e.kind === "touchdown")) rumble(0.35, 0.6, 180);
      }
      for (const c of b.calls ?? []) {
        if (c.do === "zoom") hands.zoom = Math.max(0.6, Math.min(1.7, hands.zoom * (c.by > 0 ? 0.88 : 1.14)));
        else if (c.do === "vision") hands.vision = !hands.vision;
        else ask.current.call(c);
      }
      const { key, say } = tell();
      // The meter fills on its own. The whole screen is only told when something else has changed.
      if (b.state) setMeter(b.state);
      const rest = b.state ? restOf(state) : drawn;
      if (rest !== drawn || key !== shown) { drawn = rest; shown = key; say(); }
    };
    take(first);
    line.current = got;
    live.current = { film, hands, going: false, held: false };
    // At the line he starts his cadence, and starts it again if he is still standing there.
    const speak = setup.side === 0 && !film.kick ? [window.setTimeout(() => { if (snapAt < 0) lineCall(); }, 1500), window.setInterval(() => { if (snapAt < 0 && !state.menu && !live.current?.held) lineCall(); }, 7500)] : [];
    got.hear = take;
    const over = await got.over;
    if (speak.length) { window.clearTimeout(speak[0]); window.clearInterval(speak[1]); }
    hands.over = true;
    if (!over || line.current !== got) { if (line.current === got) clear(); return null; }
    line.current = null;
    return over;
  };
  /** Walks away from the snap: a timeout, a change of men, or the game moving on. */
  const stop = () => { const l = line.current; if (!l) return; l.stop(); clear(); };

  // The buttons float over their heads. Only the man he has is marked on the grass.
  const marks: Mark[] = now ? [{ index: now.state.me, kind: "you" }] : [];
  return { now, play, stop, hold, clear, marks };
}
