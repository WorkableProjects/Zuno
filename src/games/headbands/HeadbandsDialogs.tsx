import { useState } from "react";
import { ArrowDown, ArrowUp, Check, UserMinus } from "lucide-react";
import { Dialog } from "../../components/ui/Dialog";
import { CONFIDENCE_LABELS, activePlayers, type GuessConfidence, type SessionState } from "./headbandsEngine";
import type { Dispatch } from "./hbShared";

export function OverrideDialog({ name, onConfirm, onClose }: { name: string; onConfirm: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  return (
    <Dialog title="Host override" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(reason.trim());
            close();
          }}
        >
          <h2 className="dialog-title">Mark {name} solved?</h2>
          <p className="dialog-text">This changes the score and is logged as a host override, separate from correct guesses.</p>
          <label className="field">
            <span className="setup-label">Reason (optional)</span>
            <input className="input" data-autofocus value={reason} maxLength={120} autoComplete="off" onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="dialog-actions" data-nav-row="0">
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Mark solved
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function GuessDialog({ name, onSubmit, onClose }: { name: string; onSubmit: (text: string, confidence?: GuessConfidence) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<GuessConfidence | undefined>(undefined);
  return (
    <Dialog title="Make a guess" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() === "") return;
            onSubmit(text, confidence);
            close();
          }}
        >
          <h2 className="dialog-title">{name}, who are you?</h2>
          <p className="dialog-text">Type the guess exactly. Capital letters and extra spaces do not matter.</p>
          <label className="field">
            <span className="sr-only">Your guess</span>
            <input className="input input-lg" data-autofocus value={text} maxLength={200} autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} />
          </label>
          <fieldset className="hb-confidence">
            <legend className="setup-label">How sure? (optional)</legend>
            {(Object.keys(CONFIDENCE_LABELS) as GuessConfidence[]).map((c) => (
              <button key={c} type="button" className={`btn btn-sm ${confidence === c ? "btn-primary" : "btn-secondary"}`} aria-pressed={confidence === c} onClick={() => setConfidence(confidence === c ? undefined : c)}>
                {CONFIDENCE_LABELS[c]}
              </button>
            ))}
          </fieldset>
          <div className="dialog-actions" data-nav-row="0">
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={text.trim() === ""}>
              Submit guess
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function PlayersDialog({ state, dispatch, onRemove, onClose }: { state: SessionState; dispatch: Dispatch; onRemove: (id: string) => void; onClose: () => void }) {
  const list = activePlayers(state);
  return (
    <Dialog title="Players" onClose={onClose}>
      {(close) => (
        <>
          <h2 className="dialog-title">Players</h2>
          <p className="dialog-text">Change the turn order, mark a player solved, or remove someone who left.</p>
          <ol className="hb-manage">
            {list.map((p, i) => (
              <li key={p.id} className="hb-manage-row" data-nav-row={i + 1}>
                <span className="hb-roster-name">
                  {p.name}
                  {p.solved && <span className="meta"> · Solved</span>}
                </span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${p.name} earlier`} disabled={i === 0} onClick={() => dispatch({ type: "move", playerId: p.id, by: -1 })}>
                  <ArrowUp size={16} strokeWidth={1.5} />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${p.name} later`} disabled={i === list.length - 1} onClick={() => dispatch({ type: "move", playerId: p.id, by: 1 })}>
                  <ArrowDown size={16} strokeWidth={1.5} />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Mark ${p.name} solved`} disabled={p.solved} onClick={() => dispatch({ type: "markCorrect", playerId: p.id })}>
                  <Check size={16} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => {
                    close();
                    onRemove(p.id);
                  }}
                >
                  <UserMinus size={16} strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ol>
          <div className="dialog-actions" data-nav-row="20">
            <button type="button" className="btn btn-primary" data-autofocus onClick={close}>
              Done
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
