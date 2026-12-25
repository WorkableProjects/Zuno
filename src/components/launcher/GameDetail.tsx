import { useEffect, useMemo } from "react";
import { ArrowLeft, ChevronDown, Clock, FolderOpen, LogIn, Monitor, PencilRuler, Play, Radio, Users } from "lucide-react";
import { GameScene } from "../../games/scenes/GameScene";
import { Parts3D } from "../backdrop/Parts3D";
import { scenePalette } from "../backdrop/GradientField";
import { gameFontStyle } from "../../games/gameFont";
import { getEngine } from "../../games/registry";
import { holdMusic, isSoundTheme, releaseMusic } from "../../lib/audio";
import { useEscape } from "../navigation/spatialNav";
import { GAME_INFO } from "./gameInfo";
import { PlayButton } from "../ui/PlayButton";
import "./gridironDetail.css";
import { PadCard } from "../../games/gridiron/control/PadBadge";
import { UpcycleDetail } from "../../games/upcycle/landing/UpcycleDetail";

interface Props {
  gameType: string;
  onBack: () => void;
  onLoad: (gameType: string) => void;
  onBuild: (gameType: string) => void;
  onHostOnline?: (gameType: string) => void;
  onJoinOnline?: (gameType: string) => void;
  /** Join a Headbands or LIAR room. */
  onJoin?: () => void;
}

/** Gridiron numbers its rules by down. */
const DOWNS = ["1st", "2nd", "3rd", "4th"];

/** Dark or white text, whichever contrasts more with the game's accent fill. */
function inkFor(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? "#0b1018" : "#fff";
}

/** One game's page. UPCYCLE has its own bespoke page (the Shaft, docs/upcycle/PLAN.md §9.2); every other game uses the shared layout. */
export function GameDetail(props: Props) {
  if (props.gameType === "upcycle") return <UpcycleDetail onBack={props.onBack} onPlay={() => props.onLoad("upcycle")} />;
  return <SharedGameDetail {...props} />;
}

