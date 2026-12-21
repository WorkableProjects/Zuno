import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useEdge } from "./art";
import type { ArtKind } from "./art";
import type { MinigameProps } from "./types";

const COLS = 16;
const ROWS = 9;
const TOTAL = COLS * ROWS;
const WINDOW_MS = 2000;

const FLAVOUR: Record<string, { art: ArtKind; label: string; help: string; done: string }> = {
  stray_coins: { art: "coin", label: "Drain grate", help: "Drag the broom over the grate · hold Space + arrows to sweep", done: "Swept" },
  gum_scraping: { art: "gum", label: "Pavement", help: "Scrape the gum off in strokes · hold Space + arrows to scrape", done: "Scraped" },
  lawn_clippings: { art: "grass", label: "Mower lanes", help: "Sweep along the mower lanes · hold Space + arrows to mow", done: "Mowed" },
  junk_mail: { art: "letter", label: "Shred strip", help: "Drag across the mail to shred it · hold Space + arrows to shred", done: "Shredded" },
  lunar_helium3: { art: "rover", label: "Lunar map", help: "Drive the rover along its path to gather He-3 · hold Space + arrows to drive", done: "Surveyed" },
  satellite_herding: { art: "sat", label: "Orbit lanes", help: "Nudge dead satellites into the collector orbit · hold Space + arrows to nudge", done: "Herded" },
};
const FALLBACK = FLAVOUR.stray_coins;

/** Fixed decor cells (deterministic, so SSR and client agree). */
const DECOR = Array.from({ length: 14 }, (_, i) => ({ col: (i * 5 + 2) % COLS, row: (i * 3 + (i % 2)) % ROWS }));

export function SweepDrag(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const flav = flavourOf(industry);
  const f = FLAVOUR[flav] ?? FALLBACK;
  const swept = useRef(new Uint8Array(TOTAL));
  const fresh = useRef(0);
  const contactMs = useRef(0);
  const down = useRef(false);
  const lastPt = useRef<{ x: number; y: number } | null>(null);
  const head = useRef({ x: 8, y: 4 });
  const penny = useRef<number | null>(null);
  const pennyHit = useRef(false);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const { bursts, spawn } = useBursts(reducedMotion);
  const dirty = useRef(true);

  const mark = (cx: number, cy: number) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const i = y * COLS + x;
        if (!swept.current[i]) {
          swept.current[i] = 1;
          fresh.current += 1;
          dirty.current = true;
          if (penny.current === i) pennyHit.current = true;
        }
      }
    }
  };

  const markLine = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= n; s++) mark(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n));
  };

  const complete = () => {
    const quality = pennyHit.current ? 1 : clamp((fresh.current / TOTAL) * 2.2, 0.15, 1);
    if (pennyHit.current) {
      penny.current = null;
      setStatus("Penny found");
    } else setStatus(`${f.done} ${Math.round((fresh.current / TOTAL) * 100)}% fresh`);
    spawn(((head.current.x + 0.5) / COLS) * 100, ((head.current.y + 0.5) / ROWS) * 100, pennyHit.current ? "spark" : "dust");
    onAction({ quality, meta: makeMeta(assist) });
    swept.current = new Uint8Array(TOTAL);
    fresh.current = 0;
    contactMs.current = 0;
    pennyHit.current = false;
    dirty.current = true;
  };

  useFrame((dt) => {
    if (flav === "stray_coins" && penny.current === null && Math.random() < dt / 9000) {
      penny.current = Math.floor(Math.random() * TOTAL);
      dirty.current = true;
    }
    const kb = input.spaceHeld && !disabled;
    const contact = !disabled && (down.current || kb);
    if (kb) mark(head.current.x, head.current.y);
    if (contact) {
      contactMs.current += dt;
      if (contactMs.current >= WINDOW_MS) {
        if (fresh.current > 0) complete();
        else contactMs.current = 0;
      }
    }
    if (dirty.current || contact) {
      dirty.current = false;
      setV((v) => v + 1);
    }
  });

  useEdge(input.arrow.presses, !disabled, () => {
    const d = input.arrow.dir;
    const h = head.current;
    const nx = clamp(h.x + (d === "left" ? -2 : d === "right" ? 2 : 0), 0, COLS - 1);
    const ny = clamp(h.y + (d === "up" ? -2 : d === "down" ? 2 : 0), 0, ROWS - 1);
    if (input.spaceHeld) markLine(h.x, h.y, nx, ny);
    head.current = { x: nx, y: ny };
    dirty.current = true;
  });

  const toCell = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / Math.max(1, r.width)) * COLS - 0.5, 0, COLS - 1),
      y: clamp(((e.clientY - r.top) / Math.max(1, r.height)) * ROWS - 0.5, 0, ROWS - 1),
    };
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    down.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const c = toCell(e);
    lastPt.current = c;
    head.current = { x: Math.round(c.x), y: Math.round(c.y) };
    mark(head.current.x, head.current.y);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!down.current || disabled) return;
    const c = toCell(e);
    const l = lastPt.current ?? c;
    markLine(l.x, l.y, c.x, c.y);
    lastPt.current = c;
    head.current = { x: Math.round(c.x), y: Math.round(c.y) };
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    down.current = false;
    lastPt.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const pct = (i: number, n: number) => `${((i + 0.5) / n) * 100}%`;
  const progress = clamp(contactMs.current / WINDOW_MS, 0, 1);
  const pIdx = penny.current;

  return (
    <McShell industry={industry} archetype="sweep_drag" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={f.help} status={status} extraClass={`up-mg-sw-${flav}`}>
      <div className="up-mg-field" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label={f.label}>
        <svg className="up-mg-dirt" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id={`up-mg-pat-${flav}`} width="0.5" height="0.5" patternUnits="userSpaceOnUse">
              <path d="M0 0.5L0.5 0" stroke="#0D111A" strokeWidth="0.04" opacity="0.35" />
            </pattern>
          </defs>
          {Array.from({ length: TOTAL }, (_, i) =>
            swept.current[i] ? null : (
              <rect key={i} x={i % COLS} y={Math.floor(i / COLS)} width="1.02" height="1.02" className="up-mg-dirt-cell" fill={`url(#up-mg-pat-${flav})`} />
            ),
          )}
        </svg>
        {DECOR.map((d, k) =>
          swept.current[d.row * COLS + d.col] ? null : (
            <Art key={k} kind={f.art} className="up-mg-decor" style={{ left: pct(d.col, COLS), top: pct(d.row, ROWS) }} />
          ),
        )}
        {pIdx !== null && !swept.current[pIdx] ? (
          <Art kind="penny" className="up-mg-decor up-mg-penny" style={{ left: pct(pIdx % COLS, COLS), top: pct(Math.floor(pIdx / COLS), ROWS) }} />
        ) : null}
        {input.spaceHeld || contactMs.current > 0 ? (
          <span className="up-mg-head" style={{ left: pct(head.current.x, COLS), top: pct(head.current.y, ROWS) }} aria-hidden="true" />
        ) : null}
        <Bursts bursts={bursts} />
      </div>
      <div className="up-mg-meter" aria-hidden="true"><div className="up-mg-meter-fill" style={{ width: `${progress * 100}%` }} /></div>
    </McShell>
  );
}
