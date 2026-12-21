import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useCooldown, useEdge } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

const LIFE = 1600;
const COLS = 4;
const TILES = 12;
interface Target { id: number; tile: number; born: number }

export const SCATTER_HELP = "Tap the cans before they roll away · Space taps the oldest";

interface Flav { art: ArtKind; noun: string; verb: string; help: string; pile?: "duck" | "neon" }
const FLAV: Record<string, Flav> = {
  rubber_duck: { art: "duck", noun: "duck", verb: "Mould", pile: "duck", help: "Pop the ducks out of the moulds before they float off · Space taps the oldest · an overflowing pile is the big moment" },
  neon_sign: { art: "neon", noun: "letter", verb: "Light", pile: "neon", help: "Tap each glowing letter to light its tube · Space taps the oldest" },
};
const DEFAULT: Flav = { art: "can", noun: "can", verb: "Crush", help: SCATTER_HELP };
const NEON_WORD = "OPEN";
const PILE_MAX = 12;

export function ScatterTap(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const life = LIFE * pm;
  const f = FLAV[flavourOf(industry)] ?? DEFAULT;
  const [pile, setPile] = useState(0);
  const pileRef = useRef(0);
  const clock = useRef(0);
  const nextSpawn = useRef(300);
  const ids = useRef(0);
  const targets = useRef<Target[]>([]);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const cd = useCooldown(0.1);
  const { bursts, spawn } = useBursts(reducedMotion);

  useFrame((dt) => {
    clock.current += dt;
    const now = clock.current;
    targets.current = targets.current.filter((t) => now - t.born < life);
    if (now >= nextSpawn.current) {
      const used = new Set(targets.current.map((t) => t.tile));
      const free = Array.from({ length: TILES }, (_, i) => i).filter((i) => !used.has(i));
      if (free.length) {
        ids.current += 1;
        targets.current = [...targets.current, { id: ids.current, tile: free[Math.floor(Math.random() * free.length)], born: now }];
      }
      const rate = 2.5 + 1.5 * Math.sin(now / 7000); // 1..4 per second
      nextSpawn.current = now + (1000 / rate) * (0.75 + Math.random() * 0.5);
    }
    setV((v) => v + 1);
  });

  const pos = (t: Target) => ({
    x: 12.5 + (t.tile % COLS) * 25 + ((t.id * 7) % 5) - 2,
    y: 17 + Math.floor(t.tile / COLS) * 33 + ((t.id * 3) % 5) - 2,
  });

  const hit = (t: Target) => {
    if (disabled || !cd()) return;
    const q = clamp(1 - (0.6 * (clock.current - t.born)) / life, 0.4, 1);
    targets.current = targets.current.filter((x) => x.id !== t.id);
    const { x, y } = pos(t);
    spawn(x, y, "dust");
    if (f.pile === "duck") {
      pileRef.current += 1;
      const over = pileRef.current > PILE_MAX;
      if (over) pileRef.current = 0;
      setPile(pileRef.current);
      setStatus(over ? "The pile overflows!" : q >= 0.8 ? "Fresh duck" : "Duck");
    } else if (f.pile === "neon") {
      pileRef.current = (pileRef.current + 1) % (NEON_WORD.length + 1);
      setPile(pileRef.current);
      setStatus(pileRef.current === 0 ? "Sign complete, all lit" : q >= 0.8 ? "Tube lit" : "Dim tube");
    } else setStatus(q >= 0.8 ? "Crushed fresh" : "Crushed");
    onAction({ quality: q, meta: makeMeta(assist) });
  };

  useEdge(input.spacePresses, !disabled, () => {
    const oldest = targets.current[0];
    if (oldest) hit(oldest);
  });

  return (
    <McShell industry={industry} archetype="scatter_tap" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={f.help} status={status}>
      <div className="up-mg-tiles" aria-hidden="true">
        {Array.from({ length: TILES }, (_, i) => <div key={i} className="up-mg-tile" />)}
      </div>
      {targets.current.map((t) => {
        const { x, y } = pos(t);
        const age = clamp((clock.current - t.born) / life, 0, 1);
        return (
          <button
            key={t.id}
            type="button"
            className="up-mg-target"
            tabIndex={-1}
            aria-label={`${f.verb} ${f.noun}`}
            style={{ left: `${x}%`, top: `${y}%`, opacity: 1 - 0.55 * age, transform: `translate(-50%,-50%) rotate(${age * 40}deg) scale(${1 - 0.2 * age})` }}
            onPointerDown={(e) => { e.preventDefault(); hit(t); }}
          >
            <Art kind={f.art} />
          </button>
        );
      })}
      {f.pile === "duck" ? (
        <div className="up-mg-pile" aria-hidden="true">
          {Array.from({ length: pile }, (_, i) => <Art key={i} kind="duck" className="up-mg-pile-item" />)}
          <span className="up-mg-pile-count">{pile >= PILE_MAX - 1 ? "Pile: overflowing" : `Pile: ${pile}`}</span>
        </div>
      ) : null}
      {f.pile === "neon" ? (
        <div className="up-mg-pile up-mg-neonword" aria-hidden="true">
          {NEON_WORD.split("").map((ch, i) => <span key={i} className={i < pile ? "up-mg-lit" : ""}>{ch}</span>)}
        </div>
      ) : null}
      <Bursts bursts={bursts} />
    </McShell>
  );
}
