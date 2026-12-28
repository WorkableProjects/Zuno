import { OPEN_SKIES } from "../gmEngine";
import { setGodMode } from "../gmGod";
import { SkyPick } from "../shell/SkyPick";
import { endHook } from "../gmHook";
import { useSystemMenuOpen } from "../../../lib/systemMenu";
import { Impact, Momentum, PlayCard } from "../broadcast/Impact";
import { bodyOf, bodyWord, dutyOf, setDuty, spent } from "../gmBody";
import { bookFor } from "../nfl/books";
import { TossCall } from "../broadcast/TossCall";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FastForward, Headset, Keyboard, PanelRight, Pause, Play, Repeat, SlidersHorizontal, Zap, Timer } from "lucide-react";
import { clockText, fgDistance, kickoffMan, kickProb, placeKicker, punterOf, kickSit, type FlagChoice, mustGoForTwo, pastCalls, quarterText, twoPointChance, type Decision, type GameState, type StepInput } from "../gmEngine";
import { defKey } from "../gmPlayCatalog";
import { HALFTIME_LABELS, halftimeChanges, halftimePlan } from "../gmAuto";
import { defCallFor, defName, getDefensivePlays, getOffensivePlays, offCallFor } from "../gmPlaybook";
import { shortName } from "../gmPlayers";
import { COVERAGES, type ScheduledGame, type StatLine } from "../gmTypes";
import { clearSide, isSegment } from "../broadcast/director";
import { PlayField } from "../broadcast/PlayField";
import { panelVars, Scorebug, themeVars } from "../broadcast/Scorebug";
import { Burst } from "../broadcast/fx/Fx";
import { Ticker } from "../broadcast/segments/Stands";
import { leagueStats, ownStats } from "../broadcast/tickers";
import { SegmentLayer } from "../broadcast/segments/SegmentLayer";
import { TrackTiles } from "../broadcast/segments/TrackTiles";
import { tiles } from "../gmTracking";
import { LineScore } from "../broadcast/segments/parts";
import { accentOn, downText, matchupColors, resultOf, spotText, type Sit } from "../broadcast/situation";
import { NETWORK_IDS, NETWORKS, type NetworkSetting } from "../broadcast/networks/networks";
import { quiet as hushBooth, warm } from "../broadcast/air/booth";
import { isAir, type AirPack } from "../broadcast/air/engine";
import { useBugLow } from "../broadcast/useBugLow";
import { GUESTS, STATION_IDS, STATIONS, type StationSetting } from "../broadcast/networks/stations";
import "../broadcast/gameday.css";
import { keyPlay, setKeyPlay } from "../control/playPad";
import { useGameFlow, type Lock, type GameFlow, type Sim } from "../broadcast/useGameFlow";
import type { View } from "../broadcast/view";
import { trickSetup } from "../plays/trickCalls";
import { chooseChallenge, chooseFourth, chooseTry, suggest } from "../sim/brain/coach";
import { PlayPicker, type PickDecision, type PickSit, type PlayCounts, type PreviousPlay } from "./PlayPicker";
import { Seg, useGm } from "./ui";
import { GodPanel } from "./GodPanel";
import { pressPad } from "../../../components/navigation/padNav";
import { gmRoot, moveFocus, usePad } from "../shell/input";
import { PlayHud } from "../control/PlayHud";
import { ControlSheets } from "../control/Controls";
import { AimKick, type Breeze } from "./AimKick";
import { ReplayBar } from "./ReplayBar";
import { SpecialPicker } from "./SpecialPicker";
import { callOf, rankSpecial } from "../gmSpecial";
import { USE_NAME, type SpecialUse } from "../sim/plan/special";
import type { SpecialPlayDef } from "../gmCustomPlays";
import type { Lineup } from "../gmPhysics";
import { PaceCall, QbCall } from "./QbCall";
import type { Pace } from "../sim/brain/coach";
import type { QbOrders } from "../sim/brain/pocket";

/** The plays every team has, at the end of every club's own list. */
const LEAGUE_IDS = ["tush-push", "quarterback-throwback", "hail-mary", "qb-spike", "qb-kneel"];

export { accentOn, afterSit, downText, inkOn, resultOf, snapOfRecord, snapSit, type Sit, type Tone } from "../broadcast/situation";

interface Props {
  game: ScheduledGame;
  /** 0 = you coach the home side, 1 = away, null = watching. */
  userSide: 0 | 1 | null;
  onDone: (state: GameState) => void;
  onExit?: () => void;
  /** You are one man in this game, not the coach. */
  lock?: Lock;
}

const spot = (g: GameState, s: Sit): string => spotText([g.home, g.away], s.poss, s.ballOn);

const isTyping = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  // Range sliders, checkboxes and buttons do not take text, so game shortcuts (Esc, R, T) still work while they hold focus.
  if (el.tagName === "INPUT") return !["range", "checkbox", "radio", "button"].includes((el as HTMLInputElement).type);
  return el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
};

/** True for a few seconds after the pointer moves or the screen is touched. */
function useAwake(ms: number) {
  // A phone has no room to open with the strip showing; its handle is always there instead.
  const [awake, setAwake] = useState(() => typeof window === "undefined" || !window.matchMedia?.("(hover: none)").matches);
  const timer = useRef(0);
  const wake = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAwake(false), ms);
    setAwake(true);
  };
  useEffect(() => {
    timer.current = window.setTimeout(() => setAwake(false), ms * 1.5);
    return () => window.clearTimeout(timer.current);
  }, [ms]);
  return { awake, wake, sleep: () => setAwake(false) };
}

