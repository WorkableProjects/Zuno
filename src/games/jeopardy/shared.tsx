import { Check, SkipForward, X } from "lucide-react";
import type { JeopardyFile } from "../../game-files/schema/jeopardy";
import { eligibleTeams, type ClueStatus, type Mark, type SessionAction, type SessionState, type Team } from "./jeopardyEngine";

export const formatScore = (n: number) => n.toLocaleString("en-US");

export interface PartProps {
  file: JeopardyFile;
  state: SessionState;
  dispatch: React.Dispatch<SessionAction>;
}

export function MarkButtons({ amount, mark, onMark, teamName, first }: { amount: number; mark: Mark; onMark: (m: Mark) => void; teamName: string; first?: boolean }) {
  return (
    <span className="marks">
      <button type="button" className={`mark mark-wrong${mark === -1 ? " is-on" : ""}`} aria-pressed={mark === -1} aria-label={`${teamName} answered wrong, take ${amount}`} onClick={() => onMark(-1)}>
        <X size={16} strokeWidth={1.5} />
        {formatScore(amount)}
      </button>
      <button type="button" className={`mark mark-right${mark === 1 ? " is-on" : ""}`} aria-pressed={mark === 1} aria-label={`${teamName} answered right, add ${amount}`} data-autofocus={first ? "" : undefined} onClick={() => onMark(1)}>
        <Check size={16} strokeWidth={1.5} />
        {formatScore(amount)}
      </button>
    </span>
  );
}

export function Members({ team }: { team: Team }) {
  return team.members.length > 0 ? <span className="members">{team.members.join(", ")}</span> : null;
}

export function TeamLabel({ team }: { team: Team }) {
  return (
    <span className="award-who">
      <span className="award-name">
        <TeamDot team={team} />
        {team.name}
      </span>
      <Members team={team} />
    </span>
  );
}

export const STATUS_LABEL: Record<ClueStatus, string> = {
  available: "Available",
  open: "Open",
  correct: "Correct",
  incorrect: "Incorrect",
  skipped: "Skipped",
};

export const CLUE_PHASE_LABEL: Record<NonNullable<SessionState["cluePhase"]>, string> = {
  revealing: "Revealing",
  buzzing: "Buzzers open",
  answering: "Answering",
  judging: "Judging",
  resolved: "Resolved",
};

export function phaseLabel(state: SessionState): string {
  if (state.paused) return "Paused";
  if (state.phase === "clue") return CLUE_PHASE_LABEL[state.cluePhase ?? "revealing"];
  return { board: "Board", clue: "Clue", final: "Final question", results: "Results" }[state.phase];
}

export function eligibleText(state: SessionState): string {
  const e = eligibleTeams(state);
  if (e.length === 0) return "No team can answer";
  if (e.length === state.teams.length) return "All teams can answer";
  return `Can answer: ${e.map((i) => state.teams[i].name).join(", ")}`;
}

export function StatusIcon({ status }: { status: ClueStatus }) {
  if (status === "correct") return <Check size={16} strokeWidth={2} className="board-used-mark" aria-hidden="true" />;
  if (status === "incorrect") return <X size={16} strokeWidth={2} className="board-used-mark" aria-hidden="true" />;
  if (status === "skipped") return <SkipForward size={16} strokeWidth={2} className="board-used-mark" aria-hidden="true" />;
  if (status === "open") return <span className="board-used-mark legend-open" aria-hidden="true" />;
  return <span className="board-used-mark legend-avail" aria-hidden="true" />;
}

export const FALLBACK_COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#db2777"];

export function TeamDot({ team, index }: { team?: Team; index?: number }) {
  if (!team) return null;
  const initials = team.initials || team.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase();
  return (
    <span className="team-dot" aria-hidden="true" style={{ background: team.color ?? FALLBACK_COLORS[(index ?? 0) % FALLBACK_COLORS.length] }}>
      {initials}
    </span>
  );
}
