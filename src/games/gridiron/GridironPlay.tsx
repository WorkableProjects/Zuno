import { useMenuMusic } from "./gmMenuMusic";
import { SafeScreen } from "../../components/ui/SafeScreen";
import { reducedMotion } from "./shell/motion";
import { ovr } from "./gmPlayers";
import { gameSeed } from "./gmCareer";
import { arrivalFilm, gameBallFilm, type Film } from "./gmFilms";
import { headLook } from "./gmCoachLook";
import { dressedUp, kinOf } from "./shell/people";
import { openShop } from "./gmShop";
import { QUIT_EVENT, type QuitQuestion } from "../../lib/systemMenu";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import "@fontsource-variable/saira/wdth.css";
import type { GridironFile } from "../../game-files/schema/gridiron";
import { reportEvent, syncTrophies } from "../../lib/achievements";
import { gmEarned } from "./gmTrophies";
import { registerSfxSet } from "../../lib/sfx";
import { gameFontStyle } from "../gameFont";
import { finishLiveGame, isFired, phaseName, recordResult, simWeek, userGame, userTeam } from "./gmCareer";
import { finishGame, type GameState } from "./gmEngine";
import { autoAdvance, settle } from "./gmAuto";
import { aheadTo, type Moment } from "./gmAhead";
import { Ahead } from "./shell/Ahead";
import { addWear, ensureLiving, newsFeed } from "./gmLiving";
import { fullName } from "./gmPlayers";
import { exportCareerText, exportFileName, saveCareerResult } from "./gmSave";
import type { Career, ScheduledGame } from "./gmTypes";
import { answerCue, gmUi, gmUiSet } from "./gmUiSfx";
import { loadSettings } from "./broadcast/settings";
import { Playbook } from "./screens/Playbook";
import { Ctx, RevCtx, DirtyCtx, type GmCtx } from "./screens/ui";
import { BoxScore } from "./shell/BoxScore";
import { Schedules } from "./shell/Schedules";
import { Office, StaffRoom } from "./shell/Coach";
import { PressScreen } from "./shell/Press";
import { CoachCreator } from "./shell/CoachCreator";
import { Contracts } from "./shell/Contracts";
import { DepthChart } from "./shell/Depth";
import { Specialists } from "./shell/Specialists";
import { DraftRoom } from "./shell/Draft";
import { Gameday, WeekRecap, type Look } from "./shell/Gameday";
import { Awards, Bracket, HallOfFame, Leaders, Records, Crews, Scores, Seasons, Standings } from "./shell/League";
import { Market } from "./shell/Market";
import { director, type SceneSpec } from "./shell/motion";
import { parseRoute, playoffsSet, routeAt, sectionOf } from "./shell/nav";
import { Btn, ShellCtx, Title, type ShellApi } from "./shell/parts";
import { PlayoffBracket, PlayoffGames, PlayoffLeaders, Road } from "./shell/Playoffs";
import { eventOf, loserOf, playoffGames, ROUND_TITLE, statusLine, teamsLeft } from "./shell/bracket";
import { PlayerPage } from "./shell/PlayerPage";
import { Injuries, RosterHome, Schemes, Squad, Upgrades } from "./shell/Roster";
import { Saves } from "./shell/Saves";
import { SceneHost, sceneFor } from "./shell/Scenes";
import { SeasonRecap } from "./shell/SeasonRecap";
import { breakingStory } from "./shell/selectors";
import { Shell, type SaveView } from "./shell/Shell";
import { teamVars } from "./shell/theme";
import { Trades } from "./shell/Trades";
import { CampBattles } from "./shell/Camp";
import { StadiumScreen } from "./shell/StadiumEditor";
import { OwnerOffice } from "./shell/Owner";
import { GamePlan, Practice, Week } from "./shell/Week";
import { AutoScreen, StaffNote } from "./shell/AutoScreen";
import { NoteBar } from "./shell/NoteBar";
import { RulesScreen } from "./shell/RulesScreen";
import { GodScreen } from "./shell/GodScreen";
import { CareerBook, CollegeTables, JobOffers, OtherLeagues, Recruits, TeamView, Transfers } from "./shell/Ladder";
import { holdPros, prosReady } from "./ladder/world";
import { loadNfl } from "./nfl/league";
import "./gridiron.css";
import "./shell/shell.css";
import "./shell/screens.css";
import "./shell/scenes.css";
import "./shell/playoffs.css";
import { uiSize } from "./shell/size";
import { again } from "../../lib/again";

