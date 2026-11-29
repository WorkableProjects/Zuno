import { useMemo } from "react";
import { CircleCheck, Eye, RotateCcw, X } from "lucide-react";
import type { HeadbandsFile } from "../../game-files/schema/headbands";
import { playSfx } from "../../lib/sfx";
import { ActivityLog } from "./ActivityLog";
import { IdentityCard } from "./IdentityCard";
import { activePlayers, deckOf, formatDuration, getPlayer, recapRows, type SessionState } from "./headbandsEngine";

export function Recap({ file, state, onReveal, onAgain, onExit }: { file: HeadbandsFile; state: SessionState; onReveal: () => void; onAgain: () => void; onExit: () => void }) {
  const deck = useMemo(() => deckOf(file.content.identities), [file]);
  const players = activePlayers(state);
  const hidden = players.some((p) => !p.solved) && !state.revealed;
  const everyone = players.every((p) => p.solved);
  const rows = recapRows(state);
  return (
    <div className="hb-recap">
      <div className="hb-recap-head">
        <p className="meta">{file.metadata.title}</p>
        <h1 className={`page-title ru-reveal${everyone ? " ru-win" : ""}`}>{everyone ? "Everyone solved" : state.endedEarly ? "Game ended" : "Game over"}</h1>
        <p className="page-lede">
          {players.filter((p) => p.solved).length} of {players.length} players found their identity.
        </p>
      </div>
      <ol className="hb-recap-list">
        {players.map((p, i) => {
          const identity = deck.get(p.identityId);
          const show = p.solved || state.revealed;
          return (
            <li key={p.id} className={`hb-recap-row card ru-deal${p.solved ? " is-solved" : ""}`} style={{ "--i": i } as React.CSSProperties}>
              <div className="hb-recap-who">
                <p className="hb-recap-name">{p.name}</p>
                <p className="hb-recap-status">
                  {p.solved ? (
                    <>
                      <CircleCheck size={16} strokeWidth={1.5} /> Solved{p.byHost ? " (host)" : ""}
                    </>
                  ) : (
                    <>
                      <X size={16} strokeWidth={1.5} /> Not solved
                    </>
                  )}
                </p>
                <p className="meta">
                  {p.questions} {p.questions === 1 ? "question" : "questions"} · {p.guesses} {p.guesses === 1 ? "guess" : "guesses"}
                </p>
                <p className="meta hb-recap-stats">
                  {rows[i].seconds !== null ? `Solved in ${formatDuration(rows[i].seconds!)}` : "No time recorded"} · {rows[i].passes} {rows[i].passes === 1 ? "pass" : "passes"} used
                </p>
              </div>
              <div className="hb-recap-card">{show && identity ? <div className="ru-flip" key="shown"><IdentityCard identity={identity} mode={state.mode} size="sm" /></div> : <span className="hb-recap-hidden">Hidden</span>}</div>
            </li>
          );
        })}
      </ol>
      {state.log.length > 0 && (
        <section className="card hb-side-block hb-recap-log">
          <h2 className="aside-title">Activity</h2>
          <ActivityLog log={state.log} nameOf={(id) => getPlayer(state, id)?.name ?? "Someone"} />
        </section>
      )}
      <div className="hb-recap-actions" data-nav-row="1">
        {hidden && (
          <button type="button" className="btn btn-secondary" onClick={() => { playSfx("reveal"); onReveal(); }}>
            <Eye size={18} strokeWidth={1.5} />
            Reveal identities
          </button>
        )}
        <button type="button" className="btn btn-primary" data-autofocus onClick={onAgain}>
          <RotateCcw size={18} strokeWidth={1.5} />
          Play again
        </button>
        <button type="button" className="btn btn-quiet" onClick={onExit}>
          Return to Zuno
        </button>
      </div>
    </div>
  );
}
