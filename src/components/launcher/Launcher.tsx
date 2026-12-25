import { PadSquare } from "../../games/gridiron/control/PadBadge";
import { ZunoMark } from "../brand/Logo";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, House, LayoutGrid, Plus, Search, Settings, ShieldCheck, X } from "lucide-react";
import { loadSidebarCollapsed, saveSidebarCollapsed, type RailPosition } from "../../app/storage";
import { Avatar } from "../avatar/AvatarView";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { useProfile } from "../../lib/profile";
import { playSfx } from "../../lib/sfx";
import { cachedRect, cancelWrite, forgetRect, writeNextFrame } from "../../lib/pointerFrame";
import { gameFontStyle } from "../../games/gameFont";
import { getEngine, isSoloGame } from "../../games/registry";
import { matchesQuery } from "../../lib/gameSearch";
import { TileCover } from "../dashboard/GameTile";
import type { RailItem } from "../dashboard/railItems";
import { GAME_INFO } from "./gameInfo";
import { HomeView } from "./HomeView";
import { NowPlaying, RadioButton } from "./Radio";
import "../dashboard/dashboard.css";
import "./launcher.css";
import "./library.css";
import "./rail.css";

export type Section = "home" | "library" | "settings" | "profile" | "admin";

/** Hover/focus tooltip that sits to the right of a rail control. */
function Tip({ children, keys }: { children: ReactNode; keys?: string }) {
  return (
    <span className="lx-tip" aria-hidden="true">
      {children}
      {keys ? <kbd>{keys}</kbd> : null}
    </span>
  );
}

/** The name a signed-out player last typed on a join screen, if any. */
function localName(): string {
  try {
    return localStorage.getItem("zuno.hb.name")?.trim() ?? "";
  } catch {
    return "";
  }
}