/** The game itself brings the 3D field with it, so it is fetched when a game starts and not with the menus. */
const Matchup = lazy(() => again(() => import("./shell/Matchup")));
const Cutscene = lazy(() => again(() => import("./field3d/Cutscene")).then((m) => ({ default: m.Cutscene })));
/** The best man your club has: the one the cameras wait for. */
const starOfClub = (c: Career) => Object.values(c.players).filter((p) => p.teamId === c.userTeam && !p.ps && !p.injury).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)[0] as Career["players"][number] | undefined;
const castOf = (c: Career) => { const men = Object.values(c.players).filter((p) => p.teamId === c.userTeam && !p.ps).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id); return { man: dressedUp(men[0]), one: kinOf(men[1], 1), two: kinOf(men[2], 2), three: kinOf(men[3], 1), coach: { look: { ...headLook(c, c.teams[c.userTeam]), headset: false, card: false, whistle: false } } } as never; };
const loadGameDay = () => again(() => import("./screens/GameDay"));
const GameDay = lazy(() => loadGameDay().then((m) => ({ default: m.GameDay })));

const Workshop = lazy(() => again(() => import("./shell/Workshop")));
const RoadPlay = lazy(() => again(() => import("./rtg/ui/RoadPlay")));

interface Props {
  file: GridironFile;
  onExit: () => void;
}
interface SaveState { status: "saved" | "unsaved" | "saving" | "error"; at: number | null; error?: string }

function saveLabel(s: SaveState): string {
  if (s.status === "saving") return "Saving";
  if (s.status === "error") return "Not saved";
  if (s.status === "unsaved") return "Unsaved changes";
  return s.at ? `Saved at ${new Date(s.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Saved";
}

/** Downloads a copy of the career as a file. Returns the message to show. */
function exportCareer(c: Career): string {
  try {
    const blob = new Blob([exportCareerText(c)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = exportFileName(c);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return `Exported ${a.download}. It's a copy for moving or backing up, separate from your save slots.`;
  } catch {
    return "Couldn't create the export file.";
  }
}

export function GridironPlay({ file, onExit }: Props) {
  const [career, setCareer] = useState<Career | null>(null), [road, setRoad] = useState(false);
  /** The workshop on the front page, and which bench. */
  const [shop, setShop] = useState<"plays" | "gear" | null>(null);
  useEffect(() => openShop(), []);
  // Everything pressed in here sounds like a football building, not like the launcher.
  useEffect(() => {
    const unregister = registerSfxSet(gmUiSet);
    return () => unregister();
  }, []);
  return (
    <div className="gr-app" style={gameFontStyle("gridiron")}>
      {road ? <Suspense fallback={null}><RoadPlay onExit={() => setRoad(false)} /></Suspense> : career
        ? <Franchise key={`${career.slot}-${career.seed}`} career={career} onSlots={() => setCareer(null)} onExit={onExit} />
        : shop ? <Suspense fallback={null}><Workshop tab={shop} onExit={() => setShop(null)} /></Suspense>
        : <Saves file={file} onExit={onExit} onRoad={() => setRoad(true)} onShop={setShop} onLoad={(c, fresh) => { setCareer(c); if (fresh) void director.play(sceneFor.hired(c.coachName, userTeam(c).name)); }} />}
    </div>
  );
}