/** One game's page: big title over its full-bleed scene, soft music, play buttons, and how to play below. */
function SharedGameDetail({ gameType, onBack, onLoad, onBuild, onHostOnline, onJoinOnline, onJoin }: Props) {
  const engine = getEngine(gameType);
  const info = GAME_INFO[gameType];
  useEscape(onBack);

  // Its music plays the whole time this page is open, quieter than on the tiles.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (isSoundTheme(gameType)) holdMusic(gameType);
    return () => releaseMusic();
  }, [gameType]);

  const accent = engine?.appearance.accentColor;
  const palette = useMemo(() => (accent ? scenePalette(accent) : undefined), [accent]);
  if (!engine) return null;
  const online = !!engine.onlineOnly;

  return (
    <main className={`lx-detail${gameType === "gridiron" ? " lx-gridiron" : ""}`} key={gameType} style={{ ...gameFontStyle(gameType), "--game-ink": inkFor(accent ?? "#000000") } as React.CSSProperties}>
      <section className="lx-hero" data-morph={`game:${gameType}`}>
        <div className="lx-stage" aria-hidden="true">
          <GameScene game={gameType} />
          {engine.artwork && palette && (
            <div className="lx-parts">
              <Parts3D kind={engine.artwork} palette={palette} />
            </div>
          )}
        </div>
        <button type="button" className="lx-back" onClick={onBack} data-nav-row="1">
          <ArrowLeft size={16} strokeWidth={2} />
          Back
        </button>
        <div className="lx-hero-body">
          {info && (
            <p className="lx-chips">
              <span className="lx-chip">{info.mode}</span>
              <span className="lx-chip">
                <Users size={14} strokeWidth={2} /> {info.players}
              </span>
              <span className="lx-chip">
                <Clock size={14} strokeWidth={2} /> {info.length}
              </span>
            </p>
          )}
          <h1 className="lx-big" aria-label={engine.title} style={{ "--len": Math.max(4, ...engine.title.split(" ").map((w) => w.length)) } as React.CSSProperties}>
            {engine.title.split(" ").map((w, i) => (
              <span key={i} className="lx-big-word" style={{ "--i": i } as React.CSSProperties}>
                {w}
              </span>
            ))}
          </h1>
          <p className="lx-desc">{engine.description}</p>
          <div className="lx-actions" data-nav-row="2">
            {online ? (
              <>
                <PlayButton gameType={gameType} className="btn btn-primary lx-play" data-nav-default="" title={engine.title} disabled={!onHostOnline} onOpen={() => onHostOnline?.(gameType)}>
                  <Play size={20} strokeWidth={2} fill="currentColor" />
                  Play
                </PlayButton>
                <button type="button" className="btn btn-secondary" disabled={!onJoinOnline} onClick={() => onJoinOnline?.(gameType)}>
                  <LogIn size={18} strokeWidth={1.75} />
                  Join a game
                </button>
              </>
            ) : (
              <>
                <PlayButton gameType={gameType} className="btn btn-primary lx-play" data-nav-default="" title={engine.title} onOpen={() => onLoad(gameType)}>
                  <Play size={20} strokeWidth={2} fill="currentColor" />
                  Play
                </PlayButton>
                {engine.hasBuilder && (
                  <button type="button" className="btn btn-secondary" onClick={() => onBuild(gameType)}>
                    <PencilRuler size={18} strokeWidth={1.75} />
                    Build a game
                  </button>
                )}
                {onJoin && ["headbands", "liar", "rpg", "blackjack", "drawit", "feud"].includes(gameType) && (
                  <button type="button" className="btn btn-quiet" onClick={onJoin}>
                    <LogIn size={18} strokeWidth={1.75} />
                    Join a game
                  </button>
                )}
              </>
            )}
          </div>
          {gameType === "gridiron" && <PadCard />}
          {info?.gallery && (
            <div className="lx-thumbs">
              {info.gallery.slice(0, 3).map((g) => (
                <button key={g.file} type="button" className="lx-thumb" onClick={() => document.getElementById("how-to-play")?.scrollIntoView({ behavior: "smooth" })} aria-label={`See screenshot: ${g.caption}`}>
                  <img src={`${import.meta.env.BASE_URL}screens/${g.file}`} width={160} height={100} decoding="async" alt="" onError={(e) => ((e.currentTarget.parentElement as HTMLElement).hidden = true)} />
                </button>
              ))}
            </div>
          )}
          <p className="lx-note meta">
            {online ? (
              <>
                <Radio size={14} strokeWidth={2} /> Play hosts a room. Everyone joins on their own phone with the room code.
              </>
            ) : (
              <>
                {gameType === "jeopardy" || gameType === "gridiron" || gameType === "tidewater" || gameType === "kithward" ? <Monitor size={14} strokeWidth={2} /> : <FolderOpen size={14} strokeWidth={2} />} {gameType === "gridiron" ? "Play opens your three career save slots. Careers save in this browser." : gameType === "tidewater" || gameType === "kithward" ? "Play opens your three save slots. Saves stay in this browser; export one to a file any time." : `Play loads a game file that holds ${engine.fileHolds}.`}
              </>
            )}
            {online && !onHostOnline && " Online rooms are not set up for this site."}
          </p>
        </div>
        {info && (
          <button type="button" className="lx-scroll" onClick={() => document.getElementById("how-to-play")?.scrollIntoView({ behavior: "smooth" })}>
            How to play
            <ChevronDown size={18} strokeWidth={2} />
          </button>
        )}
      </section>

      {info && (
        <section className="lx-rules" id="how-to-play" aria-labelledby="how-to-play-title">
          <h2 className="lx-rules-title" id="how-to-play-title">
            How {engine.title} works
          </h2>
          <figure className="lx-shot">
            <img src={`${import.meta.env.BASE_URL}screens/${gameType}.webp`} width={1440} height={900} loading="lazy" decoding="async" alt={`${engine.title} in play. ${info.shot}`} />
            <figcaption>{info.shot}</figcaption>
          </figure>
          <div className="lx-rule-grid">
            {info.rules.map((r, i) => (
              <article key={r.heading} className="lx-rule" style={{ "--i": i } as React.CSSProperties}>
                <span className="lx-rule-num">{gameType === "gridiron" ? DOWNS[i] : i + 1}</span>
                <h3>{r.heading}</h3>
                <ul>
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          {info.gallery && (
            <ul className="lx-gallery" aria-label={`${engine.title} screenshots`}>
              {info.gallery.map((g) => (
                <li key={g.file}>
                  <figure>
                    <img src={`${import.meta.env.BASE_URL}screens/${g.file}`} width={1440} height={900} loading="lazy" decoding="async" alt={g.caption} />
                    <figcaption>{g.caption}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          )}
          <div className="lx-actions lx-actions-end">
            <PlayButton gameType={gameType} className="btn btn-primary lx-play" title={engine.title} onOpen={() => (online ? onHostOnline?.(gameType) : onLoad(gameType))} disabled={online && !onHostOnline}>
              <Play size={20} strokeWidth={2} fill="currentColor" />
              Play {engine.title}
            </PlayButton>
          </div>
        </section>
      )}
    </main>
  );
}
