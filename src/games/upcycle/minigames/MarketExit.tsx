import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useEdge } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

export const MARKET_HELP = "Watch the offer climb, then sell near the top · Space sells";
const COOLDOWN_MS = 2000;
const END_AFTER_PEAK = 3000;

interface Flav { art: ArtKind; offer: string; timer: string; sell: string; help: string; moods: [string, string, string, string] }
const DEFAULT: Flav = { art: "sale", offer: "Offer", timer: "Patience", sell: "Sell", help: MARKET_HELP, moods: ["Calm", "Wary", "Impatient", "Leaving"] };
const FLAVS: Record<string, Flav> = {
  penny_stock: { art: "stock", offer: "Share price", timer: "Pump window", sell: "Dump shares", help: "Pump the hype, then dump near the top · Space sells", moods: ["Pumping", "Peaking", "Cracking", "Crashed"] },
  hostile_buyouts: { art: "buyout", offer: "Takeover bid", timer: "Board resolve", sell: "Accept bid", help: "Let the bid climb, then accept near the top · Space sells", moods: ["Resisting", "Wavering", "Folding", "Walked"] },
  sovereign_derivatives: { art: "deriv", offer: "Bubble height", timer: "Option expiry", sell: "Exit layer", help: "Watch the bubble peak, then exit before expiry · Space sells", moods: ["Early", "Rising", "Expiring", "Expired"] },
  hawking_arbitrage: { art: "hawking", offer: "Radiation bet", timer: "Evaporation timer", sell: "Cash out", help: "Ride the radiation bet before the black hole evaporates · Space sells", moods: ["Stable", "Shrinking", "Flickering", "Evaporated"] },
};

interface Round { ceiling: number; tPeak: number; t: number }
const newRound = (): Round => ({ ceiling: 0.78 + Math.random() * 0.22, tPeak: 5000 + Math.random() * 3000, t: 0 });
const INITIAL: Round = { ceiling: 0.9, tPeak: 6000, t: 0 };

function offerAt(r: Round): number {
  const base = r.t <= r.tPeak ? Math.pow(r.t / r.tPeak, 0.8) : 1 - 0.6 * ((r.t - r.tPeak) / 3000);
  const jitter = 0.035 * Math.sin(r.t / 170) + 0.025 * Math.sin(r.t / 410);
  return clamp(r.ceiling * (base + jitter), 0, r.ceiling);
}

export function MarketExit(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const fl = FLAVS[flavourOf(industry)] ?? DEFAULT;
  const round = useRef<Round>(INITIAL);
  const clock = useRef(0);
  const phase = useRef<"run" | "sold" | "walked">("run");
  const until = useRef(0);
  const [status, setStatus] = useState("");
  const [, setV] = useState(0);
  const { bursts, spawn } = useBursts(reducedMotion);
  const speed = assist === 2 ? 0.5 : 1;
  const sweetLow = 1 - 0.12 * (assist === 1 ? 1.5 : 1) * pm;

  const fraction = () => clamp(offerAt(round.current) / round.current.ceiling, 0, 1);
  const patience = () => {
    const end = round.current.tPeak + END_AFTER_PEAK;
    return clamp(1 - Math.pow(round.current.t / end, 2), 0, 1);
  };

  useFrame((dt) => {
    clock.current += dt;
    if (phase.current === "run") {
      round.current = { ...round.current, t: round.current.t + dt * speed };
      if (patience() <= 0) {
        phase.current = "walked";
        until.current = clock.current + COOLDOWN_MS;
        setStatus(fl === DEFAULT ? "The buyer walked" : fl.moods[3]);
      }
    } else if (clock.current >= until.current) {
      round.current = newRound();
      phase.current = "run";
      setStatus("");
    }
    setV((v) => v + 1);
  });

  const sell = () => {
    if (disabled || phase.current !== "run") return;
    const f = fraction();
    const sweet = f >= sweetLow;
    const q = sweet ? Math.max(f, 0.95) : clamp(f, 0.05, 1);
    phase.current = "sold";
    until.current = clock.current + COOLDOWN_MS;
    spawn(50, 40, sweet ? "spark" : "dust");
    setStatus(sweet ? `Sold at the top: ${Math.round(q * 100)}%` : `Sold at ${Math.round(q * 100)}% of the best price`);
    onAction({ quality: q, meta: makeMeta(assist, sweet) });
  };

  useEdge(input.spacePresses, !disabled, sell);

  const f = phase.current === "run" ? fraction() : 0;
  const pat = phase.current === "run" ? patience() : 0;
  const mood = pat > 0.66 ? fl.moods[0] : pat > 0.33 ? fl.moods[1] : pat > 0.1 ? fl.moods[2] : fl.moods[3];

  return (
    <McShell industry={industry} archetype="market_exit" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={fl.help} status={status}>
      <div className="up-mg-market">
        <Art kind={fl.art} className="up-mg-market-item" />
        <div className="up-mg-gauges">
          <div className="up-mg-gauge-row">
            <span className="up-mg-gauge-label">{fl.offer} {Math.round(f * 100)}%</span>
            <div className="up-mg-bar up-mg-offer" role="meter" aria-label={fl.offer} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f * 100)}>
              <div className="up-mg-sweet" style={{ left: `${sweetLow * 100}%`, right: 0 }} />
              <div className="up-mg-bar-fill" style={{ width: `${f * 100}%` }} />
            </div>
          </div>
          <div className="up-mg-gauge-row">
            <span className="up-mg-gauge-label">{fl.timer}: {mood} {Math.round(pat * 100)}%</span>
            <div className="up-mg-bar up-mg-patience" role="meter" aria-label={fl.timer} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pat * 100)}>
              <div className="up-mg-bar-fill" style={{ width: `${pat * 100}%` }} />
            </div>
          </div>
          <button type="button" className="up-mg-btn" onClick={sell} disabled={phase.current !== "run"}>{fl.sell}</button>
        </div>
      </div>
      <Bursts bursts={bursts} />
    </McShell>
  );
}
