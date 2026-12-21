/** UPCYCLE's own game page, "The Shaft" (PLAN §9.2): animated logo, lever, roadmap dialog, staircase of how-to cards. */
import { gameFontStyle } from "../../gameFont";
import { loadAchievements } from "../upAchievements";
import { loadCosmetics, resolveCosmetics } from "../upCosmetics";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, Clock, Play, Users, X } from "lucide-react";
import { holdMusic, releaseMusic } from "../../../lib/audio";
import { useEscape } from "../../../components/navigation/spatialNav";
import { ACTS } from "../upData";
import { prefersReducedMotion, useFrame } from "../upFrame";
import { UpcycleLogo, playSfxSafe } from "./UpcycleLogo";
import { UpcycleShaft, type SparkFn } from "./UpcycleShaft";
import "./landing.css";

const PITCH =
  "Start with a bent penny in a rainy alley and climb 50 industries across 10 Acts to the edge of space. Automate every floor, ride the market bubbles, and liquidate the entire universe.";
const SAVE_NOTE = "Play opens your three save slots. Autosaves stay in this browser; export any save to .json anytime.";

const CARDS = [
  { h: "SCAVENGE", p: "Start manual in every Act with tongs, mallets, stamps and magnets. Heavy physics tools clear whole rooms later." },
  { h: "ESCALATE", p: "Unlock five industries per Act across ten tiers, from soda cans and rubber ducks to Dyson mirrors and Hawking arbitrage." },
  { h: "AUTOMATE", p: "Link helper bots with one click to haul piles and feed hoppers. Every cleared Act becomes a permanent passive engine." },
  { h: "LIQUIDATE", p: "Ride rare anomaly jackpots, alloy heat bands and market bubbles. Time your cash-out before the market buries your office." },
  { h: "SAVES & NG+", p: "Three browser save slots with .json export. Finishing Industry 50 unlocks Smuggled Tool NG+." },
];

const DROP_MS = 800;
const SWING_MS = 180;

