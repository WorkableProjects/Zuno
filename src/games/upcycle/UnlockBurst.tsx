import { useEffect, useRef } from "react";
import { upSfx } from "./upSfx";
import { getSfxContext } from "../../lib/sfx";
import "./fx.css";

export interface UnlockBurstProps {
  tier: 1 | 2 | 3 | 4;
  label: string;
  reducedMotion: boolean;
  onDone: () => void;
}

const DURATION: Record<1 | 2 | 3 | 4, number> = { 1: 1100, 2: 1300, 3: 1200, 4: 1900 };

/** A low sine sweep for the tier 4 bass drop; silent if audio is unavailable. */
function bassDrop(): void {
  try {
    const ac = getSfxContext();
    if (!ac || ac.state !== "running") return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + 1.45);
  } catch {
    upSfx("clunk");
  }
}

const N = (n: number) => Array.from({ length: n }, (_, i) => i);

export function UnlockBurst({ tier, label, reducedMotion, onDone }: UnlockBurstProps) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!reducedMotion) {
      if (tier === 1) upSfx("stamp");
      else if (tier === 2) {
        upSfx("clunk");
        window.setTimeout(() => upSfx("chime"), 500);
      } else if (tier === 3) upSfx("chime");
      else bassDrop();
    }
    const id = window.setTimeout(() => done.current(), reducedMotion ? 400 : DURATION[tier]);
    return () => window.clearTimeout(id);
  }, [tier, reducedMotion]);

  if (reducedMotion) {
    return (
      <div className="up-fx up-fx-reduced" aria-hidden="true">
        <div className="up-fx-label">{label}</div>
      </div>
    );
  }
  return (
    <div className={`up-fx up-fx-t${tier}`} aria-hidden="true">
      {tier === 4 && <div className="up-fx-vignette" />}
      {tier === 2 && <div className="up-fx-beam" />}
      {tier === 3 && (
        <svg className="up-fx-circuit" viewBox="0 0 200 60" preserveAspectRatio="none">
          <path d="M0 30 H50 L60 12 H110 L120 48 H160 L170 30 H200" pathLength="1" />
        </svg>
      )}
      {(tier === 3 || tier === 4) && <div className="up-fx-ring" />}
      {tier === 4 && <div className="up-fx-ring up-fx-ring2" />}
      <div className="up-fx-card">
        <div className="up-fx-label">{label}</div>
      </div>
      {tier === 1 && N(8).map((i) => <i key={i} className="up-fx-dust" style={{ ["--a" as string]: `${i * 45}deg` }} />)}
      {tier === 2 && (
        <>
          {N(10).map((i) => <i key={i} className="up-fx-spark" style={{ ["--a" as string]: `${i * 36 + 8}deg` }} />)}
          {N(4).map((i) => <i key={`s${i}`} className="up-fx-steam" style={{ ["--x" as string]: `${(i - 1.5) * 36}px`, animationDelay: `${i * 80}ms` }} />)}
        </>
      )}
      {tier === 4 && N(28).map((i) => (
        <i
          key={i}
          className={i % 3 ? "up-fx-leaf" : "up-fx-debris"}
          style={{ ["--x" as string]: `${(i * 37) % 100}vw`, ["--r" as string]: `${(i * 97) % 360}deg`, animationDelay: `${(i % 7) * 90}ms` }}
        />
      ))}
    </div>
  );
}
