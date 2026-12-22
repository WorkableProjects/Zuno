/**
 * How a game day runs: when to snap, what the viewer has seen, reviews, breaks, replays and simulating ahead.
 * The engine decides everything; this only decides when each thing is shown.
 */
import type { News } from "../field3d/sideline";
import { useEffect, useMemo, useRef, useState } from "react";
import { reportEvent } from "../../../lib/achievements";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { duration, type CameraMode } from "../fieldRender";
import { nextBallY } from "../gmBall";
import { Ahead, physicsPlay, type Snap } from "../gmPhysics";
import { airOf } from "../gmSnap";
import { hashSeed } from "../gmRandom";
import { canDraw3D } from "../field3d/Field3D";
import type { Film } from "../field3d/film";
import type { Mark } from "../field3d/marks";
import { weatherFor, type Weather } from "../field3d/weather";
import { PlayRoom } from "../sim/client";
import { chooseFourth } from "../sim/brain/coach";
import { YARD } from "../sim/physics/units";
import type { PlayFieldProps } from "./PlayField";
import { coachJobs, computerHalftime, GAME_JOBS, type GameJob } from "../gmAuto";
import { gameSeed } from "../gmCareer";
import { commentaryFor } from "../gmCommentary";
import { attackDir, callTimeout as callEngineTimeout, createGame, nextDecision, runPlay, step, timeoutState, type Decision, type GameState, type PlayRecord, type StepInput } from "../gmEngine";
import { getDefensivePlays, getOffensivePlays, offCallFor } from "../gmPlaybook";
import { buildNextScript } from "../gmPlayScript";
import { chime, sting, whistle, whoosh } from "../gmSfx";
import type { Career, PlayScript, ScheduledGame, Team } from "../gmTypes";
import { eventItem, eventsFor, finalEvent, rulingEvent, takeoverEvent, timeoutEvent } from "./bugEvents";
import { bugState, liveClock, nextPeriod, seenAfter, seenAtPeriod, seenAtSnap, seenLive, type Seen } from "./bugState";
import { afterPlay, finalShow, halftime, isSegment, kickoffCard, makeShow, newMemory, overtime, playerOfTheGame, pregame, quarterBreak, secondHalf, timeoutCard, twoMinute, type OnAir, type Segment } from "./director";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type BroadcastSettings } from "./settings";
import { downText, resultOf, type Tone } from "./situation";
import { conditions, fieldMarks, themeFor } from "./themes";
import { cueFor, isLive } from "./playoffShow";
import { useLeagueScores } from "./useLeagueScores";
import { useOnAir } from "./useOnAir";
import { useStadiumSound } from "./useStadiumSound";
import { gameTime, snapView, type View } from "./view";

/** idle: deciding what comes next. working: the snap is being played out in the background. presnap: the play is known, the broadcast is finishing. between: waiting for Next snap. */
export type Status = "idle" | "working" | "presnap" | "animating" | "between" | "await" | "final";
export type PlayCall = { id: string; name: string; call: ReturnType<typeof offCallFor> };
export const PLAY_CLOCK = 25;

const cloneTeam = (t: Team): Team => ({ ...t, plan: { ...t.plan } });
/** Every play comes from this one call into the engine. Custom and built-in plays take the same route; the AI never receives a custom play. */
const resolve = (g: GameState, input: StepInput, play?: PlayCall): PlayRecord | null => (play ? runPlay(g, { id: play.id, name: play.name, call: play.call }, input) : step(g, input));

const SPECIAL_CAPTION: Record<string, string> = { kickoff: "Kickoff", onside: "Onside kick", punt: "Punt", fg: "Field goal try", pat: "Extra point", twopoint: "Two-point try" };

