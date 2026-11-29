import { useEffect, useState } from "react";
import { Flag, Trophy } from "lucide-react";
import { categoryProgress, clueStatus, finalAvailable, totalClues, type ClueStatus } from "./jeopardyEngine";
import { STATUS_LABEL, StatusIcon, type PartProps } from "./shared";

/** Games whose board has already been dealt once; later returns to the board skip the deal. */
const dealt = new WeakSet<object>();

/** Next cell for an arrow key on a board where some cells are gaps or already played. Returns null when nothing is reachable. */
export function nextBoardCell(key: string, r: number, c: number, cols: number, rows: number, enabled: (r: number, c: number) => boolean): [number, number] | null {
  const dr = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
  const dc = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (!dr && !dc) return null;
  let rr = r + dr;
  let cc = c + dc;
  while (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
    if (enabled(rr, cc)) return [rr, cc];
    rr += dr;
    cc += dc;
  }
  return null;
}

export function Board({ file, state, dispatch }: PartProps) {
  const [deal] = useState(() => !dealt.has(file));
  useEffect(() => {
    dealt.add(file);
  }, [file]);
  const categories = file.content.categories;
  const rows = Math.max(...categories.map((c) => c.questions.length));
  const allUsed = state.used.length >= totalClues(file);
  const tiebreakMode = file.content.finalJeopardy.mode === "tiebreaker";
  let focusGiven = false;
  const enabled = (r: number, c: number) => {
    const q = categories[c]?.questions[r];
    return !!q && !state.used.includes(q.id);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
    if (!el || e.ctrlKey || e.metaKey || e.altKey) return;
    const [r, c] = el.dataset.cell!.split(",").map(Number);
    const next = nextBoardCell(e.key, r, c, categories.length, rows, enabled);
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.querySelector<HTMLElement>(`[data-cell="${next[0]},${next[1]}"]`)?.focus();
  };

  return (
    <div className={`board-wrap${deal ? " is-dealing" : ""}`}>
      <div className="board" role="grid" aria-label="Game board" onKeyDown={onKeyDown} style={{ "--cols": categories.length, "--rows": rows } as React.CSSProperties}>
        <div className="board-row board-head-row" role="row">
          {categories.map((c) => {
            const p = categoryProgress(file, state, c.id);
            return (
              <div key={c.id} className="board-head" role="columnheader">
                <span>{c.title}</span>
                <span className="board-progress" aria-label={`${p.played} of ${p.total} played`}>
                  {p.played}/{p.total}
                </span>
              </div>
            );
          })}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="board-row" role="row">
            {categories.map((c) => {
              const q = c.questions[r];
              if (!q) return <div key={c.id} className="board-gap" role="gridcell" />;
              const used = state.used.includes(q.id);
              const status = clueStatus(state, q.id);
              const autofocus = !used && !focusGiven;
              if (autofocus) focusGiven = true;
              return (
                <div key={c.id} role="gridcell" className="board-slot" style={{ "--r": r, "--c": categories.indexOf(c) } as React.CSSProperties}>
                  <button
                    type="button"
                    className={`board-cell is-${status}${used ? " is-used" : ""}`}
                    data-nav-row={r + 1}
                    data-cell={`${r},${categories.indexOf(c)}`}
                    data-autofocus={autofocus ? "" : undefined}
                    disabled={used}
                    aria-label={`${c.title}, ${q.value} points, ${STATUS_LABEL[status]}`}
                    onClick={(e) => {
                      // The clue zooms open from the cell that was picked.
                      const stage = e.currentTarget.closest<HTMLElement>(".stage");
                      if (stage) {
                        const a = e.currentTarget.getBoundingClientRect();
                        const b = stage.getBoundingClientRect();
                        const root = document.documentElement.style;
                        root.setProperty("--clue-ox", `${a.left + a.width / 2 - b.left}px`);
                        root.setProperty("--clue-oy", `${a.top + a.height / 2 - b.top}px`);
                      }
                      dispatch({ type: "open", categoryId: c.id, questionId: q.id });
                    }}
                  >
                    <span className="board-value">{q.value}</span>
                    {used && <StatusIcon status={status} />}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="board-legend" aria-label="Board legend">
        {(Object.keys(STATUS_LABEL) as ClueStatus[]).map((s) => (
          <li key={s} className={`legend-item is-${s}`}>
            <span className="legend-swatch" aria-hidden="true">
              <StatusIcon status={s} />
            </span>
            {STATUS_LABEL[s]}
          </li>
        ))}
      </ul>
      {allUsed && (
        <div className="board-done" data-nav-row="40">
          <p>Every clue has been played</p>
          {finalAvailable(file, state) ? (
            tiebreakMode ? (
              <>
                <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "startFinal" })}>
                  <Flag size={18} strokeWidth={1.5} />
                  Break the tie with the final question
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "finish" })}>
                  <Trophy size={18} strokeWidth={1.5} />
                  Show final standings
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "startFinal" })}>
                <Flag size={18} strokeWidth={1.5} />
                Start the final question
              </button>
            )
          ) : (
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "finish" })}>
              <Trophy size={18} strokeWidth={1.5} />
              Show final standings
            </button>
          )}
        </div>
      )}
    </div>
  );
}
