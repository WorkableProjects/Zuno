import { useEffect, useState } from "react";
import { isReducedMotion } from "../../lib/reducedMotion";
import type { Player, RecapEntry, ScoreEvent, Vote } from "./liarEngine";

/** How many of `count` items are shown. Counts up one per `stepMs`; with reduced motion everything shows at once. */
export function useSequentialReveal(count: number, stepMs = 650, startMs = 400): number {
  const [shown, setShown] = useState(() => (isReducedMotion() ? count : 0));
  useEffect(() => {
    if (isReducedMotion() || count === 0) {
      setShown(count);
      return;
    }
    setShown(0);
    let n = 0;
    let id = window.setTimeout(function next() {
      n++;
      setShown(n);
      if (n < count) id = window.setTimeout(next, stepMs);
    }, startMs);
    return () => window.clearTimeout(id);
  }, [count, stepMs, startMs]);
  return shown;
}

/** One line per voter, in turn order, flipped open one at a time. Anonymous games show the picks without names. */
export function VoteReveal({ voters, votes, lieIndex, anonymous = false }: { voters: Player[]; votes: Record<string, Vote>; lieIndex: number; anonymous?: boolean }) {
  const cast = voters.filter((p) => votes[p.id] !== undefined);
  const shown = useSequentialReveal(cast.length);
  return (
    <div className="liar-votes">
      <ul className="liar-vote-list" aria-label="Votes">
        {cast.map((p, i) => {
          const v = votes[p.id];
          const open = i < shown;
          const right = v === lieIndex;
          return (
            <li key={p.id} className={`liar-vote${open ? " is-open" : ""}${open && right ? " is-right" : ""}`}>
              <span>{anonymous ? `Voter ${i + 1}` : p.name}</span>
              <span>{!open ? "..." : v === "abstain" ? "Abstained" : `Statement ${v + 1}${right ? ", correct" : ""}`}</span>
            </li>
          );
        })}
      </ul>
      <p className="sr-only" aria-live="polite">{shown >= cast.length ? `All ${cast.length} votes are revealed.` : ""}</p>
    </div>
  );
}

export interface HistoryRow {
  key: string;
  label: string;
  points: Record<string, number>;
}

/** One row per scored turn with the points each player earned, oldest first. */
export function scoreHistory(scoreLog: ScoreEvent[] | undefined, recap: RecapEntry[], players: Player[]): HistoryRow[] {
  const byKey = new Map<string, { round: number; turnIndex: number; points: Record<string, number> }>();
  for (const e of scoreLog ?? []) {
    const key = `${e.round}-${e.turnIndex}`;
    const row = byKey.get(key) ?? { round: e.round, turnIndex: e.turnIndex, points: {} };
    row.points[e.playerId] = (row.points[e.playerId] ?? 0) + e.points;
    byKey.set(key, row);
  }
  const rows = [...byKey.values()].sort((a, b) => a.round - b.round || a.turnIndex - b.turnIndex);
  const name = (id: string) => players.find((p) => p.id === id)?.name;
  return rows.map((r, i) => {
    const teller = recap[i]?.storytellerId;
    return { key: `${r.round}-${r.turnIndex}`, label: `Round ${r.round + 1}, turn ${r.turnIndex + 1}${teller && name(teller) ? `: ${name(teller)}` : ""}`, points: r.points };
  });
}

/** Points per turn across the whole game, with running totals. Hidden until at least one turn has scored. */
export function ScoreHistory({ scoreLog, recap, players, totals }: { scoreLog: ScoreEvent[] | undefined; recap: RecapEntry[]; players: Player[]; totals: Record<string, number> }) {
  const rows = scoreHistory(scoreLog, recap, players);
  if (rows.length === 0) return null;
  return (
    <section className="card liar-panel liar-history" aria-label="Score history">
      <h2 className="liar-h">Score history</h2>
      <div className="liar-history-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Turn</th>
              {players.map((p) => <th key={p.id} scope="col">{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {players.map((p) => <td key={p.id}>{r.points[p.id] ? `+${r.points[p.id]}` : "0"}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {players.map((p) => <td key={p.id}>{totals[p.id] ?? 0}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
