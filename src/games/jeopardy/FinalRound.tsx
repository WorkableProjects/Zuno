import { Trophy } from "lucide-react";
import { ClueImage, RichText } from "../../components/ui/RichText";
import { maxWager } from "./jeopardyEngine";
import { MarkButtons, TeamLabel, formatScore, type PartProps } from "./shared";
import { Timer } from "./Timer";

export function Final({ file, state, dispatch }: PartProps) {
  const f = file.content.finalJeopardy;
  const { step, wagers, marks, participants, tiebreaker } = state.final;
  const limit = file.settings.finalTimeLimitSeconds;
  return (
    <article className="clue">
      <p className="clue-kicker">Final question</p>
      <h1 className={step === "category" ? "clue-text" : "clue-category"}>
        <RichText text={f.category} />
      </h1>
      {step !== "category" && (
        <>
          <p className="clue-text">
            <RichText text={f.clue} />
          </p>
          {f.clueImage && <ClueImage src={f.clueImage} alt="Clue" />}
        </>
      )}

      {step === "answer" && (
        <div className="answer">
          <p className="answer-label">Answer</p>
          <p className="answer-text">
            <RichText text={f.answer} />
          </p>
          {f.answerImage && <ClueImage src={f.answerImage} alt="Answer" />}
        </div>
      )}

      {tiebreaker && <p className="final-note">Tiebreaker: a right answer adds 1 point</p>}

      <ul className="award" aria-label={step === "answer" ? "Score the final question" : "Wagers"}>
        {state.teams.map((t, i) => {
          const playing = participants.includes(i);
          return (
            <li key={i} className={`award-row${playing ? "" : " is-out"}`} data-nav-row={playing ? 2 + i : undefined}>
              <TeamLabel team={t} />
              <span className="award-score">{formatScore(t.score)}</span>
              {!playing ? null : step === "answer" ? (
                <MarkButtons amount={tiebreaker ? 1 : wagers[i]} mark={marks[i]} teamName={t.name} onMark={(mark) => dispatch({ type: "finalMark", team: i, mark })} />
              ) : tiebreaker ? null : (
                <label className="wager">
                  <span className="meta">Wager, up to {formatScore(maxWager(file, t.score))}</span>
                  <input
                    className="input wager-input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={maxWager(file, t.score)}
                    value={wagers[i] === 0 ? "" : wagers[i]}
                    placeholder="0"
                    aria-label={`${t.name} wager`}
                    onChange={(e) => dispatch({ type: "finalWager", team: i, wager: Number(e.target.value) })}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ul>

      <div className="clue-actions" data-nav-row="30">
        {step === "category" && (
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "finalNext" })}>
            Show clue
          </button>
        )}
        {step === "clue" && (
          <>
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "finalNext" })}>
              Show answer
            </button>
            {limit > 0 && <Timer key="final" seconds={limit} paused={state.paused} />}
          </>
        )}
        {step === "answer" && (
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => dispatch({ type: "finish" })}>
            <Trophy size={18} strokeWidth={1.5} />
            Show final standings
          </button>
        )}
      </div>
    </article>
  );
}
