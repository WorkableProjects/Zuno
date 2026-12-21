import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, makeMeta, useBursts, useCooldown, useEdge } from "./art";
import type { MinigameProps } from "./types";

const LIFE = 1600;
const COLS = 4;
const TILES = 12;
interface Target { id: number; tile: number; born: number }

export const SCATTER_HELP = "Tap the cans before they roll away · Space taps the oldest";

export function ScatterTap(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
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
    targets.current = targets.current.filter((t) => now - t.born < LIFE);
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
    const q = clamp(1 - (0.6 * (clock.current - t.born)) / LIFE, 0.4, 1);
    targets.current = targets.current.filter((x) => x.id !== t.id);
    const { x, y } = pos(t);
    spawn(x, y, "dust");
    setStatus(q >= 0.8 ? "Crushed fresh" : "Crushed");
    onAction({ quality: q, meta: makeMeta(assist) });
  };

  useEdge(input.spacePresses, !disabled, () => {
    const oldest = targets.current[0];
    if (oldest) hit(oldest);
  });

  return (
    <McShell industry={industry} archetype="scatter_tap" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={SCATTER_HELP} status={status}>
      <div className="up-mg-tiles" aria-hidden="true">
        {Array.from({ length: TILES }, (_, i) => <div key={i} className="up-mg-tile" />)}
      </div>
      {targets.current.map((t) => {
        const { x, y } = pos(t);
        const age = clamp((clock.current - t.born) / LIFE, 0, 1);
        return (
          <button
            key={t.id}
            type="button"
            className="up-mg-target"
            tabIndex={-1}
            aria-label={`Crush ${industry.name.toLowerCase().includes("soda") ? "can" : "item"}`}
            style={{ left: `${x}%`, top: `${y}%`, opacity: 1 - 0.55 * age, transform: `translate(-50%,-50%) rotate(${age * 40}deg) scale(${1 - 0.2 * age})` }}
            onPointerDown={(e) => { e.preventDefault(); hit(t); }}
          >
            <Art kind="can" />
          </button>
        );
      })}
      <Bursts bursts={bursts} />
    </McShell>
  );
}
