import { Check, SkipForward, Undo2 } from "lucide-react";
import { passesLeft, type Player, type SessionState } from "./headbandsEngine";
import type { Dispatch } from "./hbShared";

/**
 * Online host controls. The host plays like everyone else, so this never shows
 * any card: only the moves a host may need to make for the table.
 */
export function HostStrip({ state, current, dispatch }: { state: SessionState; current: Player; dispatch: Dispatch }) {
  const feedback = state.lastGuess && state.lastGuess.playerId === current.id ? state.lastGuess : null;
  const busy = state.paused || feedback !== null;
  const noPasses = passesLeft(state, current) === 0;
  return (
    <div className="hb-host hb-host-strip card" data-nav-row="3" aria-label="Host controls" role="group">
      <span className="meta">Host</span>
      <button type="button" className="btn btn-quiet btn-sm" disabled={busy || noPasses} onClick={() => dispatch({ type: "skip" })}>
        <SkipForward size={16} strokeWidth={1.5} />
        {noPasses ? `${current.name} has no passes left` : `Skip ${current.name}`}
      </button>
      {feedback && !feedback.correct && (
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "markCorrect" })}>
          <Check size={16} strokeWidth={1.5} />
          Accept “{feedback.guess}”
        </button>
      )}
      {state.undo && (
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "undoOverride" })}>
          <Undo2 size={16} strokeWidth={1.5} />
          Undo last override
        </button>
      )}
    </div>
  );
}
