import { useRef, useState } from "react";
import { Plus, Sticker } from "lucide-react";
import type { RailItem } from "./railItems";

const COVERS = new Set(["jeopardy", "headbands", "liar", "rpg", "blackjack", "drawit", "feud", "gridiron", "tidewater", "kithward", "upcycle"]);

/** A game's logo: its initials standing in front of something from the game. One set, rendered in 3D with the same camera and light. */
export function TileCover({ gameType }: { gameType: string }) {
  const name = COVERS.has(gameType) ? gameType : "jeopardy";
  return <img className="tile-img tile-render" src={`${import.meta.env.BASE_URL}covers/${name}.webp?v=${__APP_VERSION__}`} width={900} height={1024} alt="" draggable={false} decoding="async" />;
}

function FileCover({ item }: { item: RailItem }) {
  const [failed, setFailed] = useState(false);
  const cover = item.backdrop.cover;
  if (cover && !failed) {
    return <img className="tile-img" src={cover} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
  }
  return (
    <span className="tile-img tile-generated">
      <span className="tile-generated-title">{item.title}</span>
    </span>
  );
}

interface Props {
  item: RailItem;
  active: boolean;
  onSelect: () => void;
  onActivate: () => void;
}

export function GameTile({ item, active, onSelect, onActivate }: Props) {
  const wasActive = useRef(false);
  const label =
    item.kind === "file"
      ? `${item.title}, recent game file`
      : item.kind === "build"
        ? "Build a game"
        : item.kind === "soon"
          ? `${item.title}, coming soon`
          : `${item.title}, game engine`;

  return (
    <button
      type="button"
      className={`tile tile-${item.kind}${active ? " is-active" : ""}`}
      style={{ "--game": item.backdrop.accent } as React.CSSProperties}
      aria-label={label}
      aria-current={active ? "true" : undefined}
      data-nav-default={active ? "" : undefined}
      data-tile-id={item.id}
      onFocus={onSelect}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        onSelect();
        // One cursor: when the pointer previews a tile, keyboard focus follows it.
        const focused = document.activeElement;
        if (!focused || focused === document.body || focused.classList.contains("tile")) {
          e.currentTarget.focus({ preventScroll: true });
        }
      }}
      onPointerDown={() => {
        wasActive.current = active;
      }}
      onClick={(e) => {
        // A first tap only selects. Enter, or a click on the selected tile, activates.
        if (e.detail > 0 && !wasActive.current) {
          wasActive.current = true;
          return;
        }
        onActivate();
      }}
    >
      <span className="tile-shadow" />
      <span className="tile-art">
        {item.kind === "engine" && <TileCover gameType={item.gameType} />}
        {item.kind === "file" && <FileCover item={item} />}
        {item.kind === "build" && (
          <span className="tile-img tile-create">
            <Plus size={28} strokeWidth={1.5} />
            <span>Build</span>
          </span>
        )}
        {item.kind === "soon" && (
          <span className="tile-img tile-soon-cover">
            <Sticker size={48} strokeWidth={1.5} />
          </span>
        )}
        <span className="tile-shade" />
        <span className="tile-gloss" />
        {item.kind === "soon" && <span className="tile-badge">COMING SOON</span>}
      </span>
      <span className="tile-ring" />
    </button>
  );
}
