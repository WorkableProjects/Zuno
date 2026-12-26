import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, Clock3, Gamepad2, LayoutGrid, LogIn, PencilRuler, Play, Plus, Trash2, Trophy } from "lucide-react";
import { PadCard } from "../../games/gridiron/control/PadBadge";
import { gameFontStyle } from "../../games/gameFont";
import { getEngine, isSoloGame } from "../../games/registry";
import { getProgress, subscribeProgress } from "../../lib/achievements";
import { holdMusic, isSoundTheme, releaseMusic } from "../../lib/audio";
import { lastPlayed, playedAgo, playedFor, usePlayStats, type PlayStats } from "../../lib/playStats";
import { useProfile } from "../../lib/profile";
import { playSfx } from "../../lib/sfx";
import { openSystemMenu } from "../../lib/systemMenu";
import { TIER_LABEL, TIERS, trophyCase, trophyList, type TrophyCase } from "../../lib/trophies";
import { Avatar } from "../avatar/AvatarView";
import { ZunoMark } from "../brand/Logo";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { TileCover } from "../dashboard/GameTile";
import type { RailItem } from "../dashboard/railItems";
import { GAME_INFO } from "../launcher/gameInfo";
import { useEscape } from "../navigation/spatialNav";
import { PlayButton } from "../ui/PlayButton";
import { CountUp, Letters, pulse, useGhost, usePointerDepth } from "./motion";
import { guestAvatar, localName } from "./people";
import { Bars, RadioKeys, useRadio } from "./RadioPlayer";
import { TrophyIcon } from "./TrophyIcon";
import { TrophyList } from "./TrophyList";
import "./homeMotion.css";

export const WELCOME_ID = "welcome";
export const LIBRARY_ID = "library";

export interface HomeActions {
  onPlay: (gameType: string) => void;
  onJoin?: (gameType: string | null) => void;
  onHost?: (gameType: string) => void;
  onBuild: (gameType?: string) => void;
  onFile: (item: RailItem) => void;
  onForget: (item: RailItem) => void;
  /** A game with a page of its own (UPCYCLE). */
  onPage: (gameType: string) => void;
  onLibrary: () => void;
  onStats: () => void;
}
interface Props extends HomeActions {
  items: RailItem[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export const useProgress = () => useSyncExternalStore(subscribeProgress, getProgress, getProgress);
/** How long the entrance takes, for everything that waits its turn in it (homeMotion.css). */
const ENTER_MS = 1900;
/** How long a game stays chosen before its music comes in. */
const MUSIC_AFTER_MS = 650;

/** "3–12 players", "1 player", and words as they are ("Teams"). */
const playersText = (n: string) => (/^\d/.test(n) ? `${n} ${n === "1" ? "player" : "players"}` : n);

/** Games in the order they were last played; the ones never played keep their own order after them. */
export function byRecent(engines: RailItem[], stats: PlayStats): RailItem[] {
  return [...engines].sort((a, b) => (stats[b.gameType]?.last ?? 0) - (stats[a.gameType]?.last ?? 0));
}

/** The home screen: one row of tiles, and underneath whatever the chosen one has to say. */
export function HomeScreen({ items, selectedId, onSelect, ...act }: Props) {
  const stats = usePlayStats();
  // The order is settled when the screen opens, so tiles never move under the pointer.
  const [firstStats] = useState(stats);
  const row = useMemo(() => [...byRecent(items.filter((i) => i.kind === "engine"), firstStats), ...items.filter((i) => i.kind === "file"), ...items.filter((i) => i.kind === "build")], [items, firstStats]);
  const ids = useMemo(() => [WELCOME_ID, ...row.map((i) => i.id), LIBRARY_ID], [row]);
  const at = Math.max(0, ids.indexOf(selectedId));
  const id = ids[at];
  const item = row.find((i) => i.id === id);
  const main = useRef<HTMLElement>(null);

  // Every arrival is an entrance: the bar drops, the row deals itself, the ring closes, and the page under it follows.
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    pulse(1);
    // Coming through the profile screen has its own sound.
    if (!document.querySelector(".gate")) playSfx("arrive");
    const t = window.setTimeout(() => setEntering(false), ENTER_MS);
    return () => window.clearTimeout(t);
  }, []);
  usePointerDepth(main);
  // Which way along the row the last step went: the new page and its picture come in from that side.
  const was = useRef(at), [dir, setDir] = useState(1);
  useLayoutEffect(() => {
    if (was.current === at) return;
    const d = at > was.current ? 1 : -1;
    was.current = at;
    setDir(d);
    document.documentElement.style.setProperty("--dir", String(d));
    pulse(0.45, d);
  }, [at]);

