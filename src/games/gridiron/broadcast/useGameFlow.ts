/**
 * How a game day runs: when to snap, what the viewer has seen, reviews, breaks, replays and simulating ahead.
 * The engine decides everything; this only decides when each thing is shown.
 */
import { STATION_IDS } from "./networks/stations";
import type { Struck } from "./Impact";
import { holdsIt } from "../gmMomentum";
import { playerRef, worthOf } from "./view";
import { FELT, impactsOf, impactWord, type Impact as Hit } from "../sim/log/impacts";
import { setGame, setSky, type GamePatch } from "../gmGodGame";
import { shortName } from "../gmPlayers";
import { bodyOfMan } from "../gmGear";
import { starOf } from "../gmStars";
import { defenseUnit, offenseUnit } from "../sim/fast/lineups";
import type { UnitCue } from "../field3d/between";
import { taleOf } from "../gmPersona";
import type { PlayPlan } from "../sim/plan/types";
import { paceFor, situationOf, type Pace } from "../sim/brain/coach";
import type { News } from "../field3d/sideline";
import { useEffect, useMemo, useRef, useState } from "react";
import { reportEvent } from "../../../lib/achievements";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { duration, type CameraMode } from "../fieldRender";
import { nextBallY } from "../gmBall";
import { Ahead, CalledOff, hisNext, isHis, onHalf, type InHand, lineup, physicsPlay, type Lineup, type Snap } from "../gmPhysics";
import { usePlayPad } from "../control/playPad";
import { cueOf, verdict } from "../gmFieldSfx";
import { setDuty } from "../gmBody";
import { useLivePlay } from "./useLivePlay";
import { airOf, lineCalls } from "../gmSnap";
import { hashSeed } from "../gmRandom";
import { canDraw3D } from "../field3d/Field3D";
import { wearOf } from "../gmGear";
import { heightOf, weightOf } from "../gmPhysique";
import type { Film } from "../field3d/film";
import { announce as refereeSays, hush } from "../gmVoice";
import { trackPlay, type Tracking } from "../gmTracking";
import type { Mark } from "../field3d/marks";
import { weatherFor, weatherOn, type Weather } from "../field3d/weather";
import { climateOf, dayAt, dayOf, skyNews, soundOf } from "../gmSky";
import { hourOf, kickoffAt, partOf, sunAt } from "../gmSun";
import { PlayRoom } from "../sim/client";
import { YARD } from "../sim/physics/units";
import type { PlayFieldProps } from "./PlayField";
import { computerHalftime } from "../gmAuto";
import { gameSeed } from "../gmCareer";
import { fateOf } from "../gmFate";
import { commentaryFor } from "../gmCommentary";
import { attackDir, callTimeout as callEngineTimeout, createGame, decideFlag, flagChoice, type FlagChoice, nextDecision, runPlay, step, tickClock, timeoutState, type Decision, type GameState, type PlayRecord, type StepInput } from "../gmEngine";
import { getDefensivePlays, getOffensivePlays, getSpecialPlays, offCallFor } from "../gmPlaybook";
import { buildNextScript } from "../gmPlayScript";
import type { QbOrders } from "../sim/brain/pocket";
import { CALLOUT } from "../sim/log/script";
import { chime, whistle, whoosh } from "../gmSfx";
import { ranting, scrum } from "../gmTempers";
import { afterwords, chatter, coachSays, partyShouts, yells } from "../gmShouts";
import { quarterback } from "../gmFieldSfx";
import { applause, breakHuddle, engine, micOn, organ, signature, siren, slowDown, speedUp, stompClap, tile } from "../gmShowSfx";
import { REFEREE_SPEAKS, REVIEW, RIDE, SCUFFLE } from "../field3d/scenePlan";
import { clockAt } from "../gmTracking";
import type { PlaySpec, Career, PlayScript, ScheduledGame, Team } from "../gmTypes";
import { eventItem, eventsFor, finalEvent, injuryEvents, rulingEvent, takeoverEvent, timeoutEvent } from "./bugEvents";
import { bugState, liveClock, nextPeriod, seenAfter, seenAtPeriod, seenAtSnap, seenLive, type Seen } from "./bugState";
import { CUT } from "../field3d/touchdown";
import { dayOfWeather, forDay, headLook } from "../gmCoachLook";
import { crewNo } from "../sim/rules/fouls";
import { coachBit, ejectionOf, momentOf, reviewOf, temperOf, greetingOf, type Tempers, afterPlay, finalShow, halftime, isSegment, kickoffCard, item as showItem, measureOf, makeShow, newMemory, overtime, playerOfTheGame, pregame, quarterBreak, secondHalf, timeoutCard, twoMinute, type OnAir, type Segment, unitIntro } from "./director";
import { harder, validateRules } from "../gmRules";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type BroadcastSettings } from "./settings";
import { downText, ordinal, resultOf, type Tone } from "./situation";
import { NETWORKS, pickNetwork } from "./networks/networks";
import { dressed } from "../nfl/uniforms";
import { GUESTS, pickStation, STATIONS } from "./networks/stations";
import { conditions, fieldMarks, HOLIDAYS, pickThemeId, themeFor } from "./themes";
import type { Holiday } from "../field3d/traditionArt";
import { bugInfo } from "./bugLine";
import { cueFor, isLive } from "./playoffShow";
import { useLeagueScores } from "./useLeagueScores";
import { composureOf } from "../gmPlays";
import type { Marked } from "./Impact";
import { useOnAir } from "./useOnAir";
import { useStadiumSound } from "./useStadiumSound";
import { driveOf, gameTime, snapView, type View } from "./view";

/** idle: deciding what comes next. working: the snap is being played out in the background. presnap: the play is known, the broadcast is finishing. between: waiting for Next snap. */
export type Status = "idle" | "working" | "presnap" | "animating" | "between" | "await" | "final";
/**
 * Skipping ahead stops the whole game: the field, the clock and the broadcast hold still while the plays are run, then
 * it says what happened and the game goes on. `ask` waits for a yes before the rest of the game is played.
 */
export interface Sim { until: SkipTo; stage: "ask" | "run" | "done"; score: [number, number]; quarter: number; clock: number; plays: number; text: string; news: string[] }
export type SkipTo = "drive" | "quarter" | "end" | "mine";
export type PlayCall = { id: string; name: string; call: ReturnType<typeof offCallFor> };
export const PLAY_CLOCK = 25;

/** The tempo drawn into one of your own plays, when it has one. */
const drawnPace = (play?: PlayCall): Pace | undefined => {
  const t = play && "plan" in play.call ? (play.call as { plan?: PlayPlan }).plan?.tempo : undefined;
  return t === "hurry" ? "hurry" : t === "slow" ? "chew" : undefined;
};
const cloneTeam = (t: Team): Team => ({ ...t, plan: { ...t.plan } });
/** The hardest hit, or the best catch, in a play somebody filmed. */
const powerOf = (f: Film): number => impactsOf(f.log).reduce((m, x) => Math.max(m, x.power), 0);

/** Every play comes from this one call into the engine. Custom and built-in plays take the same route; the AI never receives a custom play. */
const resolve = (g: GameState, input: StepInput, play?: PlayCall): PlayRecord | null => (play ? runPlay(g, { id: play.id, name: play.name, call: play.call }, input) : step(g, input));

const SPECIAL_CAPTION: Record<string, string> = { kickoff: "Kickoff", onside: "Onside kick", punt: "Punt", fg: "Field goal try", pat: "Extra point", twopoint: "Two-point try" };

