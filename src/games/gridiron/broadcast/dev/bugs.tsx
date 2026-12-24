/** ?bugs&net=<id>&theme=<id>&w=1000 : one network's scorebug in every state it can rest in, stacked on one page. &calling folds it for the play picker. */
import type { Career, Team } from "../../gmTypes";
import { bugState, type Seen } from "../bugState";
import type { BugInfo } from "../bugLine";
import type { BugEvent } from "../bugEvents";
import { Scorebug, themeVars } from "../Scorebug";
import { matchupColors } from "../situation";
import { conditions, type Theme } from "../themes";

const base: Seen = { quarter: 1, clock: 430, down: 1, dist: 10, ballOn: 30, poss: 0, phase: "play", score: [0, 7], timeouts: [3, 3], challenges: [2, 2], perHalf: 3, periodOver: false } as Seen;
const facts: BugInfo = { last: null, from: 12, lines: [{ key: "qb", tag: "E. Tolliver", text: "1 of 3, 6 yds", side: 0 }] as BugInfo["lines"] };
const none: BugInfo = { last: null, from: 12, lines: [] };
const STATES: Array<{ name: string; seen: Partial<Seen>; pc?: number | null; info?: BugInfo; e?: Partial<BugEvent>; flag?: boolean }> = [
  { name: "home has it", seen: {}, pc: 22, info: none },
  { name: "away has it, fact", seen: { poss: 1, down: 3, dist: 12, ballOn: 46 }, pc: 4, info: facts },
  { name: "big score, last play", seen: { quarter: 4, clock: 754, score: [38, 41], down: 4, dist: 1, ballOn: 97, timeouts: [1, 0] }, pc: 12, info: { ...facts, last: { label: "Sack, loss of 8", tone: "loss" } as never } },
  { name: "kickoff", seen: { phase: "kickoff", score: [10, 17] }, pc: null },
  { name: "flag", seen: { poss: 1 }, pc: 18, flag: true, info: none },
  { name: "inline news", seen: { poss: 1, score: [14, 10] }, pc: 30, e: { kind: "timeout" as never, size: "inline", side: 0, title: "Timeout Blizzard", detail: "2 left" }, info: none },
  { name: "final", seen: { phase: "final", quarter: 4, clock: 0, score: [24, 13] }, pc: null },
];

export function bugs(c: Career, theme: Theme, q: URLSearchParams) {
  const teams: [Team, Team] = [c.teams[Number(q.get("home") ?? 0)], c.teams[Number(q.get("away") ?? 1)]];
  const w = Number(q.get("w") ?? 1000), h = Number(q.get("h") ?? (theme.net === "classic" && !q.has("calling") ? 270 : 210));
  return (
    <div className="gr-app" style={{ padding: 0 }}>
      {STATES.map((s, i) => (
        <div key={s.name} className="gd" data-net={theme.net} data-calling={q.has("calling") || undefined} style={{ ...themeVars(theme), display: "grid", position: "relative", width: w, height: h, minHeight: 0, background: "#2c6b39", overflow: "hidden", borderBottom: "1px solid #000" }}>
          <Scorebug bug={bugState({ seen: { ...base, ...s.seen }, teams, records: ["4-2", "10-3"], playClock: s.pc ?? null })} teams={teams} colors={matchupColors(teams[0], teams[1])} theme={theme} cond={conditions("Clear", 5, 1)} info={s.info} flag={s.flag} reduced={false}
            event={s.e ? { id: i, ms: 600000, hold: false, rank: 0, queuedAt: 0, payload: s.e as BugEvent } as never : null} />
          <small style={{ position: "absolute", right: 6, top: 4, color: "#fff", font: "12px sans-serif" }}>{s.name}</small>
        </div>
      ))}
    </div>
  );
}
