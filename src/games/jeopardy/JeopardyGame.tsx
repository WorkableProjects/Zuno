import { jeopardyFeats } from "../../lib/feats/party";
import { useFeats } from "../../lib/feats/useFeats";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ArrowLeft, Flag, History, Pause, Play, RotateCcw, Trophy, Undo2 } from "lucide-react";
import type { JeopardyFile } from "../../game-files/schema/jeopardy";
import { ZunoMark } from "../../components/brand/Logo";
import { useEscape } from "../../components/navigation/spatialNav";
import { ConfirmDialog, Dialog } from "../../components/ui/Dialog";
import {
  createSession,
  finalAvailable,
  findQuestion,
  sessionReducer,
  tiedLeaders,
  totalClues,
  type SessionAction,
  type SessionState,
  type TeamSetup,
} from "./jeopardyEngine";
import { Board } from "./Board";
import { Clue } from "./ClueView";
import { Final } from "./FinalRound";
import { MatchReportView } from "./MatchReport";
import { Scoreboard } from "./Scoreboard";
import { CLUE_PHASE_LABEL, TeamDot, formatScore, phaseLabel } from "./shared";
import { playSfx, type Sfx } from "../../lib/sfx";
import { reportEvent } from "../../lib/achievements";
import { WinnerReveal } from "./WinnerReveal";
import "./jeopardy.css";
import { gameFontStyle } from "../gameFont";

function jeopardySound(a: SessionAction): Sfx | null {
  switch (a.type) {
    case "open":
      return "select";
    case "revealAnswer":
    case "startFinal":
      return "reveal";
    case "mark":
    case "finalMark":
      return a.mark === 1 ? "correct" : a.mark === -1 ? "wrong" : null;
    case "ddLock":
      return "turn";
    case "finish":
      return "win";
    default:
      return null;
  }
}

interface Props {
  file: JeopardyFile;
  teams: TeamSetup[];
  allowNegativeScores: boolean;
  /** Session default chosen at setup. A question's own timeLimit still wins. */
  timeLimitSeconds: number;
  onExit: () => void;
}

type Confirm = "exit" | "reset" | "end" | null;

