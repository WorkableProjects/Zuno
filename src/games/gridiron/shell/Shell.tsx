/** The frame around every menu screen: tabs, the place behind them, the ticker, the key strip, the finder, news and options. */
import { MenuSong } from "./MenuSong";
import { BIG_GAME } from "../gmWords";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarDays, ClipboardList, Download, FastForward, LogOut, Medal, Newspaper, Pause, Play, Save, Search, Settings, Shield, Trophy, Users } from "lucide-react";
import { capSpace, rosterCounts, rosterLimit, userTeam, weekLabel } from "../gmCareer";
import { ovr } from "../gmPlayers";
import { placeOf } from "../ladder/sides";
import type { Career, Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { Backdrop, type Spot } from "./Backdrop";
import { pressPad, stepTabs } from "../../../components/navigation/padNav";
import { gmRoot, moveFocus, padKey, usePad } from "./input";
import { EASE, MS, play, reducedMotion } from "./motion";
import { parseRoute, playoffsSet, screenOffered, SCREENS, SECTIONS, screensIn, sectionOf, stepSection, travel, visibleSections, type Section } from "./nav";
import { EventBand, EventScenery } from "./EventDress";
import { eventOf, playoffHeadlines } from "./bracket";
import { Ask, Btn, Choice, HintCtx, Mark, Portrait, Sheet, typing, useShell, type Hint } from "./parts";
import { advanceLabel, cash, findPeople, findTeams, headlines, oppOf, focusGame, recordOf, roundLabel, type Finding, type Headline } from "./selectors";
import { NewsCenter } from "./News";
import { backdropChoice, setBackdropChoice } from "./stillness";
import { setUiSize, UI_SIZES, useUiSize } from "./size";
import { useGm } from "../screens/ui";
import { applyEdit, become } from "../gmGod";

export const SPOT: Record<Section, Spot> = { gameday: "midfield", playoffs: "high", week: "tunnel", roster: "locker", league: "high", coach: "press", god: "press" };
const TAB_ICON = { gameday: Shield, playoffs: Medal, week: CalendarDays, roster: Users, league: Trophy, coach: ClipboardList, god: Settings };

export interface SaveView { label: string; status: "saved" | "unsaved" | "saving" | "error"; save: () => void; exportFile: () => void; slots: () => void; quit: () => void }
interface Props {
  route: string;
  /** Set while a player's page covers the screen. */
  player: number | null;
  navigate: (to: string) => void;
  save: SaveView;
  /** Club to wash the backdrop with. */
  against?: { team: Team; side: "left" | "right" } | null;
  render: (route: string) => ReactNode;
  renderPlayer: (id: number) => ReactNode;
  /** The newest story worth breaking into the screen for. */
  breaking?: { id: string; title: string; tag: string; playerId?: number; go?: string } | null;
  /** Set by the backdrop while the live stadium shows. */
  flight?: { current: (() => Promise<void>) | null };
  /** The camera is on its way to the kickoff: the frame steps aside. */
  launching?: boolean;
  newsOpen: boolean;
  setNews: (open: boolean) => void;
}

export function Shell({ route, player, navigate, save, against, render, renderPlayer, breaking, flight, launching, newsOpen, setNews }: Props) {
  const { c } = useGm();
  const { back, busy, advance, jump } = useShell();
  const t = userTeam(c);
  const { id } = parseRoute(route);
  const section = sectionOf(id);
  const [finder, setFinder] = useState(false);
  const [gear, setGear] = useState(false);
  const [hints, setHints] = useState<Hint[]>([]);
  const [pad, setPad] = useState(false);
  const [still, setStill] = useState(() => backdropChoice() === "still");
  const size = useUiSize();

  // The screen being left stays for one beat, as a picture of itself, and leaves in the direction you moved.
  const shown = useRef(route);
  const dir = useRef(1);
  if (shown.current !== route) dir.current = travel(parseRoute(shown.current).id, id) || 1;
  const ghosts = useRef<HTMLDivElement>(null);
  const leave = useCallback((el: HTMLElement) => {
    const host = ghosts.current;
    if (!host || reducedMotion()) return;
    const g = el.cloneNode(true) as HTMLElement;
    g.classList.add("is-out");
    g.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    g.querySelectorAll("[data-screen-title]").forEach((x) => x.removeAttribute("data-screen-title"));
    const top = el.scrollTop;
    // Decided a beat later, once it is certain the screen really went away.
    queueMicrotask(() => {
    if (el.isConnected) return;
    host.replaceChildren(g);
    g.scrollTop = top;
    const a = play(g, { opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${dir.current * -72}px)` }, { ms: MS.quick, ease: EASE.in });
    if (a) a.onfinish = () => g.remove(); else g.remove();
    });
  }, []);
  const stage = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => { shown.current = route; }, [route]);

  // Focus lands on the title of whatever just opened.
  useEffect(() => {
    if (first.current) { first.current = false; if (document.activeElement && document.activeElement !== document.body) return; }
    const root = player !== null ? stage.current?.querySelector(".gx-player-layer") : inRef.current;
    root?.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, [route, player]);

  const goTab = useCallback((s: Section) => { if (s !== section || player !== null) navigate(s); }, [navigate, section, player]);
  const step = useCallback((d: 1 | -1) => {
    goTab(stepSection(section, d, !!c.god?.on, playoffsSet(c)));
  }, [goTab, section, c, c.god?.on]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (document.querySelector("[data-gx-scene]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("[role=alertdialog][aria-modal]")) setFinder((v) => !v); return; }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector("[data-nav-scope],[role=alertdialog][aria-modal]")) return;
      if (typing(e.target)) { if (e.key === "Escape") (e.target as HTMLElement).blur(); return; }
      setPad(false);
      const k = e.key.toLowerCase();
      if (k === "q") step(-1);
      else if (k === "e") step(1);
      else if (k === "n") { gmUi("sheetOpen"); setNews(true); }
      else if (e.key === "Escape") back();
      else if (e.key.startsWith("Arrow") && !(e.target instanceof HTMLInputElement && e.target.type === "range")) { if (moveFocus(e.key.slice(5).toLowerCase() as "left")) e.preventDefault(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [step, back, setNews]);

  usePad((a) => {
    // The control sheets read the controller themselves, and a sheet over the menu keeps the tabs where they are.
    if (a === "timeout" || document.querySelector(".cs")) return;
    const over = !gmRoot().matches(".gx") || !!document.querySelector(".gx-over");
    // Inside something that is open, the shoulder buttons turn its own tabs.
    if (a === "pageback" || a === "pagenext" || (over && (a === "prev" || a === "next"))) { stepTabs(a === "pageback" || a === "prev" ? -1 : 1, gmRoot(), over ? undefined : ".gx-sub"); return; }
    if (over && (a === "news" || a === "find" || a === "menu")) return;
    else if (a === "prev") step(-1);
    else if (a === "next") step(1);
    else if (a === "news") setNews(true);
    else if (a === "find") setFinder(true);
    else if (a === "menu") setGear(true);
    else if (a === "select") pressPad(gmRoot());
    else if (a === "back") (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    else if (moveFocus(a)) gmUi("hover");
  }, setPad);

  const strip: Hint[] = [["Q", "Previous tab"], ["E", "Next tab"], ["Enter", "Select"], ["Esc", player !== null ? "Close player" : id === section ? "Matchup" : "Back"], ...hints, ...(pad ? [["L2 R2", "Pages"] as Hint] : []), ["N", "News"], ["Ctrl K", "Find"]];
  const k = rosterCounts(c, t.id);
  const space = capSpace(c, t.id);
  // A playoff week dresses the whole frame. In the offseason only the Playoffs tab keeps the bowl's colours.
  const event = eventOf(c) ?? (section === "playoffs" && playoffsSet(c) ? "BOWL" : null);
  const titles = useMemo(() => c.trophies.filter((x) => BIG_GAME.test(x.title)).map((x) => x.year), [c, c.trophies.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = useMemo(() => Object.values(c.players).filter((p) => p.teamId === c.userTeam && !p.ps).sort((a, b) => ovr(b) - ovr(a)).slice(0, 7).map((p) => ({ name: p.last, num: p.num })), [c, c.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="gx" data-size={size} data-section={section} data-pad={pad || undefined} data-launching={launching || undefined} data-event={event ?? undefined} inert={launching || undefined}>
      <Backdrop spot={SPOT[section]} team={t} against={section === "gameday" ? against : null} banners={titles} names={names} live={!still} away={against?.team} flight={flight} />
      {event && <EventScenery event={event} c={c} quiet={section !== "gameday" && section !== "playoffs"} />}
      <HintCtx.Provider value={setHints}>
        <header className="gx-top">
          <div className="gx-id">
            <Mark team={t} size={38} />
            <div><strong>{t.name}</strong><span>{weekLabel(c)}, {recordOf(c, t.id)}{c.god && <em className="gx-god-mark">God Mode</em>}</span></div>
          </div>
          <Tabs section={section} onGo={goTab} pad={pad} badge={c.inbox.filter((m) => !m.read).length} />
          <div className="gx-top-right">
            <dl className="gx-facts">
              <div><dt>Active</dt><dd>{k.active}/{rosterLimit(c)}</dd></div>
              {c.level ? <div><dt>Prestige</dt><dd>{c.ladder?.sides[c.level].p[placeOf(c, t.id)].toFixed(1)}</dd></div> : <div className={space < 0 ? "is-bad" : ""}><dt>Cap space</dt><dd>{cash(space)}</dd></div>}
            </dl>
            <button type="button" className="gx-ico" onClick={() => setFinder(true)} aria-label="Find anything"><Search size={20} aria-hidden="true" /></button>
            <button type="button" className={`gx-ico${save.status === "error" ? " is-bad" : ""}`} onClick={() => setGear(true)} aria-label={`Options. ${save.label}`}><Settings size={20} aria-hidden="true" /></button>
          </div>
        </header>
        {event && <EventBand event={event} c={c} here={section === "playoffs"} onOpen={() => goTab("playoffs")} />}
        <SubNav route={id} navigate={navigate} hidden={player !== null} />
        <div className="gx-stage" ref={stage} aria-busy={busy}>
          <div ref={ghosts} aria-hidden="true" inert />
          <Layer key={route} dir={dir} onLeave={leave} hidden={player !== null} label={SCREENS[id].title} layer={inRef}><div className="gx-screen" data-screen={id}>{render(route)}</div></Layer>
          {player !== null && <div className="gx-player-layer" key={player}>{renderPlayer(player)}</div>}
        </div>
        <footer className="gx-foot">
          <Ticker c={c} onNews={() => setNews(true)} breaking={breaking ?? null} />
          <NextUp c={c} busy={busy} onAdvance={advance} onJump={jump} />
        </footer>
        <div className="gx-hints" role="note" aria-label="Keys on this screen">
          {strip.map(([key, label]) => <span key={key + label}><kbd>{pad ? padKey(key) : key}</kbd>{label}</span>)}
        </div>
        <Tabs section={section} onGo={goTab} phone badge={c.inbox.filter((m) => !m.read).length} />
      </HintCtx.Provider>
      {finder && <Finder onClose={() => setFinder(false)} navigate={navigate} save={save} />}
      {gear && <Options save={save} onClose={() => setGear(false)} navigate={navigate} c={c} still={still} setStill={(v) => { setBackdropChoice(v ? "still" : "live"); setStill(v); }} />}
      {newsOpen && <NewsCenter onClose={() => setNews(false)} />}
      {breaking && <Breaking key={breaking.id} b={breaking} onOpen={() => setNews(true)} />}
    </div>
  );
}

/** One screen. It slides in when it opens and hands over a picture of itself when it goes. */
function Layer({ dir, onLeave, hidden, label, layer, children }: { dir: { current: number }; onLeave: (el: HTMLElement) => void; hidden: boolean; label: string; layer: { current: HTMLDivElement | null }; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    layer.current = el;
    play(el, { opacity: 0, transform: `translateX(${dir.current * 56}px)` }, { opacity: 1, transform: "none" }, { ms: MS.move, delay: 40 });
    return () => onLeave(el);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <main ref={ref} className="gx-layer" inert={hidden || undefined} aria-label={label}>{children}</main>;
}

// ---------------------------------------------------------------------------

function Tabs({ section, onGo, phone, badge, pad }: { section: Section; onGo: (s: Section) => void; phone?: boolean; badge: number; pad?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const slab = useRef<HTMLSpanElement>(null);
  const was = useRef<DOMRect | null>(null);
  const { c } = useGm();
  const visible = visibleSections(!!c.god?.on, playoffsSet(c));
  // The selection slab slides from the old tab to the new one.
  useLayoutEffect(() => {
    const on = root.current?.querySelector<HTMLElement>("[aria-current]");
    const s = slab.current;
    if (!on || !s) return;
    const place = () => { s.style.width = `${on.offsetWidth}px`; s.style.left = `${on.offsetLeft}px`; };
    place();
    const now = s.getBoundingClientRect();
    if (was.current && now.width) play(s, { transform: `translateX(${was.current.left - now.left}px) scaleX(${was.current.width / now.width})` }, { transform: "none" }, { ms: MS.move });
    was.current = now;
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { place(); was.current = s.getBoundingClientRect(); }) : null;
    if (root.current) ro?.observe(root.current);
    return () => ro?.disconnect();
  }, [section, visible.length]);
  return (
    <nav ref={root} data-n={visible.length} className={phone ? "gx-tabs is-phone" : "gx-tabs"} aria-label={phone ? "Sections, bottom bar" : "Sections"}>
      {!phone && <kbd aria-hidden="true">{pad ? padKey("Q") : "Q"}</kbd>}
      <div className="gx-tabs-row">
        <span ref={slab} className="gx-tab-slab" aria-hidden="true" />
        {visible.map(([id, label]) => {
          const Icon = TAB_ICON[id];
          return (
            <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => onGo(id)}>
              {phone && <Icon size={20} strokeWidth={1.9} aria-hidden="true" />}
              <span>{label}</span>
              {id === "week" && badge > 0 && <em aria-label={`${badge} unread`}>{badge}</em>}
            </button>
          );
        })}
      </div>
      {!phone && <kbd aria-hidden="true">{pad ? padKey("E") : "E"}</kbd>}
    </nav>
  );
}

function SubNav({ route, navigate, hidden }: { route: string; navigate: (to: string) => void; hidden: boolean }) {
  const { c } = useGm();
  const set = playoffsSet(c);
  const list = screensIn(sectionOf(route)).filter(([id]) => id === route || screenOffered(id, set, c));
  const root = useRef<HTMLElement>(null);
  useEffect(() => { const el = root.current, on = el?.querySelector<HTMLElement>("[aria-current]"); if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; }, [route]);
  if (list.length < 2) return <div className="gx-sub" />;
  return (
    <nav ref={root} className="gx-sub" aria-label={`${SCREENS[sectionOf(route)].title} pages`} inert={hidden || undefined}>
      {list.map(([id, d]) => <button key={id} type="button" aria-current={id === route ? "page" : undefined} onClick={() => navigate(id)}>{d.nav ?? d.title}</button>)}
    </nav>
  );
}

function Ticker({ c, onNews, breaking }: { c: Career; onNews: () => void; breaking: Props["breaking"] }) {
  const list = useMemo<Headline[]>(() => [...playoffHeadlines(c), ...headlines(c)], [c, c.updatedAt, c.week, c.phase, c.inbox[0]?.id, c.inbox.filter((m) => !m.read).length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => setStill(reducedMotion()), []);
  useEffect(() => {
    if (!still || paused) return;
    const id = window.setInterval(() => setI((x) => x + 1), 5000);
    return () => window.clearInterval(id);
  }, [still, paused]);
  const len = list.reduce((s, h) => s + h.text.length + h.tag.length + 6, 0);
  const row = (hide: boolean) => <ul aria-hidden={hide || undefined}>{list.map((h) => <li key={h.id} className={h.hot ? "is-hot" : ""}><b>{h.tag}</b>{h.text}</li>)}</ul>;
  const one = list[i % Math.max(1, list.length)];
  return (
    <div className={`gx-ticker${breaking ? " is-breaking" : ""}`}>
      <button type="button" className="gx-news" onClick={onNews}><Newspaper size={16} aria-hidden="true" />News</button>
      <div className="gx-ticker-win" role="region" aria-label="Headlines" data-paused={paused || undefined}>
        {still ? one && <ul key={one.id} className="is-still"><li><b>{one.tag}</b>{one.text}</li></ul> : <div className="gx-ticker-run" style={{ animationDuration: `${Math.max(24, len * 0.17)}s` }}>{row(false)}{row(true)}</div>}
      </div>
      <button type="button" className="gx-ticker-stop" aria-label={paused ? "Start the ticker" : "Pause the ticker"} onClick={() => setPaused(!paused)}>{paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}</button>
    </div>
  );
}

function NextUp({ c, busy, onAdvance, onJump }: { c: Career; busy: boolean; onAdvance: () => void; onJump: () => void }) {
  const g = focusGame(c);
  const o = g ? oppOf(c, g) : null;
  return (
    <div className="gx-next">
      {g && o && <span className="gx-next-g"><Mark team={o} size={24} /><span>{g.result ? "Final" : "Next"}: {g.home === c.userTeam ? "" : "at "}<b>{o.abbr}</b>, {roundLabel(g)}</span></span>}
      <Btn look="main" small busy={busy} disabled={busy} onClick={onAdvance}><FastForward size={15} aria-hidden="true" />{busy ? "Playing the week" : advanceLabel(c)}</Btn>
      <Btn small className="gx-jump" disabled={busy} onClick={onJump} aria-haspopup="dialog"><CalendarDays size={16} aria-hidden="true" />Jump ahead</Btn>
    </div>
  );
}

function Breaking({ b, onOpen }: { b: NonNullable<Props["breaking"]>; onOpen: () => void }) {
  const { c } = useGm();
  const ref = useRef<HTMLButtonElement>(null);
  const [gone, setGone] = useState(false);
  useLayoutEffect(() => {
    play(ref.current, { opacity: 0, transform: "translateX(115%)" }, { opacity: 1, transform: "none" }, { ms: 420 });
    const id = window.setTimeout(() => {
      // Folds down into the News button.
      const a = play(ref.current, { opacity: 1, transform: "none" }, { opacity: 0, transform: "translate(-78vw, 74vh) scale(.08)" }, { ms: 460, ease: EASE.in });
      if (a) a.onfinish = () => setGone(true); else setGone(true);
    }, 5200);
    return () => window.clearTimeout(id);
  }, []);
  if (gone) return null;
  const p = b.playerId !== undefined ? c.players[b.playerId] : undefined;
  return (
    <button ref={ref} type="button" className="gx-breaking" onClick={() => { setGone(true); onOpen(); }}>
      {p && <Portrait player={p} size={84} />}
      <span><b>{b.tag}</b><strong role="status">{b.title}</strong></span>
    </button>
  );
}

// ---------------------------------------------------------------------------

function Options({ save, onClose, navigate, c, still, setStill }: { save: SaveView; onClose: () => void; navigate: (to: string) => void; c: Career; still: boolean; setStill: (v: boolean) => void }) {
  const act = (f: () => void) => () => { onClose(); f(); };
  const { update } = useGm();
  const size = useUiSize();
  const [godConfirm, setGodConfirm] = useState(false);
  const [refused, setRefused] = useState("");
  const toggleGod = (on: boolean) => {
    const r = applyEdit(c, { op: "god.mode", on });
    setRefused(r.ok ? "" : `God Mode could not change: ${r.reason}`);
    if (!r.ok) return setGodConfirm(false);
    become(c, r.career);
    update(on ? "God Mode is on." : "God Mode is off.");
    setGodConfirm(false);
  };
  return (
    <Sheet title="Options" onClose={onClose} className="gx-options">
      <p className={`gx-save is-${save.status}`} role="status">Slot {c.slot}. {save.label}.</p>
      <div className="gx-options-list">
        <button type="button" disabled={save.status === "saving"} onClick={act(save.save)}><Save size={20} aria-hidden="true" /><span><b>{save.status === "error" ? "Retry save" : `Save to slot ${c.slot}`}</b>Keeps this career on this device</span></button>
        <button type="button" onClick={act(save.exportFile)}><Download size={20} aria-hidden="true" /><span><b>Export file</b>A copy you can move or back up</span></button>
        <button type="button" onClick={act(save.slots)}><CalendarDays size={20} aria-hidden="true" /><span><b>Save slots</b>Open, start or delete a career</span></button>
        <button type="button" onClick={() => { onClose(); navigate("rules"); }}><Settings size={20} aria-hidden="true" /><span><b>Rules and options</b>Presets, game rules and season settings</span></button>
        <button type="button" onClick={() => { onClose(); navigate("auto"); }}><Users size={20} aria-hidden="true" /><span><b>Who does what</b>Give jobs to the computer or take them back</span></button>
        {c.god?.on
          ? <button type="button" onClick={() => setGodConfirm(true)}><Settings size={20} aria-hidden="true" /><span><b>Turn off God Mode</b>The save keeps its God Mode mark</span></button>
          : <button type="button" onClick={() => setGodConfirm(true)}><Settings size={20} aria-hidden="true" /><span><b>Turn on God Mode</b>Edit any player, team or result</span></button>}
        <button type="button" onClick={act(save.quit)}><LogOut size={20} aria-hidden="true" /><span><b>Quit to Zuno</b>Back to the game library</span></button>
      </div>
      {godConfirm && <Ask label="Confirm God Mode" bad={!c.god?.on} yes={c.god?.on ? "Turn off" : "Turn on"} onNo={() => setGodConfirm(false)} onYes={() => toggleGod(!c.god?.on)}>
        <p>{c.god?.on ? "The God tab goes away. Your edits stay, and so does the God Mode mark on this save." : "You can edit every player, team, contract and result in this career. The save is marked God Mode for good."}</p>
      </Ask>}
      {refused && <p role="alert">{refused}</p>}
      <div className="gx-field">Interface size<Choice label="Interface size" value={size} options={UI_SIZES} onChange={setUiSize} /></div>
      <MenuSong />
      <label className="gx-check"><input type="checkbox" role="switch" checked={still} onChange={(e) => setStill(e.target.checked)} /> Still backdrop</label>
      <p className="gx-dim">Off, the menus sit inside your 3D stadium. Phones and reduced motion always use the drawn one. Sound and motion follow your Zuno settings.</p>
      <details className="gx-dim">
        <summary>Credits</summary>
        <p>Music of the broadcast openings: Alex-Productions, Alexander Nakarada, FSCM Productions, FSM Team, JayJen &amp; Pratzapp, Hayden Folker, Punch Deck and Scott Buckley, promoted by <a href="https://www.free-stock-music.com" target="_blank" rel="noreferrer">free-stock-music.com</a>, CC BY 3.0 and 4.0. <a href={`${import.meta.env.BASE_URL}sounds/gridiron/hooks/CREDITS.md`} target="_blank" rel="noreferrer">Every piece by name</a>.</p>
        <p>Menu music: Kevin MacLeod (incompetech.com), CC BY 4.0. <a href={`${import.meta.env.BASE_URL}music/gridiron/CREDITS.md`} target="_blank" rel="noreferrer">The songs</a>.</p>
        <p>Map of the country: us-atlas by Michael Bostock, ISC license.</p>
        <p>Player model: <a href="https://polyfork.dev/asset/gridiron-player-9d4168" target="_blank" rel="noreferrer">Gridiron Player by Polyfork</a>, recoloured. Football model: <a href="https://vinish.dev/free-3d-models/" target="_blank" rel="noreferrer">American Football by vinish.dev</a>. Both are used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
        <p>Physics: Jolt Physics (MIT). 3D: three.js (MIT). Typeface: Saira (SIL Open Font License).</p>
      </details>
    </Sheet>
  );
}

const ACTIONS: Finding[] = [
  { id: "a-save", kind: "Action", label: "Save career", note: "Keeps it on this device", run: { action: "save" } },
  { id: "a-export", kind: "Action", label: "Export file", note: "Download a copy", run: { action: "export" } },
  { id: "a-slots", kind: "Action", label: "Save slots", note: "Open another career", run: { action: "slots" } },
  { id: "a-quit", kind: "Action", label: "Quit to Zuno", note: "Leave the game", run: { action: "quit" } },
];

/** Ctrl+K: finds any screen, player, club or action by name. */
export function Finder({ onClose, navigate, save }: { onClose: () => void; navigate: (to: string) => void; save: SaveView }) {
  const { c, openPlayer } = useGm();
  const { advance, jump, origin } = useShell();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const list = useMemo<Finding[]>(() => {
    const n = q.trim().toLowerCase();
    const screens: Finding[] = Object.entries(SCREENS).filter(([id]) => screenOffered(id, playoffsSet(c), c)).map(([id, d]) => ({ id: `s-${id}`, kind: "Screen", label: d.title, note: SECTIONS.find(([s]) => s === d.section)![1], run: { go: id } }));
    const adv: Finding = { id: "a-adv", kind: "Action", label: advanceLabel(c), note: "Plays what is left and moves on", run: { action: "advance" } };
    const leap: Finding = { id: "a-jump", kind: "Action", label: "Jump ahead", note: "To the trade deadline, the playoffs, the draft or any week", run: { action: "jump" } };
    const all = [...screens, adv, leap, ...ACTIONS];
    if (!n) return all.slice(0, 9);
    return [...all.filter((f) => `${f.label} ${f.note}`.toLowerCase().includes(n)), ...findTeams(c, q), ...findPeople(c, q)].slice(0, 30);
  }, [c, q]);
  const root = useRef<HTMLUListElement>(null);
  useEffect(() => { root.current?.querySelector(`[data-i="${at}"]`)?.scrollIntoView({ block: "nearest" }); }, [at]);
  const run = (f: Finding | undefined, close: () => void) => {
    if (!f) return;
    close();
    // After the dialog has handed focus back, so the new screen's title can take it.
    window.setTimeout(() => {
      if (f.run.go) navigate(f.run.go);
      else if (f.run.player !== undefined) { origin.current = null; openPlayer(f.run.player); }
      else ({ save: save.save, export: save.exportFile, slots: save.slots, quit: save.quit, advance, jump } as Record<string, () => void>)[f.run.action!]?.();
    }, 0);
  };
  return (
    <Sheet title="Find anything" onClose={onClose} className="gx-finder">
      <div role="combobox" aria-expanded="true" aria-haspopup="listbox" aria-controls="gx-found">
        <input data-autofocus type="text" value={q} aria-label="Search screens, players, teams and actions" aria-activedescendant={list[at] ? `f-${list[at].id}` : undefined} aria-autocomplete="list" placeholder="A player, a team, a screen" autoComplete="off" spellCheck={false}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); setAt(Math.min(list.length - 1, at + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); setAt(Math.max(0, at - 1)); }
            else if (e.key === "Enter") { e.preventDefault(); run(list[at], onClose); }
          }} />
      </div>
      <ul id="gx-found" ref={root} role="listbox" aria-label="Results">
        {list.map((f, i) => (
          <li key={f.id} id={`f-${f.id}`} data-i={i} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => run(f, onClose)}>
            <b>{f.label}</b><span>{f.note}</span><i>{f.kind}</i>
          </li>
        ))}
        {!list.length && <li className="gx-empty">Nothing is called that.</li>}
      </ul>
    </Sheet>
  );
}
