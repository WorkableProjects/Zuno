import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useCooldown, useEdge } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

interface Flav { art: ArtKind; period: number; half: number; good: string; ok: string; miss: string; help: string; what: string }
const PALLET: Flav = { art: "plank", period: 1600, half: 0.09, good: "Clean split", ok: "Split", miss: "Kindling", what: "Axe", help: "Strike when the marker is on the grain line · Space or click strikes" };
const COPPER: Flav = { art: "wire", period: 1300, half: 0.07, good: "Clean strip", ok: "Stripped", miss: "Scrap", what: "Strip", help: "Strip in rhythm, on the marked window · Space or click strikes" };

const mk = (art: ArtKind, period: number, half: number, good: string, ok: string, miss: string, what: string, help: string): Flav => ({ art, period, half, good, ok, miss, what, help: `${help} · Space or click strikes` });
const OTHER: Record<string, Flav> = {
  car_crushing: mk("press", 1500, 0.08, "Flat cube", "Crushed", "Dented", "Press", "Drop the press when the plate is over the car; stacked cubes raise the bonus"),
  fidget_spinner: mk("stamp", 1200, 0.08, "Crisp stamp", "Stamped", "Smudged", "Stamp", "Stamp the blank when the die lines up"),
  steel_beam: mk("beam", 1400, 0.07, "True beam", "Rolled", "Warped", "Roll", "Roll the beam as it meets the roller gap"),
  mortgage_stamping: mk("deed", 1100, 0.07, "Rated AAA", "Rated", "Rejected", "Stamp", "Stamp each tranche inside the rating window"),
  bond_shredding: mk("bond", 700, 0.09, "Shredded on the tick", "Shredded", "Missed tick", "Shred", "Shred on the tick; latency keeps the window wide"),
  solar_flare: mk("flare", 1000, 0.06, "Flare caught", "Flare grazed", "Flare missed", "Harvest", "Harvest the flare at its peak"),
};

export function TimingBand(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const fid = flavourOf(industry);
  const flav = OTHER[fid] ?? (fid === "copper_wire" ? COPPER : PALLET);
  const pos = useRef(0);
  const dir = useRef(1);
  const clock = useRef(0);
  const freezeUntil = useRef(0);
  const center = useRef(0.62);
  const flash = useRef<{ q: number; at: number } | null>(null);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const cd = useCooldown(0.6);
  const { bursts, spawn } = useBursts(reducedMotion);
  const half = flav.half * (assist === 1 ? 1.5 : 1) * pm;
  const speed = assist === 2 ? 0.5 : 1;

  const strike = () => {
    if (disabled || !cd()) return;
    const dist = Math.abs(pos.current - center.current);
    const hit = dist <= half;
    const closeness = hit ? 1 - dist / half : 0;
    const quality = hit ? 0.6 + 0.4 * closeness : 0.15;
    const good = hit && quality >= 0.85;
    if (good) freezeUntil.current = clock.current + 50;
    flash.current = { q: quality, at: clock.current };
    spawn(pos.current * 100, 55, hit ? "spark" : "dust");
    setStatus(!hit ? flav.miss : closeness > 0.7 ? flav.good : flav.ok);
    center.current = 0.2 + Math.random() * 0.6;
    onAction({ quality, meta: makeMeta(assist, good) });
  };

  useFrame((dt) => {
    clock.current += dt;
    if (clock.current >= freezeUntil.current) {
      pos.current += dir.current * (dt * speed) / flav.period;
      if (pos.current >= 1) { pos.current = 1; dir.current = -1; }
      if (pos.current <= 0) { pos.current = 0; dir.current = 1; }
    }
    if (assist === 3 && input.spaceHeld && !disabled && Math.abs(pos.current - center.current) <= half) strike();
    setV((v) => v + 1);
  });

  useEdge(input.spacePresses, !disabled, strike);

  const fl = flash.current && clock.current - flash.current.at < 450 ? flash.current : null;

  return (
    <McShell industry={industry} archetype="timing_band" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={flav.help} status={status}>
      <div className="up-mg-timing">
        <Art kind={flav.art} className={`up-mg-timing-art${fl && !reducedMotion ? " up-mg-pop" : ""}`} />
        <div className="up-mg-band" aria-hidden="true">
          <div className="up-mg-window" style={{ left: `${(center.current - half) * 100}%`, width: `${half * 200}%` }} />
          <div className="up-mg-marker" style={{ left: `${pos.current * 100}%` }} />
        </div>
        <button type="button" className="up-mg-btn up-mg-strike" onClick={strike}>{flav.what}</button>
        <p className="up-mg-result" aria-hidden="true">{fl ? `${status} · ${Math.round(clamp(fl.q, 0, 1) * 100)}%` : "\u00a0"}</p>
      </div>
      <Bursts bursts={bursts} />
    </McShell>
  );
}