  const focusTile = useCallback(() => main.current?.querySelector<HTMLElement>(".cx-tile.is-on")?.focus({ preventScroll: true }), []);
  useEffect(() => {
    window.scrollTo(0, 0);
    focusTile();
  }, [focusTile]);

  // The chosen game's own music, for as long as it is chosen.
  const theme = item && item.kind !== "build" && isSoundTheme(item.gameType) ? item.gameType : null;
  useEffect(() => {
    if (!theme) return;
    const t = window.setTimeout(() => holdMusic(theme), MUSIC_AFTER_MS);
    return () => {
      window.clearTimeout(t);
      releaseMusic();
    };
  }, [theme]);

  // Scrolled down to what there is to read: the picture behind steps back.
  useEffect(() => {
    const d = document.documentElement;
    const on = () => d.toggleAttribute("data-deep", window.scrollY > window.innerHeight * 0.3);
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      d.removeAttribute("data-deep");
    };
  }, []);

  // Back: to the row first, then to Welcome.
  useEscape(() => {
    if (!document.activeElement?.closest(".cx-row") || window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      focusTile();
    } else if (at > 0) {
      main.current?.querySelector<HTMLElement>(".cx-tile")?.focus({ preventScroll: true });
    } else return;
    playSfx("back");
  });

  const open = () => {
    if (id === LIBRARY_ID) act.onLibrary();
    else if (id === WELCOME_ID) act.onStats();
    else if (item?.kind === "build") act.onBuild();
    // Through the button itself, so the game's own launch plays.
    else main.current?.querySelector<HTMLButtonElement>(".hub-play")?.click();
  };

  return (
    <main ref={main} className="cx-home" data-enter={entering ? "" : undefined} style={{ "--dir": dir } as React.CSSProperties}>
      <TileRow at={at} onOpen={open} tiles={ids.map((x) => {
        const it = row.find((i) => i.id === x);
        return {
          id: x,
          name: x === WELCOME_ID ? "Welcome" : x === LIBRARY_ID ? "Library" : it!.title,
          accent: it?.backdrop.accent,
          face: x === WELCOME_ID ? <span className="cx-glyph"><ZunoMark size={48} /></span> : x === LIBRARY_ID ? <span className="cx-glyph"><LayoutGrid strokeWidth={1.75} aria-hidden="true" /></span> : it!.kind === "build" ? <span className="cx-glyph"><Plus strokeWidth={1.75} aria-hidden="true" /></span> : it!.backdrop.cover ? <img src={it!.backdrop.cover} alt="" decoding="async" /> : <TileCover gameType={it!.gameType} />,
        };
      })} onSelect={onSelect} />
      {id === WELCOME_ID ? <Welcome items={row} onSelect={onSelect} stats={stats} act={act} />
        : id === LIBRARY_ID ? <PlainHub key={id} title="Library" text={`Every game in one place: search it, filter it, or open a file somebody sent you.`}><button type="button" className="hub-btn is-main" onClick={act.onLibrary}><LayoutGrid size={20} aria-hidden="true" /> Open the library</button></PlainHub>
        : item!.kind === "build" ? <PlainHub key={id} title="Build a game" text={item!.description}><button type="button" className="hub-btn is-main" onClick={() => act.onBuild()}><PencilRuler size={20} aria-hidden="true" /> Open the builder</button></PlainHub>
        : item!.kind === "file" ? <FileHub key={id} item={item!} act={act} />
        : <GameHub key={id} gameType={item!.gameType} stats={stats} act={act} />}
    </main>
  );
}

interface Tile { id: string; name: string; accent?: string; face: ReactNode }