export function GameDay({ game, userSide, onDone, lock }: Props) {
  const { c } = useGm();
  const f = useGameFlow({ c, game, userSide, lock });
  const { g, status, view, seen, decision, replaying, reviewing, script, air, settings, theme } = f;
  // Statistics for the strip along the bottom: this game's own, and with a few other games on, their best men as well.
  const tickerStats = useMemo(() => { const at = f.atSeconds(seen), others = f.leagueScores.games(); return others.length && others.length <= 6 ? [...ownStats(view), ...leagueStats(others, at, c)] : ownStats(view); }, [view, seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showKeys, setShowKeys] = useState(false);
  const [showView, setShowView] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [side, setSide] = useState<"plays" | "stats" | "bodies" | "game">("plays");
  const { awake, wake, sleep } = useAwake(2600);
  const doneRef = useRef(false);

  // The control center holds the game while it is open, and gives it back the way it was.
  const inSystemMenu = useSystemMenuOpen(), heldBySystem = useRef(false), { paused, setPaused } = f;
  useEffect(() => {
    if (inSystemMenu && !paused) { heldBySystem.current = true; setPaused(true); }
    else if (!inSystemMenu && heldBySystem.current) { heldBySystem.current = false; setPaused(false); }
    // Only opening and closing count: pausing by hand in between is the player's own.
  }, [inSystemMenu]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard. Number keys are owned by the play picker while you are calling a play.
  const flow = useRef(f);
  flow.current = f;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = flow.current;
      if (k.sim) {
        // The game is stopped. Its own buttons take Enter and Space.
        if (e.key === "Escape") k.resume();
        return;
      }
      const el = e.target as HTMLElement | null;
      const key = e.key.toLowerCase();
      const showing = isSegment(k.air.active?.payload);
      if (e.key === " ") {
        // Space belongs to a focused button or radio.
        if (el?.closest("button, a, [role='radio'], [role='tab'], summary, input")) return;
        e.preventDefault();
        k.setPaused((p) => !p);
      } else if (key === "s" && (k.air.active || showing)) k.skipShow(e.shiftKey);
      else if (key === "t") k.callTimeout();
      else if (key === "r") (k.replaying ? k.backToLive() : k.replay());
      else if (key === "c") {
        if (k.status === "await" && k.decision.kind === "challenge") k.runStep({ challenge: true });
      } else if (key === "n") k.nextSnap();
      else if (key === "d") setDrawer((d) => !d);
      else if (key === "k" || e.key === "?") setShowKeys((x) => !x);
      else if (key === "m") k.toggleComment();
      else if (e.key === "Escape") {
        if (k.replaying) k.backToLive();
        else if (showing) k.skipShow();
        setShowKeys(false);
        setShowView(false);
        setDrawer(false);
      } else if (/^[1-4]$/.test(e.key) && k.status !== "await") {
        if (k.replaying) {
          const v = [0.25, 0.5, 1][Number(e.key) - 1];
          if (v) k.setReplaySpeed(v);
        } else k.setSpeed([0.5, 1, 2, 4][Number(e.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [sheets, setSheets] = useState(false);
  const pressing = useRef({ busy: false, picking: false, sheets: false });
  /** X went down while something was being shown: keeping it down skips all of it. */
  const skipping = useRef(false);
  usePad((action) => {
    const k = flow.current, on = pressing.current;
    if (action === "select") skipping.current = false;
    // While a play is live the controller belongs to the men on the field.
    // So it does while a replay is running: its bar reads it.
    if (k.hands || on.sheets || k.replaying) return;
    if (action === "timeout") return k.callTimeout();
    // The play sheet reads the controller itself.
    if (on.picking) return;
    if (action === "menu") return k.setPaused((p) => !p);
    if (action === "select") {
      // X skips whatever the broadcast is showing.
      if (!k.paused && !k.sim && k.air.active && isSegment(k.air.active.payload)) { skipping.current = true; return k.skipShow(); }
      if (k.status === "between" && !on.busy) return k.nextSnap();
      if (on.busy) pressPad(gmRoot());
      else if (k.air.active) k.skipShow();
      return;
    }
    if (action === "back") { if (k.sim) k.resume(); return; }
    if (on.busy && (action === "left" || action === "right" || action === "up" || action === "down")) moveFocus(action);
  }, () => undefined, (action) => { if (action === "select" && skipping.current) { skipping.current = false; flow.current.skipShow(true); } });

  const teams = useMemo<[typeof g.home, typeof g.away]>(() => [g.home, g.away], [g]);
  const colors = useMemo(() => matchupColors(g.home, g.away), [g]);
  const stage = useMemo(() => ({ show: f.show, teams, colors }), [f.show, teams, colors]);
  const segment = air.active && isSegment(air.active.payload) ? air.active.payload : null;
  const event = air.active && !isSegment(air.active.payload) ? (air.active as Parameters<typeof Scorebug>[0]["event"]) : null;
  const pregame = f.pregame;
  // The music of the opening plays under everything before the kickoff.
  useEffect(() => { if (!pregame) endHook(); }, [pregame]);
  useEffect(() => endHook, []);
  const calling = status === "await" && !f.halftimeOpen && !replaying && !air.holding && !f.sim && f.needsUser(decision);
  const deciding = f.flagAsk !== null && !replaying && !f.sim;
  const quiet = !f.hands && !deciding && !segment && !replaying && !f.halftimeOpen && !calling && status !== "final" && !(event && event.payload.size !== "inline");
  pressing.current = { busy: f.halftimeOpen || f.tossOpen || status === "final" || f.sim !== null || f.paused, picking: calling || deciding, sheets };
  const you = f.hands ? [...f.hands.look.spec.offPlayers, ...f.hands.look.spec.defPlayers][f.hands.state.me] : null;
  const ballX = f.field.spot?.[0] ?? f.field.losX ?? 60;
  const stripOpen = awake || f.paused || showKeys || showView || showSkip;

  const root = useRef<HTMLDivElement>(null);
  useBugLow(root, theme, calling || deciding, drawer, !!f.hands, status === "final");

  return (
    <div ref={root} className="gr-gameday gd" data-status={status} data-net={theme.tv ?? theme.net} data-tv={theme.tv} data-drawer={drawer || undefined} data-pregame={pregame || undefined} data-paused={f.paused || undefined} data-calling={calling || deciding || undefined} data-hands={f.hands ? "" : undefined} style={themeVars(theme)}>
      <p className="gr-sr" role="status" aria-live="polite" aria-atomic="true">{f.announce}</p>
      <div className="gd-main" onPointerMove={(e) => e.pointerType === "mouse" && wake()}>
        <div className="gd-stage" data-camera={f.mode} onPointerDown={(e) => { if (e.pointerType !== "mouse") (awake ? sleep : wake)(); }}>
          <PlayField {...f.field} />
        </div>

        {f.hands && !f.sim && <PlayHud state={f.hands.state} name={you?.name ?? ""} num={you?.num ?? 0} pos={(you && g.players[you.id]?.pos) ?? ""} clock={f.hands.clock} hints={settings.hints} defense={f.hands.side === 1} setup={f.hands.setup} plan={f.hands.plan} names={[...f.hands.look.spec.offPlayers, ...f.hands.look.spec.defPlayers].map((p) => p.name)} onSheets={() => { f.setPaused(true); setSheets(true); }} />}
        {sheets && <ControlSheets at={f.hands?.state.sheet} onClose={() => { setSheets(false); f.setPaused(false); }} />}

        <SegmentLayer item={air.active} stage={{ ...stage, keep: (ms) => { if (air.active) air.keep(air.active.id, ms); } }} theme={theme} reduced={f.reduced} live={f.live} pad={f.pad} clear={clearSide(ballX)} onSkip={f.skipShow} />

        {event && !f.reduced && !f.sim && <Burst key={event.id} e={event.payload} id={event.id} ms={event.ms} theme={theme} teams={teams} colors={colors} dir={(event.payload.side === 0) === f.bug.rightToHome ? 1 : -1} />}

        {userSide !== null && !lock && (!f.hands || f.canTimeout) && !pregame && !segment && !f.halftimeOpen && !calling && !deciding && !f.sim && status !== "final" && (
          <button
            type="button"
            className="gd-timeout"
            onClick={f.callTimeout}
            disabled={!f.canTimeout}
            aria-label={`Timeout, ${g.timeouts[userSide]} left${f.timeoutWhy ? `: ${f.timeoutWhy}` : ""}`}
            title={`${f.timeoutWhy} (T)`}
          >
            <Timer size={16} aria-hidden="true" />
            <span>Timeout</span>
            <strong>{g.timeouts[userSide]}</strong>
            <kbd className="gr-kbd">T</kbd>
            {!f.canTimeout && <small>{f.timeoutWhy}</small>}
          </button>
        )}

        <div className="gd-over">
          {(replaying || reviewing) && <div className="gd-tag" data-kind={reviewing ? "review" : "replay"}><strong>{reviewing ? "Under review" : "Replay"}</strong>{reviewing && <span>{f.frozen ? "The deciding moment" : "Same footage, slowed down"}</span>}</div>}
          {f.flagUp && !replaying && !reviewing && !f.sim && <div className="gd-tag" data-kind="flag"><strong>Flag</strong><span>Flag on the play</span></div>}
          {f.struck && f.playing && !replaying && !reviewing && !f.sim && <Impact key={f.struck.key} hit={f.struck} vars={panelVars(colors[f.struck.side])} flash={settings.impact} />}
          {f.marked && !f.playing && !replaying && !reviewing && !f.sim && settings.level !== "off" && <PlayCard key={f.marked.key} m={f.marked} vars={panelVars(colors[f.marked.side])} flash={settings.impact} />}
          {f.momentum && !f.marked && quiet && !f.sim && !reviewing && <Momentum team={(f.momentum.side === 0 ? g.home : g.away).name} level={f.momentum.level} vars={panelVars(colors[f.momentum.side])} />}
          {f.moved && !f.struck && (f.playing || replaying) && !reviewing && !f.sim && (
            <div key={f.moved.key} className="gd-move" style={panelVars(colors[f.moved.side])} aria-hidden="true"><b>{f.moved.num}</b><span><small>{f.moved.name}</small><strong>{f.moved.word}</strong></span></div>
          )}
          {quiet && !reviewing && (
            <div className="gd-caption">
              {f.animDone && f.cmt && f.commentOn ? (
                <p aria-live="polite" aria-label="Commentary" key={f.cmt.lead}><strong>{f.cmt.lead}</strong>{f.cmt.color && <span>{f.cmt.color}</span>}</p>
              ) : f.caption ? <p><strong>{f.caption}</strong></p> : null}
            </div>
          )}
          {replaying && f.tracked && <TrackTiles stats={tiles(f.tracked)} time={f.time} />}
          {replaying && script && <ReplayBar f={f} />}
          {f.coaching && !lock && f.staffCalls && !pregame && !segment && !f.sim && status !== "final" && (
            <button type="button" className="gd-staff" onClick={() => f.setStaffCalls(false)}><Headset size={16} aria-hidden="true" /><span>Coordinators are calling</span><strong>Call the plays myself</strong></button>
          )}
          {c.god?.on && !pregame && !segment && !replaying && !reviewing && !f.sim && status !== "final" && <GodSky f={f} week={game.week} />}
          {status === "between" && !replaying && !f.sim && (
            <div className="gd-next">
              <button type="button" className="btn btn-primary" onClick={f.nextSnap} autoFocus>
                Next snap <kbd className="gr-kbd">N</kbd>
              </button>
            </div>
          )}
          {deciding && userSide !== null && <FlagCall g={g} ask={f.flagAsk!} side={userSide} storageKey={`gridiron.picker.${c.slot}`} onChoose={f.answerFlag} onStaff={() => { f.setSettings({ ...settings, callFlags: false }); f.answerFlag(f.flagAsk!.advice); }} />}
          {calling && (
            <CallSheet
              g={g}
              d={decision}
              sit={seen}
              userSide={userSide!}
              clock={f.clock}
              clockOn={f.clockOn}
              onClockOn={f.setClockOn}
              fourthGo={f.fourthGo}
              onFourthGo={f.setFourthGo}
              onCall={f.runStep}
              pace={f.tempo}
              onPace={f.setTempo}
              orders={f.orders}
              onOrders={f.setOrders}
              onStaff={() => f.setStaffCalls(true)}
              onTimeout={f.callTimeout}
              timeoutArmed={f.timeoutArmed}
              canTimeout={f.canTimeout}
              offPlays={f.offPlays}
              defPlays={f.defPlays}
              own={f.own}
              specials={f.specials}
              theirs={decision.kind !== "play" && decision.kind !== "final" && decision.team !== userSide ? f.theirs() : null}
              onStaffKicks={() => f.setSettings({ ...settings, callKicks: false })}
              callKicks={settings.callKicks && !lock}
              storageKey={`gridiron.picker.${c.slot}`}
              ballY={f.nextY}
              breeze={f.breeze}
            />
          )}
          {f.tossOpen && userSide !== null && <TossCall g={g} side={userSide} onDone={f.tossDone} />}
          {f.halftimeOpen && userSide !== null && <Halftime g={g} side={userSide} onDone={f.halftimeDone} />}
          {status === "final" && !replaying && <FinalCard g={g} view={view} stage={stage} doneRef={doneRef} onDone={onDone} />}
          <Controls f={f} showSkip={showSkip} setShowSkip={setShowSkip} open={stripOpen} showKeys={showKeys} setShowKeys={setShowKeys} showView={showView} setShowView={setShowView} drawer={drawer} setDrawer={setDrawer} />
          <button type="button" className="gd-handle" onClick={wake} hidden={stripOpen} tabIndex={-1} aria-hidden="true"><SlidersHorizontal size={18} aria-hidden="true" /></button>
        </div>

        {f.sim && <SimCard f={f} sim={f.sim} />}

        {settings.level !== "off" && settings.around !== "off" && !pregame && <Ticker games={f.leagueScores(f.atSeconds(seen))} stats={tickerStats} week={game.special ?? (game.round ? "Playoffs" : `Week ${game.week}`)} theme={theme} teams={c.teams} />}
        <Scorebug
          bug={f.bug}
          info={status === "animating" && !f.animDone ? undefined : f.info}
          flag={f.flagUp && !replaying && !reviewing}
          teams={teams}
          colors={colors}
          theme={theme}
          cond={f.cond}
          event={event}
          reduced={f.reduced}
          entering={!pregame && settings.level !== "off" && view.plays.length === 0}
        />
      </div>

      <aside className="gd-drawer" aria-label="Game panels" inert={!drawer}>
        <div className="gr-side-tabs" role="tablist" aria-label="Game panels">
          {([["plays", "Plays"], ["stats", "Stats"], ["bodies", "Condition"], ["game", "Game"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" id={`gr-side-${k}`} aria-selected={side === k} aria-controls="gr-side-panel" tabIndex={side === k ? 0 : -1} className={side === k ? "is-on" : ""} onClick={() => setSide(k)}
              onKeyDown={(e) => {
                const ks = ["plays", "stats", "bodies", "game"] as const;
                const i = ks.indexOf(k);
                const to = e.key === "ArrowRight" ? ks[(i + 1) % 4] : e.key === "ArrowLeft" ? ks[(i + 3) % 4] : null;
                if (!to) return;
                e.preventDefault();
                setSide(to);
                document.getElementById(`gr-side-${to}`)?.focus();
              }}>
              {l}
            </button>
          ))}
          <button type="button" className="gd-close" onClick={() => setDrawer(false)}>Close</button>
        </div>
        <div id="gr-side-panel" role="tabpanel" aria-labelledby={`gr-side-${side}`} className="gr-side-body">
          {side === "plays" && (
            <>
              <DriveCard g={g} view={view} seen={seen} playing={f.playing} />
              <PlayByPlay g={g} view={view} />
            </>
          )}
          {side === "stats" && <LiveStats g={g} view={view} />}
          {side === "bodies" && <Bodies g={g} mine={userSide} onDuty={(id, d) => { setDuty(g, id, d); f.refresh(); }} />}
          {side === "game" && (
            <>
              <section>
                <h3>Win probability</h3>
                <WinGraph g={g} view={view} />
              </section>
              <section>
                <h3>Drives</h3>
                <DriveList g={g} view={view} />
              </section>
              <section>
                <h3>Event log</h3>
                {view.log.length ? (
                  <ul className="gr-eventlog">
                    {view.log.slice().reverse().map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
                  </ul>
                ) : (
                  <p className="gr-empty">Nothing yet. Timeouts, reviews and warnings appear here.</p>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

/** How everybody is holding up, worst first, and the coach's word on his own men. */
function Bodies({ g, mine, onDuty }: { g: GameState; mine: 0 | 1 | null; onDuty: (id: number, d: "auto" | "sit" | "keep") => void }) {
  const [side, setSide] = useState<0 | 1>(mine ?? 0);
  const t = side === 0 ? g.home : g.away;
  const men = Object.keys({ ...g.body, ...g.fatigue }).map((k) => g.players[Number(k)]).filter((p) => p && p.teamId === t.id && !g.out.includes(p.id)).map((p) => ({ p, body: bodyOf(g, p.id), all: spent(g, p.id) })).sort((a, b) => b.all - a.all).slice(0, 16);
  return (
    <section className="gd-bodies">
      <h3>How they are holding up</h3>
      <p className="meta">Hits add up, and a heavy one costs more than many small ones. Worn men play worse and get hurt more. {g.rules.fatigue ? "The staff rests them when somebody can fill in." : "Tiredness is switched off in the rules."}</p>
      <div className="gd-bodies-who" role="group" aria-label="Team">{([1, 0] as const).map((x) => <button key={x} type="button" className="btn btn-quiet btn-sm" aria-pressed={side === x} onClick={() => setSide(x)}>{(x ? g.away : g.home).name}</button>)}</div>
      {!men.length && <p className="gr-empty">Nobody has a mark on him yet.</p>}
      <ul>{men.map(({ p, body, all }) => { const d = dutyOf(g, p.id), off = g.rest?.includes(p.id) || d === "sit"; return (
        <li key={p.id} data-worn={all >= 60 || undefined}>
          <span><b>{p.last}</b> {p.pos}<small>{off ? "On the bench" : bodyWord(body)}</small></span>
          <i role="img" aria-label={`${Math.round(all)} of 100 worn`}><u style={{ transform: `scaleX(${all / 100})` }} /></i>
          {mine === side && <span className="gd-bodies-do" role="group" aria-label={`Orders for ${p.last}`}>{([["auto", "Staff"], ["sit", "Rest"], ["keep", "Keep in"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={d === k} onClick={() => onDuty(p.id, k)}>{l}</button>)}</span>}
        </li>); })}</ul>
    </section>
  );
}

/** The game is stopped while it is skipped ahead: the question first, then the plays going by, then what happened. */
function SimCard({ f, sim }: { f: GameFlow; sim: Sim }) {
  const { g } = f;
  const to = sim.until === "end" ? "the final whistle" : sim.until === "mine" ? "your next snap" : `the end of the ${sim.until}`;
  const title = sim.stage === "ask" ? "Skip to the end of the game?" : sim.stage === "run" ? `Skipping to ${to}` : sim.text;
  return (
    <div className="gd-sim" role="dialog" aria-modal="true" aria-label={title}>
      <div className="gd-sim-card" data-stage={sim.stage}>
        <h2>{title}</h2>
        <p className="gd-sim-score num"><span>{g.away.abbr} <b>{sim.score[1]}</b></span><span>{g.home.abbr} <b>{sim.score[0]}</b></span><span>{quarterText(sim.quarter)} {clockText(sim.clock)}</span></p>
        {sim.stage === "ask" ? (
          <>
            <p>Your coordinators play out the rest. You can't come back to this point.</p>
            <div className="gd-sim-do"><button type="button" className="btn btn-primary" autoFocus onClick={() => f.skip("end")}>Skip to the end</button><button type="button" className="btn btn-quiet" onClick={f.resume}>Keep playing</button></div>
          </>
        ) : sim.stage === "run" ? <p className="gd-sim-play">{sim.text}</p> : (
          <>
            {sim.news.length > 0 && <ul>{sim.news.map((x) => <li key={x}>{x}</li>)}</ul>}
            <div className="gd-sim-do"><button type="button" className="btn btn-primary" autoFocus onClick={f.resume}>Continue</button></div>
          </>
        )}
      </div>
    </div>
  );
}

/** God Mode's own button, in the corner: the weather of this game, now. */
function GodSky({ f, week }: { f: GameFlow; week: number }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), g = f.g;
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setOpen(false); } };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  return (
    <div className="gd-sky" ref={box}>
      {open && <div className="gd-sky-list">{f.skyNext && <p role="status">{f.skyNext} when this play is over.</p>}<SkyPick value={f.skyNext ?? g.weather} seed={g.seed} week={week} roof={!!g.home.dome || g.weather === "Dome"} onPick={(x) => { if (x) f.godSky(x); setOpen(false); }} /></div>}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}><Zap size={18} aria-hidden="true" />God Mode</button>
    </div>
  );
}
/** Playback, skipping and view settings. Slides away when the pointer rests, and comes back for the pointer, a tap or the Tab key. */
function Controls({ f, open, showKeys, setShowKeys, showView, setShowView, showSkip, setShowSkip, drawer, setDrawer }: { f: GameFlow; open: boolean; showSkip: boolean; setShowSkip: (b: boolean) => void; showKeys: boolean; setShowKeys: (b: boolean) => void; showView: boolean; setShowView: (b: boolean) => void; drawer: boolean; setDrawer: (b: boolean) => void }) {
  const { paused, status, replaying, simBlocked, settings, theme } = f;
  const skipRef = useRef<HTMLDivElement>(null);
  /** One thing open under the bar at a time. */
  const { c, update } = useGm();
  const [showGod, setShowGod] = useState(false), [asked, setAsked] = useState(false);
  const openOnly = (x: "skip" | "view" | "keys" | "god" | null) => { setShowGod(x === "god"); setShowSkip(x === "skip"); setShowView(x === "view"); setShowKeys(x === "keys"); };
  useEffect(() => {
    if (!showSkip) return;
    const away = (e: PointerEvent) => { if (!skipRef.current?.contains(e.target as Node)) setShowSkip(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setShowSkip(false); } };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [showSkip, setShowSkip]);
  return (
    <div className="gd-controls" data-open={open || showGod || undefined}>
      {/* A click leaves no focus behind, or the strip could never slide away again. Keyboard presses (detail 0) keep theirs. */}
      <div className="gd-strip" role="toolbar" aria-label="Playback controls" onClick={(e) => e.detail > 0 && (e.target as HTMLElement).closest("button")?.blur()}>
        <button type="button" className={`btn btn-quiet gd-icon${paused ? " is-on" : ""}`} onClick={() => f.setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? "Resume" : "Pause"} title={`${paused ? "Resume" : "Pause"} (Space)`}>
          {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        </button>
        <Seg label="Speed" value={f.speed} options={[[0.5, "0.5×"], [1, "1×"], [2, "2×"], [4, "4×"]]} onChange={f.setSpeed} />
        <div className="gd-skip" ref={skipRef}>
          <button type="button" className={`btn btn-quiet${showSkip ? " is-on" : ""}`} onClick={() => openOnly(showSkip ? null : "skip")} aria-expanded={showSkip} aria-controls="gd-skip" disabled={!!simBlocked} title={simBlocked || "Skip ahead"}>
            <FastForward size={16} aria-hidden="true" /> Skip to
          </button>
          <div id="gd-skip" className="gd-skip-list" role="group" aria-label="Skip ahead" hidden={!showSkip}>
            {([["drive", "End of the drive"], ["quarter", "End of the quarter"], ["end", "End of the game"]] as const).map(([to, l]) => <button key={to} type="button" className="btn btn-quiet" disabled={!!simBlocked} onClick={() => { openOnly(null); f.skip(to); }}>{l}</button>)}
          </div>
        </div>
        <button type="button" className={`btn btn-quiet${replaying ? " is-on" : ""}`} onClick={() => (replaying ? f.backToLive() : f.replay())} disabled={!f.hasReplay || ((status === "animating" || status === "presnap") && !replaying)} title={replaying ? "Back to live (R)" : status === "animating" || status === "presnap" ? "Replay is available when the play ends" : "Replay the last play (R)"}>
          <Repeat size={16} aria-hidden="true" /> {replaying ? "Back to live" : "Replay"}
        </button>
        <span className="gd-rule" aria-hidden="true" />
        <button type="button" className={`btn btn-quiet${drawer ? " is-on" : ""}`} onClick={() => setDrawer(!drawer)} aria-expanded={drawer} title="Plays, stats and drives (D)">
          <PanelRight size={16} aria-hidden="true" /> Stats
        </button>
        <button type="button" className={`btn btn-quiet${showView ? " is-on" : ""}`} onClick={() => openOnly(showView ? null : "view")} aria-expanded={showView} aria-controls="gd-view">
          <SlidersHorizontal size={16} aria-hidden="true" /> Settings
        </button>
        {c.god?.on && <button type="button" className={`btn btn-quiet${showGod ? " is-on" : ""}`} onClick={() => openOnly(showGod ? null : "god")} aria-expanded={showGod}><Zap size={16} aria-hidden="true" /> God</button>}
      </div>
      {showGod && <GodPanel key={`${f.g.plays.length}`} g={f.g} ready={f.godReady} onSet={f.godSet} onClose={() => openOnly(null)} />}
      <div id="gd-view" className="gd-pop" role="group" aria-label="Settings" hidden={!showView}>
        {isAir(theme.tv) && <div className="gd-pop-row"><span>Commentary</span><Seg label="Commentary" value={settings.commentary ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onChange={(x) => { if (x === "off") hushBooth(); f.setSettings({ ...settings, commentary: x === "on" }); window.setTimeout(() => warm(theme.tv as AirPack), 50); }} /></div>}
        {isAir(theme.tv) && settings.commentary && <div className="gd-pop-row"><span>Booth sound</span><Seg label="Booth sound" value={settings.booth} options={[["both", "With effects"], ["voices", "Voices first"]]} onChange={(booth) => f.setSettings({ ...settings, booth })} /></div>}
        {!f.lock && <div className="gd-pop-row"><span>God Mode</span><Seg label="God Mode" value={c.god?.on ? "on" : "off"} options={[["on", asked ? "Yes, on" : "On"], ["off", "Off"]]} onChange={(x) => { const on = x === "on"; if (on && !c.god && !asked) return setAsked(true); setAsked(false); setGodMode(c, on); update(); f.refresh(); }} /></div>}
        {asked && <p className="gd-pop-note" role="status">God Mode marks this save for good. Press On once more.</p>}
        {c.god?.on && <div className="gd-pop-row"><span>Weather</span>{f.g.home.dome || f.g.weather === "Dome" ? <span className="meta">Indoors</span> : <Seg label="Weather" value={f.skyNext ?? f.g.weather} options={OPEN_SKIES.map((s) => [s, s] as [typeof f.g.weather, string])} onChange={f.godSky} />}</div>}
        {f.coaching && <div className="gd-pop-row"><span>Your part</span><Seg label="Your part" value={settings.control === "auto" ? (f.playable ? "play" : "coach") : settings.control} options={f.lock ? [["coach", "Watch him"], ["play", "Play him"]] : [["coach", "Coach"], ["play", "Play"]]} onChange={(control) => f.setSettings({ ...settings, control })} /></div>}
        {f.coaching && !f.lock && <div className="gd-pop-row"><span>Your side</span><Seg label="Your side of the ball" value={settings.part} options={[["both", "Both"], ["offense", "Offense"], ["defense", "Defense"]]} onChange={(part) => f.setSettings({ ...settings, part })} /></div>}
        {f.coaching && !f.lock && settings.part !== "both" && <div className="gd-pop-row"><span>The rest</span><Seg label="The rest of the game" value={settings.rest} options={[["ahead", "Play ahead"], ["watch", "Watch it"]]} onChange={(rest) => f.setSettings({ ...settings, rest })} /></div>}
        {f.coaching && settings.control === "play" && !f.pad && <p className="gd-pop-note">Connect a PS5 or Xbox controller and press any button on it, or use the keyboard.</p>}
        {f.coaching && settings.control !== "coach" && <label className="gr-check"><input type="checkbox" checked={keyPlay()} onChange={(e) => { setKeyPlay(e.target.checked); f.refresh(); }} /> Play with the keyboard: W A S D to move, I J K L to throw, Shift to run</label>}
        {f.playable && <div className="gd-pop-row"><span>Playing camera</span><Seg label="Playing camera" value={settings.playCam} options={[["close", "Close"], ["standard", "Standard"]]} onChange={(playCam) => f.setSettings({ ...settings, playCam })} /></div>}
        {f.playable && <div className="gd-pop-row"><span>Button hints</span><Seg label="Button hints" value={settings.hints ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onChange={(v) => f.setSettings({ ...settings, hints: v === "on" })} /></div>}
        {f.playable && !f.lock && <div className="gd-pop-row"><span>Kick meter</span><Seg label="Kick meter" value={settings.kickMeter} options={[["multi", "Two meters"], ["classic", "One bar"]]} onChange={(kickMeter) => f.setSettings({ ...settings, kickMeter })} /></div>}
        {!f.flatOnly && <div className="gd-pop-row"><span>Field</span><Seg label="Field" value={settings.field} options={[["3d", "3D"], ["2d", "Flat"]]} onChange={(field) => f.setSettings({ ...settings, field })} /></div>}
        {f.solid ? (
          <>
            <div className="gd-pop-row"><span>Camera</span><Seg label="Camera" value={settings.camera} options={[["behind", "Behind"], ["sideline", "Broadcast"], ["all22", "All-22"]]} onChange={(camera) => f.setSettings({ ...settings, camera })} /></div>
            {settings.camera === "behind" && <div className="gd-pop-row"><span>Zoom</span><Seg label="Zoom" value={settings.zoom} options={[["tight", "Tight"], ["standard", "Standard"], ["wide", "Wide"]]} onChange={(zoom) => f.setSettings({ ...settings, zoom })} /></div>}
          </>
        ) : (
        <div className="gd-pop-row"><span>Camera</span><Seg label="Camera" value={f.mode} options={[["follow", "Follow"], ["all22", "All-22"], ["broadcast", "Broadcast"]]} onChange={f.setMode} /></div>
        )}
        {!f.solid && <div className="gd-pop-row"><span>On the field</span>
          <span className="gd-checks">
            {(["routes", "coverage", "blocks", "names"] as const).map((k) => (
              <label key={k} className="gr-check">
                <input type="checkbox" checked={f.overlays[k]} onChange={(e) => f.setOverlays({ ...f.overlays, [k]: e.target.checked })} />
                {k === "routes" ? "Routes" : k === "coverage" ? "Coverage" : k === "blocks" ? "Blocks" : "Names"}
              </label>
            ))}
          </span>
        </div>}
        <div className="gd-pop-row"><span>Stadium sound</span><Seg label="Stadium sound" value={f.soundLevel} options={[["off", "Off"], ["low", "Low"], ["full", "Full"]]} onChange={f.setSoundLevel} /></div>
        <div className="gd-pop-row"><span>Broadcast</span><Seg label="Broadcast" value={settings.level} options={[["full", "Full"], ["short", "Short"], ["off", "Off"]]} onChange={(level) => f.setSettings({ ...settings, level })} /></div>
        <p className="meta">{settings.level === "full" ? "Pregame, halftime, replays and cards between plays." : settings.level === "short" ? "Openings, breaks and the result, kept brief." : "Only the scorebug."}</p>
        {settings.level === "full" && <div className="gd-pop-row"><span>Around the league</span><Seg label="Around the league" value={settings.around} options={[["all", "On"], ["less", "Less"], ["off", "Off"]]} onChange={(around) => f.setSettings({ ...settings, around })} /></div>}
        {f.solid && <label className="gr-check"><input type="checkbox" checked={settings.stars} onChange={(e) => f.setSettings({ ...settings, stars: e.target.checked })} /> Show who has abilities</label>}
        <label className="gr-check"><input type="checkbox" checked={settings.impact} onChange={(e) => f.setSettings({ ...settings, impact: e.target.checked })} /> Big hits: slow motion, camera shake and flash</label>
        <label className="gr-check"><input type="checkbox" checked={settings.tracking} onChange={(e) => f.setSettings({ ...settings, tracking: e.target.checked })} /> Field tracking on replays</label>
        {f.coaching && !f.lock && <label className="gr-check"><input type="checkbox" checked={settings.callKicks} onChange={(e) => f.setSettings({ ...settings, callKicks: e.target.checked })} /> Ask me about kicks and returns</label>}
        {f.coaching && !f.lock && <label className="gr-check"><input type="checkbox" checked={settings.callFlags} onChange={(e) => f.setSettings({ ...settings, callFlags: e.target.checked })} /> Ask me about penalties</label>}
        <label className="gr-check"><input type="checkbox" checked={f.commentOn} onChange={f.toggleComment} /> Written play-by-play</label>
        <label className="gr-check"><input type="checkbox" checked={f.stepMode} onChange={(e) => f.setStepMode(e.target.checked)} /> Stop after every play</label>
        {f.coaching && (!f.lock || f.lock.calls) && <label className="gr-check"><input type="checkbox" checked={f.staffCalls} disabled={status === "final"} onChange={(e) => f.setStaffCalls(e.target.checked)} /> Coordinators call the plays</label>}
        <label className="gr-check"><input type="checkbox" checked={settings.quick} onChange={(e) => f.setSettings({ ...settings, quick: e.target.checked })} /> Quick mode: stay on the field between plays</label>
        <label className="gd-pop-row"><span>Broadcast network</span>
          {theme.tv === "hs" || theme.tv === "college" ? <span>{STATIONS[theme.tv].name}</span> : f.show.teams[0].nfl && theme.tv ? <select value={settings.station} onChange={(e) => f.setSettings({ ...settings, station: e.target.value as StationSetting })}>
            <option value="auto">Whoever has the game</option>
            {STATION_IDS.map((id) => <option key={id} value={id}>{STATIONS[id].name}</option>)}
          </select> : <select value={settings.network} onChange={(e) => f.setSettings({ ...settings, network: e.target.value as NetworkSetting })}>
            <option value="auto">A different one every game</option>
            {NETWORK_IDS.map((id) => <option key={id} value={id}>{NETWORKS[id].name}</option>)}
            {GUESTS.map((id) => <option key={id} value={id}>{STATIONS[id].name}</option>)}
          </select>}
        </label>
        <p className="meta">{theme.tv ? STATIONS[theme.tv].about : NETWORKS[theme.net].about}. {theme.id === "regular" ? "Holidays and the playoffs dress it up on their own." : `Dressed for ${theme.name}.`}</p>
        <button type="button" className="btn btn-quiet gr-keys-btn" onClick={() => openOnly("keys")}><Keyboard size={16} aria-hidden="true" /> Keyboard shortcuts</button>
      </div>
      {showKeys && (
        <div id="gr-keys" className="gd-pop gd-keys" role="region" aria-label="Keyboard shortcuts">
          <span><kbd className="gr-kbd">Space</kbd> pause</span>
          <span><kbd className="gr-kbd">S</kbd> skip what is on air (Shift: all of it)</span>
          <span><kbd className="gr-kbd">1</kbd>–<kbd className="gr-kbd">9</kbd> pick a play</span>
          <span><kbd className="gr-kbd">0</kbd> coordinator</span>
          <span><kbd className="gr-kbd">1</kbd>–<kbd className="gr-kbd">4</kbd> speed (outside play calls)</span>
          <span><kbd className="gr-kbd">T</kbd> timeout</span>
          <span><kbd className="gr-kbd">C</kbd> challenge</span>
          <span><kbd className="gr-kbd">R</kbd> replay / back to live</span>
          <span><kbd className="gr-kbd">N</kbd> next snap (step)</span>
          <span><kbd className="gr-kbd">M</kbd> commentary on/off</span>
          <span><kbd className="gr-kbd">D</kbd> panels</span>
          <span><kbd className="gr-kbd">Esc</kbd> close</span>
        </div>
      )}
    </div>
  );
}

function CallSheet({ g, d, sit, userSide, clock, clockOn, onClockOn, fourthGo, onFourthGo, orders, onOrders, pace, onPace, onCall, onStaff, onTimeout, timeoutArmed, canTimeout, offPlays, defPlays, own, specials, theirs, callKicks, onStaffKicks, storageKey, ballY, breeze }: {
  breeze: Breeze;
  specials: SpecialPlayDef[]; theirs: Lineup | null; callKicks: boolean; onStaffKicks: () => void;
  g: GameState; d: Decision; sit: Sit; userSide: 0 | 1; clock: number; clockOn: boolean; onClockOn: (b: boolean) => void; fourthGo: boolean; onFourthGo: (b: boolean) => void;
  orders: QbOrders; onOrders: (o: QbOrders) => void; pace: Pace | null; onPace: (p: Pace | null) => void; onStaff: () => void; onCall: (i: StepInput, play?: { id: string; name: string; call: ReturnType<typeof offCallFor> }) => void; onTimeout: () => void; timeoutArmed: boolean; canTimeout: boolean;
  offPlays: ReturnType<typeof getOffensivePlays>; defPlays: ReturnType<typeof getDefensivePlays>; own: { off: ReturnType<typeof getOffensivePlays>; def: ReturnType<typeof getDefensivePlays> }; storageKey: string; ballY: number;
}) {
  const me = userSide === 0 ? g.home : g.away;
  const them = userSide === 0 ? g.away : g.home;
  const onOffense = g.poss === userSide;
  /** The punt or kickoff being aimed. */
  const [aiming, setAiming] = useState<{ p: SpecialPlayDef; send: (kick?: ReturnType<typeof callOf>, p?: SpecialPlayDef) => void } | null>(null);
  /** Fourth down or a try, and you have chosen to kick: which one? */
  const [kicking, setKicking] = useState<"punt" | "fg" | "pat" | null>(null);
  const lead = g.score[userSide] - g.score[userSide === 0 ? 1 : 0];
  const dd = downText(sit);
  const seen = g.plays.length;
  const bookTab = (unit: "off" | "def") => { const t = userSide === 0 ? g.home : g.away, b = bookFor(t); return b ? { name: t.name, ids: unit === "off" ? [...b.off, ...LEAGUE_IDS.filter((id) => !b.off.includes(id))] : b.def } : undefined; };
  const ideas = useMemo(() => (d.kind === "play" || d.kind === "fourth" ? suggest(g, userSide, 9) : []), [g, userSide, d.kind, seen]);
  const counts = useMemo<PlayCounts>(() => {
    const out: PlayCounts = {};
    for (const r of g.plays) {
      if (r.spec.special || r.spec.outcome.kind === "penalty") continue;
      const id = r.poss === userSide ? r.spec.playId : defPlays.find((p) => !!r.spec.def && defKey(p.call) === defKey(r.spec.def))?.id;
      if (!id) continue;
      const n = (out[id] ??= { n: 0, yards: 0 });
      n.n++;
      n.yards += r.spec.outcome.yards;
    }
    return out;
  }, [g, userSide, defPlays, seen]);
  const previous = useMemo<PreviousPlay | undefined>(() => {
    const r = g.plays[seen - 1];
    if (!r?.spec.off || !r.spec.def || r.spec.special || r.spec.outcome.kind === "penalty") return undefined;
    const o = r.spec.outcome;
    const won = !!o.firstDown || !!o.touchdown || o.yards >= 5;
    const lost = o.yards <= 1 || o.kind === "interception" || !!o.recoveredByDefense;
    return { off: { name: r.spec.playName ?? r.spec.off.concept }, def: { name: defName(r.spec.def) }, result: r.text, good: won ? r.poss === userSide : lost ? r.poss !== userSide : undefined };
  }, [g, userSide, seen]);
  const past = useMemo(() => pastCalls(g, userSide), [g, userSide, seen]);
  const field = sit.phase === "play" ? `${dd} at ${spot(g, sit)}` : dd;
  const title = theirs && theirs.kind !== "go" ? "Special teams" : theirs ? "They are going for it" : kicking ? USE_NAME[kicking] : d.kind === "challenge" ? "Replay review" : d.kind === "pat" ? "After the touchdown" : d.kind === "kickoff" ? "Kickoff" : d.kind === "fourth" && !fourthGo ? "Fourth down" : onOffense ? "Call your offense" : "Call your defense";
  const head = (
    <div className="gr-call-head">
      <div className="gr-call-title">
        <span className={`gr-role ${onOffense ? "is-off" : "is-def"}`}>{(theirs && theirs.kind !== "go") || kicking || (d.kind === "kickoff" && callKicks) ? "Special teams" : d.kind === "challenge" || d.kind === "pat" || d.kind === "kickoff" ? "Decision" : onOffense ? "Offense" : "Defense"}</span>
        <strong>{title}</strong>
      </div>
      <div className="gr-call-sit" aria-label="Situation">
        <span className="num">{me.abbr} {g.score[userSide]}, {them.abbr} {g.score[userSide === 0 ? 1 : 0]}</span>
        <span>{field}</span>
        <span className="num">{quarterText(sit.quarter)} {clockText(sit.clock)}</span>
      </div>
      <div className="gr-call-tools">
        {onOffense && (d.kind === "play" || d.kind === "fourth") && <PaceCall pace={pace} onPace={onPace} />}
        {onOffense && (d.kind === "play" || (d.kind === "fourth" && fourthGo)) && <QbCall player={g.players[me.depth.QB?.[0] ?? -1]} orders={orders} onOrders={onOrders} />}
        {d.kind === "play" && (
          <label className="gr-check" title="When the clock reaches zero the coordinator calls the play">
            <input type="checkbox" checked={clockOn} onChange={(e) => onClockOn(e.target.checked)} /> Play clock
          </label>
        )}
        {d.kind === "play" && clockOn && <span className={`gr-playclock${clock <= 5 ? " is-low" : ""}`} role="timer" aria-label={`Play clock, ${Math.max(0, clock)} seconds`}>{Math.max(0, clock)}</span>}
        <button type="button" className="btn btn-quiet" onClick={onStaff} title="Your coordinators call every play until you take over again">
          <Headset size={16} aria-hidden="true" /> Let coordinators call
        </button>
        <button type="button" className={`btn btn-quiet${timeoutArmed ? " is-on" : ""}`} onClick={onTimeout} disabled={!canTimeout} aria-pressed={timeoutArmed} title="T">
          <Timer size={16} aria-hidden="true" /> {timeoutArmed ? "Timeout set" : `Timeout (${g.timeouts[userSide]})`}
        </button>
      </div>
    </div>
  );

  const choose = (decision: PickDecision) => (
    <div className="gr-call gr-call-plays" role="group" aria-label={title}>
      {head}
      <PlayPicker unit="offense" plays={[]} sit={{ down: sit.down, dist: sit.dist, ballOn: sit.ballOn, quarter: sit.quarter, clock: sit.clock, diff: lead }} storageKey={storageKey} onPick={() => undefined} onCoordinator={() => undefined} coordinatorLabel="" decision={decision} />
    </div>
  );
  if (d.kind === "challenge") {
    const advice = g.review ? chooseChallenge(g, g.review.close) : null;
    const left = g.challenges[userSide];
    return choose({
      kind: "challenge", title, text: d.text,
      options: [
        { id: "throw", name: "Throw the flag", text: `You have ${left} challenge${left === 1 ? "" : "s"}. Lose it and it costs a timeout.`, art: { kind: "flag" }, disabled: left <= 0, advice: advice?.choice === "challenge" ? advice.why : undefined },
        { id: "stand", name: "Let it stand", text: "Keep the challenge for later.", art: { kind: "stand", at: sit.ballOn }, advice: advice?.choice === "accept" ? advice.why : undefined },
      ],
      onChoose: (id) => onCall({ challenge: id === "throw" }),
    });
  }
  /** The picker for one kind of special teams play. */
  const special = (use: SpecialUse, text: string, onside: boolean, send: (kick?: ReturnType<typeof callOf>, p?: SpecialPlayDef) => void, back?: () => void) => {
    const list = specials.filter((p) => p.use === use && (g.rules.onsideKicks || p.plan.aim?.kind !== "onside"));
    if (aiming && aiming.p.use === use) return (
      <div className="gr-call gr-call-plays is-aim" role="group" aria-label={title}>
        <AimKick key={aiming.p.id} start={aiming.p.plan} kicker={use === "punt" ? punterOf(g, userSide) : use === "kickoff" ? kickoffMan(g, userSide) : placeKicker(g, userSide)} los={use === "kickoff" ? g.rules.kickoffSpot : sit.ballOn} breeze={breeze} storageKey={storageKey} onBack={() => setAiming(null)}
          onKick={(plan) => { const p = aiming.p; setAiming(null); aiming.send(callOf({ ...plan, id: `${p.id}-aimed`, name: p.name }), { ...p, plan }); }} />
      </div>
    );
    const ideas = rankSpecial(use, kickSit(g, g.poss, userSide, onside), list.filter((p) => p.ai && p.origin === "custom").map((p) => p.plan)).slice(0, 6).map((x) => ({ id: x.plan.id, why: x.why }));
    return (
      <div className="gr-call gr-call-plays" role="group" aria-label={title}>
        {head}
        <div className="gr-back-row">
          {back && <button type="button" className="btn btn-quiet btn-sm gr-back" onClick={back}>Back</button>}
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => { onStaffKicks(); send(); }}>Leave special teams to the staff</button>
        </div>
        <SpecialPicker key={use} use={use} title={USE_NAME[use]} text={text} plays={list} ideas={ideas} on={{ los: d.kind === "kickoff" ? g.rules.kickoffSpot : use === "pat" || (use === "fgblock" && d.kind === "pat") ? 100 - g.rules.extraPointYards : g.ballOn, toGo: d.kind === "fourth" || d.kind === "play" ? g.dist : 100, ballY: d.kind === "fourth" || d.kind === "play" ? ballY : undefined }} storageKey={storageKey}
          onPick={(p) => ((use === "punt" || use === "kickoff") && !p.plan.fake && p.plan.aim?.kind !== "onside" ? setAiming({ p, send }) : send(callOf({ ...p.plan, id: p.id, name: p.name }), p))} onCoordinator={() => { const top = list.find((p) => p.id === ideas[0]?.id); send(top && callOf({ ...top.plan, id: top.id, name: top.name }), top); }} />
      </div>
    );
  };
  if (theirs && theirs.kind !== "go") {
    const k = theirs.kind;
    if (k === "punt") return special("puntret", `They line up to punt, fourth and ${sit.dist} at ${spot(g, sit)}.`, false, (ret) => onCall({ fourth: "punt", ret }));
    if (k === "fg") return special("fgblock", `They line up for a ${fgDistance(sit.ballOn)}-yard field goal, fourth and ${sit.dist}.`, false, (ret) => onCall({ fourth: "fg", ret }));
    if (k === "pat") return special("fgblock", "They line up for the extra point.", false, (ret) => onCall({ pat: "kick", ret }));
    return special("kickret", k === "onside" ? "They are bunched on one side of the ball. It looks like an onside kick." : "They are kicking off to you.", k === "onside", (ret) => onCall({ onside: k === "onside", ret }));
  }
  if (d.kind === "kickoff" && callKicks) return special("kickoff", lead < 0 && g.quarter >= 4 ? "You trail late. An onside kick can win the ball back." : "Kick it to them.", false, (kick, p) => onCall({ kick, onside: p ? p.plan.aim?.kind === "onside" : undefined }));
  if (kicking === "pat") return special("pat", "Worth 1 point. A fake is worth 2.", false, (kick) => onCall({ pat: "kick", kick }), () => setKicking(null));
  if (kicking) return special(kicking, kicking === "fg" ? `${fgDistance(sit.ballOn)} yards, for 3 points. ${dd}.` : `${dd} at ${spot(g, sit)}.`, false, (kick) => onCall({ fourth: kicking, kick }), () => setKicking(null));
  if (d.kind === "pat") {
    const kicker = kickProb(g, 33, placeKicker(g, userSide), userSide);
    const two = twoPointChance(g, userSide);
    const advice = chooseTry(g, Math.min(0.985, kicker + 0.01), two);
    return choose({
      kind: "pat", title, text: lead === 0 ? "The game is tied." : lead > 0 ? `You lead by ${lead}.` : `You trail by ${-lead}.`,
      options: [
        { id: "kick", name: "Extra point", text: "Worth 1 point.", art: { kind: "kick" as const, from: 85, to: 110, goal: true, short: true }, stat: { value: `${Math.round(Math.min(0.985, kicker + 0.01) * 100)}%`, label: "good" }, advice: advice.choice === "kick" ? advice.why : undefined },
        { id: "two", name: "Go for two", text: "One play from the 2. Worth 2 points.", art: { kind: "stand" as const, at: 98 }, stat: { value: `${Math.round(two * 100)}%`, label: "good" }, advice: advice.choice === "two" ? advice.why : undefined },
      ].filter((o) => o.id === "two" || !mustGoForTwo(g)),
      onChoose: (id) => (id === "kick" && callKicks ? setKicking("pat") : onCall({ pat: id === "two" ? "two" : "kick" })),
    });
  }
  if (d.kind === "kickoff")
    return choose({
      kind: "kickoff", title, text: "You trail late.",
      options: [
        { id: "deep", name: "Kick deep", text: "Trust the defense to get the ball back.", art: { kind: "kick", from: 35, to: 100 } },
        { id: "onside", name: "Onside kick", text: "It can win the ball back. If it fails they start near midfield.", art: { kind: "kick", from: 35, to: 46, short: true } },
      ],
      onChoose: (id) => onCall({ onside: id === "onside" }),
    });
  if (d.kind === "fourth" && !fourthGo && onOffense) {
    const toGo = sit.ballOn + sit.dist >= 100 ? "the goal line" : `${sit.dist} yard${sit.dist === 1 ? "" : "s"}`;
    const fg = fgDistance(sit.ballOn);
    const good = kickProb(g, fg, placeKicker(g, userSide), userSide);
    const advice = chooseFourth(g);
    const tip = (c: "go" | "punt" | "fg") => (advice.choice === c ? advice.why : undefined);
    return choose({
      kind: "fourth", title, text: `Fourth and ${sit.dist} at ${spot(g, sit)}.`,
      options: [
        { id: "go", name: "Go for it", text: `Need ${toGo}. Miss and they take over here.`, art: { kind: "stand", at: sit.ballOn }, advice: tip("go") },
        ...(g.ot?.college ? [] : [{ id: "punt", name: "Punt", text: "Give up the ball and flip the field.", art: { kind: "kick", from: sit.ballOn, to: Math.min(96, sit.ballOn + 45) } as const, advice: tip("punt") }]),
        { id: "fg", name: "Field goal", text: `${fg} yards, for 3 points.`, art: { kind: "kick", from: sit.ballOn, to: 110, goal: true }, stat: { value: `${Math.round(good * 100)}%`, label: "good" }, advice: tip("fg") },
      ],
      onChoose: (id) => (id === "go" ? onFourthGo(true) : callKicks ? setKicking(id === "fg" ? "fg" : "punt") : onCall({ fourth: id === "fg" ? "fg" : "punt" })),
    });
  }
  /** Any down will do. The fakes are in the same list. */
  const kickNow = (kind: "punt" | "fg") => (callKicks ? setKicking(kind) : onCall({ fourth: kind }));
  const extra: StepInput = d.kind === "fourth" ? { fourth: "go" } : {};
  // Calling frame: the team that has the ball. The defense sees the same situation.
  const pickSit: PickSit = { down: sit.down, dist: sit.dist, ballOn: sit.ballOn, quarter: sit.quarter, clock: sit.clock, diff: lead };
  return (
    <div className="gr-call gr-call-plays" role="group" aria-label={title}>
      {head}
      {d.kind === "fourth" && onOffense && (
        <button type="button" className="btn btn-quiet btn-sm gr-back" onClick={() => onFourthGo(false)}>Back to fourth-down options</button>
      )}
      {onOffense ? (
        <PlayPicker
          key="off"
          unit="offense"
          kicks={[
            { id: "fg", name: "Field goal", text: `${fgDistance(sit.ballOn)} yards, for 3 points. Blocks and fakes come next.`, value: `${Math.round(kickProb(g, fgDistance(sit.ballOn), placeKicker(g, userSide), userSide) * 100)}% good`, art: { kind: "kick", from: sit.ballOn, to: 110, goal: true }, onPick: () => kickNow("fg") },
            ...(g.ot?.college ? [] : [{ id: "punt", name: "Punt", text: sit.down < 4 ? "Kick it away early and catch them out of place." : "Give up the ball and flip the field.", art: { kind: "kick" as const, from: sit.ballOn, to: Math.min(96, sit.ballOn + 45) }, onPick: () => kickNow("punt") }]),
          ]}
          club={bookTab("off")}
          plays={offPlays}
          own={own.off}
          sit={pickSit}
          storageKey={storageKey}
          suggestions={ideas}
          counts={counts}
          previous={previous}
          ballY={ballY}
          setup={(p) => trickSetup(p, past, pickSit)}
          coordinatorLabel="Let the offensive coordinator pick"
          onCoordinator={() => onCall(extra)}
          onPick={(p) => onCall(extra, { id: p.id, name: p.name, call: offCallFor(p, 1) })}
        />
      ) : (
        <PlayPicker
          key="def"
          unit="defense"
          club={bookTab("def")}
          plays={defPlays}
          own={own.def}
          sit={pickSit}
          storageKey={storageKey}
          suggestions={ideas}
          counts={counts}
          previous={previous}
          ballY={ballY}
          coordinatorLabel="Let the defensive coordinator pick"
          onCoordinator={() => onCall(extra)}
          onPick={(p) => onCall({ ...extra, def: defCallFor(p) })}
        />
      )}
    </div>
  );
}

/** A flag on the last play that is yours to take or turn down, with where each answer leaves the game. */
function FlagCall({ g, ask, side, storageKey, onChoose, onStaff }: { g: GameState; ask: FlagChoice; side: 0 | 1; storageKey: string; onChoose: (c: "accept" | "decline") => void; onStaff: () => void }) {
  const who = ask.on === "off" ? "the offense" : "the defense";
  const after = (r: FlagChoice["accept"]) => {
    const a = r.after!;
    const team = a.poss === side ? "You" : "They";
    if (a.phase === "final") return "The game is over.";
    if (a.phase === "kickoff" || a.phase === "pat") return r.scoring ? "The score counts." : "Next is a kickoff.";
    const at = spotText([g.home, g.away], a.poss, a.ballOn);
    return a.turnoverOnDowns || (a.poss !== r.poss) ? `${team} take over at ${at}.` : `${team} have ${downText({ ...a, phase: "play" } as Sit)} at ${at}.`;
  };
  const pen = ask.accept.spec.outcome.penalty;
  const yards = pen ? Math.abs(pen.yards) : 0;
  return (
    <div className="gr-call gr-call-plays" role="group" aria-label="Penalty">
      <div className="gr-call-head">
        <div className="gr-call-title"><span className="gr-role is-def">Decision</span><strong>Accept the penalty?</strong></div>
        <div className="gr-call-tools"><button type="button" className="btn btn-quiet" onClick={onStaff}><Headset size={16} aria-hidden="true" /> Let the staff decide penalties</button></div>
      </div>
      <PlayPicker unit="offense" plays={[]} sit={{ down: 1, dist: 10, ballOn: 50, quarter: 1, clock: 0, diff: 0 }} storageKey={storageKey} onPick={() => undefined} onCoordinator={() => undefined} coordinatorLabel="" decision={{
        kind: "penalty", title: `${ask.name.replace(/^(Offensive|Defensive) /, "").replace(/^./, (x) => x.toUpperCase())} on ${who}`, text: ask.decline.text,
        options: [
          { id: "accept", name: `Accept${yards ? `, ${yards} yards` : ""}`, text: after(ask.accept), art: { kind: "flag" }, advice: ask.advice === "accept" ? "Your staff would take it." : undefined },
          { id: "decline", name: "Decline", text: after(ask.decline), art: { kind: "stand", at: ask.decline.after?.ballOn }, advice: ask.advice === "decline" ? "Your staff would keep the play." : undefined },
        ],
        onChoose: (id) => onChoose(id === "accept" ? "accept" : "decline"),
      }} />
    </div>
  );
}

function Halftime({ g, side, onDone }: { g: GameState; side: 0 | 1; onDone: (changes: string[]) => void }) {
  const t = side === 0 ? g.home : g.away;
  const base = useRef(halftimePlan(t));
  const [, set] = useState(0);
  const LABELS = HALFTIME_LABELS;
  const slider = (key: keyof typeof LABELS) => (
    <label key={key} className="gr-slider">
      <span>{LABELS[key]}</span>
      <input type="range" min={0} max={100} value={t.plan[key]} onChange={(e) => { t.plan[key] = Number(e.target.value); set((x) => x + 1); }} />
      <span className="num">{t.plan[key]}</span>
    </label>
  );
  const changes = halftimeChanges(base.current, t);
  const reset = () => {
    const b = base.current;
    t.plan.passRatio = b.passRatio;
    t.plan.aggression = b.aggression;
    t.plan.blitz = b.blitz;
    t.plan.tempo = b.tempo;
    t.coverage = b.coverage;
    set((x) => x + 1);
  };
  return (
    <div className="gr-call" role="group" aria-label="Halftime adjustments">
      <div className="gr-call-head">
        <div className="gr-call-title">
          <span className="gr-role is-off">Halftime</span>
          <strong>Adjust your game plan</strong>
        </div>
        <span className="gr-call-sit num">{g.away.abbr} {g.score[1]}, {g.home.abbr} {g.score[0]}</span>
      </div>
      <p className="meta">Changes apply to the second half of this game only. Your saved game plan is not touched.</p>
      {(Object.keys(LABELS) as Array<keyof typeof LABELS>).map(slider)}
      <Seg label="Coverage" value={t.coverage} options={COVERAGES.map((x) => [x, x])} onChange={(v) => { t.coverage = v; set((x) => x + 1); }} />
      <p className="gr-halftime-sum" aria-live="polite">{changes.length ? `Changes: ${changes.join("; ")}.` : "No changes. You will start the second half with the same plan."}</p>
      <div className="gr-call-row">
        <button type="button" className="btn btn-primary" onClick={() => onDone(changes)}>Start the second half</button>
        <button type="button" className="btn btn-quiet" onClick={reset} disabled={!changes.length}>Reset changes</button>
      </div>
    </div>
  );
}

function FinalCard({ g, view, stage, doneRef, onDone }: { g: GameState; view: View; stage: Parameters<typeof LineScore>[0]["s"]; doneRef: React.MutableRefObject<boolean>; onDone: (g: GameState) => void }) {
  const [clicked, setClicked] = useState(false);
  const n = Math.max(4, view.qScores[0].length, view.qScores[1].length);
  const line = (s: 0 | 1) => Array.from({ length: n }, (_, i) => view.qScores[s][i] ?? 0);
  return (
    <div className="gd-final" role="group" aria-label="Final score" style={{ "--n": n } as CSSProperties}>
      <h2>Final{g.quarter > 4 ? " (OT)" : ""}</h2>
      <LineScore s={stage} scores={[line(0), line(1)]} total={[g.score[0], g.score[1]]} />
      <button
        type="button"
        className="btn btn-primary"
        disabled={clicked}
        autoFocus
        onClick={() => {
          if (doneRef.current) return;
          doneRef.current = true;
          setClicked(true);
          onDone(g);
        }}
      >
        Continue
      </button>
    </div>
  );
}

function DriveCard({ g, view, seen, playing }: { g: GameState; view: View; seen: Sit; playing: boolean }) {
  const drive = view.drives[view.drives.length - 1];
  const t = drive ? (drive.team === 0 ? g.home : g.away) : null;
  const yards = drive ? Math.max(0, drive.result ? drive.yards : (seen.poss === drive.team && seen.phase === "play" ? seen.ballOn : drive.start) - drive.start) : 0;
  return (
    <section className="gr-drive">
      <h3>{drive && !drive.result ? "Current drive" : "Last drive"}</h3>
      {drive && t ? (
        <>
          <p className="gr-drive-line">
            <strong style={{ color: accentOn(t.colors) }}>{t.abbr}</strong> · {drive.plays} play{drive.plays === 1 ? "" : "s"} · {yards} yd{yards === 1 ? "" : "s"}
            {drive.result ? <span className="gr-drive-res"> · {drive.result}</span> : playing ? <span className="meta"> · in progress</span> : null}
          </p>
          <div className="gr-drivebar" role="img" aria-label={`Drive started at ${drive.start} yards from its own goal and gained ${yards}`}>
            <span style={{ left: `${Math.min(99, drive.start)}%`, width: `${Math.min(100 - drive.start, Math.max(1, yards))}%`, background: accentOn(t.colors) }} />
          </div>
        </>
      ) : (
        <p className="gr-empty">No drives yet. The opening kickoff is coming up.</p>
      )}
    </section>
  );
}

function PlayByPlay({ g, view }: { g: GameState; view: View }) {
  const list = view.plays.slice(-30).reverse();
  return (
    <section className="gr-pbp">
      <h3>Play by play</h3>
      {list.length === 0 ? (
        <p className="gr-empty">Plays appear here as they finish.</p>
      ) : (
        <ol aria-label="Plays, newest first">
          {list.map((p, i) => {
            const res = resultOf(p);
            return (
              <li key={p.n} className={`${p.scoring ? "is-score " : ""}${i === 0 ? "is-latest" : ""}`}>
                <span className={`gr-pbp-tag is-${res.tone}`}>{res.label}</span>
                <span className="meta">{(p.poss === 0 ? g.home : g.away).abbr} · {quarterText(p.quarter)} {clockText(p.clock)}</span>
                <span className="gr-pbp-text">{p.text}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function DriveList({ g, view }: { g: GameState; view: View }) {
  if (!view.drives.length) return <p className="gr-empty">No drives yet.</p>;
  return (
    <ol className="gr-drivelist">
      {view.drives.slice(-8).reverse().map((d, i) => {
        const t = d.team === 0 ? g.home : g.away;
        return (
          <li key={view.drives.length - i}>
            <strong style={{ color: accentOn(t.colors) }}>{t.abbr}</strong>
            <span>{d.plays} plays, {d.yards} yds</span>
            <span className="meta">{d.result || "In progress"}</span>
          </li>
        );
      })}
    </ol>
  );
}

function WinGraph({ g, view }: { g: GameState; view: View }) {
  const pts = [0.5, ...view.plays.map((p) => p.wp)];
  const w = 260;
  const h = 72;
  const d = pts.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, pts.length - 1)) * w).toFixed(1)},${((1 - v) * h).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const pct = Math.round(last * 100);
  return (
    <figure className="gr-wp">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`${g.home.abbr} win probability ${pct}%`}>
        <line x1="0" x2={w} y1={h / 2} y2={h / 2} className="gr-wp-mid" />
        <path d={d} fill="none" stroke={accentOn(g.home.colors, "#161a17")} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="gr-wp-cap">
        <span><strong>{g.home.abbr}</strong> <span className="num">{pct}%</span></span>
        <span className="meta">line shows {g.home.abbr}</span>
        <span><strong>{g.away.abbr}</strong> <span className="num">{100 - pct}%</span></span>
      </figcaption>
    </figure>
  );
}

function LiveStats({ g, view }: { g: GameState; view: View }) {
  const [a, h] = [view.team[1], view.team[0]];
  const bars: Array<[string, number, number, string?, string?]> = [
    ["Total yards", a.totalYds, h.totalYds],
    ["Passing", a.passYds, h.passYds],
    ["Rushing", a.rushYds, h.rushYds],
    ["First downs", a.firstDowns, h.firstDowns],
    ["Turnovers", a.turnovers, h.turnovers],
    ["3rd down", a.thirdConv, h.thirdConv, `${a.thirdConv}/${a.thirdAtt}`, `${h.thirdConv}/${h.thirdAtt}`],
    ["Penalties", a.penalties, h.penalties, `${a.penalties}-${a.penYds}`, `${h.penalties}-${h.penYds}`],
  ];
  const top = (side: 0 | 1, key: keyof StatLine) => {
    const tid = (side === 0 ? g.home : g.away).id;
    let best: [number, number] | null = null;
    for (const k in view.stats) {
      const p = g.players[Number(k)];
      if (p?.teamId !== tid) continue;
      const v = view.stats[Number(k)][key];
      if (v > 0 && (!best || v > best[1])) best = [p.id, v];
    }
    return best ? `${shortName(g.players[best[0]])} ${best[1]}` : "—";
  };
  const hot = (id: string) => ({ color: accentOn(id === "a" ? g.away.colors : g.home.colors) });
  return (
    <>
      <section>
        <h3>Team comparison</h3>
        <div className="gr-cmp-head" aria-hidden="true">
          <strong style={hot("a")}>{g.away.abbr}</strong>
          <strong style={hot("h")}>{g.home.abbr}</strong>
        </div>
        <dl className="gr-cmp">
          {bars.map(([label, x, y, xs, ys]) => {
            const tot = x + y;
            return (
              <div key={label} className="gr-cmp-row">
                <dd className="num">{xs ?? x}</dd>
                <dt>{label}</dt>
                <dd className="num">{ys ?? y}</dd>
                <span className="gr-cmp-bar" aria-hidden="true">
                  <i style={{ width: `${tot ? (x / tot) * 100 : 50}%`, background: accentOn(g.away.colors) }} />
                  <i style={{ width: `${tot ? (y / tot) * 100 : 50}%`, background: accentOn(g.home.colors) }} />
                </span>
              </div>
            );
          })}
        </dl>
      </section>
      <section>
        <h3>Top performers</h3>
        <dl className="gr-leaders-mini">
          {([["Passing yds", "pYds"], ["Rushing yds", "rYds"], ["Receiving yds", "recYds"], ["Tackles", "tkl"]] as Array<[string, keyof StatLine]>).map(([l, k]) => (
            <div key={k}>
              <dt className="meta">{l}</dt>
              <dd><span style={hot("a")}>{g.away.abbr}</span> {top(1, k)}<br /><span style={hot("h")}>{g.home.abbr}</span> {top(0, k)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3>Injuries</h3>
        {view.injuries.length ? (
          <ul className="gr-eventlog">
            {view.injuries.map((i) => <li key={i.playerId}>{i.name}, {(g.players[i.playerId]?.teamId === g.home.id ? g.home : g.away).abbr}{i.weeks ? `, out ${i.weeks} wk${i.weeks === 1 ? "" : "s"}` : ""}</li>)}
          </ul>
        ) : (
          <p className="gr-empty">No injuries in this game.</p>
        )}
      </section>
    </>
  );
}
