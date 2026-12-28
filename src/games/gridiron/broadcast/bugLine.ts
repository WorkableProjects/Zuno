/** The line under the scorebug: what the drive has done, who is doing it, and what the numbers say about this down. Pure. */
import { clockText } from "../gmEngine";
import type { Seen } from "./bugState";
import { plural, type Tone } from "./situation";
import { currentDrive, leaderIn, other, redZone, thirdDown, type View, countOf, type Count } from "./view";

export interface BugLine {
  key: string;
  /** What or who it is about, set heavier. */
  tag: string;
  text: string;
  side?: 0 | 1;
}
export interface BugInfo {
  lines: BugLine[];
  /** The play that has just ended, shown first. */
  last: { label: string; tone: Tone } | null;
  /** Where this drive began, 0 to 100 from the offense's own goal line. Null when there is no drive to draw. */
  from: number | null;
  count?: Count;
}

export function bugInfo(v: View, seen: Seen, last: BugInfo["last"]): BugInfo {
  const lines: BugLine[] = [];
  if (seen.phase === "final" || !v.plays.length) return { lines, last: null, from: null, count: countOf(v.plays) };
  const o = seen.poss, d = other(o), live = seen.phase === "play" && !seen.periodOver;
  const drive = currentDrive(v, seen);
  const mine = drive && !drive.result && drive.side === o ? drive : null;
  const rate = (x: { made: number; of: number }) => `${x.made} of ${x.of}`;
  if (live && mine && mine.plays > 0) lines.push({ key: "drive", tag: "This drive", text: `${plural(mine.plays, "play")}, ${plural(mine.yards, "yard")}, ${clockText(mine.seconds)}`, side: o });
  // The down in front of them comes before anybody's totals.
  const third = thirdDown(v, o);
  if (live && seen.down === 3 && third.of > 1) lines.push({ key: "third", tag: `${v.teams[o].abbr} on 3rd down`, text: rate(third), side: o });
  const red = redZone(v, o);
  if (live && seen.ballOn >= 80 && red.of > 1) lines.push({ key: "red", tag: `${v.teams[o].abbr} in the red zone`, text: `${rate(red)} for touchdowns`, side: o });
  for (const [key, stat] of [["qb", "pAtt"], ["run", "rYds"], ["catch", "recYds"]] as const) {
    const p = leaderIn(v, o, stat);
    if (p?.line) lines.push({ key: `${key}${o}`, tag: p.name, text: p.line, side: o });
  }
  const stopper = leaderIn(v, d, "tkl");
  if (stopper?.line) lines.push({ key: `def${d}`, tag: stopper.name, text: stopper.line, side: d });
  const wp = v.plays[v.plays.length - 1].wp;
  if (v.plays.length > 12) lines.push({ key: "wp", tag: `${v.teams[wp >= 0.5 ? 0 : 1].abbr} win probability`, text: `${Math.min(99, Math.max(1, Math.round(Math.max(wp, 1 - wp) * 100)))}%`, side: wp >= 0.5 ? 0 : 1 });
  const seenKeys = new Set<string>();
  return { lines: lines.filter((l) => !seenKeys.has(l.tag) && seenKeys.add(l.tag)), last, from: live && mine ? mine.start : null, count: countOf(v.plays) };
}