/**
 * The row. The chosen tile grows and its name stands beside it. With keys or a controller the row slides so that the chosen tile
 * keeps one place; with the mouse it holds still, because a row that moved would slide the next tile under the pointer.
 */
function TileRow({ tiles, at, onSelect, onOpen }: { tiles: Tile[]; at: number; onSelect: (id: string) => void; onOpen: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const byMouse = useRef(false);
  useEffect(() => {
    const keys = () => void (byMouse.current = false);
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  }, []);
  /** The tile that was already chosen when a finger went down: only a second tap opens it. */
  const pressed = useRef<{ id: string; touch: boolean } | null>(null);
  const [keyed, setKeyed] = useState(false);
  const [flip, setFlip] = useState(false);

  useLayoutEffect(() => {
    const el = row.current, tile = el?.querySelector<HTMLElement>(".cx-tile.is-on");
    if (!el || !tile) return;
    const cs = getComputedStyle(el), small = parseFloat(cs.getPropertyValue("--w")) || tile.offsetHeight, gap = parseFloat(cs.columnGap) || 0;
    const left = at * (small + gap), pad = parseFloat(cs.paddingLeft), big = small * 1.6, room = el.clientWidth;
    let to = el.scrollLeft;
    if (!byMouse.current) to = left;
    else if (pad + left + big > to + room - 16) to = pad + left + big - room + 16;
    else if (pad + left < to) to = left;
    if (Math.abs(to - el.scrollLeft) > 1) el.scrollTo({ left: to, behavior: "smooth" });
    // The name goes on the other side when there is no room for it.
    const name = tile.querySelector<HTMLElement>(".cx-tile-name");
    setFlip(!!name && pad + left - to + big + name.offsetWidth + 24 > room);
  }, [at, keyed, tiles.length]);

  return (
    <div ref={row} className={`cx-row${keyed ? " is-keyed" : ""}`} role="group" aria-label="Games" data-nav-row="1">
      {tiles.map((t, i) => (
        <button
          key={t.id}
          type="button"
          className={`cx-tile${i === at ? " is-on" : ""}`}
          style={{ "--game": t.accent, "--i": i } as React.CSSProperties}
          aria-label={t.name}
          aria-current={i === at || undefined}
          data-nav-default={i === at ? "" : undefined}
          data-note={i}
          data-sfx={i === at ? undefined : "select"}
          onPointerDown={(e) => { pressed.current = { id: tiles[at].id, touch: e.pointerType !== "mouse" }; byMouse.current = true; }}
          // Moving, not entering: a tile that slides under a mouse at rest has not been pointed at.
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse" || i === at || !(e.movementX || e.movementY)) return;
            byMouse.current = true;
            onSelect(t.id);
            // One cursor: the keys carry on from where the mouse was.
            if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest(".cx-home")) e.currentTarget.focus({ preventScroll: true });
          }}
          onKeyDown={() => { pressed.current = null; }}
          onFocus={() => {
            // A controller moves the focus without any key press.
            if ("pad" in document.documentElement.dataset) byMouse.current = false;
            if (i === at) return;
            if (!byMouse.current) setKeyed(true);
            onSelect(t.id);
          }}
          onClick={() => {
            const p = pressed.current;
            pressed.current = null;
            if (p?.touch && p.id !== t.id) return onSelect(t.id);
            onOpen();
          }}
        >
          <span className="cx-tile-art" data-morph={t.id.startsWith("engine:") ? `game:${t.id.slice(7)}` : undefined}>{t.face}</span>
          {i === at && <span className={`cx-tile-name${flip ? " is-left" : ""}`}>{t.name}</span>}
        </button>
      ))}
    </div>
  );
}

/** How many of each metal, in one line. */
export function TrophyCounts({ own, size = 56 }: { own: TrophyCase; size?: number }) {
  return (
    <ul className="cx-trophies">
      {TIERS.map((t) => (
        <li key={t} data-none={own.counts[t] ? undefined : ""}><TrophyIcon tier={t} size={size} /><strong><CountUp to={own.counts[t]} /></strong><span className="sr-only">{TIER_LABEL[t]}</span></li>
      ))}
    </ul>
  );
}
export function Meter({ value, label }: { value: number; label: string }) {
  const v = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return <span className="cx-meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}><i style={{ transform: `scaleX(${v / 100})` }} /></span>;
}
function Ring({ value, children }: { value: number; children: ReactNode }) {
  return (
    <span className="cx-ring">
      <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36" /><circle cx="40" cy="40" r="36" pathLength={100} strokeDasharray={`${Math.round(value * 100)} 100`} /></svg>
      {children}
    </span>
  );
}