export function UpcycleDetail({ onBack, onPlay }: { onBack: () => void; onPlay: () => void }) {
  // The lever handle wears the cosmetic the player picked (read after mount, so server rendering stays default).
  const [lever, setLever] = useState("#C8955A");
  useEffect(() => setLever(resolveCosmetics(loadCosmetics(), loadAchievements()).lever.colour), []);
  const [roadmap, setRoadmap] = useState(false);
  const [hoverAct, setHoverAct] = useState<string | null>(null);
  const [angle, setAngle] = useState(-30);
  const [dropping, setDropping] = useState(false);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const sparkRef = useRef<SparkFn | null>(null);
  const logoWrap = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const mouse = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;

  useEscape(onBack, !roadmap);

  useEffect(() => {
    window.scrollTo(0, 0);
    holdMusic("upcycle");
    const move = (e: PointerEvent) => {
      mouse.current.tx = (e.clientX - window.innerWidth / 2) * 0.03;
      mouse.current.ty = (e.clientY - window.innerHeight / 2) * 0.03;
    };
    window.addEventListener("pointermove", move, { passive: true });
    let io: IntersectionObserver | undefined;
    if (hero.current && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((e) => setHeroVisible(e[e.length - 1].isIntersecting));
      io.observe(hero.current);
    }
    return () => {
      releaseMusic();
      window.removeEventListener("pointermove", move);
      io?.disconnect();
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Logo parallax (0.03 of the cursor offset), through the shared frame loop.
  useFrame((dt) => {
    const m = mouse.current;
    const k = 1 - Math.exp(-dt / 120);
    m.x += (m.tx - m.x) * k;
    m.y += (m.ty - m.y) * k;
    if (logoWrap.current) logoWrap.current.style.transform = prefersReducedMotion() ? "" : `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`;
  }, heroVisible);

  // The roadmap is a native modal dialog: Esc closes, focus returns to the opener.
  useEffect(() => {
    const d = dialog.current;
    if (!d || typeof d.showModal !== "function") return;
    if (roadmap && !d.open) d.showModal();
    if (!roadmap && d.open) d.close();
  }, [roadmap]);

  const pull = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    if (prefersReducedMotion()) {
      later(() => onPlayRef.current(), 150);
      return;
    }
    setAngle(30);
    playSfxSafe("equip");
    later(() => setDropping(true), SWING_MS);
    later(() => onPlayRef.current(), SWING_MS + DROP_MS);
  }, []);

  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const leverProps = {
    onPointerDown: (e: React.PointerEvent) => {
      drag.current = { y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (d && !d.moved && e.clientY - d.y > 32) {
        d.moved = true;
        pull();
      }
    },
    onClick: () => {
      if (drag.current?.moved) {
        drag.current = null;
        return;
      }
      pull();
    },
  };

  const spark = useCallback<SparkFn>((x, y, n) => sparkRef.current?.(x, y, n), []);

  return (
    <main className={"up-detail" + (dropping ? " is-dropping" : "")} style={{ ...gameFontStyle("upcycle"), "--up-lever": lever } as React.CSSProperties}>
      <UpcycleShaft sparkRef={sparkRef} hoverAccent={hoverAct} />
      <button type="button" className="lx-back up-back" onClick={onBack}>
        <ArrowLeft size={16} strokeWidth={2} />
        Back
      </button>

      <section ref={hero} className="up-hero" aria-label="UPCYCLE">
        <div className="up-hero-inner">
          <div className="up-logo-row">
            <div className="up-scrim" aria-hidden="true" />
            <div ref={logoWrap} className="up-logo-wrap">
              <UpcycleLogo onSpark={spark} />
            </div>
            <div className="up-lever-slot">
              <button type="button" className="up-lever" aria-label="Play UPCYCLE" style={{ "--a": `${angle}deg` } as React.CSSProperties} {...leverProps}>
                <span className="up-lever-base" aria-hidden="true" />
                <span className="up-lever-arm" aria-hidden="true">
                  <span className="up-lever-knob">
                    <Play size={16} strokeWidth={2} fill="currentColor" />
                    Play
                  </span>
                </span>
                <span className="up-lever-bar" aria-hidden="true">
                  <Play size={18} strokeWidth={2} fill="currentColor" />
                  Play
                </span>
              </button>
              <p className="up-save-note">{SAVE_NOTE}</p>
            </div>
          </div>

          <p className="lx-chips up-chips">
            <span className="lx-chip">One screen</span>
            <span className="lx-chip">
              <Users size={14} strokeWidth={2} /> 1
            </span>
            <span className="lx-chip">
              <Clock size={14} strokeWidth={2} /> 20–30+ hours
            </span>
          </p>
          <p className="up-pitch">{PITCH}</p>
          <div className="up-secondary">
            <button ref={opener} type="button" className="up-btn up-btn-outline" onClick={() => setRoadmap(true)}>
              Acts &amp; Roadmap
            </button>
          </div>
        </div>
        <a
          className="up-cue"
          href="#how-to-play"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("how-to-play")?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
          }}
        >
          How to play
          <span className="up-cue-chev" aria-hidden="true">
            <ChevronDown size={20} strokeWidth={2} />
          </span>
        </a>
      </section>

      <section id="how-to-play" className="up-how" aria-labelledby="up-how-h">
        <h2 id="up-how-h" className="up-h">
          HOW UPCYCLE WORKS
        </h2>
        <p className="up-caption">Automate 50 industries across 10 Acts. Each cleared floor keeps printing while you climb.</p>
        <ol className="up-stairs">
          <svg className="up-belt" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="4" y1="96" x2="96" y2="4" />
          </svg>
          {CARDS.map((c, i) => (
            <li key={c.h} className="up-card" style={{ "--s": i } as React.CSSProperties}>
              <span className="up-card-n" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="up-card-h">{c.h}</h3>
              <p>{c.p}</p>
            </li>
          ))}
        </ol>
        <div className="up-cta-row">
          <button type="button" className="up-btn up-btn-solid" onClick={pull}>
            <Play size={18} strokeWidth={2} fill="currentColor" />
            Play UPCYCLE
          </button>
        </div>
      </section>

      <dialog
        ref={dialog}
        className="up-dialog"
        aria-labelledby="up-road-h"
        onClose={() => {
          setRoadmap(false);
          setHoverAct(null);
          opener.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) setRoadmap(false);
        }}
      >
        <div className="up-dialog-head">
          <h2 id="up-road-h" className="up-h up-h-sm">
            Acts &amp; Roadmap
          </h2>
          <button type="button" className="up-icon-btn" aria-label="Close" onClick={() => setRoadmap(false)}>
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <ol className="up-acts">
          {ACTS.map((a) => (
            <li key={a.n} onPointerEnter={() => setHoverAct(a.palette.accent)} onPointerLeave={() => setHoverAct(null)} style={{ "--act": a.palette.accent } as React.CSSProperties}>
              <span className="up-act-n">{a.n}</span>
              <span className="up-act-name">{a.name}</span>
              <span className="up-act-band">{a.bandLabel}</span>
              <span className="up-act-sys">{a.system}</span>
            </li>
          ))}
        </ol>
      </dialog>
      <div className="up-fade" aria-hidden="true" />
    </main>
  );
}
