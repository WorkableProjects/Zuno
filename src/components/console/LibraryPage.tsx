import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { PadSquare } from "../../games/gridiron/control/PadBadge";
import { gameFontStyle } from "../../games/gameFont";
import { getEngine, isSoloGame } from "../../games/registry";
import { matchesQuery } from "../../lib/gameSearch";
import { cachedRect, cancelWrite, forgetRect, writeNextFrame } from "../../lib/pointerFrame";
import { playSfx } from "../../lib/sfx";
import { TileCover } from "../dashboard/GameTile";
import type { RailItem } from "../dashboard/railItems";
import { GAME_INFO } from "../launcher/gameInfo";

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
function LibTile({ item, active, onSelect, onOpen, index }: { item: RailItem; active: boolean; onSelect: () => void; onOpen: () => void; index: number }) {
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

interface Props {
  items: RailItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpen: (item: RailItem) => void;
  onForget: (item: RailItem) => void;
  /** Changes when the search button asks for the search box. */
  search: number;
}

type Filter = "all" | "solo" | "online" | "local" | "files";

/** The library: every game as a big tile. Hover previews its music and its scene; a click opens it on the home screen. */
export function LibraryPage({ items, selectedId, onSelect, onOpen, onForget, search }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const searchRef = useRef<HTMLInputElement>(null);
  // "/" jumps to the search box, except while typing in another field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (search) searchRef.current?.focus();
    else grid.current?.querySelector<HTMLElement>(".lib-tile.is-active")?.focus({ preventScroll: true });
  }, [search]);

  const engines = items.filter((i) => i.kind === "engine");
  const files = items.filter((i) => i.kind === "file");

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

  const tiles = (list: RailItem[], row: number) => (
    <div className="lib-grid" data-nav-row={row} role="group" key={`${filter}:${query.trim() ? "q" : ""}`}>
      {list.map((item, i) => (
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
