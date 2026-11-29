import { useEffect, useRef, useState } from "react";
import { maxWager } from "./jeopardyEngine";
import { formatScore, type PartProps } from "./shared";

export function DailyDoublePanel({ file, state, dispatch }: PartProps) {
  const dd = state.dailyDouble!;
  const [splash, setSplash] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setSplash(false), 1800);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!splash) input.current?.focus({ preventScroll: true });
  }, [splash]);

  if (splash) {
    return (
      <div className="dd-splash" role="status" onClick={() => setSplash(false)}>
        <span className="dd-splash-text">Daily Double!</span>
      </div>
    );
  }
  const max = maxWager(file, state.teams[dd.team]?.score ?? 0);
  return (
    <section className="dd-panel" aria-label="Daily Double">
      <p className="clue-kicker">Daily Double</p>
      <h1 className="clue-text">Who found it, and how much?</h1>
      <div className="dd-teams" role="radiogroup" aria-label="Team that found the Daily Double" data-nav-row="1">
        {state.teams.map((t, i) => (
          <button key={i} type="button" role="radio" aria-checked={dd.team === i} className={`dd-team${dd.team === i ? " is-on" : ""}`} onClick={() => dispatch({ type: "ddTeam", team: i })}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="dd-wager" data-nav-row="2">
        <label className="wager">
          <span className="meta">Wager, up to {formatScore(max)}</span>
          <input
            ref={input}
            className="input wager-input"
            type="number"
            inputMode="numeric"
            min={0}
            max={max}
            value={dd.wager === 0 ? "" : dd.wager}
            placeholder="0"
            aria-label="Wager"
            onChange={(e) => dispatch({ type: "ddWager", wager: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="clue-actions" data-nav-row="3">
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "ddLock" })}>
          Lock wager and show clue
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "backToBoard" })}>
          Back to board
        </button>
      </div>
    </section>
  );
}
