import { useRef, useState } from "react";
import { Plus, Sticker } from "lucide-react";
import type { RailItem } from "./railItems";

/** Cover for the Jeopardy engine: a small board with one clue picked. */
function BoardCover() {
  const cells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const lit = r === 1 && c === 1;
      cells.push(<rect key={`${r}${c}`} x={20 + c * 28} y={32 + r * 21} width="24" height="17" rx="4" className={lit ? "cover-lit" : "cover-cell"} />);
    }
  }
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      {[0, 1, 2].map((c) => (
        <rect key={c} x={20 + c * 28} y="20" width="24" height="8" rx="3" className="cover-head" />
      ))}
      {cells}
    </svg>
  );
}

/** Cover for the Headbands engine: three held-up cards, the middle one turned away. */
function CardsCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="14" y="40" width="30" height="42" rx="5" className="cover-cell" transform="rotate(-10 29 61)" />
      <rect x="76" y="40" width="30" height="42" rx="5" className="cover-cell" transform="rotate(10 91 61)" />
      <rect x="20" y="52" width="16" height="4" rx="2" className="cover-head" transform="rotate(-10 29 61)" />
      <rect x="84" y="52" width="16" height="4" rx="2" className="cover-head" transform="rotate(10 91 61)" />
      <rect x="43" y="32" width="34" height="48" rx="6" className="cover-lit" />
      <text x="60" y="65" textAnchor="middle" className="cover-mark">?</text>
    </svg>
  );
}

/** Cover for LIAR: a speech bubble of three statements, one struck out and stamped. */
function LiarCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <path d="M22 26h76a8 8 0 0 1 8 8v42a8 8 0 0 1-8 8H52l-16 13v-13H22a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8z" className="cover-cell" />
      <rect x="26" y="38" width="54" height="7" rx="3.5" className="cover-head" />
      <rect x="26" y="52" width="62" height="7" rx="3.5" className="cover-head" />
      <rect x="26" y="66" width="44" height="7" rx="3.5" className="cover-head" />
      <rect x="22" y="54.5" width="70" height="2.5" rx="1.25" className="cover-lit" />
      <g transform="rotate(-14 86 74)">
        <rect x="68" y="64" width="38" height="20" rx="4" className="cover-stamp" />
        <text x="87" y="79" textAnchor="middle" className="cover-stamp-text">LIE</text>
      </g>
    </svg>
  );
}

/** Cover for Rock Paper Gamble: a fist and an open hand facing off over a coin. */
function RpgCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="14" y="44" width="32" height="40" rx="9" className="cover-cell" transform="rotate(-8 30 64)" />
      <rect x="74" y="44" width="32" height="40" rx="9" className="cover-cell" transform="rotate(8 90 64)" />
      <rect x="20" y="54" width="20" height="4" rx="2" className="cover-head" transform="rotate(-8 30 64)" />
      <rect x="80" y="54" width="20" height="4" rx="2" className="cover-head" transform="rotate(8 90 64)" />
      <circle cx="60" cy="58" r="17" className="cover-lit" />
      <text x="60" y="65" textAnchor="middle" className="cover-mark">$</text>
    </svg>
  );
}

function DeckCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="26" y="34" width="36" height="50" rx="6" className="cover-cell" transform="rotate(-12 44 59)" />
      <rect x="56" y="32" width="36" height="50" rx="6" className="cover-lit" transform="rotate(10 74 57)" />
      <text x="75" y="64" textAnchor="middle" className="cover-mark" transform="rotate(10 74 57)">21</text>
    </svg>
  );
}

function SketchCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="22" y="28" width="76" height="58" rx="8" className="cover-cell" />
      <path d="M34 72 C 44 44, 58 44, 64 62 S 82 72, 88 46" fill="none" strokeWidth="5" strokeLinecap="round" className="cover-stroke" />
      <circle cx="40" cy="96" r="5" className="cover-lit" />
      <circle cx="56" cy="96" r="5" className="cover-head" />
      <circle cx="72" cy="96" r="5" className="cover-head" />
    </svg>
  );
}

function FieldCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="14" y="30" width="92" height="60" rx="6" className="cover-cell" />
      <path d="M37 30 V90 M60 30 V90 M83 30 V90" strokeWidth="1.5" className="cover-x-mark" opacity="0.5" />
      <path d="M50 30 V90" strokeWidth="3" stroke="#5096ff" />
      <path d="M71 30 V90" strokeWidth="3" stroke="#fad63c" />
      <ellipse cx="62" cy="60" rx="9" ry="5.5" className="cover-lit" />
    </svg>
  );
}

/**
 * Tidewater mark: one flat teal fish whose gill is a fishhook cut in negative space (the one lever),
 * hanging from a bobber line. Two flat colours plus the Flat Ink outline; survives 1-bit and 16 px.
 */
function FishCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <path d="M60 14 V40" stroke="#efe6d2" strokeWidth="2" />
      <path d="M28 76 L12 62 V90 Z" fill="#3cc3cf" stroke="#14202e" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 76 C34 56 56 50 76 54 C92 57 102 66 106 76 C102 86 92 95 76 98 C56 102 34 96 26 76 Z" fill="#3cc3cf" stroke="#14202e" strokeWidth="3" strokeLinejoin="round" />
      <path d="M72 62 V82 a8 8 0 0 1 -16 0 v-4" fill="none" stroke="#14202e" strokeWidth="5" strokeLinecap="round" />
      <circle cx="90" cy="70" r="3.5" fill="#14202e" />
      <circle cx="60" cy="40" r="7" fill="#efe6d2" stroke="#14202e" strokeWidth="3" />
      <path d="M53 40 a7 7 0 0 1 14 0 Z" fill="#e0533d" />
    </svg>
  );
}

/**
 * Kithward mark: a standing Waystone whose rune is a lamp flame (the one lever: the lit stone), with a kith's two fern
 * ears peeking from behind it. Lamplit Pixel palette, square-cornered like the game's pixel art; reads at 16 px.
 */
function WaystoneCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="120" height="120" className="cover-bg" />
      <path d="M76 52 L80 34 L86 52 Z M90 54 L98 38 L100 56 Z" fill="#5a9b3e" stroke="#1a1626" strokeWidth="3" strokeLinejoin="miter" />
      <path d="M40 100 L44 34 L60 22 L76 34 L80 100 Z" fill="#76788a" stroke="#1a1626" strokeWidth="4" strokeLinejoin="miter" />
      <path d="M48 96 L51 38 L60 31 L60 96 Z" fill="#a9aab8" />
      <path d="M60 46 C52 56 52 66 60 72 C68 66 68 56 60 46 Z" fill="#f2a23a" stroke="#1a1626" strokeWidth="3" strokeLinejoin="round" />
      <path d="M60 56 C57 60 57 64 60 67 C63 64 63 60 60 56 Z" fill="#ffd878" />
      <rect x="28" y="98" width="64" height="6" fill="#1a1626" />
    </svg>
  );
}

/**
 * UPCYCLE mark: the bent copper pipe U from the logo with the bent penny sitting in its gap.
 * Reads at 16 px: one warm metal shape and one coin.
 */
function PennyCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <path d="M34 26 V70 C34 90 48 98 60 98 C72 98 86 90 86 70 V26" fill="none" stroke="#0D111A" strokeWidth="22" strokeLinecap="round" />
      <path d="M34 26 V70 C34 90 48 98 60 98 C72 98 86 90 86 70 V26" fill="none" stroke="#C8955A" strokeWidth="15" strokeLinecap="round" />
      <path d="M30 30 V70" stroke="#E9B98A" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <ellipse cx="60" cy="66" rx="13" ry="13" fill="#B8733E" stroke="#0D111A" strokeWidth="3" transform="rotate(-14 60 66)" />
      <path d="M52 62 C56 58 64 58 68 63" fill="none" stroke="#E9B98A" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function SurveyCover() {
  return (
    <svg className="tile-img" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" className="cover-bg" />
      <rect x="18" y="30" width="40" height="16" rx="4" className="cover-lit" />
      <rect x="62" y="30" width="40" height="16" rx="4" className="cover-cell" />
      <rect x="18" y="52" width="40" height="16" rx="4" className="cover-cell" />
      <rect x="62" y="52" width="40" height="16" rx="4" className="cover-cell" />
      <rect x="44" y="76" width="32" height="28" rx="6" className="cover-x" />
      <path d="M52 82 L68 98 M68 82 L52 98" strokeWidth="5" strokeLinecap="round" className="cover-x-mark" />
    </svg>
  );
}

/** The drawn cover art for a game type. */
export function TileCover({ gameType }: { gameType: string }) {
  return gameType === "headbands" ? <CardsCover /> : gameType === "liar" ? <LiarCover /> : gameType === "rpg" ? <RpgCover /> : gameType === "blackjack" ? <DeckCover /> : gameType === "drawit" ? <SketchCover /> : gameType === "feud" ? <SurveyCover /> : gameType === "gridiron" ? <FieldCover /> : gameType === "tidewater" ? <FishCover /> : gameType === "kithward" ? <WaystoneCover /> : gameType === "upcycle" ? <PennyCover /> : <BoardCover />;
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
        {item.kind === "engine" && (item.gameType === "headbands" ? <CardsCover /> : item.gameType === "liar" ? <LiarCover /> : item.gameType === "rpg" ? <RpgCover /> : item.gameType === "blackjack" ? <DeckCover /> : item.gameType === "drawit" ? <SketchCover /> : item.gameType === "feud" ? <SurveyCover /> : item.gameType === "gridiron" ? <FieldCover /> : item.gameType === "tidewater" ? <FishCover /> : item.gameType === "kithward" ? <WaystoneCover /> : item.gameType === "upcycle" ? <PennyCover /> : <BoardCover />)}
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