/** What a man who has watched the film sees before the snap on third down: only what they are really showing him, never the name of the call. */
const filmSays = (d: NonNullable<PlaySpec["def"]>) => (d.call === "Blitz" || d.blitz ? "You have seen this on film: somebody extra is coming" : d.cover === "Prevent" || d.cover === "4" || d.cover === "2" || d.cover === "Tampa 2" ? "You have seen this on film: they are sitting deep. Take what is short" : d.call === "Man" || d.cover === "0" || d.cover === "1" ? "You have seen this on film: every man has his man" : "You have seen this on film: they drop into zones. Find the hole between them");
export interface Lock { /** The one man who is yours. The staff calls the game, for you as for everybody else. */ player: number; /** Whether you may change the play at the line. */ checks: boolean; /** The call sheet is yours: every play of your offense, fourth downs too. Defense, kicks and tries stay with the staff. */ calls?: boolean; /** What the people on the air know about him, best first. */ tales?: string[]; hero?: { title: string; text: string }; /** He has watched their film this week. */ film?: boolean; /** Only the snaps he is in on are shown; the rest of the game is played ahead. */ only?: boolean }
export function useGameFlow({ c, game, userSide, lock }: { c: Career; game: ScheduledGame; userSide: 0 | 1 | null; lock?: Lock }) {
  const home = c.teams[game.home];
  const away = c.teams[game.away];
  const coaching = userSide !== null;
  /** Your coordinators have the calls. Every game starts with you, and either side can take over at any time. */
  const [staffCalls, setStaffCallsState] = useState(!!lock);
  /** Road to Glory: he has the call sheet, and has not handed it back during the game. */
  const [sheet, setSheet] = useState(!!lock?.calls);
  const atHalf = coaching && !staffCalls;
  // Teams are copied for the game so halftime adjustments apply to this game only.
  const g = useMemo<GameState>(
    () => { const [h, a] = dressed(cloneTeam(home), cloneTeam(away), gameSeed(c, game), !!game.round || kickoffAt(gameSeed(c, game), game.week, game.round).slot === "night", !!game.round); return createGame({ fate: fateOf(c, game), home: h, away: a, players: c.players, seed: gameSeed(c, game), playoff: !!game.round || !!game.special, neutral: game.neutral, week: game.week, sky: game.sky, userTeam: lock ? null : userSide, mine: userSide, rules: userSide !== null && !lock && loadSettings().difficulty === "hard" ? harder(validateRules(c.rules)) : c.rules }); },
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
  const net = pickNetwork({ seed: c.seed, year: c.year, week: game.week, setting: settings.network });
  const tv = home.level ? home.level : !home.nfl && (GUESTS as string[]).includes(settings.network) ? settings.network as (typeof GUESTS)[number] : home.nfl ? pickStation({ seed: c.seed, year: c.year, game, slot: kickoffAt(g.seed, game.week, game.round).slot, awayConf: away.conf, theme: pickThemeId({ year: c.year, week: game.week, round: game.round }), setting: settings.station }) : undefined;
  const theme = useMemo(() => themeFor({ year: c.year, week: game.week, round: game.round, conf: home.conf, net, tv, today: new Date() }), [c.year, game.week, game.round, home.conf, net, tv]);
  const cond = useMemo(() => conditions(g.weather, g.seed, game.week), [g, g.weather, game.week]);
  const coaches = useMemo(() => { const day = dayOfWeather(g.weather, cond.temp ?? 60); return [forDay(headLook(c, home), day), forDay(headLook(c, away), day)] as const; }, [c, home, away, g.weather, cond.temp]);
  const show = useMemo(() => { const s = makeShow(c, game, theme, cond, userSide); if (lock?.hero) s.hero = { id: lock.player, ...lock.hero }; return s; }, [c, game, theme, cond, userSide, lock?.hero]); // eslint-disable-line react-hooks/exhaustive-deps
  /** How many things about him have been said, and after which play the last one was. */
  const toldOf = useRef({ n: 0, at: -6 }), card = useRef(0);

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
  /** Minutes of football gone, as if quarters were fifteen long. The sky and the sun go by it, in half-minute steps. */
  const gone60 = Math.floor((((Math.min(5, g.quarter) - 1) * g.rules.quarterMinutes + Math.max(0, g.rules.quarterMinutes - g.clock / 60)) * 30) / Math.max(1, g.rules.quarterMinutes)) / 2;
  const weather = useMemo<Weather>(() => {
    return g.weather === "Dome" ? weatherFor("clear", g.seed, true) : weatherOn(dayAt(dayOf(g.weather, g.seed, game.week), g.seed, game.week, gone60), airOf(g.weather, g.seed, game.week, gone60), !!climateOf(home.city)[3]);
  }, [g, g.weather, game.week, gone60, home]);
  const skySound = useMemo(() => (g.weather === "Dome" ? null : soundOf(dayAt(dayOf(g.weather, g.seed, game.week), g.seed, game.week, gone60), !!climateOf(home.city)[3])), [g, g.weather, game.week, gone60, home]);
  /** What the scorebug says about it now. */
  const condNow = useMemo(() => conditions(g.weather, g.seed, game.week, gone60), [g, g.weather, game.week, gone60]);
  const sun = useMemo(() => sunAt(hourOf(kickoffAt(g.seed, game.week, game.round).hour, gone60), game.week, home.city, home.id), [g, game.week, game.round, gone60, home]);
  const timeOfDay = partOf(sun);
  const heats = useRef(new Map<PlayRecord, Snap["heat"]>());
  const reels = useRef(new Map<PlayRecord, Film>());
  const [reel, setReel] = useState<{ film: Film | null; of: PlayRecord | null }>({ film: null, of: null });
  const [cheer, setCheer] = useState<{ key: number; level: number } | undefined>();
  const [news, setNews] = useState<(News & { key: number }) | undefined>();
  /** The last thing said about the weather. */
  const skySaid = useRef("");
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
  /** It has run to its end, and whether it starts again by itself. */
  const [replayOver, setReplayOver] = useState(false), [replayLoop, setReplayLoop] = useState(false);
  const watched = useRef<{ s: PlayScript; r: PlayRecord } | null>(null);
  const [hasReplay, setHasReplay] = useState(false);
  const [animDone, setAnimDone] = useState(true);
  const [fourthGo, setFourthGo] = useState(false);
  /** A flag you may take or turn down. The play is over and nothing has been marked off yet. */
  const [flagAsk, setFlagAsk] = useState<FlagChoice | null>(null);
  /** He has just taken or turned down a flag: the referee tells everybody, however short the broadcast is. */
  const answered = useRef(false);
  const [clock, setClock] = useState(() => g.rules.playClock);
  const [clockOn, setClockOn] = useState(true);
  /** What you have told your quarterback. It holds until you change it. */
  const [orders, setOrders] = useState<QbOrders>({});
  /** How fast your offense goes between snaps. Null leaves it to the staff. */
  const [tempo, setTempo] = useState<Pace | null>(null);
  /** The move a player has just made, for the callout over the field. */
  /** The hit on screen right now, and who the game is leaning toward. */
  const [struck, setStruck] = useState<Struck | null>(null);
  const [marked, setMarked] = useState<Marked | null>(null);
  useEffect(() => { if (!marked) return; const id = window.setTimeout(() => setMarked(null), marked.tier === 1 ? 2400 : 3400); return () => window.clearTimeout(id); }, [marked]);
  const [momentum, setMomentum] = useState<ReturnType<typeof holdsIt>>(null);
  const [moved, setMoved] = useState<{ key: number; word: string; num: number; name: string; side: 0 | 1 } | null>(null);
  const [halftimeOpen, setHalftimeOpen] = useState(false);
  // Your captains go out for the toss before the show. Handing the game to the staff leaves it to them.
  const [tossOpen, setTossOpen] = useState(() => userSide !== null && !lock && settings.level === "full" && !settings.quick && !g.plays.length);
  const [timeoutArmed, setTimeoutArmed] = useState(false);
  const [seen, setSeenState] = useState<Seen>(() => seenLive(g));
  /** The wind as your kicker feels it: with him or against him, and across. */
  const breeze = useMemo(() => {
    const w = airOf(g.weather, g.seed, game.week, gone60).wind;
    const way = attackDir({ quarter: seen.quarter }, userSide ?? 0) > 0 ? 1 : -1;
    return { down: w[0] * way, across: w[2] * way };
  }, [g, game.week, gone60, seen.quarter, userSide]);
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

  const [sim, setSim] = useState<Sim | null>(null);
  /** Nothing moves: you paused, or the game is being skipped ahead. */
  const frozenGame = paused || sim !== null;
  const air = useOnAir<OnAir>(frozenGame);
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
  /** An official has thrown his flag and the play is still going. */
  const [flagUp, setFlagUp] = useState(false);
  const froze = useRef(false);
  const moment = useRef(0);
  /** The short scenes with a coach this game has had. */
  const bits = useRef<{ last: number; seen: string[] }>({ last: -9, seen: [] });
  const tempers = useRef<Tempers>({ fights: 0, rants: 0, last: -99 });
  const pendingRuling = useRef<{ title: string; text: string; side: 0 | 1; rec: PlayRecord | null } | null>(null);
  /** The play on screen has already ended once. Two clocks can report the same whistle. */
  const ended = useRef(false);
  /** The play the engine has finished and the viewer has not seen start. */
  const pendingPlay = useRef<{ r: PlayRecord; s: PlayScript; film: Film | null } | null>(null);
  const atSnap = useRef<Seen>(seen);
  /** The last period the viewer has been taken into, and the one whose break is on air. */
  const period = useRef(1);
  const breakDue = useRef<number | null>(null);
  const halftimeDue = useRef(false);
  /** What the staff changed at halftime, once it has; null until then. */
  const staffChanges = useRef<string[] | null>(null);
  const staffHalftime = (theirs = staffCalls) => (staffChanges.current ??= userSide !== null && theirs ? computerHalftime(g, userSide) : []);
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

  const own = useMemo(() => ({ off: getOffensivePlays(c, { includeDisabled: true }).filter((p) => p.origin === "custom"), def: getDefensivePlays(c, { includeDisabled: true }).filter((p) => p.origin === "custom") }), [c, c.customPlays]);

  const specials = useMemo(() => getSpecialPlays(c, { includeDisabled: true }), [c, c.customPlays]);
  /** What the other side has sent onto the field on fourth down, a try or a kickoff. Looked at once per snap. */
  const seenLineup = useRef<{ key: string; is: Lineup | null }>({ key: "", is: null });
  const theirs = (): Lineup | null => {
    const key = `${g.plays.length}:${g.rs}:${g.phase}:${g.clock}:${g.down}`;
    if (seenLineup.current.key !== key) seenLineup.current = { key, is: lineup(g) };
    return seenLineup.current.is;
  };
  const decision: Decision = nextDecision(g);
  /** Whether the next down is one a man with the call sheet calls: his offense is on the field, and he with it. Looked at once per snap. */
  const sheetKey = useRef<{ key: string; is: boolean }>({ key: "", is: false });
  const hisCall = (): boolean => {
    if (!lock || !sheet || g.review || g.phase !== "play" || g.poss !== userSide) return false;
    const key = `${g.plays.length}:${g.quarter}:${g.down}:${g.dist}:${g.ballOn}`;
    // On fourth down the staff may be about to kick, and that is his to decide as well.
    if (sheetKey.current.key !== key) sheetKey.current = { key, is: hisNext(g, lock.player) || (nextDecision(g).kind === "fourth" && !!g.plays.at(-1)?.spec.offPlayers.some((p) => p.id === lock.player)) };
    return sheetKey.current.is;
  };
  /** Only one side of the ball is his: the coordinators have the other, and it is played ahead or watched. */
  const half = !lock && userSide !== null && settings.part !== "both" ? settings.part : null;
  const his = () => !half || onHalf(g, userSide!, half);
  const needsUser = (d: Decision): boolean => {
    if (lock) return (d.kind === "play" || d.kind === "fourth") && hisCall();
    if (!coaching || staffCalls || g.phase === "final" || !his()) return false;
    if (d.kind === "play") return true;
    if (d.kind === "kickoff" && g.rules.noKickoff) return false;
    if (d.kind === "kickoff" && settings.callKicks) return d.team === userSide || theirs() !== null;
    if ((d.kind === "fourth" || d.kind === "pat") && d.team !== userSide) {
      const is = theirs()?.kind;
      return is === "go" ? d.kind === "fourth" : !!is && settings.callKicks;
    }
    if (d.kind === "kickoff") return d.team === userSide && g.quarter >= 4 && g.score[userSide] < g.score[userSide === 0 ? 1 : 0];
    return d.kind !== "final" && d.team === userSide;
  };
  /** Hands the calls to your coordinators, or takes them back, from the next snap on. */
  const setStaffCalls = (on: boolean) => {
    if (lock) {
      if (!lock.calls || on === !sheet) return;
      setSheet(!on);
      setFourthGo(false);
      if (status === "await") setStatus("idle");
      setAnnounce(on ? "Your coach is calling the plays." : "You are calling the plays.");
      return;
    }
    if (!coaching || on === staffCalls) return;
    setStaffCallsState(on);
    g.userTeam = on ? null : userSide;
    setFourthGo(false);
    if (on) halftimeDue.current = false;
    if (on) setTossOpen(false);
    if (on && halftimeOpen) halftimeDone(staffHalftime(true));
    else if (status === "await") setStatus("idle");
    setAnnounce(on ? "Your coordinators are calling the plays." : "You are calling the plays.");
  };

  // ---------- playing it yourself ----------
  const pad = usePlayPad();
  /** The players are yours: a PS5 controller is connected, you have not chosen to coach, and there is a field to play on. */
  const playable = coaching && solid && pad && settings.control !== "coach";
  const inHand = playable && (!staffCalls || !!lock) && !sim;
  /** A locked man takes part in the snaps he is in on, with the ball on his side. */
  const hisSnap = (spec: PlaySpec) => !lock ? !half || (spec.offTeam === (userSide === 0 ? g.home : g.away).id) === (half === "offense") : (spec.offTeam === (userSide === 0 ? g.home : g.away).id && isHis(spec, lock.player));
  const inHandRef = useRef(inHand);
  inHandRef.current = inHand;
  /** What the snap being played was called with, in case it is started over with other men. */
  const called = useRef<{ given: StepInput; play?: PlayCall }>({ given: {} });
  const acts = useRef<{ timeout: () => void; again: () => void }>({ timeout: () => undefined, again: () => undefined });
  /** The snap that has just ended was in his own hands: the film is not shown again, so the stands answer it here. */
  const byHand = useRef(false);
  const hands = useLivePlay({
    close: settings.playCam === "close",
    paused: () => setPaused((p) => !p),
    call: (x) => {
      if (x.do === "timeout") acts.current.timeout();
      else if (x.do === "tempo") setTempo(x.to === "normal" ? null : x.to);
      else if (x.do === "crowd") { setCheer({ key: Date.now(), level: x.quiet ? 0.05 : 0.9 }); stadium.sound.now([{ t: 0, name: x.quiet ? "hush" : "cheer", power: 0.7 }]); }
      else if (x.do === "sub") {
        const spec = hands.now?.look.spec, man = spec && [...spec.offPlayers, ...spec.defPlayers][x.index];
        if (man) { setDuty(g, man.id, "sit"); acts.current.again(); }
      }
    },
    event: (e, at, look) => {
      const people = [...look.spec.offPlayers, ...look.spec.defPlayers], homeBall = look.spec.offTeam === g.home.id;
      stadium.sound.now(cueOf(e, at, homeBall));
      const word = e.kind === "move" && e.move && e.clean ? CALLOUT[e.move] : undefined, p = e.who === undefined ? undefined : people[e.who];
      if (word && p) setMoved({ key: Date.now(), word, num: p.num, name: p.name, side: g.players[p.id]?.teamId === g.home.id ? 0 : 1 });
      if (e.kind === "flag") setFlagUp(true);
      const loud = e.kind === "touchdown" ? 1 : ["interception", "sack", "fumble"].includes(e.kind) ? 0.85 : e.kind === "catch" ? 0.5 : 0;
      if (loud) setCheer({ key: Date.now(), level: loud });
    },
  });
  useEffect(() => hands.hold(frozenGame), [frozenGame, hands.now !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shows run at reading speed; only fast-forward shortens them.
  const pace = speed >= 4 ? 2 : speed >= 2 ? 1.4 : 1;
  // Ceremonies need the 3D field and motion. Without them each becomes a board, at a board's length, and the halftime show is dropped.
  const live = solid && !reduced;
  const put = (items: Parameters<typeof air.push>[0]) => air.push((live ? items : items.flatMap((i) => (!isSegment(i.payload) || !isLive(i.payload) ? [i] : i.payload.kind === "halfshow" ? [] : [{ ...i, ms: Math.min(i.ms, i.payload.kind === "podium" ? 8000 : 5200) }]))).filter((i) => !(solid && isSegment(i.payload) && i.payload.lane === "replay" && !reels.current.has(i.payload.rec))).map((i) => (isSegment(i.payload) && i.payload.lane !== "replay" && i.payload.kind !== "league" ? { ...i, ms: Math.round(i.ms / pace) } : i)));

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
    ended.current = false;
    setFlagUp(false);
    setMoved(null);
    setStruck(null);
    air.clear();
    if (live && p.film && speed < 4 && !p.r.spec.special) breakHuddle();
    setRec(p.r);
    setScript(p.s);
    if (p.film) setReel({ film: p.film, of: p.r });
    hands.clear();
    setSeek(undefined);
    setReplaying(false);
    setAnimDone(false);
    setSinceSnap(0);
    setCmt(null);
    setStatus("animating");
    const sp = p.r.spec;
    setCaption(sp.fake ? SPECIAL_CAPTION[sp.fake] : sp.off ? `${sp.playName ?? sp.off.formation} · ${sp.off.concept}` : sp.special ? `${SPECIAL_CAPTION[sp.special]}${sp.kick && sp.special !== "onside" ? ` · ${sp.kick.name}` : ""}` : "");
  };

  /**
   * One step of the game. Everything that moves the game forward one play comes through here. To compute plays
   * elsewhere, await the result of resolve() and then call present(): nothing below it touches the engine.
   */
  const runStep = (given: StepInput = {}, play?: PlayCall) => {
    if (busy.current) return;
    // Road to Glory: the defense, the kicks and everything else he is not in on are played ahead, to his next snap.
    if (lock?.only && !play && !given.fourth && !g.review && !hisNext(g, lock.player)) return skip("mine");
    if (half && settings.rest === "ahead" && !staffCalls && !play && !given.fourth && !g.review && !his()) return skip("mine");
    const mineNow = coaching && (!staffCalls || sheet) && g.poss === userSide && g.phase === "play";
    const input: StepInput = mineNow ? { ...given, ...(Object.keys(orders).length ? { qb: orders } : {}), ...(tempo ?? drawnPace(play) ? { pace: tempo ?? drawnPace(play) } : {}) } : given;
    timeoutRef.current = false;
    setTimeoutArmed(false);
    const ahead = { review: g.review, flags: g.challenges[0] + g.challenges[1], spots: g.timeouts[0] + g.timeouts[1], log: g.log.length };
    if (!physics || physics.room.broken) return present(resolve(g, { ...input, ask: true }, play), ahead);
    busy.current = true;
    setStatus("working");
    if (!ahead.review) setCaption(g.phase === "play" ? (input.pace === "hurry" ? "No huddle" : "Coming to the line") : "Lining up");
    const mine = turn.current;
    called.current = { given, play };
    if (inHand) { setMoved(null); setFlagUp(false); air.clear(); }
    g.byHand = inHand || undefined;
    void physicsPlay(g, input, play, { ...options(), ...(inHand ? { hands: playIt, takes: hisSnap } : {}) }, inHand && (lock ? g.poss === userSide : his()) ? undefined : physics.ahead, () => !gone.current && turn.current === mine).catch((e: unknown) => {
      // Called off at the line: the same down is still to come.
      if (!(e instanceof CalledOff)) throw e;
      if (turn.current === mine && busy.current) { busy.current = false; setStatus("idle"); }
      return null;
    }).then((snap) => {
      if (!snap || turn.current !== mine) return;
      busy.current = false;
      if (gone.current) return;
      present(snap.rec, ahead, snap);
    });
  };
  /** One snap in your own hands. */
  const playIt: InHand = (snap, look, film) => {
    const attack = (look.spec.offTeam === g.home.id ? 0 : 1) === userSide, kick = !!look.spec.special && look.spec.special !== "twopoint";
    const setup = lineCalls(g, look.spec, attack ? 0 : 1, snap.plan, offPlays, defPlays, Math.max(12, clockOn ? clock : g.rules.playClock));
    setup.meter = settings.kickMeter;
    if (!kick) { const qb = look.spec.offPlayers[0]?.id ?? 0; quarterback(qb, g.players[qb]); }
    if (lock) { setup.lock = look.spec.offPlayers.findIndex((p) => p.id === lock.player); setup.subs = []; if (!lock.checks) setup.audibles = []; if (lock.film && g.down >= 3 && look.spec.def) setup.seen = filmSays(look.spec.def); }
    byHand.current = true;
    return hands.play(physics!.room, setup, kick && !attack && !["fg", "pat"].includes(look.spec.special!), snap, look, film);
  };
  /** Off the field without a play: the snap that was being played is dropped. */
  const walkAway = () => {
    if (!hands.now) return false;
    turn.current++;
    hands.stop();
    busy.current = false;
    setStatus("idle");
    return true;
  };
  acts.current = {
    timeout: () => { if (hands.now?.state.set && userSide !== null && g.timeouts[userSide] > 0 && walkAway()) later(() => callTimeoutRef.current(), 0); },
    again: () => { const { given, play } = called.current; if (walkAway()) later(() => againRef.current(given, play), 0); },
  };
  const againRef = useRef(runStep);
  againRef.current = runStep;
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
      ended.current = false;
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
      // On the way up from the huddle there is plenty to be heard.
      if (r.spec.off && !r.spec.special) { if (!inHand) quarterback(r.spec.offPlayers[0]?.id ?? 0, g.players[r.spec.offPlayers[0]?.id ?? -1]); if (live && speed <= 2 && !sim) chatter(r.n + (Math.abs(g.seed) % 97), g.clock <= 120 && (g.quarter === 2 || g.quarter === 4)); }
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
      if (physics && !lock?.only && !(half && settings.rest === "ahead") && (!inHandRef.current || (lock ? g.poss !== userSide : !his())) && !flagChoice(g) && !needsUser(nextDecision(g))) physics.ahead.start(g, options());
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
  /** What field tracking measured on a play there is film of. */
  const trackOf = (r: PlayRecord): Tracking | null => {
    const f = settings.tracking ? reels.current.get(r) : undefined;
    return f ? trackPlay(f) : null;
  };
  const keepReel = (r: PlayRecord, film: Film) => {
    const m = reels.current;
    m.set(r, film);
    // The best of them stay for halftime and the end of the game. The last two always do.
    const plays = viewRef.current.plays, swing = (x: PlayRecord) => Math.abs(x.wp - (plays[x.n - 1]?.wp ?? 0.5));
    const spare = [...m.keys()].slice(0, -2).map((x) => ({ x, worth: worthOf(x, swing(x), powerOf(m.get(x)!)) })).sort((a, b) => a.worth - b.worth || a.x.n - b.x.n).map((a) => a.x);
    while (m.size > 8 && spare.length) m.delete(spare.shift()!);
  };

  // The waiting play starts when the broadcast lets go of it.
  useEffect(() => {
    if (status === "presnap" && !air.holding && !frozenGame) beginPlay();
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
      put(halftime(show, v, s, level, scores, film, trackOf).filter((i) => !solid || !isSegment(i.payload) || i.payload.kind !== "replay" || reels.current.has(i.payload.rec)));
    } else if (due > 4) put(overtime(show, v, due, overtimeReceiver(g), level, g.rules));
    else put(quarterBreak(show, v, { ...next, score: s.score }, due - 1, level, scores));
    if (level !== "off") signature(theme.sting, theme.tv ?? theme.net, 0.8);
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
  const tossDone = () => {
    setTossOpen(false);
    setView();
    setSeen(seenLive(g));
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

  // An offense that is about to run its first real play of a possession. Kicks never get this, and neither does a drive under way.
  const lastRec = lastScript.current?.r;
  /** Something was skipped since the last play was watched to its end: the field is set up anew. */
  const [skipped, setSkipped] = useState(false);
  const unitDue = animDone && !sim && seen.phase === "play" && !seen.periodOver && !!lastRec && (skipped || !!lastRec.spec.special || lastRec.poss !== seen.poss) ? `${lastRec.n}:${seen.poss}` : null;
  /** The first time an offense comes out in a game its quarterback is introduced, and the eleven are seen coming on. Any other time they are simply in the huddle. */
  const introduced = useRef(new Set<0 | 1>());
  const introDue = () => !!unitDue && !skipped && !settings.quick && speed < 4 && settings.level === "full" && !introduced.current.has(seenRef.current.poss) && !viewRef.current.drives.some((d) => d.team === seenRef.current.poss && d.result);
  const comesOn = introDue();
  const unit = useMemo<UnitCue | null>(() => {
    if (!unitDue || !live) return null;
    const o = seenRef.current.poss;
    const eleven = offenseUnit(g, o, "11"), men = [...eleven.players, ...defenseUnit(g, o === 0 ? 1 : 0, "Base").players];
    return men.length < 22 ? null : { key: unitDue, ...(introduced.current.has(o) || comesOn ? {} : { huddled: true }), offense: o, qb: eleven.roles.indexOf("QB"), men: men.map((p) => { const b = bodyOfMan(p); return { ...b, wear: { ...b.wear, star: starOf(p.abilities, null) } }; }) };
  }, [unitDue, live]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The show waits for its pictures: what is on air is on air for so many seconds, and a computer still getting ready would miss them. */
  const [warm, setWarm] = useState(() => typeof window === "undefined" || reduced || settings.level === "off" || flatOnly);
  useEffect(() => {
    if (warm) return;
    let gone = false;
    const go = () => { if (!gone) setWarm(true); }, late = window.setTimeout(go, 12_000);
    const men = pregame(show, viewRef.current, settings.level).flatMap((x): Array<{ id: number; side: 0 | 1 }> => { const d = x.payload as Segment; return d.kind === "hook" ? d.stars.map((id, i) => ({ id, side: i as 0 | 1 })) : d.kind === "five" ? d.ids.map((id) => ({ id, side: d.side })) : d.kind === "stories" ? d.rows.map((r) => ({ id: r.player.id, side: r.player.side })) : d.kind === "coin" ? d.toss.captains.flatMap((l) => l.slice(0, 1).map((p) => ({ id: p.id, side: p.side }))) : []; });
    void Promise.all([import("./hook/studio"), import("./hook/StarStage")]).then(([a, b]) => a.warmUp(men.flatMap(({ id, side }) => { const p = c.players[id]; return p ? [{ man: { num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }, wear: wearOf(p), team: side ? away : home, away: side === 1, glow: ["#fff", "#fff"] as [string, string] }] : []; }), b.dressed)).catch(() => false).finally(go);
    return () => { gone = true; window.clearTimeout(late); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { void import("./hook/studio").then((x) => x.closeStudio()); }, []);
  // Drive the game: decide what happens when idle.
  useEffect(() => {
    if (status !== "idle" || replaying || halftimeOpen || tossOpen || sim) return;
    if (!opened.current) {
      if (!warm) return;
      opened.current = true;
      const items = pregame(show, viewRef.current, settings.level);
      if (items.length) {
        // The opening brings its own music. Without motion it is a board, and has the short tune.
        if (reduced || !items.some((x) => isSegment(x.payload) && x.payload.kind === "hook")) signature(theme.sting, theme.tv ?? theme.net);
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
        put([eventItem(finalEvent(seenLive(g), viewRef.current), speed), ...finalShow(show, viewRef.current, seenLive(g), playerOfTheGame(g), settings.level, settings.quick ? undefined : { power: (r) => { const f = reels.current.get(r); return f ? powerOf(f) : solid ? null : 0; }, script: film, track: trackOf })]);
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
    if (introDue()) {
      const at = seenRef.current.poss, u = offenseUnit(g, at, "11");
      introduced.current.add(at);
      whoosh();
      put([unitIntro(show, at, u.players.map((p, i) => ({ id: p.id, slot: u.roles[i], num: p.num, name: p.last, rating: 0 })))]);
      return;
    }
    const d = nextDecision(g);
    if (needsUser(d)) {
      setStatus("await");
      setClock(g.rules.playClock);
      setAnnounce(
        d.kind === "challenge" ? "Replay review: you may challenge the call." :
        (d.kind === "fourth" || d.kind === "pat" || d.kind === "kickoff") && d.team !== userSide ? (theirs()?.kind === "go" ? "Fourth down, and they are going for it. Call your defense." : "They are lining up to kick. Choose your answer.") :
        d.kind === "pat" ? "Your touchdown. Choose the extra point or a two-point try." :
        d.kind === "kickoff" ? "Your kickoff. Choose how to kick it." :
        d.kind === "fourth" ? "Fourth down. Go for it, punt or kick a field goal." :
        `${g.poss === userSide ? "Your offense" : "Your defense"}: ${downText(seenRef.current)}. Choose a play.`,
      );
      return;
    }
    if (paused) return;
    const id = window.setTimeout(() => runStep(), 120);
    return () => window.clearTimeout(id);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Play clock for your call. It waits while something is on air.
  const ticking = status === "await" && decision.kind === "play" && !frozenGame && clockOn && !replaying && !air.holding;
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => {
      setClock((x) => x - 1);
      // The game clock runs too, unless the last play stopped it.
      const went = tickClock(g);
      if (went === "last") return runStep();
      if (!went) return;
      setSeen(seenLive(g));
      if (went === "warning") {
        whistle();
        setClock(g.rules.playClock);
        setAnnounce("Two-minute warning. Clock stopped.");
        put(twoMinute(show, viewRef.current, seenRef.current, settings.level));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [ticking]);
  useEffect(() => {
    if (status === "await" && !sim && clock <= 0 && decision.kind === "play" && clockOn) runStep();
  }, [clock]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The play is over on screen: the bar's event, commentary, then whatever the director has to say. */
  const afterwards = (r: PlayRecord, at: Seen, to: Seen, fresh: GameState["injuries"] = []) => {
    const items0: Parameters<typeof put>[0] = [];
    const v = viewRef.current;
    const o = r.spec.outcome;
    const offT = r.spec.offTeam === g.home.id ? g.home : g.away;
    const defT = offT === g.home ? g.away : g.home;
    const diff = at.score[r.poss] - at.score[r.poss === 0 ? 1 : 0];
    const line = commentaryFor(r, { prev: prevLead.current, diff, off: offT.abbr, def: defT.abbr });
    prevLead.current = line.lead;
    // Now and then the second voice has something to say about the man himself.
    const manId = (o.kind === "complete" ? r.spec.offPlayers[o.targetIdx ?? -1] : o.kind === "sack" || o.kind === "interception" ? r.spec.defPlayers[o.defenderIdx ?? -1] : r.spec.offPlayers[o.carrierIdx ?? -1])?.id;
    const man = manId !== undefined && !r.spec.special ? g.players[manId] : undefined;
    const tale = man && g.rules.personas !== "off" && hashSeed(g.seed, "aside", g.plays.length) % 9 === 0 ? taleOf(man, man.teamId === g.home.id ? g.away.id : g.home.id) : null;
    // In a game that is his, the second voice keeps coming back to him: right after something he did, and never two plays in a row.
    const his = lock?.tales && lock.tales.length > toldOf.current.n && r.n - toldOf.current.at >= 6 && !r.spec.special && r.spec.offPlayers.some((p) => p.id === lock.player) && !o.penalty ? lock.tales[toldOf.current.n] : null;
    if (his) toldOf.current = { n: toldOf.current.n + 1, at: r.n };
    setCmt({ lead: line.lead, color: his ? `On ${shortName(g.players[lock!.player])}: ${his}` : (tale ? `On ${shortName(man!)}: ${tale.text}` : line.color) });
    trackDeficit();
    if (userSide !== null && (o.touchdown || o.defTouchdown) && (o.defTouchdown ? r.spec.defTeam : r.spec.offTeam) === c.userTeam) reportEvent("gridiron", "touchdown");
    const events = r.overturned ? [] : eventsFor(r, at, to, v);
    // One of the two coaches has something to say about a play like that. After a score the scene says it.
    const worst = o.kind === "sack" || o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense) || !!o.turnoverOnDowns, best = (o.kind === "run" || o.kind === "complete" || o.kind === "scramble") && o.yards >= 18;
    if (live && !sim && speed <= 2 && !o.touchdown && !o.penalty && !worst && !best) afterwords(r.n + (Math.abs(g.seed) % 89));
    if (live && !sim && speed <= 2 && !o.touchdown && !o.defTouchdown && !o.penalty && (worst || best)) { const n = hashSeed(g.seed, "coach", r.n), glad = n % 2 === 0; coachSays(glad, (best === glad ? r.poss : r.poss ? 0 : 1) as 0 | 1, n % 7); }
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
    const out = afterPlay({ show, level: settings.level, quick: settings.quick, view: v, rec: r, at, to, memory: memory.current, inDoubt: !!g.review, script: film, track: trackOf, aroundLevel: settings.around, league: leagueScores(gameTime(to.quarter, to.clock, !!game.round)) });
    memory.current = out.memory;
    // On a field that is alive the referee and the trainers tell it themselves, so the panels stay off.
    const his1 = answered.current;
    answered.current = false;
    const moment = live && !sim && his1 ? momentOf(r, v, [], to.phase === "play" ? to.down : 0, r.n + 1) : live && !settings.quick && settings.level !== "off" && speed < 4 && !r.overturned && !sim ? momentOf(r, v, fresh, to.phase === "play" ? to.down : 0, r.n + 1) ?? measureOf(r, v, to, r.n + 1, (hashSeed(g.seed, "chains", r.n) % 1000) / 1000) : null;
    const told = (e: { kind: string }) => !!moment && (e.kind === "flag" || (e.kind === "injury" && fresh.length < 2 && !his1));
    // Somebody has had enough. Never on top of an injury.
    const calm = live && !settings.quick && settings.level !== "off" && speed < 4 && !r.overturned && !sim && !fresh.length && to.phase !== "final" && !to.periodOver;
    const temper = calm ? temperOf(r, v, film(r), tempers.current, Math.abs(to.score[0] - to.score[1]) <= 8 && to.quarter >= 3, r.n + 1, (hashSeed(g.seed, "temper", r.n) % 1000) / 1000, (hashSeed(g.seed, "temper2", r.n) % 1000) / 1000) : null;
    if (temper && temper.payload.kind === "moment") { const f = temper.payload.scene.kind === "scuffle"; tempers.current = { fights: tempers.current.fights + (f ? 1 : 0), rants: tempers.current.rants + (f ? 0 : 1), last: r.n + 1 }; }
    const items = [...items0, ...(moment ? [moment] : []), ...(live && !settings.quick && settings.level !== "off" && speed < 4 && !sim ? [ejectionOf(r, v, r.n + 1.5)].filter((x) => x !== null) : []), ...(temper ? [temper] : []), ...[...events, ...injuryEvents(fresh, v)].filter((e) => !told(e)).map((e) => eventItem(e, speed)), ...(calm && !moment && !temper ? [greetingOf(r, v, r.n + 1, (hashSeed(g.seed, "greet") % 1000) / 1000)].filter((x) => x !== null) : []), ...out.items];
    // And now and then the picture goes to one of the head coaches. Never the same scene twice in a game.
    const last = to.phase === "final", quiet = items.every((x) => !(isSegment(x.payload) && x.payload.kind === "moment"));
    if (quiet && (calm || (last && live && !settings.quick && settings.level !== "off" && speed < 4 && !sim)) && (last || r.n - bits.current.last >= 7)) {
      const b = coachBit(r, v, r.n + 1, bits.current.seen.length, crewNo(g.seed) + g.home.id * 3 + (game.week ?? 0), (hashSeed(g.seed, "bit", r.n) % 1000) / 1000, { over: last, margin: to.score[0] - to.score[1], late: to.quarter === 4 && Math.abs(to.score[0] - to.score[1]) <= 8, big: !!game.round || Math.abs(to.score[0] - to.score[1]) >= 17 });
      const scene = b?.payload.kind === "moment" ? b.payload.scene : null;
      if (b && scene?.bit && !bits.current.seen.includes(scene.bit)) { bits.current = { last: r.n, seen: [...bits.current.seen, scene.bit] }; items.push(b); }
    }
    // The two-minute warning when the play itself ran the clock past it.
    if (g.rules.twoMinuteWarning && at.clock > 120 && to.clock <= 120 && !to.periodOver && (to.quarter === 2 || to.quarter === 4)) warnDue.current = true;
    if (warnDue.current && to.phase !== "pat") {
      warnDue.current = false;
      if (to.phase !== "final" && !to.periodOver) items.push(...twoMinute(show, v, to, settings.level));
    }
    // His own card when he has done something with his day and nothing else is on.
    if (lock && settings.level === "full" && !settings.quick && !sim && to.phase === "play" && !to.periodOver && items.every((x) => !isSegment(x.payload)) && r.poss !== userSide && r.n - card.current >= 16 && g.stats[lock.player] && g.stats[lock.player].pAtt + g.stats[lock.player].rAtt >= 5) {
      card.current = r.n;
      const ref = playerRef(v, lock.player), s = g.stats[lock.player], note = lock.tales?.[lock.tales.length - 1 - (r.n % Math.max(1, lock.tales.length))] ?? `${s.pCmp} of ${s.pAtt} today.`;
      items.push(showItem({ kind: "player", lane: "card", player: ref, note, say: `${ref.name}. ${note}` }, 4600));
    }
    put(items);
    if (events[0]?.size === "takeover") {
      signature(theme.sting, theme.tv ?? theme.net);
      whoosh();
    } else if (events[0]?.size === "panel") whoosh(0.3);
  };

  const rest = (ms: number) => {
    if (stepMode) setStatus("between");
    else later(() => setStatus((s) => (s === "animating" ? "idle" : s)), ms / Math.max(1, speed));
  };

  const auto = air.active && isSegment(air.active.payload) && air.active.payload.lane === "replay" ? air.active.payload : null;
  const onEnd = () => {
    if (replaying) { if (replayLoop) { setTime(0); setSeek({ key: performance.now(), t: 0 }); } else setReplayOver(true); return; }
    if (auto || status !== "animating" || ended.current) return;
    ended.current = true;
    setFlagUp(false);
    const pr = pendingRuling.current;
    if (pr) {
      pendingRuling.current = null;
      setReviewing(false);
      // The place the review looked at means nothing any more. Kept, the field would jump back to it after the next replay.
      setSeek(undefined);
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
      const e = eventItem(rulingEvent(pr.title, pr.text, pr.side), speed), shown = lastScript.current?.r;
      // On a field that is alive he goes to the screen himself, and says it himself.
      if (live && !settings.quick && settings.level !== "off" && speed < 4 && !sim && shown) put([reviewOf(pr.text.replace(/^.*? (loses a timeout|ruling on the field was [^.]*)\. /, ""), !!pr.rec, shown, viewRef.current, pr.side, g.plays.length * 2 + 100001)]);
      else put([{ ...e, ms: Math.max(e.ms, 3400 / pace) }]);
      rest(900);
      return;
    }
    // Your flag to take or turn down: ask before anything is announced.
    const ask = coaching && !staffCalls && !sim && settings.callFlags ? flagChoice(g) : null;
    if (ask) {
      setFlagAsk(ask);
      setCaption(`Flag: ${ask.name}`);
      setAnnounce(`Flag on ${ask.on === "off" ? "the offense" : "the defense"}, ${ask.name}. Accept or decline?`);
      return;
    }
    wrapUp();
  };
  const answerFlag = (choice: "accept" | "decline") => {
    if (!flagAsk) return;
    answered.current = true;
    setFlagAsk(null);
    const was = recRef.current;
    const r = decideFlag(g, choice);
    if (r && was && r !== was) {
      recRef.current = r;
      if (lastScript.current) {
        lastScript.current = { s: lastScript.current.s, r };
        films.current.set(r, lastScript.current.s);
      }
      const film = reels.current.get(was);
      if (film) {
        reels.current.delete(was);
        keepReel(r, film);
        setReel({ film, of: r });
      }
      setRec(r);
    }
    wrapUp();
  };
  /** Two men really met: say who, and how hard. */
  const onImpact = (x: Hit) => {
    if (x.power < 0.4 || reviewing || replaying || !shown) return;
    const p = [...shown.offPlayers, ...shown.defPlayers][x.who];
    if (!p || (x.kind === "tackle" && x.power < FELT)) return;
    setStruck({ key: Date.now(), word: impactWord(x), num: p.num, name: p.name, side: g.players[p.id]?.teamId === g.home.id ? 0 : 1, power: x.power, body: ["hit", "sack", "strip", "truck", "tackle", "pancake", "stiffarm", "stand", "decleat", "jar", "blind"].includes(x.kind) });
  };
  const wrapUp = () => {
    setMomentum(holdsIt(g.momentum ?? 0));
    const r = recRef.current;
    // PLAYS: everybody in the building saw it. The card, the stands and the ground under them.
    const mk = r?.mark, star = mk && g.players[mk.who];
    if (mk && star && live && !sim) {
      const to = Math.round(composureOf(g, star.id)), by = mk.calm.find(([id]) => id === star.id)?.[1] ?? 0, loved = game.neutral || mk.side === 0;
      setMarked({ key: Date.now(), tier: mk.tier, word: mk.word, num: star.num, name: `${star.first[0]}. ${star.last}`, side: mk.side, calm: [Math.max(0, Math.min(100, to - by)), to] });
      if (mk.tier >= 2) setCheer({ key: Date.now(), level: loved ? Math.min(1, 0.35 + mk.worth * 0.6) : 0.12 });
      if (mk.tier >= 3) stadium.sound.now([{ t: 0, name: "boom", power: Math.min(1, 0.45 + mk.worth * 0.4) }, { t: 0.08, name: loved ? "roar" : "gasp", power: Math.min(0.95, mk.worth * 0.8) }]);
    }
    setSkipped(false);
    if (r) {
      const res = resultOf(r);
      // The sky is part of the story when it turns: said once, after a play, on the line under the picture.
      const turned = g.weather === "Dome" ? null : skyNews(dayOf(g.weather, g.seed, game.week), g.seed, game.week, gone60, 4, !!climateOf(home.city)[3]);
      // So is a man who was flattened and does not get straight up.
      const worst = r.blows?.[0], flat = worst && worst.force >= 8 ? g.players[worst.id] : undefined, by = worst?.by !== undefined ? g.players[worst.by] : undefined;
      const slow = flat && !g.injuries.some((x) => x.playerId === flat.id) ? worst!.kind === "pancake" ? ` ${flat.last} is put flat on his back${by ? ` by ${by.last}` : ""}.` : ` ${flat.last} is slow to get up${by ? ` after that hit from ${by.last}` : ""}.` : "";
      setCaption(turned && turned !== skySaid.current ? `${r.text} ${turned}.` : `${r.text}${slow}`);
      if (turned) skySaid.current = turned;
      setLast(res);
      if (byHand.current) { byHand.current = false; if (live && !sim) stadium.sound.now(verdict(r.spec, r.poss, r.down, !!game.neutral)); }
      // What the film cannot show the benches: a flag, or a man who stays down.
      const flag = r.spec.outcome.penalty;
      const fresh = g.injuries.slice(hurt.current);
      const down = fresh.length ? g.players[fresh[fresh.length - 1].playerId] : undefined;
      hurt.current = g.injuries.length;
      if (down) setNews({ key: Date.now(), kind: "injury", side: down.teamId === g.home.id ? 0 : 1 });
      else if (flag) setNews({ key: Date.now(), kind: "badcall", side: flag.on === "off" ? r.poss : r.poss ? 0 : 1 });
      else {
        // An ordinary play still means something to the two men who called it.
        const { outcome: o, special } = r.spec, other: 0 | 1 = r.poss ? 0 : 1, big = o.touchdown || o.defTouchdown || ["interception", "fumble", "sack"].includes(o.kind);
        if (!special && !big && r.down > 0) { if (o.firstDown || o.yards >= 8) setNews({ key: Date.now(), kind: "gain", side: r.poss }); else if (o.yards <= 1 || r.down >= 3) setNews({ key: Date.now(), kind: "stop", side: other }); }
      }
      const at = atSnap.current;
      const to = seenAfter(at, r);
      settle(to);
      setAnnounce(`${r.text} ${res.label}.`);
      afterwards(r, at, to, fresh);
      if (r.spec.outcome.firstDown || res.tone === "score") chime(true);
      else if (res.tone === "turnover" && r.spec.outcome.kind !== "pat" && r.spec.outcome.kind !== "fg") chime(false);
    } else settle();
    rest(900);
  };

  const onEvent = (e: PlayScript["events"][number]) => {
    if (reviewing) return; // the call is in doubt: the footage plays without commentary
    const again = replaying || !!auto;
    if (e.kind === "move") {
      const word = e.move && CALLOUT[e.move];
      const p = e.who === undefined || !shown ? undefined : [...shown.offPlayers, ...shown.defPlayers][e.who];
      if (word && p) setMoved({ key: Date.now(), word, num: p.num, name: p.name, side: g.players[p.id]?.teamId === g.home.id ? 0 : 1 });
      return;
    }
    if (!auto) setCaption(e.text);
    if (e.kind === "flag" && !again) {
      setFlagUp(true);
      setAnnounce("Flag on the play.");
    }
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

  /** The drive the viewer is in. One that is over, or has not been kicked off yet, means the next one. */
  const driveSeen = (): number => {
    const r = recRef.current;
    const watching = pendingPlay.current?.r ?? ((status === "animating" && !ended.current) ? r : null);
    if (watching && !watching.spec.special) return driveOf(watching);
    const last = g.drives.length - 1;
    return last < 0 || (g.drives[last].result && g.phase !== "pat") ? last + 1 : last;
  };
  /** Stops the game and skips ahead. It works from any point: a live ball, your call, a break, a review or a replay. */
  /** How often time has been skipped: the field is cleared each time. */
  const [cuts, setCuts] = useState(0);
  const skip = (until: SkipTo) => {
    if (sim?.stage === "run" || status === "final") return;
    if (until === "end" && sim?.stage !== "ask") {
      setSim({ until, stage: "ask", score: [seen.score[0], seen.score[1]], quarter: seen.quarter, clock: seen.clock, plays: 0, text: "", news: [] });
      return;
    }
    setSkipped(true);
    const drive = driveSeen();
    const inBreak = breakDue.current !== null;
    turn.current++;
    // A snap still being worked out, or played, would hold up the next one.
    hands.stop();
    if (busy.current) physics?.room.reset();
    busy.current = false;
    stopTimers();
    timeoutLock.current = false;
    air.clear();
    setReplaying(false);
    setReviewing(false);
    setFrozen(false);
    pendingRuling.current = null;
    pendingPlay.current = null;
    setFlagAsk(null);
    opened.current = true;
    if (breakDue.current !== null) {
      // The break on air is over; a coach still gets his halftime unless he asked for the whole game.
      if (halftimeDue.current && until !== "end") {
        setScript(null);
        setStatus("idle");
        return endBreak();
      }
      if (breakDue.current === 3) staffHalftime();
      period.current = breakDue.current;
      breakDue.current = null;
      halftimeDue.current = false;
    }
    setHalftimeOpen(false);
    setCmt(null);
    setFlagUp(false);
    setScript(null);
    setSeek(undefined);
    setAnimDone(true);
    setStatus("idle");
    const plays0 = g.plays.length, drives0 = Math.max(0, g.drives.length - 1);
    /** What the others did in the meantime, in one line. */
    const theirWay = (ds: GameState["drives"]) => { const d = ds.filter((x) => x.team !== userSide && x.result).pop(); return d ? `${(d.team === 0 ? g.home : g.away).name} drive: ${d.result}. Your ball.` : "Your ball."; };
    let lastRec: PlayRecord | null = null;
    let guard = 0;
    const there = () => {
      if (g.phase === "final" || guard >= 1500) return true;
      if (until === "end") return false;
      const now = nextPeriod(g);
      // Halftime always stops a skip, so nobody loses his adjustments.
      if (now === 3 && period.current < 3) return true;
      if (until === "mine") return lock ? hisCall() || hisNext(g, lock.player) : his();
      return until === "quarter" ? now > period.current : g.drives.length - 1 > drive && g.phase !== "pat";
    };
    const look = (stage: Sim["stage"], text: string, news: string[] = []): Sim => ({ until, stage, score: [g.score[0], g.score[1]], quarter: g.quarter, clock: g.clock, plays: g.plays.length - plays0, text, news });
    setSim(look("run", inBreak ? "" : recRef.current?.text ?? ""));
    setAnnounce(until === "mine" ? "Playing ahead to your next snap." : `Skipping to the end of the ${until === "end" ? "game" : until}.`);
    const batch = until === "drive" || until === "mine" ? 1 : until === "quarter" ? 2 : 5;
    const tick = () => {
      // As many plays as fit in the batch, but never so long that the screen stops answering.
      const stop = performance.now() + 30;
      for (let i = 0; i < batch && !there() && (i === 0 || performance.now() < stop); i++) {
        guard++;
        if (nextPeriod(g) >= 3 && period.current < 3) staffHalftime();
        lastRec = resolve(g, {}) ?? lastRec;
        trackDeficit();
      }
      if (!there()) {
        setSim(look("run", lastRec?.text ?? ""));
        later(tick, 60);
        return;
      }
      land();
    };
    const goLive = () => {
      setPaused(false);
      setSim(null);
    };
    const land = () => {
      setCuts((n) => n + 1);
      const now = nextPeriod(g);
      const toHalf = until !== "end" && now === 3 && period.current < 3;
      // A break is worth showing when you skipped to it, not when you skipped past it. Halftime is always shown.
      if (until === "end" || ((until === "drive" || until === "mine") && !toHalf)) period.current = Math.max(period.current, now);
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
      const news = g.injuries.slice(hurt.current).map((x) => `${g.players[x.playerId] ? `${g.players[x.playerId].first} ${g.players[x.playerId].last}` : "A player"} is hurt: ${x.name.toLowerCase()}`);
      hurt.current = g.injuries.length;
      settle(now > g.quarter && now === period.current ? seenAtPeriod(g, now) : undefined);
      // Stopped at the end of a period: its break comes next, and the bar must not run ahead of it.
      if (g.phase !== "final" && now > period.current) startBreak(now);
      const d = g.drives[drive];
      const text = g.phase === "final" ? "That's the game." : toHalf ? "It's halftime." : until === "mine" ? theirWay(g.drives.slice(drives0)) : until === "quarter" ? (now > 5 ? "Overtime is over." : `The ${ordinal(now - 1)} quarter is over.`) : d ? `${(d.team === 0 ? g.home : g.away).name} drive: ${d.result || "over"}, ${d.plays} ${d.plays === 1 ? "play" : "plays"} for ${d.yards} ${Math.abs(d.yards) === 1 ? "yard" : "yards"}.` : "On to the next drive.";
      setSim(look("done", text, news));
      setAnnounce(`${text} ${news.join(". ")}`);
      later(goLive, news.length ? 3600 : 1700);
    };
    later(tick, 60);
  };
  /** Back to the live game, or back to where you were if you changed your mind about skipping. */
  const resume = () => {
    if (sim?.stage === "ask") return setSim(null);
    if (sim?.stage !== "done") return;
    stopTimers();
    setPaused(false);
    setSim(null);
  };

  /** Plays on film from today, the newest first: any of them can be watched again. */
  const onFilm = () => [...reels.current.keys()].reverse();
  const replay = (of?: PlayRecord) => {
    if (of && films.current.has(of)) { watched.current = { s: films.current.get(of)!, r: of }; } else if (!replaying) watched.current = null;
    const show = watched.current ?? lastScript.current;
    if (!show || !lastScript.current || status === "animating" || status === "presnap") return;
    air.clear();
    setScript(show.s);
    setRec(show.r);
    if (reels.current.has(show.r)) setReel({ film: reels.current.get(show.r)!, of: show.r });
    setReplaying(true);
    setReplayOver(false);
    setPaused(false);
    setTime(0);
    setSeek({ key: Date.now(), t: 0 });
    whoosh();
    setAnnounce(of ? "Replaying an earlier play. Nothing in the game changes." : "Replaying the last play. Nothing in the game changes.");
  };
  /** Where the replay is, set by hand: the picture and the clock go there at once, playing or not. */
  const seekReplay = (t: number, stop?: boolean) => {
    const at = Math.max(0, Math.min(replayLength, t));
    if (stop !== undefined) setPaused(stop);
    setReplayOver(false);
    setTime(at);
    setSeek({ key: performance.now(), t: at });
  };
  /** The one button: goes, stops, and starts over when it has got to the end. */
  const playReplay = () => { if (replayOver || time >= replayLength - 0.05) seekReplay(0, false); else setPaused((p) => !p); };
  const backToLive = () => {
    setReplaying(false);
    setPaused(false);
    watched.current = null;
    setSeek(undefined);
    if (status === "idle" || status === "between" || status === "await") setScript(null);
    const r = recRef.current;
    if (r) {
      setRec(r);
      setCaption(r.text);
    }
    setAnnounce("Back to the live game.");
  };

  // What a stoppage and a replay sound like, timed with the picture. They stop with it.
  const onNow = air.active;
  useEffect(() => {
    const d = onNow && isSegment(onNow.payload) ? onNow.payload : null;
    if (!d || frozenGame) return;
    const ids: number[] = [];
    const at = (ms: number, f: () => void) => ids.push(window.setTimeout(f, Math.max(0, ms)));
    if (d.kind === "moment") {
      // He walks out, switches his microphone on, and only then talks.
      if (d.scene.kind === "flag" || d.scene.kind === "review") { const { words } = d, from = d.scene.kind === "review" ? REVIEW.back * 1000 : 0; at(from + 1050, micOn); const id = onNow!.id; at(from + REFEREE_SPEAKS * 1000, () => {
          // The picture stays on him until his last word, then a beat, whatever the voice of this device needs.
          let on = 0;
          const stop = () => window.clearInterval(on);
          if (refereeSays(words, g.seed, () => { stop(); air.keep(id, 900); })) { air.keep(id, 2500, true); on = window.setInterval(() => air.keep(id, 2500, true), 700); ids.push(on); }
        }); }
      else if (d.scene.kind === "scuffle") { at(100, () => ranting(2, 3.4)); at(SCUFFLE.grab * 1000, scrum); at(SCUFFLE.crowd * 1000, whistle); at(SCUFFLE.apart * 1000, whistle); }
      else if (d.scene.kind === "tirade") at(500, () => { if (!yells(["coach-ref", 0, { voice: 0 }], ["coach-ref", 1.9, { voice: 0 }], ["coach-mad", 3.7, { voice: 1, say: "Are you" }])) ranting(1, 5); });
      else if (d.scene.kind === "greet") at(200, () => applause());
      else if (d.scene.kind === "score") { const { rage } = d.scene; at(200, () => { applause(); if (rage && !partyShouts(g.plays.length, rage, CUT - 0.2)) at(CUT * 1000 + 100, () => ranting(1, 3)); }); }
      else {
        const ride = d.scene.ride ?? "walk";
        const r = RIDE[ride];
        if (ride !== "walk") {
          at(r.come * 1000 - 900, () => { engine(r.stop - r.come + 1.4, ride === "ambulance"); if (ride === "ambulance") siren(2.7); });
          at(r.off * 1000, () => engine(2.6, ride === "ambulance"));
        }
        at(r.off * 1000 - 200, () => applause());
      }
    } else if (d.kind === "replay") {
      const slow = d.pace.find((p) => p.rate < 0.5);
      if (slow) { at(clockAt(d.pace, slow.from) - 120, slowDown); at(clockAt(d.pace, slow.to), speedUp); }
      for (const f of d.stats) at(clockAt(d.pace, f.at), () => tile(theme.tv ?? theme.net));
    }
    return () => { ids.forEach((id) => { window.clearTimeout(id); window.clearInterval(id); }); if (d.kind === "moment") hush(); };
  }, [onNow?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The home stand before a third down it wants, and the organ now and then in the quiet.
  const askKey = `${seen.quarter}:${g.plays.length}:${seen.down}:${seen.ballOn}`;
  useEffect(() => {
    if (seen.phase !== "play" || seen.periodOver || replaying || sim || frozenGame || speed >= 4 || g.neutral) return;
    if (status !== "await" && status !== "idle") return;
    const roll = hashSeed(g.seed, "stand", askKey) % 100;
    if (seen.poss === 1 && seen.down === 3 && roll < 70) stompClap(roll < 30 ? 4 : 3);
    else if (seen.down === 1 && roll < 7) organ(roll % 3);
  }, [askKey, status === "await"]); // eslint-disable-line react-hooks/exhaustive-deps

  // A replay the director called for. The live field comes back when it ends or is skipped.
  const autoId = auto && air.active ? air.active.id : 0;
  useEffect(() => {
    if (!autoId) return;
    whoosh();
    setScript(null);
    return () => whoosh(0.3);
  }, [autoId]);

  /** God Mode: the game as somebody would rather have it. Only between plays. */
  const godReady = status === "await" && !sim;
  const godSet = (x: GamePatch): string | null => {
    if (!godReady) return "Changes wait until the play is over.";
    const no = setGame(g, x);
    if (no) return no;
    air.clear();
    setClock(g.rules.playClock);
    setFourthGo(false);
    setSeen(seenLive(g));
    setCaption("God Mode changed the game.");
    rerender();
    return null;
  };
  /** God Mode's weather. Picked during a play, it turns when the play is over, since that play was made in the old one. */
  const [skyNext, setSkyNext] = useState<typeof g.weather | null>(null), still = status !== "animating" && status !== "working" && status !== "presnap" && !sim;
  const godSky = (sky: typeof g.weather) => setSkyNext(sky);
  useEffect(() => {
    if (!skyNext || !still) return;
    if (!setSky(g, skyNext)) setCaption("God Mode changed the weather.");
    setSkyNext(null);
    rerender();
  }, [skyNext, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const callTimeoutRef = useRef<() => void>(() => undefined);
  const callTimeout = () => {
    if (!canTimeout) return;
    // At the line, before the snap: everybody walks away from it, and the down is still to come.
    if (hands.now?.state.set) return acts.current.timeout();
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
  callTimeoutRef.current = callTimeout;
  const liveBall = sim !== null || status === "working" || (status === "animating" && !replaying && !reviewing);
  /** Set at the line with the ball still on the ground. */
  const atLine = !!hands.now?.state.set;
  const base = timeoutState(g, userSide, liveBall && !atLine), onShow = !!air.active && (isSegment(air.active.payload) || air.holding);
  const timeout = !base.can ? base
    : replaying || reviewing || tossOpen || halftimeOpen || seen.periodOver || !opened.current || onShow ? { can: false, reason: "Not during the broadcast." }
    : g.phase !== "play" ? { can: false, reason: "Not before a kick." }
    : base;
  const canTimeout = timeout.can;
  const timeoutWhy = timeout.reason || `Timeout. ${g.timeouts[userSide ?? 0]} left.`;

  const nextSnap = () => {
    if (status !== "between" || sim) return;
    air.clear();
    setStatus("idle");
  };
  /** Ends the segment on air. `all` ends the whole run of them. */
  const skipShow = (all = false) => (hush(), setSkipped(true), all ? air.skipAll(isSegment) : air.skip());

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
  const autoSeek = useMemo(() => (auto ? { key: autoId, t: auto.pace[0]?.from ?? 0 } : undefined), [autoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const replayLength = reel.film && reel.of === rec ? (reel.film.log.frames - 1) / reel.film.log.hz : script ? duration(script) : 1;
  const showing3 = auto && reels.current.has(auto.rec) ? { film: reels.current.get(auto.rec)!, of: auto.rec } : reel;
  const shownRec = auto ? auto.rec : lastScript.current?.s === script ? lastScript.current?.r : rec;
  const plan = showing3.film?.plan;
  // A badge for everyone who may catch it, and a ring under the best player on the field.
  const handMarks = useMemo<Mark[]>(() => hands.marks, [JSON.stringify(hands.marks)]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const onUnit = !!air.active && isSegment(air.active.payload) && air.active.payload.lane === "unit";
  // No huddle, by your order or because the clock says so.
  const hurrying = seen.phase === "play" && !unitDue && (seen.poss === userSide && !staffCalls ? tempo === "hurry" : paceFor(situationOf({ ...g, quarter: seen.quarter, clock: seen.clock, down: seen.down, dist: seen.dist, ballOn: seen.ballOn, poss: seen.poss, score: seen.score } as GameState)) === "hurry");

  const onAir = live && air.active && isSegment(air.active.payload) ? air.active : null;
  const show3 = useMemo(() => (onAir && !(!reduced && theme.tv && (STATION_IDS as readonly string[]).includes(theme.tv) && isSegment(onAir.payload) && onAir.payload.kind === "coin") ? cueFor(onAir.payload as Segment, game.round, onAir.id, onAir.ms) : null), [onAir?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const field: PlayFieldProps = {
    film: hands.now?.film ?? showing3.film,
    playing: hands.now !== null,
    filmed: hands.now !== null || shownScript !== null && showing3.of === shownRec && showing3.film !== null,
    look: solid ? {
      cuts, home, away, weather, time: timeOfDay, sun, camera: replaying ? (replayCamera === "replay" ? "show" : replayCamera) : auto ? "show" : reviewing ? "replay" : settings.camera, preset: settings.zoom, quality: "auto",
      situation, offense: offTeam === g.home ? 0 : 1, marks: hands.now ? handMarks : marks, paint: { ornament: painted.ornament, colour: painted.paint }, round: (home.level && game.round !== "BOWL" ? undefined : game.round) ?? "REG", holiday: HOLIDAYS.has(theme.id) ? (theme.id as Holiday) : "none", neutral: !!game.neutral, show: show3,
      // Your own routes are drawn before the snap. The other side's stay secret until the replay.
      stars: settings.stars,
      impact: settings.impact,
      onImpact,
      tracking: settings.tracking && (replaying || !!auto),
      alive: live && !replaying && !auto && !reviewing,
      crew: crewNo(g.seed),
      coaches,
      scene: air.active && isSegment(air.active.payload) && air.active.payload.kind === "moment" ? air.active.payload.scene : null,
      // They wait on the sideline until the broadcast has caught up and shows them coming.
      unit: !onUnit && comesOn ? null : unit,
      intro: onUnit ? air.active!.ms : undefined,
      hurry: hurrying,
      routes: !coaching || replaying || !!auto || (rec?.poss ?? seen.poss) === userSide,
      waiting: status === "await" && !replaying && !auto,
      covered: theme.tv ? STATIONS[theme.tv].covered : NETWORKS[theme.net].covered, minutes: atSeconds(seen) / 60, cheer, news,
      loud: status !== "final" && seen.phase === "play" && seen.poss === 1 && seen.down >= 3 && !game.neutral ? `${seen.quarter}-${seen.down}-${seen.ballOn}` : undefined,
      tense: status !== "final" && seen.quarter >= 4 && seen.clock <= 300 && Math.abs(seen.score[0] - seen.score[1]) <= 8,
    } : null,
    onLost: () => setFlatOnly(true),
    script: shownScript,
    teams: teamsField,
    offColors: kit(offTeam),
    defColors: kit(defTeam),
    losX: spec ? (spec.dir > 0 ? 10 + spec.los : 110 - spec.los) : liveLines ? los : null,
    firstX: spec ? (spec.special ? null : spec.dir > 0 ? 10 + spec.firstDownAt : 110 - spec.firstDownAt) : liveLines ? (dir > 0 ? 10 + Math.min(100, seen.ballOn + seen.dist) : 110 - Math.min(100, seen.ballOn + seen.dist)) : null,
    pace: auto ? auto.pace : undefined,
    speed: auto ? 0.9 : replaying ? replaySpeed : reviewing ? 0.5 : speed,
    paused: frozenGame || frozen,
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
    sky: skySound, weather: g.weather, home, market: home.market, playoff: !!game.round, neutral: !!game.neutral, seen,
    phase: status === "final" || g.phase === "final" && signedOff.current ? "final" : !opened.current ? "pregame" : seen.periodOver || halftimeOpen ? "break" : status === "between" ? "between" : "presnap",
    near: frozenGame ? 0.3 : halftimeOpen ? 0.4 : air.holding && !auto ? 0.65 : 1,
    script: field.script, rec: shownRec, log: field.filmed && !hands.now ? field.film!.log : null, live: !replaying && !auto && !reviewing, catches: solid && settings.impact && !replaying && !auto && !reviewing,
    seek: field.seek, speed: field.speed,
    view: !solid ? "side" : replaying || auto || reviewing ? "replay" : settings.camera === "behind" ? "behind" : "side",
  });

  const bug = bugState({
    seen,
    teams: [g.home, g.away],
    records: show.records,
    clock: hands.now ? Math.max(0, seen.clock - (hands.now.look.spec.special ? 0 : Math.floor(hands.now.since))) : running && rec && !reviewing ? liveClock(rec, sinceSnap) : undefined,
    playClock: hands.now?.state.set ? hands.now.clock : status === "await" && decision.kind === "play" && clockOn ? clock : null,
  });

  const info = bugInfo(view, seen, animDone && status !== "animating" ? last : null);

  // The bar is not on air until the pregame show is over; it then builds itself for the kickoff.
  const showing = air.active && isSegment(air.active.payload) ? air.active.payload.lane : null;
  const pregameOn = seen.phase === "kickoff" && view.plays.length === 0 && settings.level !== "off" && (!opened.current || showing === "show");
  const locked = status === "final";
  const simBlocked = locked ? "The game is over" : "";

  return {
    g, refresh: rerender, coaching, settings, setSettings, theme, cond: condNow, show, reduced, live, pace,
    status, bug, info, pregame: pregameOn, seen, view, last: animDone && status !== "animating" ? last : null, rec, script, caption, announce, cmt, animDone, reviewing, frozen, flagUp,
    speed, setSpeed, replaySpeed, setReplaySpeed, replayCamera, setReplayCamera, solid, flatOnly, paused, setPaused, stepMode, setStepMode, mode, setMode, overlays, setOverlays,
    replaying, hasReplay, time, tracked: replaying && rec ? trackOf(rec) : null, setSeek, replay, backToLive, commentOn, toggleComment,
    air, auto, skipShow, leagueScores, atSeconds,
    decision, needsUser, runStep, nextSnap, skip, sim, resume, simBlocked, staffCalls: lock ? !sheet : staffCalls, setStaffCalls,
    breeze, clock, clockOn, setClockOn, orders, setOrders, tempo, setTempo, moved, struck, marked, momentum, fourthGo, setFourthGo, nextY, halftimeOpen, halftimeDone, tossOpen: tossOpen && !sim, tossDone, offPlays, defPlays, own, specials, theirs, flagAsk, answerFlag,
    soundLevel: stadium.level, setSoundLevel: stadium.setLevel,
    callTimeout, canTimeout, timeoutArmed, timeoutWhy, godReady, godSet, godSky, skyNext,
    lock, hands: hands.now, playable, pad, inHand,
    field, playing: status === "animating" || (status === "idle" && !!script), replayLength, replayOver, replayLoop, setReplayLoop, seekReplay, playReplay, onFilm, watching: replaying ? rec : null, marks: replaying && !auto ? field.film?.log.events ?? [] : [],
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
