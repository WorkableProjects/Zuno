/** Who does what on special teams. The coach may name a man for each job; any job without one goes by the depth chart. */
import { starters } from "./gmLeague";
import { ovr } from "./gmPlayers";
import { SPECIAL_JOBS, type Player, type SpecialJob, type Team } from "./gmTypes";

export const JOB_INFO: Record<SpecialJob, { name: string; short: string; about: string; unit: "Returns" | "Kicking" }> = {
  kr: { name: "Kick returner", short: "KR", about: "Takes kickoffs. Speed and ball carrying matter most.", unit: "Returns" },
  kr2: { name: "Second kick returner", short: "KR2", about: "Stands beside him and leads the way when the ball goes to the other man.", unit: "Returns" },
  pr: { name: "Punt returner", short: "PR", about: "Has to catch it with men running at him. Hands and agility matter most.", unit: "Returns" },
  kos: { name: "Kickoff specialist", short: "KOS", about: "Kicks off. A strong leg turns returns into touchbacks.", unit: "Kicking" },
  k: { name: "Kicker", short: "K", about: "Field goals and extra points.", unit: "Kicking" },
  p: { name: "Punter", short: "P", about: "Punts, and throws or runs on fake punts.", unit: "Kicking" },
  ls: { name: "Long snapper", short: "LS", about: "Snaps on punts, field goals and extra points.", unit: "Kicking" },
  h: { name: "Holder", short: "H", about: "Holds field goals and extra points, and runs the fakes.", unit: "Kicking" },
};
/** Two jobs one man can't do on the same play. */
const CLASH: ReadonlyArray<readonly [SpecialJob, SpecialJob]> = [["kr", "kr2"], ["k", "h"], ["k", "ls"], ["ls", "h"], ["p", "ls"]];

/** The man the coach named, if he can still play. */
export function picked(t: Pick<Team, "id" | "specialists">, job: SpecialJob, players: Record<number, Player>, fit: (p: Player) => boolean = () => true): Player | undefined {
  const p = players[t.specialists?.[job] ?? -1];
  return p && p.teamId === t.id && !p.injury && !p.ps && !p.retired && fit(p) ? p : undefined;
}
/** Who does it when the coach leaves it on Auto. The engine makes the same choice. */
export function autoPick(t: Team, job: SpecialJob, players: Record<number, Player>): Player | undefined {
  const who = (j: SpecialJob) => picked(t, j, players) ?? autoPick(t, j, players);
  switch (job) {
    case "kr": return starters(t, "KR", players, 1)[0];
    case "kr2": { const first = who("kr"); return starters(t, "KR", players, 2).find((p) => p !== first); }
    case "pr": return starters(t, "PR", players, 1)[0];
    case "kos": return who("k");
    case "k": return starters(t, "K", players, 1)[0];
    case "p": return starters(t, "P", players, 1)[0];
    case "ls": return starters(t, "LS", players, 1)[0];
    case "h": { const busy = [who("k"), who("ls")]; return starters(t, "P", players, 1).find((p) => !busy.includes(p)) ?? starters(t, "QB", players, 2).filter((p) => !busy.includes(p)).at(-1); }
  }
}
export const doing = (t: Team, job: SpecialJob, players: Record<number, Player>) => picked(t, job, players) ?? autoPick(t, job, players);

/** Names a man for a job, or gives it back to Auto. Another job he can't do at the same time goes back to Auto too: it returns which. */
export function assign(t: Team, job: SpecialJob, id: number | null): SpecialJob[] {
  const next = { ...t.specialists };
  if (id === null) delete next[job];
  else next[job] = id;
  const freed: SpecialJob[] = [];
  if (id !== null) for (const [a, b] of CLASH) {
    const o = a === job ? b : b === job ? a : null;
    if (o && next[o] === id) { delete next[o]; freed.push(o); }
  }
  if (Object.keys(next).length) t.specialists = next;
  else delete t.specialists;
  return freed;
}
/** Forget men who are gone. Hurt ones keep the job for when they are back. */
export function tidySpecialists(t: Team, players: Record<number, Player>) {
  for (const j of SPECIAL_JOBS) { const id = t.specialists?.[j]; if (id !== undefined && (players[id]?.teamId !== t.id || players[id].retired || players[id].ps)) assign(t, j, null); }
}

const mean = (...v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
/** How good he would be at it, on the usual scale. */
export function jobScore(p: Player, job: SpecialJob): number {
  const a = p.attrs;
  switch (job) {
    case "kr": return Math.round(a.spd * 0.5 + a.agi * 0.2 + a.bcv * 0.3);
    case "kr2": return Math.round(a.spd * 0.5 + a.agi * 0.2 + a.bcv * 0.2 + a.str * 0.1);
    case "pr": return Math.round(a.spd * 0.35 + a.agi * 0.3 + a.bcv * 0.15 + a.cat * 0.2);
    case "kos": return Math.round(a.kpw * 0.9 + a.kac * 0.1);
    case "k": return Math.round(mean(a.kpw, a.kac));
    case "p": return Math.round(mean(a.kpw, a.kac));
    case "ls": return p.pos === "LS" ? ovr(p) : Math.round(a.awr * 0.5 + (p.pos === "C" ? 15 : 0));
    case "h": return Math.round(mean(a.cat, a.awr) + (["P", "K", "QB"].includes(p.pos) ? 25 : 0));
  }
}