export function JeopardyGame({ file, teams, allowNegativeScores, timeLimitSeconds, onExit }: Props) {
  const reducer = useCallback((state: SessionState, action: SessionAction) => sessionReducer(file, state, action), [file]);
  const [state, rawDispatch] = useReducer(reducer, null, () => createSession(teams, allowNegativeScores));
  const dispatch = useCallback((a: SessionAction) => {
    const sound = jeopardySound(a);
    if (sound) playSfx(sound);
    rawDispatch(a);
  }, []);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [showHistory, setShowHistory] = useState(false);
  const announce = useAnnouncer(file, state);
  const stage = useRef<HTMLDivElement>(null);

  const total = totalClues(file);
  const left = total - state.used.length;
  useFeats("jeopardy", state, null, (a, b, me, n) => jeopardyFeats(a, b, me, n, total));
  const tiebreakMode = file.content.finalJeopardy.mode === "tiebreaker";
  const canFinal = finalAvailable(file, state);
  const canBreakTie = canFinal && tiebreakMode && tiedLeaders(state.teams).length > 0;

  // Achievement moments, reported once per game.
  const reported = useRef({ cleared: false, final: false });
  useEffect(() => {
    if (!reported.current.cleared && left === 0 && total > 0) {
      reported.current.cleared = true;
      reportEvent("jeopardy", "boardCleared");
    }
    if (!reported.current.final && state.phase === "final" && state.final.step === "answer") {
      reported.current.final = true;
      reportEvent("jeopardy", "finalPlayed");
    }
  }, [left, total, state.phase, state.final.step]);

  // Move focus to the first meaningful control whenever the stage changes.
  const stageKey = `${state.phase}:${state.current?.questionId ?? ""}:${state.dailyDouble?.locked ?? ""}:${state.answerShown}:${state.final.step}`;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const target = el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>("button:not([disabled])");
    target?.focus({ preventScroll: true });
  }, [stageKey]);

  // Keyboard host controls: 1-6 buzz a team, P pauses, Ctrl/Cmd+Z undoes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: "undo" });
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "p" && state.phase !== "results") {
        dispatch({ type: state.paused ? "resume" : "pause" });
      } else if (state.phase === "clue" && /^[1-6]$/.test(e.key)) {
        const team = Number(e.key) - 1;
        if (team < state.teams.length) dispatch({ type: "buzz", team });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, state.phase, state.paused, state.teams.length]);

  useEscape(
    useCallback(() => {
      if (state.paused) dispatch({ type: "resume" });
      else if (state.phase === "clue") dispatch({ type: "backToBoard" });
      else if (state.phase === "results") onExit();
      else setConfirm("exit");
    }, [state.phase, state.paused, onExit, dispatch]),
  );

  return (
    <main className="screen game game-scope" style={{ "--game": file.appearance.accentColor, ...gameFontStyle("jeopardy") } as React.CSSProperties}>
      <header className="screen-bar game-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Exit to dashboard" onClick={() => (state.phase === "results" ? onExit() : setConfirm("exit"))}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <ZunoMark size={24} />
        <span className="screen-bar-title game-title">{file.metadata.title}</span>
        <span className="host-chip" title="You are the host">
          Host · {phaseLabel(state)}
        </span>
        <span className="screen-bar-spacer" />
        {state.phase !== "results" && (
          <>
            <button type="button" className="icon-btn" aria-label={state.paused ? "Resume game (P)" : "Pause game (P)"} title={state.paused ? "Resume game (P)" : "Pause game (P)"} onClick={() => dispatch({ type: state.paused ? "resume" : "pause" })}>
              {state.paused ? <Play size={20} strokeWidth={1.5} /> : <Pause size={20} strokeWidth={1.5} />}
            </button>
            <button type="button" className="icon-btn" aria-label="Undo last action (Ctrl+Z)" title="Undo last action (Ctrl+Z)" disabled={state.undo.length === 0} onClick={() => dispatch({ type: "undo" })}>
              <Undo2 size={20} strokeWidth={1.5} />
            </button>
            <button type="button" className="icon-btn" aria-label="Score history" title="Score history" onClick={() => setShowHistory(true)}>
              <History size={20} strokeWidth={1.5} />
            </button>
            <span className="meta game-left">
              {left} of {total} clues left
            </span>
            {canFinal && !tiebreakMode && state.phase === "board" && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => dispatch({ type: "startFinal" })}>
                <Flag size={18} strokeWidth={1.5} />
                Final question
              </button>
            )}
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirm("reset")}>
              <RotateCcw size={18} strokeWidth={1.5} />
              Restart
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirm("end")}>
              <Trophy size={18} strokeWidth={1.5} />
              End game
            </button>
          </>
        )}
      </header>

      <div className="stage" ref={stage} data-phase={state.phase} key={state.phase === "clue" ? state.current?.questionId : state.phase}>
        {state.phase === "board" && <Board file={file} state={state} dispatch={dispatch} />}
        {state.phase === "clue" && <Clue file={file} state={state} dispatch={dispatch} timeLimitSeconds={timeLimitSeconds} />}
        {state.phase === "final" && <Final file={file} state={state} dispatch={dispatch} />}
        {state.phase === "results" && (
          <WinnerReveal
            teams={state.teams}
            onAgain={() => dispatch({ type: "reset" })}
            onExit={onExit}
            onTiebreak={canFinal ? () => dispatch({ type: "startFinal" }) : undefined}
          />
        )}
        {state.phase === "results" && <MatchReportView file={file} state={state} />}
      </div>

      {state.phase !== "results" && <Scoreboard state={state} dispatch={dispatch} />}

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      {state.paused && (
        <div className="paused-overlay" role="dialog" aria-modal="true" aria-label="Game paused">
          <div className="paused-card card">
            <h2 className="dialog-title">Game paused</h2>
            <p className="dialog-text">Timers are stopped and the board is locked. Scores are kept.</p>
            <button type="button" className="btn btn-primary" autoFocus onClick={() => dispatch({ type: "resume" })}>
              <Play size={18} strokeWidth={1.5} />
              Resume
            </button>
          </div>
        </div>
      )}

      {showHistory && (
        <Dialog title="Score history" onClose={() => setShowHistory(false)}>
          {(close) => (
            <>
              <h2 className="dialog-title">Score history</h2>
              {state.history.length === 0 ? (
                <p className="dialog-text">No score changes yet.</p>
              ) : (
                <ol className="history-list">
                  {[...state.history].reverse().map((h, k) => (
                    <li key={k} className="history-row">
                      <TeamDot team={state.teams[h.team]} index={h.team} />
                      <span className="history-team">{state.teams[h.team]?.name}</span>
                      <span className={`history-delta ${h.after >= h.before ? "is-up" : "is-down"}`}>
                        {h.after >= h.before ? "+" : "−"}
                        {formatScore(Math.abs(h.after - h.before))}
                      </span>
                      <span className="history-reason">{h.reason}</span>
                      <span className="meta">→ {formatScore(h.after)}</span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="dialog-actions" data-nav-row="0">
                <button type="button" className="btn btn-secondary" disabled={state.undo.length === 0} onClick={() => dispatch({ type: "undo" })}>
                  <Undo2 size={18} strokeWidth={1.5} />
                  Undo latest
                </button>
                <button type="button" className="btn btn-primary" onClick={close}>
                  Close
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}

      {confirm === "exit" && (
        <ConfirmDialog
          title="Leave this game"
          text="Scores and progress will be lost. Your game file is not changed."
          confirmLabel="Leave game"
          danger
          onConfirm={onExit}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === "reset" && (
        <ConfirmDialog
          title="Restart the game"
          text="Every clue comes back and all scores return to zero."
          confirmLabel="Restart"
          danger
          onConfirm={() => dispatch({ type: "reset" })}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === "end" && canBreakTie && (
        <Dialog title="End the game now" onClose={() => setConfirm(null)}>
          {(close) => (
            <>
              <h2 className="dialog-title">End the game now</h2>
              <p className="dialog-text">{tiedLeaders(state.teams).length} teams are tied for the lead. You can break the tie with the final question.</p>
              <div className="dialog-actions" data-nav-row="0">
                <button type="button" className="btn btn-secondary" onClick={close}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setConfirm(null);
                    dispatch({ type: "finish" });
                  }}
                >
                  Show final standings
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-autofocus
                  onClick={() => {
                    setConfirm(null);
                    dispatch({ type: "startFinal" });
                  }}
                >
                  Break the tie with the final question
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {confirm === "end" && !canBreakTie && (
        <ConfirmDialog
          title="End the game now"
          text={left > 0 ? `${left} ${left === 1 ? "clue is" : "clues are"} still on the board. The final standings will be shown.` : "The final standings will be shown."}
          confirmLabel="End game"
          onConfirm={() => dispatch({ type: "finish" })}
          onClose={() => setConfirm(null)}
        />
      )}
    </main>
  );
}

/** Builds screen reader announcements for phase, turn, score, and reveal changes. */
function useAnnouncer(file: JeopardyFile, state: SessionState): string {
  const [message, setMessage] = useState("");
  const prev = useRef(state);
  useEffect(() => {
    const p = prev.current;
    prev.current = state;
    if (p === state) return;
    const parts: string[] = [];
    if (p.paused !== state.paused) parts.push(state.paused ? "Game paused" : "Game resumed");
    if (p.phase !== state.phase) parts.push(phaseLabel(state));
    if (state.current && p.current?.questionId !== state.current.questionId) {
      const q = findQuestion(file, state.current.categoryId, state.current.questionId);
      if (q) parts.push(`Clue for ${q.value} opened`);
    }
    if (p.cluePhase !== state.cluePhase && state.cluePhase && state.phase === "clue") parts.push(CLUE_PHASE_LABEL[state.cluePhase]);
    const first = state.buzzQueue.find((t) => !p.buzzQueue.includes(t));
    if (first !== undefined) parts.push(`${state.teams[first].name} buzzed in`);
    if (!p.answerShown && state.answerShown) parts.push("Answer revealed");
    state.teams.forEach((t, i) => {
      if (p.teams[i] && p.teams[i].score !== t.score) parts.push(`${t.name} now ${formatScore(t.score)}`);
    });
    if (parts.length) setMessage(parts.join(". "));
  }, [file, state]);
  return message;
}
