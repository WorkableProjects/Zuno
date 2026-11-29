import { useEffect, useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { teamProgress, type SessionAction, type SessionState, type Team } from "./jeopardyEngine";
import { Members, TeamDot, formatScore } from "./shared";

/** Rolls a number toward its new value over half a second (instantly when motion is off). */
function useCountUp(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const still = document.documentElement.dataset.motion === "off" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (still || start === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 550);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

function ScoreCell({ team, index, dispatch, progress }: { team: Team; index: number; dispatch: React.Dispatch<SessionAction>; progress?: { correct: number; incorrect: number } }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const shown = useCountUp(team.score);
  const prev = useRef(team.score);
  const [flash, setFlash] = useState<{ dir: "up" | "down"; n: number } | null>(null);
  useEffect(() => {
    if (team.score === prev.current) return;
    setFlash((f) => ({ dir: team.score > prev.current ? "up" : "down", n: (f?.n ?? 0) + 1 }));
    prev.current = team.score;
  }, [team.score]);
  const open = () => {
    setDraft(String(team.score));
    setEditing(true);
  };
  const n = Number(draft);
  const preview = draft.trim() !== "" && Number.isFinite(n) && n !== team.score ? n : null;
  const commit = () => {
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(n)) dispatch({ type: "setScore", team: index, score: n });
    setEditing(false);
  };
  const nudge = (delta: number) => {
    const base = Number(draft);
    setDraft(String((Number.isFinite(base) && draft.trim() !== "" ? base : team.score) + delta));
  };
  return (
    <div className="score">
      {flash && <span key={flash.n} className={`score-flash is-${flash.dir}`} aria-hidden="true" />}
      <span className="score-who">
        <span className="score-name">
          <TeamDot team={team} index={index} />
          {team.name}
        </span>
        {progress && (
          <span className="meta score-progress" aria-label={`${progress.correct} right, ${progress.incorrect} wrong`}>
            <Check size={12} strokeWidth={2} aria-hidden="true" />
            {progress.correct} <X size={12} strokeWidth={2} aria-hidden="true" />
            {progress.incorrect}
          </span>
        )}
        <Members team={team} />
      </span>
      <button type="button" className="score-edit" aria-label={`Edit ${team.name} score, now ${formatScore(team.score)}`} aria-expanded={editing} onClick={open}>
        <span className={`score-value${flash ? ` is-${flash.dir}` : ""}`} key={flash?.n ?? 0} aria-hidden="true">
          {formatScore(shown)}
        </span>
        <span className="sr-only" aria-live="polite">
          {formatScore(team.score)}
        </span>
        <Pencil size={14} strokeWidth={1.5} className="score-pencil" aria-hidden="true" />
      </button>
      {editing && (
        <div
          ref={box}
          className="score-editor"
          role="group"
          aria-label={`Edit ${team.name} score`}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) e.preventDefault();
          }}
          onBlur={(e) => {
            if (!box.current?.contains(e.relatedTarget as Node | null)) setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setEditing(false);
            } else if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
        >
          <input
            className="input score-input"
            type="number"
            inputMode="numeric"
            autoFocus
            value={draft}
            aria-label={`${team.name} score`}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value)}
          />
          <span className="score-preview meta" aria-live="polite">
            {preview === null ? "No change" : `${formatScore(team.score)} → ${formatScore(preview)} (${preview > team.score ? "+" : "−"}${formatScore(Math.abs(preview - team.score))})`}
          </span>
          <button type="button" className="btn btn-primary btn-sm" disabled={preview === null} onClick={commit}>
            Confirm
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(-100)}>
            −100
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(100)}>
            +100
          </button>
        </div>
      )}
    </div>
  );
}

export function Scoreboard({ state, dispatch }: { state: SessionState; dispatch: React.Dispatch<SessionAction> }) {
  const progress = teamProgress(state);
  return (
    <footer className="scoreboard" aria-label="Scores">
      {state.teams.map((t, i) => (
        <ScoreCell key={i} team={t} index={i} dispatch={dispatch} progress={progress[i]} />
      ))}
    </footer>
  );
}