/** Nothing chosen: you, what you played last, the radio, and a way into a friend's game. */
function Welcome({ items, stats, onSelect, act }: { items: RailItem[]; stats: PlayStats; onSelect: (id: string) => void; act: HomeActions }) {
  const profile = useProfile();
  const progress = useProgress();
  const all = useMemo(() => trophyCase(progress), [progress]);
  const name = profile?.username || localName() || "Guest";
  const last = lastPlayed(stats), played = last ? getEngine(last) : undefined;
  const first = items.find((i) => i.kind === "engine");
  const show = played?.gameType ?? first?.gameType;
  const own = useMemo(() => (show ? trophyCase(progress, show) : null), [progress, show]);
  const { song, playing } = useRadio();
  const page = useRef<HTMLDivElement>(null);
  useGhost(page);
  return (
    <div ref={page} className="cx-welcome">
      {act.onJoin && (
        <div className="cx-pills" data-nav-row="2">
          <button type="button" className="cx-pill" onClick={() => act.onJoin!(null)}><LogIn size={18} aria-hidden="true" /> Join with a code</button>
        </div>
      )}
      <div className="cx-cards" data-nav-row="3">
        <button type="button" className="cx-card cx-stats" data-note="0" onClick={act.onStats} aria-label={`Your stats. ${name}, level ${all.level}, ${all.earned.length} trophies`}>
          <span className="cx-who">
            <Avatar name={name} avatar={profile?.avatar ?? guestAvatar()} size={56} />
            <span className="cx-who-name"><strong><StyledUsername name={name} styleId={profile?.nameStyle} /></strong><small>{all.earned.length} of {all.total} trophies</small></span>
          </span>
          <TrophyCounts own={all} />
          <span className="cx-level"><span>Level <CountUp to={all.level} /></span><span><CountUp to={Math.round(all.toNext * 100)} suffix="%" /></span><Meter value={all.toNext} label="Progress to the next level" /></span>
        </button>
        {show && (
          <button type="button" className="cx-card cx-last" data-note="2" style={{ "--game": getEngine(show)!.appearance.accentColor } as React.CSSProperties} onClick={() => onSelect(`engine:${show}`)}>
            <span className="cx-last-art" aria-hidden="true"><TileCover gameType={show} /></span>
            <span className="cx-card-head"><Gamepad2 size={20} aria-hidden="true" /> {played ? "Recently played" : "Play first"}{played && <small>{playedAgo(stats[show].last)}</small>}</span>
            <span className="cx-last-foot">
              <span className="cx-last-text"><strong>{getEngine(show)!.title}</strong>{played ? <small>{playedFor(stats[show].secs)} played<br />{stats[show].sessions} {stats[show].sessions === 1 ? "session" : "sessions"}</small> : <small>{playersText(GAME_INFO[show]?.players ?? "")}<br />{GAME_INFO[show]?.length}</small>}</span>
              {own && own.total > 0 && <Ring value={own.earned.length / own.total}><Trophy size={20} aria-hidden="true" /><small>{own.earned.length}/{own.total}</small></Ring>}
            </span>
          </button>
        )}
        <div className="cx-card cx-radio">
          <button type="button" className="cx-radio-open" data-note="4" aria-haspopup="dialog" aria-label={song ? `Zuno Radio. ${playing ? "Now playing" : "Paused"}: ${song.title} by ${song.artist}` : "Zuno Radio"} onClick={() => openSystemMenu("radio")}>
          <span className="cx-card-head">Zuno Radio</span>
          <span className="cx-disc" data-live={playing || undefined} aria-hidden="true"><i /><Bars live={playing} /></span>
          <span className="cx-last-text is-song" key={song?.file}><strong>{song?.title ?? "Pick a song"}</strong><small>{song?.artist ?? "Music for the menus and your games"}</small></span>
          </button>
          <RadioKeys />
        </div>
        <button type="button" className="cx-card cx-lib" data-note="6" onClick={act.onLibrary}>
          <span className="cx-card-head"><LayoutGrid size={20} aria-hidden="true" /> Library</span>
          <span className="cx-lib-art" aria-hidden="true">{items.filter((i) => i.kind === "engine").slice(-6).map((i) => <TileCover key={i.id} gameType={i.gameType} />)}</span>
          <span className="cx-last-text"><strong>{items.filter((i) => i.kind === "engine").length} games</strong><small>{((n) => (n ? `and ${n} of your own ${n === 1 ? "file" : "files"}` : "Solo, one screen and online"))(items.filter((i) => i.kind === "file").length)}</small></span>
        </button>
      </div>
    </div>
  );
}