/** The command rail shared by the home, library and game pages. It sits on any edge (see rail.css, html[data-rail]). */
export function LauncherShell({ section, onSection, children, accent, rail }: { section: Section | null; onSection: (s: Section) => void; children: ReactNode; accent: string; rail: RailPosition }) {
  const profile = useProfile();
  const nav: Array<{ id: Section; label: string; Icon: typeof House }> = [
    { id: "home", label: "Home", Icon: House },
    { id: "library", label: "Library", Icon: LayoutGrid },
    { id: "settings", label: "Settings", Icon: Settings },
    // Shortcut only. The admin page and every admin write are guarded by the database rules.
    ...(profile?.admin ? [{ id: "admin" as Section, label: "Admin", Icon: ShieldCheck }] : []),
  ];
  const [collapsedPref, setCollapsed] = useState(loadSidebarCollapsed);
  const displayName = profile?.username || localName() || "Guest";

  // Phones keep a bar, where collapsing does not apply.
  const [desktop, setDesktop] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const on = () => setDesktop(!mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const vertical = rail === "left" || rail === "right";
  // Collapsing folds a vertical rail; a horizontal bar is already compact.
  const collapsed = collapsedPref && vertical && desktop;

  const toggle = useCallback((sound = false) => {
    setCollapsed((c) => {
      saveSidebarCollapsed(!c);
      if (sound) playSfx(c ? "toggleOn" : "toggleOff");
      return !c;
    });
  }, []);
  // '[' toggles the rail, except while typing.
  useEffect(() => {
    if (!vertical) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      toggle(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, vertical]);

  const Chevron = rail === "right" ? (collapsed ? ChevronLeft : ChevronRight) : collapsed ? ChevronRight : ChevronLeft;
  const idx = nav.findIndex((n) => n.id === section);
  return (
    <div className={`launcher game-scope rail-${rail}${section !== null ? " has-np" : ""}${collapsed ? " is-collapsed" : ""}`} style={{ "--game": accent } as React.CSSProperties}>
      <aside className="lx-side" aria-label="Zuno">
        <span className="lx-shadow lx-shadow-full" aria-hidden="true" />
        <span className="lx-shadow lx-shadow-mini" aria-hidden="true" />
        <span className="lx-plate" aria-hidden="true" />
        <button type="button" className="lx-mark" aria-label="Zuno home" onClick={() => onSection("home")}>
          <ZunoMark size={40} />
          <Tip>Home</Tip>
        </button>
        {vertical && (
          <button type="button" className="lx-collapse" aria-expanded={!collapsed} aria-controls="lx-nav" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => toggle()}>
            <Chevron size={16} strokeWidth={2} />
            <Tip keys="[">{collapsed ? "Expand" : "Collapse"}</Tip>
          </button>
        )}
        <div className="lx-body" inert={collapsed}>
          <nav id="lx-nav" className="lx-nav" data-pad-tabs="" data-nav-row="0" aria-label="Sections" style={{ "--idx": Math.max(0, idx), "--count": nav.length + 1 } as React.CSSProperties}>
            <span className={`lx-nav-pill${idx >= 0 ? "" : " is-hidden"}`} aria-hidden="true" />
            {nav.map(({ id, label, Icon }) => (
              <button key={id} type="button" className={`lx-nav-btn${section === id ? " is-on" : ""}`} aria-current={section === id ? "page" : undefined} aria-label={label} onClick={() => onSection(id)}>
                <Icon size={20} strokeWidth={1.75} />
                <Tip>{label}</Tip>
              </button>
            ))}
            <RadioButton rail><Tip>Zuno Radio</Tip></RadioButton>
          </nav>
          {/* The multi-action button (soundboard, chat, volume) docks here. */}
          <span className="lx-dock" aria-hidden="true" />
        </div>
        {/* The one account entry: picture and styled name, opens the Profile page. */}
        <button type="button" className={`lx-profile${section === "profile" ? " is-on" : ""}`} aria-current={section === "profile" ? "page" : undefined} aria-label={`${displayName}, open profile`} onClick={() => onSection("profile")}>
          <Avatar name={displayName} avatar={profile?.avatar ?? null} size={40} className="lx-profile-av" />
          <StyledUsername name={displayName} styleId={profile?.nameStyle} className="lx-profile-name" />
          <Tip>Profile</Tip>
        </button>
      </aside>
      <div className="lx-main">{children}</div>
      {/* The main menu only: a game page has music of its own. */}
      {section !== null && <NowPlaying />}
    </div>
  );
}

/** Pointer-tracked tilt and sheen: writes CSS vars straight to the tile, once per frame, no re-render, no layout reads. */
function tilt(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const r = cachedRect(el);
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  writeNextFrame(el, () => {
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    el.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
    el.style.setProperty("--py-x", ((0.5 - x) * 2).toFixed(3));
    el.style.setProperty("--py-y", ((0.5 - y) * 2).toFixed(3));
  });
}
function untilt(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  cancelWrite(el);
  forgetRect(el);
  el.style.removeProperty("--rx");
  el.style.removeProperty("--ry");
  el.style.removeProperty("--py-x");
  el.style.removeProperty("--py-y");
}

/** A large library tile: the game's art and its name, nothing else. */
export function LibTile({ item, active, onSelect, onOpen, index }: { item: RailItem; active: boolean; onSelect: () => void; onOpen: () => void; index: number }) {
  return (
    <button
      type="button"
      className={`lib-tile${active ? " is-active" : ""}${item.kind === "build" ? " is-build" : ""}`}
      style={{ "--game": item.backdrop.accent, "--i": index } as React.CSSProperties}
      data-tile-id={item.id}
      data-nav-default={active ? "" : undefined}
      onFocus={onSelect}
      onPointerEnter={(e) => e.pointerType === "mouse" && onSelect()}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      onClick={onOpen}
    >
      <span className="lib-art" data-morph={item.kind === "engine" ? `game:${item.gameType}` : undefined}>
        {item.kind === "build" ? (
          <span className="lib-build">
            <Plus size={40} strokeWidth={1.5} />
          </span>
        ) : item.kind === "file" && item.backdrop.cover ? (
          <img className="lib-img" src={item.backdrop.cover} alt="" loading="lazy" decoding="async" />
        ) : (
          <TileCover gameType={item.gameType} />
        )}
        {item.kind === "engine" && item.gameType === "gridiron" && <PadSquare />}
      </span>
      <span className="lib-name" data-game={item.gameType} style={item.kind === "build" ? undefined : gameFontStyle(item.gameType, "title")}>{item.kind === "build" ? "Build a game" : item.title}</span>
    </button>
  );
}

interface HomeProps {
  section: Section;
  items: RailItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpen: (item: RailItem) => void;
  onJoin?: () => void;
  onForget: (item: RailItem) => void;
  onSection: (s: Section) => void;
}

type Filter = "all" | "solo" | "online" | "local" | "files";

/** Home and Library: a grid of big tiles. Hover previews the game's music and backdrop; a click opens its page. */
export function LauncherHome({ section, items, selectedId, onSelect, onOpen, onJoin, onForget, onSection }: HomeProps) {
  const grid = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const searchRef = useRef<HTMLInputElement>(null);
  // "/" jumps to the search box, except while typing in another field.
  useEffect(() => {
    if (section !== "library") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [section]);

  useEffect(() => {
    window.scrollTo(0, 0);
    grid.current?.querySelector<HTMLElement>(".lib-tile.is-active")?.focus({ preventScroll: true });
  }, [section]);

  const engines = items.filter((i) => i.kind === "engine");
  const files = items.filter((i) => i.kind === "file");
  const build = items.find((i) => i.kind === "build");

  const shown = useMemo(() => {
    const q = query.trim();
    let list: RailItem[] = filter === "files" ? files : engines;
    if (filter === "online") list = engines.filter((e) => GAME_INFO[e.gameType]?.mode !== "One screen");
    if (filter === "solo") list = engines.filter((e) => isSoloGame(e.gameType));
    if (filter === "local") list = engines.filter((e) => GAME_INFO[e.gameType]?.mode !== "Online");
    return q ? list.filter((i) => matchesQuery(q, i.title, getEngine(i.gameType)?.title ?? "", i.kind === "engine" ? (getEngine(i.gameType)?.description ?? "") : "")) : list;
  }, [filter, query, engines, files]);

  // Search feedback: a quiet chime once typing settles on a query that finds games.
  const foundCount = query.trim() ? shown.length : 0;
  useEffect(() => {
    if (!foundCount) return;
    const t = window.setTimeout(() => playSfx("found"), 380);
    return () => window.clearTimeout(t);
  }, [query, foundCount]);

  const tiles = (list: RailItem[], row: number, extra?: RailItem) => (
    <div className="lib-grid" data-nav-row={row} role="group" key={`${filter}:${query.trim() ? "q" : ""}`}>
      {[...list, ...(extra ? [extra] : [])].map((item, i) => (
        <span key={item.id} className="lib-slot">
          <LibTile item={item} index={i} active={item.id === selectedId} onSelect={() => onSelect(item.id)} onOpen={() => onOpen(item)} />
          {item.kind === "file" && (
            <button type="button" className="lib-forget" aria-label={`Remove ${item.title} from your files`} title="Remove" onClick={() => onForget(item)}>
              <X size={14} strokeWidth={2.5} />
            </button>
          )}
        </span>
      ))}
    </div>
  );

  if (section === "library") {
    return (
      <main className="lx-page" ref={grid}>
        <header className="lx-head">
          <h1 className="lx-title">Library</h1>
          <label className="lx-search">
            <Search size={18} strokeWidth={1.75} />
            <input ref={searchRef} type="search" value={query} placeholder="Search" aria-label="Search games" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); setQuery(""); } }} />
          </label>
        </header>
        <div className="lx-tabs" role="tablist" aria-label="Filter" data-nav-row="1">
          {(
            [
              ["all", "All games"],
              ["solo", "Solo"],
              ["online", "Online"],
              ["local", "One screen"],
              ["files", "Your files"],
            ] as Array<[Filter, string]>
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} className={`lx-tab${filter === id ? " is-on" : ""}`} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="meta lx-empty">{filter === "files" ? "Games you load or build show up here." : filter === "solo" ? "No solo games yet." : query.trim() ? `No games match “${query.trim()}”.` : "No games match."}</p>
        ) : filter === "files" ? (
          tiles(shown, 2)
        ) : (
          ([
            ["solo", "Solo", shown.filter((e) => isSoloGame(e.gameType))],
            ["party", "Party", shown.filter((e) => !isSoloGame(e.gameType))],
          ] as Array<[string, string, RailItem[]]>)
            .filter(([, , list]) => list.length > 0)
            .map(([id, label, list], i) => (
              <section key={id} className="lib-section" aria-labelledby={`lib-sec-${id}`}>
                <h2 className="lib-section-head" id={`lib-sec-${id}`}>
                  <span>{label}</span>
                  <small>{list.length}</small>
                </h2>
                {tiles(list, 2 + i)}
              </section>
            ))
        )}
      </main>
    );
  }

  return <HomeView items={items} engines={engines} files={files} build={build} selectedId={selectedId} onSelect={onSelect} onOpen={onOpen} onJoin={onJoin} onForget={onForget} onSection={onSection} gridRef={grid} />;
}
