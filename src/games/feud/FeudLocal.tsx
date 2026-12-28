import { feudFeats } from "../../lib/feats/party";
import { useFeats } from "../../lib/feats/useFeats";
import { useEffect, useMemo, useReducer, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { FeudFile } from "../../game-files/schema/party";
import { LocalShell, NameSetup, clampCount } from "../party/LocalBits";
import { DEFAULT_FEUD_SETTINGS } from "./feudEngine";
import { STARTER_QUESTIONS, createFeudLocal, currentQuestion, feudLocalReduce, guessingTeam, leader, type FeudLocalAction, type FeudLocalState, type LocalQuestion } from "./feudLocalState";
import { useFeudSounds } from "./useFeudSounds";
import "./feud.css";

interface Props {
  file?: FeudFile | null;
  onExit: () => void;
}

/** Survey Feud on one screen: the host reads questions, two teams guess, strikes pile up and the other team can steal. */
export function FeudLocal({ file, onExit }: Props) {
  const fromFile: LocalQuestion[] = file?.content.questions ?? [];
  const questions = fromFile.length > 0 ? fromFile : STARTER_QUESTIONS;
  const strikes = file?.settings.strikes ?? DEFAULT_FEUD_SETTINGS.strikes;
  const [names, setNames] = useState(["Team 1", "Team 2"]);
  const [rounds, setRounds] = useState(() => Math.min(5, questions.length));
  const [started, setStarted] = useState<{ names: [string, string]; questions: LocalQuestion[] } | null>(null);
  return (
    <LocalShell title="Survey Feud" accent="#2563EB" gameType="feud" confirmExit={started !== null} onExit={onExit}>
      {started ? (
        <FeudBoard key={started.names.join("|")} names={started.names} questions={started.questions} strikes={strikes} onAgain={() => setStarted(null)} onExit={onExit} />
      ) : (
        <section className="card pl-main" aria-label="Set up">
          <div className="pl-head">
            <h2 className="rpg-h">Set up the teams</h2>
          </div>
          <p className="meta">
            {fromFile.length > 0 ? `${fromFile.length} survey question${fromFile.length === 1 ? "" : "s"} in this file.` : "This file has no survey questions, so a few starter questions will be used."} {strikes} strike{strikes === 1 ? "" : "s"} per round.
          </p>
          <NameSetup label="Teams" min={2} max={2} names={names} onChange={setNames} noun="Team" />
          <label className="field">
            <span className="field-label">Questions to play (up to {questions.length})</span>
            <input className="input party-num" inputMode="numeric" value={String(rounds)} aria-label="Questions to play" onChange={(e) => setRounds(clampCount(Number(e.target.value.replace(/[^0-9]/g, "")) || 1, 1, questions.length))} />
          </label>
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={() => setStarted({ names: [names[0], names[1]], questions: shuffled(questions).slice(0, rounds) })}>
              Start the survey
            </button>
          </div>
        </section>
      )}
    </LocalShell>
  );
}

function shuffled<T>(list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function FeudBoard({ names, questions, strikes, onAgain, onExit }: { names: [string, string]; questions: LocalQuestion[]; strikes: number; onAgain: () => void; onExit: () => void }) {
  const [s, dispatch] = useFeudLocalGame(() => createFeudLocal(names, questions, strikes));
  const [text, setText] = useState("");
  const [peek, setPeek] = useState(false);
  const q = currentQuestion(s);
  const team = guessingTeam(s);
  useEffect(() => setPeek(false), [s.index]);

  // The sound hook reads the same shape the online board publishes.
  const watched = useMemo(
    () => ({
      phase: s.phase === "roundEnd" ? ("roundEnd" as const) : s.phase === "over" ? ("over" as const) : ("guess" as const),
      strikes: s.strikes,
      maxStrikes: s.maxStrikes,
      board: (q?.answers ?? []).map((a, i) => (s.revealed[i] ? { ...a, by: null } : null)),
      round: s.index + 1,
      guesser: null,
      cleared: s.cleared,
    }),
    [s, q],
  );
  useFeudSounds(watched);
  useFeats("feud", watched, null, feudFeats);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    dispatch({ type: "guess", text: t });
  };
  const ended = s.phase === "roundEnd";

  return (
    <section className="card pl-main feud-main" aria-live="polite">
      <div className="pl-head">
        <h2 className="rpg-h">{s.phase === "over" ? "Final scores" : (q?.prompt ?? "")}</h2>
        {s.phase !== "over" && (
          <span className="meta">
            Question {s.index + 1} of {s.questions.length}
          </span>
        )}
      </div>

      <ul className="pl-scores" aria-label="Team scores">
        {s.teams.map((t, i) => (
          <li key={i} className={`pl-score${(s.phase === "play" || s.phase === "steal") && team === i ? " is-on" : ""}`}>
            <span className="meta">{t.name}</span>
            <strong>{t.score}</strong>
          </li>
        ))}
      </ul>

      {s.phase !== "over" && q && (
        <>
          <div className="pl-row" aria-label="Round status">
            <span className="pl-strikes" role="img" aria-label={`${s.strikes} of ${s.maxStrikes} strikes`}>
              {Array.from({ length: s.maxStrikes }, (_, i) => (
                <span key={i} className={`pl-strike${i < s.strikes ? " is-on" : ""}`} />
              ))}
            </span>
            <span className="meta">On the table: {s.bank}</span>
          </div>
          <ol className="pl-board" aria-label="Survey board">
            {q.answers.map((a, i) => {
              const open = s.revealed[i];
              const show = open || ended;
              return (
                <li key={i} className={`pl-slot${open ? " is-open" : ""}${ended && !open ? " is-missed" : ""}`}>
                  <span className="pl-slot-n">{i + 1}</span>
                  <span className="pl-slot-text">{show ? a.text : peek ? `(${a.text})` : ""}</span>
                  <span className="pl-slot-pts">{show ? a.points : ""}</span>
                  {peek && !show && (s.phase === "play" || s.phase === "steal") && (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "reveal", index: i })}>
                      Award
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}

      {(s.phase === "play" || s.phase === "steal") && (
        <>
          <p className="meta">{s.phase === "steal" ? `${s.teams[team].name}: one chance to steal ${s.bank} points.` : `${s.teams[team].name}, what is your answer?`}</p>
          <form className="pl-row" onSubmit={submit}>
            <input className="input" style={{ flex: 1, minWidth: 180 }} value={text} maxLength={60} placeholder="Type what the team said" aria-label="The team's answer" onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
              Check answer
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "strike" })}>
              {s.phase === "steal" ? "Steal missed" : "Strike"}
            </button>
          </form>
          <div className="pl-peek">
            <button type="button" className="btn btn-quiet btn-sm" aria-pressed={peek} onClick={() => setPeek((v) => !v)}>
              {peek ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              {peek ? "Hide answers" : "Host only: show answers"}
            </button>
            <span className="meta">Use this to award an answer the typing did not match. Keep the screen turned from the teams.</span>
          </div>
        </>
      )}

      {ended && (
        <div className="pl-row">
          <p className="meta" style={{ flex: 1 }}>
            {s.winner !== null ? `${s.teams[s.winner].name} take ${s.bank} points${s.stolen ? " by stealing" : s.cleared ? " by clearing the board" : ""}.` : ""}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "next" })}>
            {s.index + 1 >= s.questions.length ? "Final scores" : "Next question"}
          </button>
        </div>
      )}

      {s.phase === "over" && (
        <>
          <p className="rpg-h">{leader(s) === null ? "It is a tie." : `${s.teams[leader(s)!].name} win!`}</p>
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={onAgain}>
              Play again
            </button>
            <button type="button" className="btn btn-quiet" onClick={onExit}>
              Return to Zuno
            </button>
          </div>
        </>
      )}
      {(s.phase === "play" || s.phase === "steal") && (
        <div className="pl-row">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "end" })}>
            End game
          </button>
        </div>
      )}
    </section>
  );
}

function useFeudLocalGame(init: () => FeudLocalState) {
  return useReducer((s: FeudLocalState, a: FeudLocalAction) => feudLocalReduce(s, a), undefined, init);
}