function Franchise({ career, onSlots, onExit }: { career: Career; onSlots: () => void; onExit: () => void }) {
  const [trail, setTrail] = useState<string[]>(["gameday"]);
  const route = trail[trail.length - 1];
  const [player, setPlayer] = useState<number | null>(null);
  const [box, setBox] = useState<ScheduledGame | null>(null);
  const [news, setNews] = useState(false);
  const [look, setLook] = useState<Look>(null);
  const [tick, setTick] = useState(0);
  const [toast, setToast] = useState("");
  const [live, setLive] = useState<{ game: ScheduledGame; side: 0 | 1 | null } | null>(null);
  const [launching, setLaunching] = useState(false);
  const flight = useRef<(() => Promise<void>) | null>(null), landed = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>({ status: "saved", at: career.updatedAt || null });
  const [leaving, setLeaving] = useState<"quit" | "slots" | null>(null);
  const [savingNow, setSavingNow] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [breaking, setBreaking] = useState<{ id: string; title: string; tag: string; playerId?: number } | null>(null);
  const dirtyRef = useRef(false), routeRef = useRef(route), toastId = useRef(0), rev = useRef(0), busyRef = useRef(false);
  const origin = useRef<DOMRect | null>(null), opener = useRef<HTMLElement | null>(null);
  routeRef.current = route;

  // Trophies follow the career: what it already had when it was opened joins quietly, and what is new since is announced.
  const looked = useRef(false);
  useEffect(() => {
    const earned = gmEarned(career);
    if (!looked.current) syncTrophies(earned);
    else earned.forEach((id) => reportEvent("gridiron", id));
    looked.current = true;
  }, [tick, career]);

  // A coach on his way to the NFL may be called any summer, so its players are fetched ahead of time.
  useEffect(() => { if (career.ladder?.pro === "nfl" && !prosReady(career.ladder)) void loadNfl().then(holdPros, () => undefined); }, [career]);

  const flash = useCallback((m?: string) => {
    if (!m) return;
    setToast(m);
    const id = ++toastId.current;
    window.setTimeout(() => toastId.current === id && setToast(""), 3500);
  }, []);
  const update = useCallback((m?: string) => {
    setTick((x) => x + 1);
    rev.current++;
    setSaveState((s) => (s.status === "saving" ? s : { status: "unsaved", at: s.at }));
    flash(m);
    const cue = answerCue(m);
    if (cue) gmUi(cue);
  }, [flash]);

  /** Writes the career. Reports success only after storage confirms; failures stay visible in the frame. */
  const persist = useCallback(async (quiet = true): Promise<boolean> => {
    const mark = rev.current;
    setSaveState((s) => ({ status: "saving", at: s.at }));
    const r = await saveCareerResult(career);
    if (r.ok) {
      setSaveState({ status: mark === rev.current ? "saved" : "unsaved", at: career.updatedAt });
      if (!quiet) { flash("Saved to this device."); gmUi("save"); }
    } else {
      setSaveState((s) => ({ status: "error", at: s.at, error: r.error }));
      flash(r.error ?? "Couldn't save.");
      gmUi("blocked");
    }
    return r.ok;
  }, [career, flash]);

  // ---------------------------------------------------------------- moving around

  /** Screens report work in progress (a deal, a lineup, a play being edited); leaving them asks first. */
  const reportDirty = useCallback((d: boolean) => { dirtyRef.current = d; setDirty(d); }, []);
  const move = useCallback((to: string) => {
    setPlayer(null);
    setTrail((t) => {
      if (t[t.length - 1] === to) return t;
      // Going back to where you just were unwinds the trail instead of growing it.
      return t[t.length - 2] === to ? t.slice(0, -1) : [...t.slice(-14), to];
    });
  }, []);
  const go = useCallback((asked: string) => {
    const want = routeAt(career.level, asked);
    // The bracket moved out of League when the field was set. Its old address still leads there.
    const to = parseRoute(want).id === "bracket" && playoffsSet(career) ? "playoffs" : want;
    if (dirtyRef.current && to !== routeRef.current) { setPending(to); gmUi("blocked"); }
    else { if (to !== routeRef.current) gmUi("tab"); move(to); }
  }, [move, career]);
  const closePlayer = useCallback(() => {
    setPlayer(null);
    const el = opener.current;
    window.setTimeout(() => { if (el?.isConnected) el.focus({ preventScroll: true }); }, 0);
  }, []);
  const back = useCallback(() => {
    if (player !== null) { gmUi("back"); closePlayer(); return; }
    const { id } = parseRoute(routeRef.current);
    const home = sectionOf(id);
    const to = trail.length > 1 ? trail[trail.length - 2] : id !== home ? home : "gameday";
    if (to === routeRef.current) return;
    if (dirtyRef.current) go(to);
    else { gmUi("back"); move(to); }
  }, [player, trail, go, move, closePlayer]);
  const openPlayer = useCallback((id: number) => {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setBox(null);
    setPlayer(id);
  }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (saveState.status !== "saved" || dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState.status, dirty]);

  // ---------------------------------------------------------------- time

  /** Runs something slow after the button has painted, saves, then plays what came of it. */
  const work = useCallback((run: () => { message?: string; scenes: SceneSpec[]; route?: string }) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const top = Math.max(0, ...career.inbox.map((m) => m.id));
    window.setTimeout(() => {
      try {
        const r = run();
        gmUi("advance");
        update(r.message);
        const saved = persist();
        if (r.route) move(r.route);
        const lead = breakingStory(career, top);
        void saved.then(async () => {
          for (const s of r.scenes) await director.play(s);
          if (lead) gmUi("news");
          if (lead) setBreaking({ id: lead.id, title: lead.title, tag: lead.kind === "trades" ? "Trade desk" : lead.kind === "injuries" ? "Injury" : lead.from, playerId: lead.playerId });
        });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    }, 20);
  }, [career, move, persist, update]);
  useEffect(() => {
    if (!breaking) return;
    const id = window.setTimeout(() => setBreaking(null), 5900);
    return () => window.clearTimeout(id);
  }, [breaking]);

  const doAdvance = useCallback(() => {
    if (dirtyRef.current) { flash("Finish or undo what you have open first."); gmUi("blocked"); return; }
    if (isFired(career)) { gmUi("blocked"); flash(career.ladder ? "You've been let go. Take one of the jobs that are left." : "You've been let go. Start a new career from Save slots."); return; }
    work(() => {
      const learned = ensureLiving(career).nextNews;
      const round = eventOf(career);
      const year = career.year, seasons = career.history.length, hall = career.hallOfFame.length;
      const message = autoAdvance(career);
      const scenes: SceneSpec[] = [];
      let to: string | undefined;
      const me = userTeam(career);
      if (career.history.length > seasons) {
        const h = career.history[career.history.length - 1];
        if (h.champion === career.userTeam) { scenes.push(sceneFor.title(h.year, `${me.city} ${me.name}`)); if (!career.level) reportEvent("gridiron", "titleWon"); if (career.history.length === 1 && !career.god && !career.level) reportEvent("gridiron", "rookieTitle"); }
        else if (h.champion !== null) {
          const g = playoffGames(career).find((x) => x.round === "BOWL"), w = career.teams[h.champion];
          if (g?.result) scenes.push(sceneFor.crowned({ champion: w.id, year: h.year, over: loserOf(g)!, score: `${Math.max(...g.result.score)}-${Math.min(...g.result.score)}` }, `${w.city} ${w.name}`));
        }
        const label: Record<string, string> = { MVP: career.level === "hs" ? "State Player of the Year" : career.level ? "Best Player in the Country" : "Most Valuable Player", OPOY: "Offensive Player of the Year", DPOY: "Defensive Player of the Year", ROTY: career.level ? "Freshman of the Year" : "Rookie of the Year" };
        for (const k of ["MVP", "OPOY", "DPOY", "ROTY"]) {
          const a = h.awards[k];
          if (a?.playerId != null && (a.teamId === career.userTeam || k === "MVP") && scenes.length < 3) scenes.push(sceneFor.award({ playerId: a.playerId, big: label[k], line: a.teamId === career.userTeam ? `${me.name}, ${h.year}` : `${career.teams[a.teamId!].name}, ${h.year}` }, `${a.name} is the ${h.year} ${label[k]}.`));
        }
        // Abilities are earned when the season ends. The best two get their moment; the rest are in the news.
        for (const n of newsFeed(career).filter((x) => x.id >= learned && x.kind === "ability" && x.teamId === career.userTeam && /earns |becomes a Superstar/.test(x.title)).slice(-2)) {
          const p = n.playerId !== undefined ? career.players[n.playerId] : undefined;
          if (p) scenes.push(sceneFor.ability({ playerId: p.id, big: / earns (.+)$/.exec(n.title)?.[1] ?? "Superstar", line: `${fullName(p)}. ${n.body}` }, `${n.title}. ${n.body}`));
        }
        for (const x of career.hallOfFame.slice(hall)) {
          const p = career.players[x.playerId];
          if (p && p.career[p.career.length - 1]?.teamId === career.userTeam) scenes.push(sceneFor.hall({ playerId: p.id, big: "Number retired", line: `${p.career.length} seasons. He enters the Hall of Fame in ${x.year}.` }, `${fullName(p)} retires and will enter the Hall of Fame in ${x.year}.`));
        }
        if (isFired(career)) scenes.push(sceneFor.fired(career.coachName, me.name));
        to = isFired(career) ? "gameday" : `recap:${h.year}`;
      } else if (career.year > year) { scenes.push(sceneFor.season(career.year)); to = "gameday"; }
      else if (eventOf(career) && eventOf(career) !== round) {
        // A new round opens with its own show, whether or not your club is in it.
        const now = eventOf(career)!;
        scenes.push(sceneFor.round(now, `${ROUND_TITLE[now]}. ${teamsLeft(career).length} teams left. ${statusLine(career, career.userTeam)}`));
        to = round ? "gameday" : "playoffs";
      } else if (parseRoute(routeRef.current).id === "weekrecap") to = "gameday";
      return { message, scenes, route: to };
    });
  }, [career, flash, work]);

  /** Weeks at a time, to a moment that was picked. The screen draws between steps, and it can be stopped at any of them. */
  const [ahead, setAhead] = useState<{ going: string | null } | null>(null), halt = useRef(false);
  const openAhead = useCallback(() => {
    if (busyRef.current) return;
    if (dirtyRef.current) { flash("Finish or undo what you have open first."); gmUi("blocked"); return; }
    if (isFired(career)) { gmUi("blocked"); flash("You've been let go. Start a new career from Save slots."); return; }
    setAhead({ going: null });
  }, [career, flash]);
  const doJump = useCallback(async (to: Moment) => {
    if (busyRef.current) return;
    busyRef.current = true; halt.current = false;
    setBusy(true);
    const word = () => (career.phase === "regular" ? `Week ${career.week}` : career.phase === "playoffs" ? `Playoffs, week ${career.week}` : phaseName(career, career.phase)), seasons = career.history.length, me = userTeam(career);
    setAhead({ going: word() });
    try {
      await new Promise((ok) => setTimeout(ok, 40));
      const trip = await aheadTo(career, to.id, async () => { setAhead({ going: word() }); await new Promise((ok) => setTimeout(ok, 16)); return !halt.current; });
      gmUi("advance");
      const scenes: SceneSpec[] = [], h = career.history.at(-1);
      if (career.history.length > seasons && h) {
        if (h.champion === career.userTeam) scenes.push(sceneFor.title(h.year, `${me.city} ${me.name}`));
        else if (h.champion !== null) flash(`${career.teams[h.champion].city} won it all in ${h.year}.`);
      }
      if (trip.stopped === "fired") scenes.push(sceneFor.fired(career.coachName, me.name));
      const round = eventOf(career);
      if (trip.arrived && round) scenes.push(sceneFor.round(round, `${ROUND_TITLE[round]}. ${teamsLeft(career).length} teams left. ${statusLine(career, career.userTeam)}`));
      update(trip.arrived ? `${to.name}, ${career.year}` : trip.message);
      await persist();
      setAhead(null);
      move("gameday");
      void (async () => { for (const s of scenes) await director.play(s); })();
    } finally {
      busyRef.current = false;
      setBusy(false);
      setAhead(null);
    }
  }, [career, flash, move, persist, update]);

  const doSimWeek = useCallback(() => work(() => {
    const g = userGame(career), open = !!g && !g.result;
    settle(career);
    simWeek(career);
    const s = g?.result?.score;
    return { message: open && s ? `Final: ${career.teams[g.away].abbr} ${s[1]}, ${career.teams[g.home].abbr} ${s[0]}` : "Every game this week is final.", scenes: [] };
  }), [career, work]);

  /** A short film over everything, and what comes after it. */
  const [cut, setCut] = useState<{ film: Film; then: () => void } | null>(null);
  /** Coaching starts with a question: what they wear, who has the game and what is yours to play. */
  const [choosing, setChoosing] = useState<{ game: ScheduledGame; side: 0 | 1 } | null>(null);
  const launch = useCallback((game: ScheduledGame, side: 0 | 1 | null) => {
    if (busyRef.current) return;
    if (dirtyRef.current) { flash("Finish or undo what you have open first."); gmUi("blocked"); return; }
    if (side === null) kickoff(game, side);
    else { void loadGameDay(); setChoosing({ game, side }); }
  }, [flash]); // eslint-disable-line react-hooks/exhaustive-deps
  const kickoff = useCallback((game: ScheduledGame, side: 0 | 1 | null) => {
    // Your staff finish their work before kickoff, so the lineup on the field is theirs.
    if (settle(career)) update();
    const a = career.teams[game.away], h = career.teams[game.home];
    const code = loadGameDay();
    const go = () => {
      landed.current = null;
      code.then(() => { setLaunching(false); setLive({ game, side }); }, () => { setLaunching(false); flash("The game couldn't be loaded. Check your connection and try again."); });
    };
    // In your own stadium the camera flies from the menu to the kickoff, and the broadcast takes it from there.
    // Its versus screen says the rest, so the short wipe only runs for people who have those shows turned off.
    // On the road there is no flight to take: his best man walks in through somebody else's tunnel.
    if (side !== null && game.away === career.userTeam && !reducedMotion() && loadSettings().level === "full" && starOfClub(career)) { setCut({ film: arrivalFilm({ seed: gameSeed(career, game), big: !!game.round, away: true }), then: go }); return; }
    if (flight.current && game.home === career.userTeam && !game.neutral) {
      setLaunching(true);
      landed.current = go;
      void flight.current().then(() => landed.current?.());
    } else if (loadSettings().level === "off") void director.play(sceneFor.kickoff(a.id, h.id, `${a.name} at ${h.name}. Kickoff.`)).then(go);
    else go();
  }, [career, flash, update]);
  // Any press lands the camera at once.
  useEffect(() => {
    if (!launching) return;
    const land = (e: Event) => { e.preventDefault(); e.stopPropagation(); landed.current?.(); };
    window.addEventListener("keydown", land, true);
    window.addEventListener("pointerdown", land, true);
    return () => { window.removeEventListener("keydown", land, true); window.removeEventListener("pointerdown", land, true); };
  }, [launching]);

  const endLive = (g: GameState) => {
    if (!live) return;
    if (!live.game.result) {
      if (live.side === null) {
        if (g.heat) addWear(career, g.heat.hits);
        recordResult(career, live.game, finishGame(g));
      }
      else finishLiveGame(career, live.game, g);
    }
    const mine = live.side, won = mine !== null && g.score[mine] > g.score[1 - mine];
    if (won && live.game.round && !reducedMotion() && loadSettings().level === "full" && starOfClub(career)) setCut({ film: gameBallFilm({ seed: gameSeed(career, live.game), big: live.game.round === "BOWL" }), then: () => undefined });
    setLive(null);
    update(`Final: ${career.teams[live.game.away].abbr} ${g.score[1]}, ${career.teams[live.game.home].abbr} ${g.score[0]}`);
    void persist();
  };

  // Shows the recap of a finished season once per slot, even when the career was closed before it was seen.
  const lastRecap = career.recaps?.length ? career.recaps[career.recaps.length - 1].year : null;
  useEffect(() => {
    if (lastRecap === null) return;
    const key = `gridiron-recap-seen-${career.slot}`;
    let seen = 0;
    try { seen = Number(localStorage.getItem(key)) || 0; } catch { /* storage unavailable */ }
    if (lastRecap <= seen) return;
    try { localStorage.setItem(key, String(lastRecap)); } catch { /* storage unavailable */ }
    if (!isFired(career)) move(`recap:${lastRecap}`);
  }, [lastRecap, career, move]);

  // ---------------------------------------------------------------- leaving

  const finishLeave = (to: "quit" | "slots") => { setLeaving(null); reportDirty(false); director.clear(); if (to === "quit") onExit(); else onSlots(); };
  const leave = (to: "quit" | "slots") => (saveState.status === "saved" && !dirty ? finishLeave(to) : (setLeaving(to), gmUi("blocked")));
  // Home in the control center leaves the same way the game's own menu does: anything unsaved is asked about first.
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  const liveRef = useRef(false);
  liveRef.current = !!live && saveState.status === "saved" && !dirty;
  useEffect(() => {
    const ask = (e: Event) => {
      // A game being played is not in the save: it starts again from kickoff.
      if (liveRef.current) { (e as CustomEvent<{ ask?: QuitQuestion }>).detail.ask = { title: "Leave this game?", text: "Your career is saved, but this game is not. It will be waiting at kickoff.", label: "Quit game" }; return; }
      e.preventDefault();
      leaveRef.current("quit");
    };
    window.addEventListener(QUIT_EVENT, ask);
    return () => window.removeEventListener(QUIT_EVENT, ask);
  }, []);
  const saveAndLeave = async (to: "quit" | "slots") => { setSavingNow(true); const ok = await persist(); setSavingNow(false); if (ok) finishLeave(to); };
  const save: SaveView = { label: saveLabel(saveState), status: saveState.status, save: () => void persist(false), exportFile: () => flash(exportCareer(career)), slots: () => leave("slots"), quit: () => leave("quit") };

  const t = userTeam(career);
  const ctx = useMemo<GmCtx>(() => ({ c: career, update, openPlayer, go }), [career, update, openPlayer, go]);
  useMenuMusic(!live);
  const api = useMemo<ShellApi>(() => ({ scene: (s) => director.play(s), save: () => void persist(), openGame: setBox, openNews: () => setNews(true), launch, advance: doAdvance, jump: openAhead, simWeek: doSimWeek, busy, back, origin }), [persist, launch, doAdvance, doSimWeek, busy, back]);

  const render = (raw: string) => {
    const { id, arg } = parseRoute(routeAt(career.level, raw));
    switch (id) {
      case "weekrecap": return <WeekRecap />;
      case "playoffs": return <PlayoffBracket />;
      case "playoffgames": return <PlayoffGames key={arg} at={arg ? Number(arg) : undefined} />;
      case "road": return <Road key={arg} at={arg ? Number(arg) : undefined} />;
      case "playoffleaders": return <PlayoffLeaders />;
      case "week": return <Week />;
      case "press": return <PressScreen />;
      case "practice": return <Practice />;
      case "plan": return <GamePlan />;
      case "roster": return <RosterHome />;
      case "squad": return <Squad key={arg} start={arg} />;
      case "depth": return <DepthChart key={arg} start={arg} />;
      case "specialists": return <Specialists key={arg} start={arg} />;
      case "upgrade": return <Upgrades />;
      case "contracts": return <Contracts key={arg} start={arg} />;
      case "injuries": return <Injuries />;
      case "trades": return <Trades key={arg} start={arg} />;
      case "fa": return <Market key={arg} start={arg} />;
      case "draft": return <DraftRoom key={arg} start={arg} />;
      case "schemes": return <Schemes />;
      case "league": return career.level === "college" ? <CollegeTables /> : <Standings />;
      case "recruits": return <Recruits />;
      case "transfers": return <Transfers />;
      case "team": return <TeamView at={Number(arg)} />;
      case "leagues": return <OtherLeagues />;
      case "coachbook": return <CareerBook />;
      case "jobs": return <JobOffers />;
      case "bracket": return <Bracket />;
      case "scores": return <Scores />;
      case "schedules": return <Schedules />;
      case "leaders": return <Leaders />;
      case "awards": return <Awards />;
      case "history": return <Seasons />;
      case "hof": return <HallOfFame />;
      case "records": return <Records />;
      case "crews": return <Crews />;
      case "recap": return <SeasonRecap year={Number(arg) || undefined} />;
      case "coach": return <Office />;
      case "owner": return <OwnerOffice />;
      case "camp": return <CampBattles />;
      case "stadium": return <StadiumScreen />;
      case "staff": return <StaffRoom />;
      case "creator": return <CoachCreator key={arg} start={arg} />;
      case "playbook": return <div className="gx-page gx-playbook"><Title>Playbook</Title><Playbook /></div>;
      case "auto": return <AutoScreen />;
      case "rules": return <RulesScreen />;
      case "god": return <GodScreen key={arg} player={arg ? Number(arg) : undefined} />;
      default: return <Gameday onLook={setLook} />;
    }
  };

  return (
    <Ctx.Provider value={ctx}>
      <DirtyCtx.Provider value={reportDirty}>
        <RevCtx.Provider value={tick}>
        <ShellCtx.Provider value={api}>
          <div className="gx-root" style={{ ...teamVars(t), "--team": t.colors[0], "--team-2": t.colors[1] } as React.CSSProperties}>
            {live ? <Suspense fallback={null}><SafeScreen what="The game" back="Back to your club" onBack={() => setLive(null)}><GameDay key={live.game.id} game={live.game} userSide={live.side} onDone={endLive} onExit={() => undefined} /></SafeScreen></Suspense> : (
              <Shell route={route} player={player} navigate={go} save={save} against={look} render={(r) => <><StaffNote route={r} /><NoteBar route={r} />{render(r)}</>} renderPlayer={(id) => <PlayerPage id={id} onClose={closePlayer} />} breaking={breaking} flight={flight} launching={launching} newsOpen={news} setNews={setNews} />
            )}
            {!live && box?.result && <div className="gx gx-over" data-size={uiSize()}><BoxScore game={box} onClose={() => setBox(null)} /></div>}
            {cut && starOfClub(career) && <Suspense fallback={null}><Cutscene film={cut.film} team={userTeam(career) as never} cast={castOf(career)} num={starOfClub(career)!.num} name={starOfClub(career)!.last} title="" onDone={() => { const { then } = cut; setCut(null); then(); }} /></Suspense>}
            {!live && choosing && <Suspense fallback={null}><div className="gx gx-over" data-size={uiSize()}><Matchup {...choosing} onClose={() => setChoosing(null)} onPick={() => { const at = choosing; setChoosing(null); kickoff(at.game, at.side); }} /></div></Suspense>}
            {!live && ahead && <Ahead c={career} going={ahead.going} onGo={(m) => void doJump(m)} onStop={() => { halt.current = true; }} onClose={() => setAhead(null)} />}
            {leaving && (
              <Stop title={saveState.status === "error" ? "Your career isn't saved" : "You have unsaved changes"} onNo={() => !savingNow && setLeaving(null)}
                text={saveState.status === "error" ? `${saveState.error ?? "The save failed."} Export a file to keep a copy before you leave.` : "Changes since your last save will be lost if you leave now."}>
                <Btn look="main" autoFocus disabled={savingNow} onClick={() => void saveAndLeave(leaving)}>{savingNow ? "Saving" : "Save and leave"}</Btn>
                {saveState.status === "error" && <Btn onClick={() => flash(exportCareer(career))}>Export file</Btn>}
                <Btn look="bad" disabled={savingNow} onClick={() => finishLeave(leaving)}>Leave without saving</Btn>
                <Btn look="quiet" disabled={savingNow} onClick={() => setLeaving(null)}>Stay</Btn>
              </Stop>
            )}
            {pending && (
              <Stop title="Leave without finishing?" onNo={() => setPending(null)} text={parseRoute(route).id === "trades" ? "Your trade proposal hasn't been sent. Leaving clears the deal you're building." : parseRoute(route).id === "depth" ? "You haven't confirmed the new lineup. Leaving puts the old one back." : "You have unsaved edits on this screen. Leaving discards them."}>
                <Btn look="main" autoFocus onClick={() => setPending(null)}>Stay</Btn>
                <Btn look="bad" onClick={() => { const to = pending; reportDirty(false); setPending(null); move(to); }}>Leave</Btn>
              </Stop>
            )}
            <SceneHost c={career} />
            {toast && <div className="gx-toast" role="status" aria-live="polite">{toast}</div>}
          </div>
        </ShellCtx.Provider>
        </RevCtx.Provider>
      </DirtyCtx.Provider>
    </Ctx.Provider>
  );
}

/** A question that has to be answered before anything else. Escape means stay. */
function Stop({ title, text, children, onNo }: { title: string; text: string; children: React.ReactNode; onNo: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<Element | null>(null);
  useEffect(() => { was.current = document.activeElement; return () => { if (was.current instanceof HTMLElement && was.current.isConnected) was.current.focus({ preventScroll: true }); }; }, []);
  return (
    <div className="gx gx-over" data-size={uiSize()}><div className="gx-stop" data-nav-scope onClick={onNo}>
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby="gx-stop-t" aria-describedby="gx-stop-d" onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onNo(); }
          if (e.key !== "Tab") return;
          const l = Array.from(box.current!.querySelectorAll<HTMLElement>("button:not([disabled])"));
          const i = l.indexOf(document.activeElement as HTMLElement);
          e.preventDefault();
          l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus();
        }}>
        <h2 id="gx-stop-t"><AlertTriangle size={22} aria-hidden="true" />{title}</h2>
        <p id="gx-stop-d">{text}</p>
        <div className="gx-row">{children}</div>
      </div>
    </div></div>
  );
}
