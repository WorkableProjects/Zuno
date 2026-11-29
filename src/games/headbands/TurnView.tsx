import { useMemo, useState } from "react";
import { Check, CircleCheck, Eye, EyeOff, Pause, Play, SkipForward, Undo2, X } from "lucide-react";
import type { HeadbandsFile } from "../../game-files/schema/headbands";
import { Notepad } from "../../components/notepad/Notepad";
import { ActivityLog } from "./ActivityLog";
import { IdentityCard } from "./IdentityCard";
import { ANSWERS, type Dispatch } from "./hbShared";
import { STATUS_LABELS, activePlayers, answerLabel, deckOf, getPlayer, nextUnsolved, passesLeft, turnPosition, type GroupAnswer, type Player, type SessionState } from "./headbandsEngine";

export function Turn({ file, state, current, dispatch, notesId, onGuess }: { file: HeadbandsFile; state: SessionState; current: Player; dispatch: Dispatch; notesId: string; onGuess: () => void }) {
  const deck = useMemo(() => deckOf(file.content.identities), [file]);
  const [question, setQuestion] = useState("");
  const { index, total } = turnPosition(state);
  const upNext = getPlayer(state, nextUnsolved(state, state.current));
  const identity = deck.get(current.identityId);
  const mine = state.history.filter((h) => h.playerId === current.id);
  const feedback = state.lastGuess && state.lastGuess.playerId === current.id ? state.lastGuess : null;
  const busy = state.paused || feedback !== null;
  const left = passesLeft(state, current);
  const lastOne = activePlayers(state).filter((p) => !p.solved).length === 0;
  const pending = state.pending?.playerId === current.id ? state.pending.question : null;
  const waiting = pending !== null;
  const nameOf = (id: string) => getPlayer(state, id)?.name ?? "Someone";

  const ask = (answer: GroupAnswer) => {
    dispatch({ type: "ask", question, answer });
    setQuestion("");
  };

  return (
    <div className="hb-turn">
      <section className="hb-main" aria-label="Current turn">
        {state.duplicateRejected && (
          <p className="hb-notice" role="alert">
            That question was already asked. Ask something new.
          </p>
        )}
        <div className="hb-turn-head ru-turn" key={`${state.turn}-${current.id}`}>
          <p className="meta">
            Turn {state.turn} · Player {index} of {total}
          </p>
          <h1 className="hb-name">{current.name}</h1>
        </div>

        <div className="hb-card-area">
          {state.paused ? (
            <div className="hb-cover" role="status">
              <Pause size={28} strokeWidth={1.5} />
              <p className="hb-cover-title">Paused</p>
              <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "resume" })}>
                <Play size={18} strokeWidth={1.5} />
                Resume
              </button>
            </div>
          ) : feedback?.correct ? (
            <div className="hb-feedback is-right ru-win" role="status">
              <p className="hb-feedback-title">
                <CircleCheck size={22} strokeWidth={1.5} />
                {current.name} got it{current.byHost ? ", accepted by the host" : ""}
              </p>
              {identity && <IdentityCard identity={identity} mode={state.mode} size="md" />}
              <div className="hb-feedback-actions" data-nav-row="1">
                {state.undo && (
                  <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "undoOverride" })}>
                    <Undo2 size={18} strokeWidth={1.5} />
                    Undo
                  </button>
                )}
                <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "continue" })}>
                  {lastOne ? "See the results" : upNext ? `Next: ${upNext.name}` : "Next player"}
                </button>
              </div>
            </div>
          ) : feedback ? (
            <div className="hb-feedback is-wrong ru-reveal" role="status">
              <p className="hb-feedback-title">
                <X size={22} strokeWidth={1.5} />
                Not quite
              </p>
              <p className="hb-feedback-text">
                “{feedback.guess}” is not it.{state.rules.unlimitedGuesses ? " Keep going." : " The turn passes on."}
              </p>
              <div className="hb-feedback-actions" data-nav-row="1">
                <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "markCorrect" })}>
                  <Check size={18} strokeWidth={1.5} />
                  Host: accept this guess
                </button>
                <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "continue" })}>
                  {state.rules.unlimitedGuesses ? "Back to the turn" : upNext && upNext.id !== current.id ? `Next: ${upNext.name}` : "Next turn"}
                </button>
              </div>
            </div>
          ) : !state.cardVisible ? (
            <div className="hb-cover">
              <EyeOff size={28} strokeWidth={1.5} />
              <p className="hb-cover-title">Keep your own identity hidden from yourself.</p>
              <p className="hb-cover-text">
                {current.name}, look away from the screen, or hold the device facing the group. Then show the card.
              </p>
              <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "showCard" })}>
                <Eye size={18} strokeWidth={1.5} />
                Show card to the group
              </button>
            </div>
          ) : (
            <div className="hb-shown ru-flip" key={current.id}>
              {identity && <IdentityCard identity={identity} mode={state.mode} />}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => dispatch({ type: "hideCard" })}>
                <EyeOff size={16} strokeWidth={1.5} />
                Hide card
              </button>
            </div>
          )}
        </div>

        <div className="hb-ask card">
          {waiting && (
            <p className="hb-pending ru-reveal" role="status" key={pending ?? ""}>
              <span className="meta">{current.name} asks</span>
              <span className="hb-pending-q">{pending ? `“${pending}”` : "Out loud"}</span>
            </p>
          )}
          <label className="field">
            <span className="field-label">{waiting ? "Or type a different question" : `${current.name} asks`}</span>
            <input
              className="input"
              value={question}
              maxLength={200}
              disabled={busy}
              placeholder="Am I something you can eat? (optional)"
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </label>
          <div className="hb-answers" role="group" aria-label="The group answers" data-nav-row="2">
            {ANSWERS.map(([value, label]) => (
              <button key={value} type="button" className={`btn hb-answer hb-answer-${value}`} disabled={busy} data-autofocus={state.cardVisible && !busy && value === "yes" ? "" : undefined} onClick={() => ask(value)}>
                {label}
              </button>
            ))}
            <button type="button" className="btn btn-primary hb-guess" disabled={busy} onClick={onGuess}>
              Make a guess
            </button>
          </div>
          <p className="field-hint">
            {state.rules.continueAfterYes ? "A Yes keeps the turn; a No passes it." : "Each answer passes the turn."} Not sure lets {current.name} ask again. Typing the question is optional.
          </p>
        </div>

        <div className="hb-host" data-nav-row="3" aria-label="Host controls" role="group">
          <span className="meta">Host</span>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy || left === 0} onClick={() => dispatch({ type: "skip" })}>
            <SkipForward size={16} strokeWidth={1.5} />
            {left === 0 ? "No passes left" : Number.isFinite(left) ? `Skip turn (${left} left)` : "Skip turn"}
          </button>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => dispatch({ type: "markCorrect" })}>
            <Check size={16} strokeWidth={1.5} />
            Mark solved
          </button>
          {state.undo && !feedback && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "undoOverride" })}>
              <Undo2 size={16} strokeWidth={1.5} />
              Undo last override
            </button>
          )}
        </div>
      </section>

      <aside className="hb-side" aria-label="Players and questions">
        <section className="card hb-side-block">
          <h2 className="aside-title">Players</h2>
          <ol className="hb-roster">
            {activePlayers(state).map((p) => (
              <li key={p.id} className={`hb-roster-row${p.id === current.id ? " is-current" : ""}${p.solved ? " is-solved" : ""}`}>
                <span className="hb-roster-name">{p.name}</span>
                <span className="hb-roster-status">
                  {p.solved ? (
                    <>
                      <CircleCheck size={14} strokeWidth={1.5} /> Solved
                    </>
                  ) : p.id === current.id ? (
                    `Asking now · ${p.questions}Q`
                  ) : (
                    `${STATUS_LABELS[p.status ?? "assigned"]} · ${p.questions}Q · ${p.guesses}G${p.passes ? ` · ${p.passes} passed` : ""}`
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card hb-side-block">
          <h2 className="aside-title">Activity</h2>
          <ActivityLog log={state.log} nameOf={nameOf} limit={30} />
        </section>
        <Notepad storageKey={`zuno.hb.notes.local.${notesId}`} me="" players={activePlayers(state)} className="card hb-side-block" />
        <section className="card hb-side-block">
          <h2 className="aside-title">{current.name}’s answers so far</h2>
          {mine.length === 0 ? (
            <p className="meta">No questions recorded yet.</p>
          ) : (
            <ol className="hb-history">
              {mine.map((h, i) => (
                <li key={i}>
                  <span className={`hb-pill ru-badge hb-pill-${h.answer}`}>{answerLabel(h.answer)}</span>
                  <span className="hb-history-q">{h.question || "Asked out loud"}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}
