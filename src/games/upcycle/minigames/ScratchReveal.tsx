import { useEffect, useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, flavourOf, makeMeta, useBursts, useEdge } from "./art";
import type { ArtKind } from "./art";
import type { MinigameProps } from "./types";

export const TIERS = [
  { word: "Junk", q: 0.3, weight: 50 },
  { word: "Fair", q: 0.55, weight: 30 },
  { word: "Good", q: 0.8, weight: 15 },
  { word: "Rare", q: 1.0, weight: 5 },
] as const;
const COOLDOWN_MS = 1500;
export const SCRATCH_HELP = "Scratch the card, one square at a time · Space reveals the next square";

const FLAV: Record<string, { art: ArtKind; help: string; verb: string }> = {
  weather_futures: { art: "cloud", verb: "Forecast", help: "Scratch the forecast card, one square at a time; the odds are printed below · Space reveals the next square" },
  dark_matter: { art: "dark", verb: "Mass reading", help: "Scratch the dark-matter bet, one square at a time; the odds are shown · Space reveals the next square" },
};

function roll(): number {
  let r = Math.random() * 100;
  for (let i = 0; i < TIERS.length; i++) {
    r -= TIERS[i].weight;
    if (r < 0) return i;
  }
  return 0;
}

export function ScratchReveal(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const fl = FLAV[flavourOf(industry)];
  const [cells, setCells] = useState<boolean[]>(() => Array(9).fill(false));
  const cellsRef = useRef<boolean[]>(cells);
  const [tier, setTier] = useState(0);
  const tierRef = useRef(0);
  const [done, setDone] = useState(false);
  const doneRef = useRef(false);
  const clock = useRef(0);
  const resetAt = useRef(0);
  const [status, setStatus] = useState("");
  const { bursts, spawn } = useBursts(reducedMotion);

  useEffect(() => {
    tierRef.current = roll();
    setTier(tierRef.current);
  }, []);

  useFrame((dt) => {
    clock.current += dt;
    if (doneRef.current && clock.current >= resetAt.current) {
      doneRef.current = false;
      cellsRef.current = Array(9).fill(false);
      tierRef.current = roll();
      setDone(false);
      setCells(cellsRef.current);
      setTier(tierRef.current);
      setStatus("");
    }
  });

  const reveal = (i: number) => {
    if (disabled || doneRef.current || cellsRef.current[i]) return;
    const next = cellsRef.current.slice();
    next[i] = true;
    cellsRef.current = next;
    setCells(next);
    spawn(((i % 3) + 0.5) * 33.3, (Math.floor(i / 3) + 0.5) * 33.3, "dust");
    if (next.every(Boolean)) {
      const t = TIERS[tierRef.current];
      doneRef.current = true;
      resetAt.current = clock.current + COOLDOWN_MS;
      setDone(true);
      setStatus(`${fl ? fl.verb : "Appraised"}: ${t.word}`);
      onAction({ quality: t.q, meta: makeMeta(assist) });
    }
  };

  useEdge(input.spacePresses, !disabled, () => {
    const i = cellsRef.current.findIndex((c) => !c);
    if (i >= 0) reveal(i);
  });

  const t = TIERS[tier];
  const left = cells.filter((c) => !c).length;

  return (
    <McShell industry={industry} archetype="scratch_reveal" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={fl ? `${fl.help} · Odds: ${TIERS.map((x) => `${x.word} ${x.weight}%`).join(", ")}` : SCRATCH_HELP} status={status}>
      <div className="up-mg-card">
        <Art kind={fl ? fl.art : "pawn"} className="up-mg-card-item" />
        <div className="up-mg-grid3">
          {cells.map((c, i) => (
            <button key={i} type="button" className={`up-mg-cell${c ? " up-mg-cell-open" : ""}`} disabled={c} aria-label={c ? `Square ${i + 1} scratched` : `Scratch square ${i + 1}`} onClick={() => reveal(i)}>
              {c ? "" : "?"}
            </button>
          ))}
        </div>
        {done ? <div className={`up-mg-stamp up-mg-tier-${t.word.toLowerCase()}`}>{t.word}</div> : null}
        <Bursts bursts={bursts} />
      </div>
      <div className="up-mg-side" aria-hidden="true">
        {fl ? <span className="up-mg-odds">Odds: {TIERS.map((x) => `${x.word} ${x.weight}%`).join(" · ")}<br /></span> : null}
        <span>{done ? `Value: ${t.word}` : `${left} left to scratch`}</span>
      </div>
    </McShell>
  );
}