function PlainHub({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  const page = useRef<HTMLElement>(null);
  useGhost(page);
  return (
    <section ref={page} className="hub hub-plain">
      <div className="hub-hero">
        <h1 className="hub-title" aria-label={title}><Letters text={title} /></h1>
        <p className="hub-text">{text}</p>
        <div className="hub-actions" data-nav-row="2">{children}</div>
      </div>
    </section>
  );
}

/** Dark or white text, whichever contrasts more with the game's accent. */
function inkFor(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? "#0b1018" : "#fff";
}

function FileHub({ item, act }: { item: RailItem; act: HomeActions }) {
  const [what, about] = item.description.split("\n").length > 1 ? item.description.split("\n") : ["", item.description];
  const page = useRef<HTMLElement>(null);
  useGhost(page);
  return (
    <section ref={page} className="hub" aria-label={item.title}>
      <div className="hub-hero">
        <p className="hub-chips"><span>{getEngine(item.gameType)?.title}</span><span>Your file</span></p>
        <h1 className="hub-title" aria-label={item.title}><Letters text={item.title} /></h1>
        <p className="hub-text">{what || about}</p>
        {what && <p className="hub-sub">{about}</p>}
        <div className="hub-actions" data-nav-row="2">
          <PlayButton gameType={item.gameType} className="hub-btn is-main hub-play" aria-label={`Play ${item.title}`} data-nav-default="" onOpen={() => act.onFile(item)}><Play size={20} fill="currentColor" aria-hidden="true" /> Play</PlayButton>
          <button type="button" className="hub-btn" data-sfx="dismiss" onClick={() => act.onForget(item)}><Trash2 size={18} aria-hidden="true" /> Remove</button>
        </div>
      </div>
    </section>
  );
}

/** One game: its name over its own moving scene, the way in, and, further down, everything about it. */
function GameHub({ gameType, stats, act }: { gameType: string; stats: PlayStats; act: HomeActions }) {
  const page = useRef<HTMLElement>(null);
  useGhost(page);
  const engine = getEngine(gameType)!, info = GAME_INFO[gameType], mine = stats[gameType];
  const progress = useProgress();
  const own = useMemo(() => trophyCase(progress, gameType), [progress, gameType]);
  const online = !!engine.onlineOnly, canJoin = act.onJoin && info?.mode !== "One screen";
  const play = () => (online ? act.onHost?.(gameType) : act.onPlay(gameType));
  const blocked = online && !act.onHost;
  const more = () => document.getElementById("about-game")?.scrollIntoView({ behavior: "smooth" });
  const saves = isSoloGame(gameType) ? "Your saves stay in this browser. Export one to a file any time." : online ? "Play hosts a room. Everyone joins on their own phone." : null;
  const shot = (file: string) => `${import.meta.env.BASE_URL}screens/${file}`;
  // UPCYCLE has no pictures yet; its own page shows it instead.
  const shots = info && gameType !== "upcycle" ? (info.gallery ?? [{ file: `${gameType}.webp`, caption: info.shot }]) : [];
  return (
    <section ref={page} className="hub" data-game={gameType} aria-label={engine.title} style={{ ...gameFontStyle(gameType, "title"), "--game": engine.appearance.accentColor, "--game-ink": inkFor(engine.appearance.accentColor) } as React.CSSProperties}>
      <div className="hub-hero">
        <div className="hub-words">
        {info && <p className="hub-chips"><span>{isSoloGame(gameType) ? "Single player" : "Party"}</span>{!isSoloGame(gameType) && <><span>{playersText(info.players)}</span><span>{info.mode}</span></>}<span>{info.length}</span></p>}
        <h1 className="hub-title is-game" aria-label={engine.title}><Letters text={engine.title} /></h1>
        <p className="hub-text">{mine?.last ? "Continue where you left off" : engine.description}</p>
        {mine?.last ? <p className="hub-sub">Last played {playedAgo(mine.last).toLowerCase()}</p> : null}
        </div>
        <div className="hub-actions" data-nav-row="2">
          <PlayButton gameType={gameType} className="hub-btn is-main hub-play" aria-label={`Play ${engine.title}`} data-nav-default="" disabled={blocked} onOpen={play}><Play size={20} fill="currentColor" aria-hidden="true" /> Play</PlayButton>
          {canJoin && <button type="button" className="hub-btn" onClick={() => act.onJoin!(gameType)}><LogIn size={18} aria-hidden="true" /> Join a game</button>}
          {engine.hasBuilder && <button type="button" className="hub-btn" onClick={() => act.onBuild(gameType)}><PencilRuler size={18} aria-hidden="true" /> Build one</button>}
          {gameType === "upcycle" && <button type="button" className="hub-btn" onClick={() => act.onPage(gameType)}>Acts and roadmap</button>}
        </div>
        {blocked && <p className="hub-sub">Online rooms are not set up for this site.</p>}
        {!!mine?.secs && <span className="hub-time" title="Time played on this device"><Clock3 size={18} aria-hidden="true" /> {playedFor(mine.secs)}</span>}
      </div>
      <div className="cx-cards hub-cards" data-nav-row="3">
        {own.total > 0 && (
          <button type="button" className="cx-card" data-note="1" onClick={() => document.getElementById("game-trophies")?.scrollIntoView({ behavior: "smooth" })}>
            <span className="cx-card-head"><Trophy size={20} aria-hidden="true" /> Trophies<small>{own.earned.length} of {own.total}</small></span>
            <TrophyCounts own={own} size={44} />
          </button>
        )}
        {info && (
          <button type="button" className="cx-card hub-how" data-note="3" onClick={more}>
            <span className="cx-card-head">How to play<ChevronDown size={20} aria-hidden="true" /></span>
            <span className="hub-peek">{info.rules.map((r) => r.heading).slice(0, 4).join(", ")}</span>
          </button>
        )}
        {shots[0] && (
          <button type="button" className="cx-card hub-shot" data-note="5" onClick={() => document.getElementById("game-shots")?.scrollIntoView({ behavior: "smooth", block: "center" })} aria-label={`Screenshots of ${engine.title}`}>
            <img src={shot(shots[0].file)} alt="" loading="lazy" decoding="async" />
            <span className="cx-card-head">Screenshots{shots.length > 1 && <small>{shots.length}</small>}</span>
          </button>
        )}
      </div>
      {own.total > 0 && (
        <div className="hub-about hub-trophies" id="game-trophies">
          <h2>Trophies <small>{own.earned.length} of {own.total}</small></h2>
          <TrophyList defs={trophyList(gameType)} progress={progress} />
        </div>
      )}
      {info && (
        <div className="hub-about" id="about-game">
          <h2>How {engine.title} works</h2>
          {saves && <p className="hub-sub">{saves}</p>}
          {gameType === "gridiron" && <PadCard />}
          <dl className="hub-rules">
            {info.rules.map((r) => <div key={r.heading}><dt>{r.heading}</dt>{r.points.map((p) => <dd key={p}>{p}</dd>)}</div>)}
          </dl>
          {shots.length > 0 && <ul className="hub-shots" id="game-shots" data-many={shots.length > 1 || undefined} aria-label={`${engine.title} screenshots`}>
            {shots.map((g) => <li key={g.file}><figure><img src={shot(g.file)} width={1440} height={900} loading="lazy" decoding="async" alt={g.caption} /><figcaption>{g.caption}</figcaption></figure></li>)}
          </ul>}
        </div>
      )}
    </section>
  );
}