export function useGameFlow({ c, game, userSide }: { c: Career; game: ScheduledGame; userSide: 0 | 1 | null }) {
  const home = c.teams[game.home];
  const away = c.teams[game.away];
  const calls = useMemo(() => coachJobs(c), [c]);
  const coaching = userSide !== null && GAME_JOBS.some((j) => calls[j] === "me");
  const atHalf = coaching && calls.halftime === "me";
  // Teams are copied for the game so halftime adjustments apply to this game only.
  const g = useMemo<GameState>(
    () => createGame({ home: cloneTeam(home), away: cloneTeam(away), players: c.players, seed: gameSeed(c, game), playoff: !!game.round, neutral: game.neutral, week: game.week, userTeam: coaching && calls.timeouts === "me" ? userSide : null, mine: userSide, rules: c.rules }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [, setTick] = useState(0);
  const rerender = () => setTick((x) => x + 1);

  // Broadcast settings and package.
  const [settings, setSettingsState] = useState<BroadcastSettings>(() => (typeof window === "undefined" ? DEFAULT_SETTINGS : loadSettings()));
  const setSettings = (s: BroadcastSettings) => {
    setSettingsState(s);
    saveSettings(s);
  };
  const theme = useMemo(() => themeFor({ year: c.year, week: game.week, round: game.round, conf: home.conf, setting: settings.theme, today: new Date() }), [c.year, game.week, game.round, home.conf, settings.theme]);
  const cond = useMemo(() => conditions(g.weather, g.seed, game.week), [g, game.week]);
  const show = useMemo(() => makeShow(c, game, theme, cond, coaching ? userSide : null), [c, game, theme, cond, coaching, userSide]);

  // The physics lives in its own worker for the length of the game. Without one, the quick model decides and nothing else changes.
  const physics = useMemo(() => (typeof Worker === "undefined" ? null : { room: new PlayRoom(), ahead: new Ahead() }), []);
  const gone = useRef(false);
  const busy = useRef(false);
  /** Counts the times the game was moved on by hand. A snap still being worked out before that is dropped. */
  const turn = useRef(0);
  useEffect(() => {
    gone.current = false;
    physics?.room.warm();
    return () => {
      gone.current = true;
      physics?.room.close();
    };
  }, [physics]);
  const [flatOnly, setFlatOnly] = useState(() => !canDraw3D());
  const solid = settings.field === "3d" && !flatOnly && physics !== null;
  const weather = useMemo<Weather>(() => {
    const sky = { Clear: "clear", Rain: "rain", Snow: "snow", Wind: "wind", Dome: "clear" } as const;
    return { ...weatherFor(sky[g.weather], g.seed, g.weather === "Dome"), ...airOf(g.weather, g.seed, game.week) };
  }, [g, game.week]);
  const timeOfDay = useMemo(() => {
    const roll = hashSeed(g.seed, "kickoff time") % 100;
    return game.round === "BOWL" ? "dusk" : game.round ? (roll < 45 ? "dusk" : "night") : roll < 55 ? "day" : roll < 70 ? "dusk" : "night";
  }, [g, game.round]);
  const heats = useRef(new Map<PlayRecord, Snap["heat"]>());
  const reels = useRef(new Map<PlayRecord, Film>());
  const [reel, setReel] = useState<{ film: Film | null; of: PlayRecord | null }>({ film: null, of: null });
  const [cheer, setCheer] = useState<{ key: number; level: number } | undefined>();
  const [news, setNews] = useState<(News & { key: number }) | undefined>();
  /** Injuries the benches have already seen. */
  const hurt = useRef(g.injuries.length);

  const [status, setStatus] = useState<Status>("idle");
  const [script, setScript] = useState<PlayScript | null>(null);
  const [rec, setRec] = useState<PlayRecord | null>(null);
  const [caption, setCaption] = useState("Kickoff is coming up");
  const [announce, setAnnounce] = useState("");
  const [speed, setSpeed] = useState(1);
  const [replaySpeed, setReplaySpeed] = useState(0.5);
  const [replayCamera, setReplayCamera] = useState<"replay" | "orbit" | "sideline" | "behind">("replay");
  const [paused, setPaused] = useState(false);
  const [stepMode, setStepMode] = useState(false);
  const [mode, setMode] = useState<CameraMode>("follow");
  const [overlays, setOverlays] = useState({ routes: false, coverage: false, blocks: false, names: false });
  const [seek, setSeek] = useState<{ key: number; t: number } | undefined>();
  const [time, setTime] = useState(0);
  const [sinceSnap, setSinceSnap] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [hasReplay, setHasReplay] = useState(false);
  const [animDone, setAnimDone] = useState(true);
  const [fourthGo, setFourthGo] = useState(false);
  const [clock, setClock] = useState(() => g.rules.playClock);
  const [clockOn, setClockOn] = useState(true);
  const [halftimeOpen, setHalftimeOpen] = useState(false);
  const [timeoutArmed, setTimeoutArmed] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [seen, setSeenState] = useState<Seen>(() => seenLive(g));
  const [view, setViewState] = useState<View>(() => snapView(g));
  const [last, setLast] = useState<{ label: string; tone: Tone } | null>(null);
  const [cmt, setCmt] = useState<{ lead: string; color?: string } | null>(null);
  const cmtKey = `gridiron.commentary.${c.slot}`;
  const [commentOn, setCommentOn] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(cmtKey) !== "off";
    } catch {
      return true;
    }
  });
  const toggleComment = () =>
    setCommentOn((on) => {
      try {
        window.localStorage.setItem(cmtKey, on ? "off" : "on");
      } catch {
        /* storage unavailable: the choice lasts for this visit only */
      }
      return !on;
    });

  // What the viewer knows, readable between renders.
  const seenRef = useRef(seen);
  const setSeen = (s: Seen) => {
    seenRef.current = s;
    setSeenState(s);
  };
  const viewRef = useRef(view);
  const setView = () => {
    viewRef.current = snapView(g);
    setViewState(viewRef.current);
  };

  const air = useOnAir<OnAir>(paused);
  const reduced = isReducedMotion();
  const leagueScores = useLeagueScores(c, game);
  const memory = useRef(newMemory());
  const films = useRef(new Map<PlayRecord, PlayScript>());
  const film = (r: PlayRecord): PlayScript => {
    const have = films.current.get(r) ?? (lastScript.current?.r === r ? lastScript.current.s : buildNextScript(r.spec, null));
    films.current.set(r, have);
    return have;
  };

  /** The referee's announcement after a challenge, shown once the footage has been watched again. */
  const [reviewing, setReviewing] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const froze = useRef(false);
  const moment = useRef(0);
  const pendingRuling = useRef<{ title: string; text: string; side: 0 | 1; rec: PlayRecord | null } | null>(null);
  /** The play the engine has finished and the viewer has not seen start. */
  const pendingPlay = useRef<{ r: PlayRecord; s: PlayScript; film: Film | null } | null>(null);
  const atSnap = useRef<Seen>(seen);
  /** The last period the viewer has been taken into, and the one whose break is on air. */
  const period = useRef(1);
  const breakDue = useRef<number | null>(null);
  const halftimeDue = useRef(false);
  /** What the staff changed at halftime, once it has; null until then. */
  const staffChanges = useRef<string[] | null>(null);
  const staffHalftime = () => (staffChanges.current ??= userSide !== null && calls.halftime === "computer" ? computerHalftime(g, userSide) : []);
  const opened = useRef(false);
  const signedOff = useRef(false);
  const warnDue = useRef(false);
  const prevLead = useRef<string | undefined>(undefined);
  const maxDeficit = useRef(0);
  const reported = useRef(false);
  const timeoutRef = useRef(false);
  const timeoutLock = useRef(false);
  const lastScript = useRef<{ s: PlayScript; r: PlayRecord } | null>(null);
  const recRef = useRef<PlayRecord | null>(null);
  const timers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  const stopTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  };
  useEffect(() => {
    const set = timers.current;
    return () => set.forEach((id) => window.clearTimeout(id));
  }, []);

  const trackDeficit = () => {
    if (userSide === null) return;
    maxDeficit.current = Math.max(maxDeficit.current, g.score[1 - userSide] - g.score[userSide]);
  };

  const offPlays = useMemo(() => getOffensivePlays(c), [c, c.customPlays]);
  const defPlays = useMemo(() => getDefensivePlays(c), [c, c.customPlays]);

  const decision: Decision = nextDecision(g);
  /** Your staff decide fourth downs but the plays are yours: when they would go for it, you call it. */
  const staffGo = () => calls.fourth === "computer" && calls.offense === "me" && chooseFourth(g).choice === "go";
  const needsUser = (d: Decision): boolean => {
    if (!coaching || userSide === null || g.phase === "final") return false;
    const me = (j: GameJob) => calls[j] === "me";
    if (d.kind === "play") return me(d.team === userSide ? "offense" : "defense");
    if (d.kind === "fourth") return d.team === userSide && (me("fourth") || staffGo());
    if (d.kind === "pat" || d.kind === "challenge") return d.team === userSide && me(d.kind === "pat" ? "tries" : "challenges");
    if (d.kind === "kickoff") return me("kickoffs") && d.team === userSide && g.quarter >= 4 && g.score[userSide] < g.score[userSide === 0 ? 1 : 0];
    return false;
  };

  // Shows run at reading speed; only fast-forward shortens them.
  const pace = speed >= 4 ? 2 : speed >= 2 ? 1.4 : 1;
  // Ceremonies need the 3D field and motion. Without them each becomes a board, at a board's length, and the halftime show is dropped.
  const live = solid && !reduced;
  const put = (items: Parameters<typeof air.push>[0]) => air.push((live ? items : items.flatMap((i) => (!isSegment(i.payload) || !isLive(i.payload) ? [i] : i.payload.kind === "halfshow" ? [] : [{ ...i, ms: Math.min(i.ms, i.payload.kind === "podium" ? 8000 : 5200) }]))).filter((i) => !(solid && isSegment(i.payload) && i.payload.lane === "replay" && !reels.current.has(i.payload.rec))).map((i) => (isSegment(i.payload) && i.payload.lane !== "replay" ? { ...i, ms: Math.round(i.ms / pace) } : i)));

  /** Everyone has caught up with the engine. */
  const settle = (to?: Seen) => {
    setSeen(to ?? seenLive(g));
    setView();
    setAnimDone(true);
  };

  /** Starts the play that is waiting, clearing anything still on air: nothing talks over a snap. */
  const beginPlay = () => {
    const p = pendingPlay.current;
    if (!p) return;
    pendingPlay.current = null;
    air.clear();
    setRec(p.r);
    setScript(p.s);
    if (p.film) setReel({ film: p.film, of: p.r });
    setSeek(undefined);
    setReplaying(false);
    setAnimDone(false);
    setSinceSnap(0);
    setCmt(null);
    setStatus("animating");
    const sp = p.r.spec;
    setCaption(sp.off ? `${sp.playName ?? sp.off.formation} · ${sp.off.concept}` : sp.special ? SPECIAL_CAPTION[sp.special] : "");
  };

  /**
   * One step of the game. Everything that moves the game forward one play comes through here. To compute plays
   * elsewhere, await the result of resolve() and then call present(): nothing below it touches the engine.
   */
  const runStep = (input: StepInput = {}, play?: PlayCall) => {
    if (busy.current) return;
    timeoutRef.current = false;
    setTimeoutArmed(false);
    const ahead = { review: g.review, flags: g.challenges[0] + g.challenges[1], spots: g.timeouts[0] + g.timeouts[1], log: g.log.length };
    if (!physics || physics.room.broken) return present(resolve(g, input, play), ahead);
    busy.current = true;
    setStatus("working");
    if (!ahead.review) setCaption(g.phase === "play" ? "Coming to the line" : "Lining up");
    const mine = turn.current;
    void physicsPlay(g, input, play, options(), physics.ahead, () => !gone.current && turn.current === mine).then((snap) => {
      if (!snap || turn.current !== mine) return;
      busy.current = false;
      if (gone.current) return;
      present(snap.rec, ahead, snap);
    });
  };
  const options = () => ({ room: physics!.room, week: game.week, prev: lastScript.current && { spec: lastScript.current.r.spec, script: lastScript.current.s } });

  const present = (r: PlayRecord | null, ahead: { review: GameState["review"]; flags: number; spots: number; log: number }, snap?: Snap) => {
    const before = seenRef.current;
    const { review } = ahead;
    setFourthGo(false);
    setLast(null);
    const upheld = !r && review && ahead.spots > g.timeouts[0] + g.timeouts[1] && ahead.flags > g.challenges[0] + g.challenges[1];
    if (review && lastScript.current && (r?.overturned || upheld)) {
      // One snap, one ending: watch the same footage again, then hear the ruling.
      const team = (review.team === 0 ? g.home : g.away).name;
      pendingRuling.current = r?.overturned
        ? { title: "Call overturned", text: `${team} challenged. The ruling on the field was ${r.overturned.from.toLowerCase()}. ${r.overturned.words ?? `After review: ${r.overturned.to.toLowerCase()}.`}`, side: review.team, rec: r }
        : { title: "Call stands", text: `${team} challenged and loses a timeout. ${review.ruling?.words ?? "The ruling on the field stands."}`, side: review.team, rec: null };
      const f = lastScript.current;
      moment.current = f.s.events.find((e) => e.kind === "catch" || e.kind === "incomplete")?.t ?? 0;
      froze.current = false;
      air.clear();
      whoosh();
      setCmt(null);
      setReviewing(true);
      setReplaying(false);
      setRec(f.r);
      setScript(f.s);
      if (reels.current.has(f.r)) setReel({ film: reels.current.get(f.r)!, of: f.r });
      setSeek({ key: Date.now(), t: Math.max(0, moment.current - 1.4) });
      setAnimDone(false);
      setCaption("Under review");
      setAnnounce(`${team} challenge the call. The play is under review.`);
      setStatus("animating");
    } else if (r) {
      // What happened between the plays: timeouts, and the clock running down to the two-minute warning.
      const calls = g.log.slice(ahead.log);
      const called = (s: 0 | 1) => calls.filter((l) => l === `Timeout, ${(s === 0 ? g.home : g.away).name}.`).length;
      const left: [number, number] = [before.timeouts[0] - called(0), before.timeouts[1] - called(1)];
      const at = seenAtSnap(before, r, left);
      atSnap.current = at;
      setSeen(at);
      const s = snap?.script ?? buildNextScript(r.spec, lastScript.current && { spec: lastScript.current.r.spec, script: lastScript.current.s });
      if (snap?.script) films.current.set(r, s);
      if (snap?.film) keepReel(r, snap.film);
      if (snap?.heat.length) heats.current.set(r, snap.heat);
      lastScript.current = { s, r };
      recRef.current = r;
      setHasReplay(true);
      const v = viewRef.current;
      const stopped = before.clock > 120 && r.clock === 120 && r.quarter === before.quarter && (r.quarter === 2 || r.quarter === 4);
      const asides: Parameters<typeof put>[0] = [];
      for (const side of [0, 1] as const) {
        if (!called(side)) continue;
        asides.push({ ...eventItem(timeoutEvent(side, left[side], v), speed), hold: settings.level !== "off" }, ...timeoutCard(show, at, side, left[side], settings.quick ? "off" : settings.level));
      }
      if (stopped) asides.push(...twoMinute(show, v, at, settings.level));
      pendingPlay.current = { r, s, film: snap?.film ?? null };
      // Get going on the next snap while this one is watched.
      if (physics && !needsUser(nextDecision(g))) physics.ahead.start(g, options());
      if (asides.length) {
        put(asides);
        if (stopped) whistle();
        setStatus("presnap");
      } else beginPlay();
    } else {
      setStatus("idle");
      settle();
    }
    rerender();
  };

  /** Film is heavy: keep the last few snaps and the biggest ones for the breaks. */
  const keepReel = (r: PlayRecord, film: Film) => {
    const m = reels.current;
    m.set(r, film);
    const spare = [...m.keys()].slice(0, -2).sort((a, b) => Number(a.big) - Number(b.big) || a.n - b.n);
    while (m.size > 8 && spare.length) m.delete(spare.shift()!);
  };

  // The waiting play starts when the broadcast lets go of it.
  useEffect(() => {
    if (status === "presnap" && !air.holding && !paused) beginPlay();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const atSeconds = (s: Seen) => gameTime(s.quarter, s.clock, g.playoff);

  /** A period has run out: hold the bar at 0:00 and put its break on air. */
  const startBreak = (due: number) => {
    breakDue.current = due;
    const s: Seen = { ...seenRef.current, quarter: due - 1, clock: 0, periodOver: true, score: [g.score[0], g.score[1]] };
    setSeen(s);
    setScript(null);
    setCmt(null);
    const { level } = settings;
    const v = viewRef.current;
    const next = seenAtPeriod(g, due);
    const scores = leagueScores(atSeconds(s));
    if (due === 3) {
      halftimeDue.current = atHalf;
      put(halftime(show, v, s, level, scores, film));
    } else if (due > 4) put(overtime(show, v, due, overtimeReceiver(g), level, g.rules));
    else put(quarterBreak(show, v, { ...next, score: s.score }, due - 1, level, scores));
    if (level !== "off") sting(theme.sting, 0.8);
    whistle(0.6);
    setAnnounce(due === 3 ? "Halftime." : due > 4 ? "Overtime." : `End of the ${due - 1 === 1 ? "first" : "third"} quarter.`);
  };
  const endBreak = () => {
    const due = breakDue.current!;
    if (halftimeDue.current) {
      halftimeDue.current = false;
      setHalftimeOpen(true);
      setAnnounce("Halftime. Adjust your game plan, then start the second half.");
      return;
    }
    breakDue.current = null;
    period.current = due;
    setSeen(seenAtPeriod(g, due));
  };
  const halftimeDone = (changes: string[]) => {
    setHalftimeOpen(false);
    breakDue.current = null;
    period.current = 3;
    setSeen(seenAtPeriod(g, 3));
    put(secondHalf(show, viewRef.current, changes, settings.level));
    setStatus("idle");
    setAnnounce("Second half starting.");
  };

  // Drive the game: decide what happens when idle.
  useEffect(() => {
    if (status !== "idle" || replaying || halftimeOpen) return;
    if (!opened.current) {
      opened.current = true;
      const items = pregame(show, viewRef.current, settings.level);
      if (items.length) {
        sting(theme.sting);
        put([...items, ...kickoffCard(show, g.openingKick === 0 ? 1 : 0, settings.level)]);
        return;
      }
    }
    if (air.holds()) return;
    if (breakDue.current !== null) {
      const wasHalf = breakDue.current === 3 && !halftimeDue.current;
      endBreak();
      if (wasHalf && !atHalf) put(secondHalf(show, viewRef.current, staffHalftime(), settings.level));
      return;
    }
    if (g.phase === "final") {
      if (!signedOff.current) {
        signedOff.current = true;
        setSeen(seenLive(g));
        setScript(null);
        setCmt(null);
        setCaption(`Final${g.quarter > 4 ? " (OT)" : ""}`);
        setAnnounce(`Final${g.quarter > 4 ? " after overtime" : ""}: ${g.away.name} ${g.score[1]}, ${g.home.name} ${g.score[0]}.`);
        stadium.sound.finalHorn(g.score[0] > g.score[1]);
        put([eventItem(finalEvent(seenLive(g), viewRef.current), speed), ...finalShow(show, viewRef.current, seenLive(g), playerOfTheGame(g), settings.level)]);
        if (!reported.current) {
          reported.current = true;
          if (userSide !== null && g.score[userSide] > g.score[1 - userSide]) {
            reportEvent("gridiron", "gameWon");
            if (maxDeficit.current >= 10) reportEvent("gridiron", "comebackWin");
          }
        }
        return;
      }
      setStatus("final");
      return;
    }
    const due = nextPeriod(g);
    if (due > period.current) {
      startBreak(due);
      return;
    }
    const d = nextDecision(g);
    if (needsUser(d)) {
      if (d.kind === "fourth" && calls.fourth === "computer") setFourthGo(true);
      setStatus("await");
      setClock(g.rules.playClock);
      setAnnounce(
        d.kind === "challenge" ? "Replay review: you may challenge the call." :
        d.kind === "pat" ? "Your touchdown. Choose the extra point or a two-point try." :
        d.kind === "kickoff" ? "Your kickoff. Kick deep or try an onside kick." :
        d.kind === "fourth" ? `Fourth down. ${g.poss !== userSide ? "" : calls.fourth === "computer" ? "Your staff want to go for it." : "Go for it, punt or kick a field goal."}` :
        `${g.poss === userSide ? "Your offense" : "Your defense"}: ${downText(seenRef.current)}. Choose a play.`,
      );
      return;
    }
    if (paused) return;
    const id = window.setTimeout(() => runStep(d.kind === "fourth" && d.team === userSide && calls.fourth === "computer" && calls.offense === "me" ? { fourth: chooseFourth(g).choice } : {}), 120);
    return () => window.clearTimeout(id);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Play clock for your call. It waits while something is on air.
  const ticking = status === "await" && decision.kind === "play" && !paused && clockOn && !replaying && !air.holding;
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => setClock((x) => x - 1), 1000);
    return () => window.clearInterval(id);
  }, [ticking]);
  useEffect(() => {
    if (status === "await" && clock <= 0 && decision.kind === "play" && clockOn) runStep();
  }, [clock]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The play is over on screen: the bar's event, commentary, then whatever the director has to say. */
  const afterwards = (r: PlayRecord, at: Seen, to: Seen) => {
    const items0: Parameters<typeof put>[0] = [];
    const v = viewRef.current;
    const o = r.spec.outcome;
    const offT = r.spec.offTeam === g.home.id ? g.home : g.away;
    const defT = offT === g.home ? g.away : g.home;
    const diff = at.score[r.poss] - at.score[r.poss === 0 ? 1 : 0];
    const line = commentaryFor(r, { prev: prevLead.current, diff, off: offT.abbr, def: defT.abbr });
    prevLead.current = line.lead;
    setCmt({ lead: line.lead, color: line.color });
    trackDeficit();
    if (userSide !== null && (o.touchdown || o.defTouchdown) && (o.defTouchdown ? r.spec.defTeam : r.spec.offTeam) === c.userTeam) reportEvent("gridiron", "touchdown");
    const events = r.overturned ? [] : eventsFor(r, at, to, v);
    if (r.booth) {
      const side = r.poss;
      items0.push({ ...eventItem(rulingEvent("Changed by the booth", r.booth.words, side), speed), ms: 3400 / pace });
    }
    for (const h of (heats.current.get(r) ?? []).slice(0, 1)) {
      const p = g.players[h.playerId];
      if (!p) continue;
      items0.push({ ...eventItem(takeoverEvent(h.kind === "earn", `${p.first} ${p.last}`, h.name, h.kind === "earn" ? h.text : `${h.name} is over. ${h.text}`, p.teamId === g.home.id ? 0 : 1), speed), ms: 3000 / pace });
    }
    heats.current.delete(r);
    const out = afterPlay({ show, level: settings.level, quick: settings.quick, view: v, rec: r, at, to, memory: memory.current, inDoubt: !!g.review, script: film });
    memory.current = out.memory;
    const items = [...items0, ...events.map((e) => eventItem(e, speed)), ...out.items];
    // The two-minute warning when the play itself ran the clock past it.
    if (g.rules.twoMinuteWarning && at.clock > 120 && to.clock <= 120 && !to.periodOver && (to.quarter === 2 || to.quarter === 4)) warnDue.current = true;
    if (warnDue.current && to.phase !== "pat") {
      warnDue.current = false;
      if (to.phase !== "final" && !to.periodOver) items.push(...twoMinute(show, v, to, settings.level));
    }
    put(items);
    if (events[0]?.size === "takeover") {
      sting(theme.sting);
      whoosh();
    } else if (events[0]?.size === "panel") whoosh(0.3);
  };

  const rest = (ms: number) => {
    if (stepMode) setStatus("between");
    else later(() => setStatus((s) => (s === "animating" ? "idle" : s)), ms / Math.max(1, speed));
  };

  const auto = air.active && isSegment(air.active.payload) && air.active.payload.lane === "replay" ? air.active.payload : null;
  const onEnd = () => {
    if (replaying || auto || status !== "animating") return;
    const pr = pendingRuling.current;
    if (pr) {
      pendingRuling.current = null;
      setReviewing(false);
      setFrozen(false);
      setCaption(pr.title);
      setAnnounce(`${pr.title}. ${pr.text}`);
      whistle();
      if (pr.rec && lastScript.current) {
        lastScript.current = { s: lastScript.current.s, r: pr.rec };
        recRef.current = pr.rec;
        setRec(pr.rec);
        setLast(resultOf(pr.rec));
        const at = { ...atSnap.current, challenges: [g.challenges[0], g.challenges[1]] as [number, number] };
        const to = seenAfter(at, pr.rec);
        settle(to);
        afterwards(pr.rec, at, to);
      } else {
        // The ruling costs a challenge and a timeout; a period that had run out stays on screen until its break.
        const s = seenRef.current;
        settle({ ...s, challenges: [g.challenges[0], g.challenges[1]], timeouts: s.periodOver ? s.timeouts : [g.timeouts[0], g.timeouts[1]] });
      }
      const e = eventItem(rulingEvent(pr.title, pr.text, pr.side), speed);
      put([{ ...e, ms: Math.max(e.ms, 3400 / pace) }]);
      rest(900);
      return;
    }
    const r = recRef.current;
    if (r) {
      const res = resultOf(r);
      setCaption(r.text);
      setLast(res);
      // What the film cannot show the benches: a flag, or a man who stays down.
      const flag = r.spec.outcome.penalty;
      const down = g.injuries.length > hurt.current ? g.players[g.injuries[g.injuries.length - 1].playerId] : undefined;
      hurt.current = g.injuries.length;
      if (down) setNews({ key: Date.now(), kind: "injury", side: down.teamId === g.home.id ? 0 : 1 });
      else if (flag) setNews({ key: Date.now(), kind: "badcall", side: flag.on === "off" ? r.poss : r.poss ? 0 : 1 });
      const at = atSnap.current;
      const to = seenAfter(at, r);
      settle(to);
      setAnnounce(`${r.text} ${res.label}.`);
      afterwards(r, at, to);
      if (r.spec.outcome.firstDown || res.tone === "score") chime(true);
      else if (res.tone === "turnover" && r.spec.outcome.kind !== "pat" && r.spec.outcome.kind !== "fg") chime(false);
    } else settle();
    rest(900);
  };

  const onEvent = (e: PlayScript["events"][number]) => {
    if (reviewing) return; // the call is in doubt: the footage plays without commentary
    const again = replaying || !!auto;
    if (!auto) setCaption(e.text);
    // The sound of it comes from useStadiumSound; the cheering here is what the stands look like.
    if (again) return;
    const loud = e.kind === "touchdown" ? 1 : ["interception", "sack", "fumble"].includes(e.kind) ? 0.85 : e.kind === "catch" ? 0.5 : e.kind === "tackle" ? 0.2 : 0;
    if (loud) setCheer({ key: Date.now(), level: loud });
  };

  const snapT = script?.events.find((e) => e.kind === "snap")?.t ?? 0;
  const onTime = (t: number) => {
    stadium.sound.time(t);
    if (reviewing && !froze.current && t >= moment.current) {
      // Freeze on the deciding instant.
      froze.current = true;
      setFrozen(true);
      later(() => setFrozen(false), 1500);
    }
    if (replaying) setTime((x) => (Math.abs(x - t) > 0.05 ? t : x));
    else if (!auto && !reviewing && !animDone) setSinceSnap((x) => (Math.floor(t - snapT) !== x ? Math.floor(t - snapT) : x));
  };

  const skip = (until: "drive" | "quarter" | "end") => {
    turn.current++;
    busy.current = false;
    stopTimers();
    air.clear();
    setReplaying(false);
    setReviewing(false);
    setFrozen(false);
    setHalftimeOpen(false);
    pendingRuling.current = null;
    pendingPlay.current = null;
    opened.current = true;
    if (breakDue.current !== null) {
      // The break on air is over; a coach still gets his halftime unless he asked for the whole game.
      if (halftimeDue.current && until !== "end") {
        setScript(null);
        return endBreak();
      }
      period.current = breakDue.current;
      breakDue.current = null;
      halftimeDue.current = false;
    }
    const startDrive = g.drives.length;
    const start = nextPeriod(g);
    let lastRec: PlayRecord | null = null;
    let guard = 0;
    while (g.phase !== "final" && guard++ < 1500) {
      const now = nextPeriod(g);
      if (until === "drive" && g.drives.length > startDrive && g.phase !== "pat") break;
      if (until === "quarter" && now !== start) break;
      // Coaches get their halftime adjustments unless they asked for the whole game.
      if (atHalf && until !== "end" && now === 3 && period.current < 3) break;
      if (now >= 3) staffHalftime();
      const r = resolve(g, {});
      if (r) lastRec = r;
      trackDeficit();
    }
    // A break is worth showing when you skipped to it, not when you skipped past it. Halftime is always shown.
    const now = nextPeriod(g);
    const toHalf = until !== "end" && now === 3 && period.current < 3;
    if (until === "end" || (until === "drive" && !toHalf)) period.current = Math.max(period.current, now);
    else if (now > period.current + 1) period.current = now - 1;
    setCmt(null);
    if (lastRec) {
      recRef.current = lastRec;
      setRec(lastRec);
      setCaption(lastRec.text);
      setLast(resultOf(lastRec));
      lastScript.current = { s: buildNextScript(lastRec.spec, null), r: lastRec };
      setHasReplay(!solid);
    }
    memory.current = { ...memory.current, scorer: null };
    warnDue.current = false;
    timeoutRef.current = false;
    setTimeoutArmed(false);
    setFourthGo(false);
    setScript(null);
    if (toHalf) startBreak(3);
    else settle(now > g.quarter ? seenAtPeriod(g, now) : undefined);
    setStatus("idle");
    setConfirmEnd(false);
    setAnnounce(until === "end" ? "Simulated to the end of the game." : until === "quarter" ? "Simulated to the end of the quarter." : "Simulated to the end of the drive.");
    rerender();
  };

  const replay = () => {
    if (!lastScript.current || status === "animating" || status === "presnap") return;
    air.clear();
    setScript(lastScript.current.s);
    setRec(lastScript.current.r);
    if (reels.current.has(lastScript.current.r)) setReel({ film: reels.current.get(lastScript.current.r)!, of: lastScript.current.r });
    setReplaying(true);
    setPaused(false);
    setTime(0);
    setSeek({ key: Date.now(), t: 0 });
    whoosh();
    setAnnounce("Replaying the last play. Nothing in the game changes.");
  };
  const backToLive = () => {
    setReplaying(false);
    setSeek(undefined);
    if (status === "idle" || status === "between" || status === "await") setScript(null);
    const r = recRef.current;
    if (r) {
      setRec(r);
      setCaption(r.text);
    }
    setAnnounce("Back to the live game.");
  };

  // A replay the director called for. The live field comes back when it ends or is skipped.
  const autoId = auto && air.active ? air.active.id : 0;
  useEffect(() => {
    if (!autoId) return;
    whoosh();
    setScript(null);
    return () => whoosh(0.3);
  }, [autoId]);

  const callTimeout = () => {
    if (!canTimeout) return;
    if (timeoutLock.current || userSide === null) return;
    timeoutLock.current = true;
    if (!callEngineTimeout(g, userSide)) {
      timeoutLock.current = false;
      rerender();
      return;
    }
    timeoutRef.current = false;
    setTimeoutArmed(false);
    setClock(g.rules.playClock);
    setSeen(seenLive(g));
    setCaption(`${g.timeouts[userSide] === 0 ? "Timeout. No timeouts left." : `Timeout. ${g.timeouts[userSide]} left.`}`);
    setAnnounce(`Timeout, ${userSide === 0 ? g.home.name : g.away.name}. Clock stopped.`);
    whistle();
    air.clear();
    const left = g.timeouts[userSide];
    put([
      { ...eventItem(timeoutEvent(userSide, left, viewRef.current), speed), hold: settings.level !== "off" },
      ...timeoutCard(show, seenRef.current, userSide, left, settings.quick ? "off" : settings.level),
    ]);
    rerender();
    later(() => { timeoutLock.current = false; }, 350);
  };
  const liveBall = status === "working" || (status === "animating" && !replaying && !reviewing);
  const timeout = timeoutState(g, coaching ? userSide : null, liveBall);
  const canTimeout = timeout.can;
  const timeoutWhy = timeout.reason || `Timeout. ${g.timeouts[userSide ?? 0]} left.`;

  /** Going for it hands the play to whoever calls the offense. */
  const goForIt = (on: boolean) => (on && calls.offense === "computer" ? runStep({ fourth: "go" }) : setFourthGo(on));

  const nextSnap = () => {
    if (status !== "between") return;
    air.clear();
    setStatus("idle");
  };
  /** Ends the segment on air. `all` ends the whole run of them. */
  const skipShow = (all = false) => (all ? air.skipAll(isSegment) : air.skip());

  // Field lines and colours. While a play or its replay is on, they come from its record; otherwise from what the viewer has seen.
  const running = (status === "animating" || status === "between") && !animDone;
  const spec = auto ? auto.rec.spec : replaying || running ? rec?.spec ?? null : null;
  const dir = attackDir({ quarter: seen.quarter }, seen.poss);
  const los = dir > 0 ? 10 + seen.ballOn : 110 - seen.ballOn;
  const liveLines = seen.phase === "play" && status !== "final" && !seen.periodOver;
  const shownScript = auto ? auto.script : script;
  const last2 = lastScript.current;
  // Across the field, the next snap comes from where the last play ended, moved in to the hash marks.
  const nextY = nextBallY(last2 && { spec: last2.r.spec, script: last2.s }, { offTeam: (seen.poss === 0 ? g.home : g.away).id, special: null });
  const shown = auto ? auto.rec.spec : script ? rec?.spec : null;
  const offTeam = shown ? (shown.offTeam === g.home.id ? g.home : g.away) : seen.poss === 0 ? g.home : g.away;
  const defTeam = offTeam === g.home ? g.away : g.home;
  // Home team in its colours, visitors in white.
  const kit = (t: Team): [string, string] => (t === g.home ? t.colors : ["#f3f3ef", t.colors[0]]);
  const teamsField = useMemo(() => ({ left: { abbr: home.abbr, colors: home.colors }, right: { abbr: away.abbr, colors: away.colors } }), [home, away]);
  const autoSeek = useMemo(() => (auto ? { key: autoId, t: auto.from } : undefined), [autoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showing3 = auto && reels.current.has(auto.rec) ? { film: reels.current.get(auto.rec)!, of: auto.rec } : reel;
  const shownRec = auto ? auto.rec : lastScript.current?.s === script ? lastScript.current?.r : rec;
  const plan = showing3.film?.plan;
  // A badge for everyone who may catch it, and a ring under the best player on the field.
  const marks = useMemo<Mark[]>(() => {
    const of = showing3.of;
    if (!of || replaying || auto || animDone) return [];
    const best = [...of.spec.offPlayers, ...of.spec.defPlayers].map((p, index) => ({ index, dev: g.players[p.id]?.dev, id: p.id })).filter((p) => p.dev === "Superstar");
    const mine = best.find((p) => g.players[p.id]?.teamId === c.userTeam) ?? best[0];
    const hidden = coaching && of.poss !== userSide;
    const eligible = !plan || hidden ? [] : plan.players.flatMap((p, index) => (index >= 6 && p.job.do === "route" ? [{ index, kind: "receiver" as const, label: "XYABR"[index - 6] ?? "X" }] : []));
    return [...(mine ? [{ index: mine.index, kind: "star" as const }] : []), ...eligible];
  }, [showing3.of, plan, replaying, auto, animDone, coaching, userSide, c.userTeam, g]);
  const painted = useMemo(() => fieldMarks(theme), [theme]);
  const losYd = spec ? (spec.dir > 0 ? 10 + spec.los : 110 - spec.los) : liveLines ? los : null;
  const firstYd = spec ? (spec.special ? null : spec.dir > 0 ? 10 + spec.firstDownAt : 110 - spec.firstDownAt) : liveLines ? (dir > 0 ? 10 + Math.min(100, seen.ballOn + seen.dist) : 110 - Math.min(100, seen.ballOn + seen.dist)) : null;
  const way = spec ? spec.dir : dir;
  const downSeen = spec ? (shownRec?.down ?? 0) : seen.down;
  const distSeen = spec ? (shownRec?.dist ?? 10) : seen.dist;
  const ballSpot = spec?.ballY !== undefined ? (spec.dir > 0 ? spec.ballY : 160 / 3 - spec.ballY) : dir > 0 ? nextY : 160 / 3 - nextY;
  const situation = useMemo(
    () => (losYd === null || downSeen < 1 ? null : { losX: losYd * YARD, firstX: firstYd === null || (way > 0 ? firstYd >= 110 : firstYd <= 10) ? null : firstYd * YARD, dir: way, ballZ: ballSpot * YARD, down: downSeen, dist: (spec ? spec.los + distSeen : seen.ballOn + distSeen) >= 100 ? ("goal" as const) : distSeen, playClock: status === "await" && clockOn ? clock : null }),
    [losYd, firstYd, way, downSeen, distSeen, ballSpot, status, clockOn, clock, seen.ballOn, spec],
  );

  const onAir = live && air.active && isSegment(air.active.payload) ? air.active : null;
  const show3 = useMemo(() => (onAir ? cueFor(onAir.payload as Segment, game.round, onAir.id, onAir.ms) : null), [onAir?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const field: PlayFieldProps = {
    film: showing3.film,
    filmed: shownScript !== null && showing3.of === shownRec && showing3.film !== null,
    look: solid ? {
      home, away, weather, time: timeOfDay, camera: replaying ? replayCamera : auto || reviewing ? "replay" : settings.camera, preset: settings.zoom, quality: settings.quality,
      situation, offense: offTeam === g.home ? 0 : 1, marks, paint: { ornament: painted.ornament, colour: painted.paint }, round: game.round, show: show3,
      // Your own routes are drawn before the snap. The other side's stay secret until the replay.
      routes: !coaching || replaying || !!auto || (rec?.poss ?? seen.poss) === userSide,
      waiting: status === "await" && !replaying && !auto,
      covered: 64, minutes: atSeconds(seen) / 60, cheer, news,
      tense: status !== "final" && seen.quarter >= 4 && seen.clock <= 300 && Math.abs(seen.score[0] - seen.score[1]) <= 8,
    } : null,
    onLost: () => setFlatOnly(true),
    script: shownScript,
    teams: teamsField,
    offColors: kit(offTeam),
    defColors: kit(defTeam),
    losX: spec ? (spec.dir > 0 ? 10 + spec.los : 110 - spec.los) : liveLines ? los : null,
    firstX: spec ? (spec.special ? null : spec.dir > 0 ? 10 + spec.firstDownAt : 110 - spec.firstDownAt) : liveLines ? (dir > 0 ? 10 + Math.min(100, seen.ballOn + seen.dist) : 110 - Math.min(100, seen.ballOn + seen.dist)) : null,
    speed: auto ? auto.rate : replaying ? replaySpeed : reviewing ? 0.5 : speed,
    paused: paused || frozen,
    mode,
    overlays: auto ? { ...overlays, routes: true } : overlays,
    seek: auto ? autoSeek : seek,
    onTime,
    onEvent,
    onEnd,
    spot: !auto && animDone && !replaying && liveLines ? [los, dir > 0 ? nextY : 53.33 - nextY] : null,
    label: `${away.name} at ${home.name}. ${caption}`,
  };

  const stadium = useStadiumSound({
    weather: g.weather, market: home.market, playoff: !!game.round, neutral: !!game.neutral, seen,
    phase: status === "final" || g.phase === "final" && signedOff.current ? "final" : !opened.current ? "pregame" : seen.periodOver || halftimeOpen ? "break" : status === "between" ? "between" : "presnap",
    near: paused ? 0.3 : halftimeOpen ? 0.4 : air.holding && !auto ? 0.65 : 1,
    script: field.script, rec: shownRec, log: field.filmed ? field.film!.log : null, live: !replaying && !auto && !reviewing,
    seek: field.seek, speed: field.speed,
    view: !solid ? "side" : replaying || auto || reviewing ? "replay" : settings.camera === "behind" ? "behind" : "side",
  });

  const bug = bugState({
    seen,
    teams: [g.home, g.away],
    records: show.records,
    clock: running && rec && !reviewing ? liveClock(rec, sinceSnap) : undefined,
    playClock: status === "await" && decision.kind === "play" && clockOn ? clock : null,
  });

  // The bar is not on air until the pregame show is over; it then builds itself for the kickoff.
  const showing = air.active && isSegment(air.active.payload) ? air.active.payload.lane : null;
  const pregameOn = seen.phase === "kickoff" && view.plays.length === 0 && settings.level !== "off" && (!opened.current || showing === "show");
  const locked = status === "final";
  const simBlocked = locked ? "The game is over" : status === "await" ? "Make your call first (0 lets the coordinator call it)" : "";

  return {
    g, coaching, settings, setSettings, theme, cond, show, reduced, live, pace,
    status, bug, pregame: pregameOn, seen, view, last: animDone && status !== "animating" ? last : null, rec, script, caption, announce, cmt, animDone, reviewing, frozen,
    speed, setSpeed, replaySpeed, setReplaySpeed, replayCamera, setReplayCamera, solid, flatOnly, paused, setPaused, stepMode, setStepMode, mode, setMode, overlays, setOverlays,
    replaying, hasReplay, time, setSeek, replay, backToLive, commentOn, toggleComment,
    air, auto, skipShow, leagueScores, atSeconds,
    decision, needsUser, runStep, nextSnap, skip, simBlocked, confirmEnd, setConfirmEnd,
    clock, clockOn, setClockOn, fourthGo, setFourthGo: goForIt, nextY, halftimeOpen, halftimeDone, offPlays, defPlays,
    soundLevel: stadium.level, setSoundLevel: stadium.setLevel,
    callTimeout, canTimeout, timeoutArmed, timeoutWhy,
    field, playing: status === "animating" || (status === "idle" && !!script), replayLength: script ? duration(script) : 1,
  };
}
export type GameFlow = ReturnType<typeof useGameFlow>;

/**
 * Who receives in overtime. The toss is made inside the engine's next step when a score ended regulation, so that
 * step is run on a throwaway copy; only the toss is read from it.
 */
function overtimeReceiver(g: GameState): 0 | 1 | null {
  if (g.quarter > 5) return null;
  if (g.quarter === 5) return g.phase === "kickoff" ? (g.poss === 0 ? 1 : 0) : null;
  const { players, home, away, plays, ...rest } = g;
  const copy = { ...structuredClone(rest), players, home, away, plays: plays.slice() } as GameState;
  const r = resolve(copy, {});
  return r?.spec.special === "kickoff" || r?.spec.special === "onside" ? (r.poss === 0 ? 1 : 0) : null;
}
