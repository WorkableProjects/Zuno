import type { JeopardyFile } from "../../game-files/schema/jeopardy";
import { findQuestion, matchReport, winners, type SessionState } from "./jeopardyEngine";
import { TeamDot, formatScore } from "./shared";

export function MatchReportView({ file, state }: { file: JeopardyFile; state: SessionState }) {
  const r = matchReport(file, state);
  const win = winners(state.teams);
  const catTitle = (id: string | null) => file.content.categories.find((c) => c.id === id)?.title ?? "—";
  const clueName = (cid: string, qid: string) => {
    const q = findQuestion(file, cid, qid);
    return `${catTitle(cid)} ${q?.value ?? ""}`;
  };
  return (
    <section className="match-report card" aria-label="Match report">
      <h2 className="section-title">Match report</h2>
      <p className="meta">
        {win.length > 1 ? `Shared win: ${win.map((i) => state.teams[i].name).join(" and ")}. ` : r.bestTeam !== null ? `Best team: ${state.teams[r.bestTeam].name}. ` : ""}
        {r.answered} of {r.totalClues} clues answered right. {r.missed.length} missed or skipped.
      </p>
      <ul className="report-list">
        {r.strengths.map((s) => (
          <li key={s.team}>
            <TeamDot team={state.teams[s.team]} index={s.team} /> {state.teams[s.team].name}: strongest category {catTitle(s.categoryId)}
            {s.points > 0 ? ` (${formatScore(s.points)} points)` : ""}
          </li>
        ))}
      </ul>
      {r.missed.length > 0 && (
        <details>
          <summary>Missed clues</summary>
          <ul className="report-list">
            {r.missed.map((m) => (
              <li key={m.questionId}>{clueName(m.categoryId, m.questionId)}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
