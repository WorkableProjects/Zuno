import { SkipForward } from "lucide-react";
import { ClueImage, RichText } from "../../components/ui/RichText";
import { clueAmount, eligibleTeams, findQuestion } from "./jeopardyEngine";
import type { SessionAction, SessionState } from "./jeopardyEngine";
import { DailyDoublePanel } from "./DailyDouble";
import { CLUE_PHASE_LABEL, FALLBACK_COLORS, MarkButtons, TeamDot, TeamLabel, eligibleText, formatScore, type PartProps } from "./shared";
import { Timer } from "./Timer";

export function Clue({ file, state, dispatch, timeLimitSeconds }: PartProps & { timeLimitSeconds: number }) {
  if (!state.current) return null;
  const category = file.content.categories.find((c) => c.id === state.current!.categoryId);
  const q = findQuestion(file, state.current.categoryId, state.current.questionId);
  if (!category || !q) return null;

  const dd = state.dailyDouble;
  if (dd && !dd.locked) return <DailyDoublePanel file={file} state={state} dispatch={dispatch} />;

  const limit = q.timeLimit ?? timeLimitSeconds;
  const amount = clueAmount(state, q);
  const ddTeam = dd ? state.teams[dd.team] : null;
  const awardTeams = state.teams.map((t, i) => ({ t, i })).filter(({ i }) => !dd || i === dd.team);

  return (
    <article className="clue">
      <p className="clue-kicker">
        {category.title}{" "}
        {ddTeam && dd ? (
          <span className="clue-value">
            {ddTeam.name} · wager {formatScore(dd.wager)}
          </span>
        ) : (
          <span className="clue-value">{q.value}</span>
        )}
      </p>
      <h1 className="clue-text">
        <RichText text={q.clue} />
      </h1>
      {q.clueImage && <ClueImage src={q.clueImage} alt="Clue" />}

      <p className="clue-phase meta">
        Step: {CLUE_PHASE_LABEL[state.cluePhase ?? "revealing"]} · {eligibleText(state)}
      </p>

      {!dd && !state.answerShown && <Buzzers state={state} dispatch={dispatch} />}

      {!state.answerShown ? (
        <>
          {state.buzzQueue.length > 0 && (
            <ul className="award" aria-label="Judge the answering team">
              {state.buzzQueue
                .filter((i) => state.marks[i] === 0)
                .slice(0, 1)
                .map((i) => (
                  <li key={i} className="award-row" data-nav-row={2}>
                    <TeamLabel team={state.teams[i]} />
                    <span className="award-score">{formatScore(state.teams[i].score)}</span>
                    <MarkButtons amount={amount} mark={state.marks[i]} teamName={state.teams[i].name} onMark={(mark) => dispatch({ type: "mark", team: i, mark })} />
                  </li>
                ))}
            </ul>
          )}
          <div className="clue-actions" data-nav-row="1">
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "revealAnswer" })}>
              Show answer
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "skip" })}>
              <SkipForward size={18} strokeWidth={1.5} />
              Skip clue
            </button>
            {limit > 0 && <Timer key={`${q.id}:${dd?.locked ?? ""}`} seconds={limit} paused={state.paused} />}
          </div>
        </>
      ) : (
        <div className="answer">
          <p className="answer-label">Answer</p>
          <p className="answer-text">
            <RichText text={q.answer} />
          </p>
          {q.answerImage && <ClueImage src={q.answerImage} alt="Answer" />}
          {q.explanation &&
            (state.explanationShown ? (
              <p className="answer-note">
                <RichText text={q.explanation} />
              </p>
            ) : (
              <div data-nav-row="1">
                <button type="button" className="btn btn-quiet btn-sm answer-more" onClick={() => dispatch({ type: "showExplanation" })}>
                  Show explanation
                </button>
              </div>
            ))}

          <ul className="award" aria-label="Score this clue">
            {awardTeams.map(({ t, i }, row) => (
              <li key={i} className="award-row" data-nav-row={2 + row}>
                <TeamLabel team={t} />
                <span className="award-score">{formatScore(t.score)}</span>
                <MarkButtons amount={amount} mark={state.marks[i]} teamName={t.name} first={row === 0} onMark={(mark) => dispatch({ type: "mark", team: i, mark })} />
              </li>
            ))}
          </ul>
          <div className="clue-actions" data-nav-row="30">
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "backToBoard" })}>
              Back to board
            </button>
            {!state.marks.some((m) => m !== 0) && (
              <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "skip" })}>
                <SkipForward size={18} strokeWidth={1.5} />
                No one answered
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function Buzzers({ state, dispatch }: { state: SessionState; dispatch: React.Dispatch<SessionAction> }) {
  const eligible = eligibleTeams(state);
  return (
    <div className="buzzers" data-nav-row="2">
      {state.cluePhase === "revealing" && (
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "openBuzzers" })}>
          Open buzzers
        </button>
      )}
      {state.teams.map((t, i) => {
        const pos = state.buzzQueue.indexOf(i);
        const locked = state.lockedOut.includes(i) || state.marks[i] === -1;
        return (
          <button
            key={i}
            type="button"
            className={`buzzer${pos >= 0 ? " is-buzzed" : ""}${locked ? " is-locked" : ""}`}
            style={{ "--team": t.color ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length] } as React.CSSProperties}
            disabled={!eligible.includes(i) || pos >= 0}
            aria-label={`Buzz ${t.name} (key ${i + 1})${pos >= 0 ? `, buzzed number ${pos + 1}` : ""}${locked ? ", locked out" : ""}`}
            title={`Key ${i + 1}`}
            onClick={() => dispatch({ type: "buzz", team: i })}
          >
            <TeamDot team={t} index={i} />
            <span>{t.name}</span>
            <span className="buzzer-tag">{pos >= 0 ? `#${pos + 1}` : locked ? "Locked out" : `Key ${i + 1}`}</span>
          </button>
        );
      })}
      {(state.buzzQueue.length > 0 || state.lockedOut.length > 0) && (
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "clearBuzz" })}>
          Clear buzzers
        </button>
      )}
    </div>
  );
}
