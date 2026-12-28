import type { Player } from "../gmTypes";
/** What the scorebug does when a play ends: which event, how big, and the facts on it. Pure. */
import { NAMELESS } from "../sim/rules/fouls";
import { shortName } from "../gmPlayers";
import type { PlayRecord } from "../gmEngine";
import { clockText } from "../gmEngine";
import type { Seen } from "./bugState";
import type { NewItem } from "./eventQueue";
import { RANK } from "./eventQueue";
import { downText, plural, spotText } from "./situation";
import { countOf, currentDrive, driveOf, howText, other, playerRef, type Count, type View } from "./view";

export type BugEventKind =
  | "touchdown" | "defensive-touchdown" | "return-touchdown" | "safety" | "final"
  | "interception" | "fumble" | "field-goal" | "missed-field-goal" | "downs" | "ruling"
  | "first-down" | "sack" | "flag" | "timeout" | "takeover" | "red-zone" | "lead" | "point" | "no-point" | "injury" | "big-play";
export type BugEventSize = "takeover" | "panel" | "inline";

export interface BugEvent {
  kind: BugEventKind;
  size: BugEventSize;
  /** Whose event it is: the scoring side, the side that took the ball, the side flagged. */
  side: 0 | 1;
  /** The big word. */
  title: string;
  /** Who and how: "J. Barr to T. Cole, 24 yards". */
  how?: string;
  /** The drive or the situation: "8 plays, 75 yards, 4:12". */
  detail?: string;
  /** The score from before, held on the bar until the event gives it back. */
  scoreFrom?: [number, number];
  /** Longer on air than its size asks for, when there is something to read. */
  ms?: number;
  /** Whoever scored, for a package that shows him. */
  man?: Pick<Player, "id" | "first" | "last" | "pos" | "num" | "age" | "look">;
  /** The game so far, this play included. */
  count?: Count;
  /** Final only. */
  winner?: 0 | 1 | null;
}

export const EVENT_MS: Record<BugEventSize, number> = { takeover: 7400, panel: 5200, inline: 3000 };
/** How far into an event the bar starts to show the new score. */
export const REVEAL: Record<BugEventSize, number> = { takeover: 0.88, panel: 0.45, inline: 0 };

export function eventItem(e: BugEvent, speed = 1): NewItem<BugEvent> {
  const pace = speed >= 4 ? 2 : speed >= 2 ? 1.4 : 1;
  // News that has to be read is never rushed below three seconds, however fast the game is running.
  return { rank: RANK[e.size], ms: e.ms ? Math.max(3000, Math.round(e.ms / pace)) : Math.round(EVENT_MS[e.size] / pace), hold: e.size !== "inline", within: e.size === "inline" ? 6000 : undefined, payload: e };
}

/** The score the bar shows while an event is on: the old one until the reveal, then always the true one. */
export function shownScore(truth: [number, number], e: BugEvent | null, progress: number): [number, number] {
  return e?.scoreFrom && progress < REVEAL[e.size] ? e.scoreFrom : truth;
}

function driveDetail(v: View, to: Seen, r: PlayRecord): string | undefined {
  const d = currentDrive(v, to, driveOf(r));
  return d && d.plays > 1 ? `${plural(d.plays, "play")}, ${plural(d.yards, "yard")}, ${clockText(d.seconds)}` : undefined;
}

/** Events for a finished play. `at` is the snap, `to` the situation after it, `v` the game including this play. */
export function eventsFor(r: PlayRecord, at: Seen, to: Seen, v: View): BugEvent[] {
  const o = r.spec.outcome;
  const sp = r.spec.special;
  const off = r.poss;
  const def = other(off);
  const from = at.score;
  const gain: [number, number] = [to.score[0] - from[0], to.score[1] - from[1]];
  const scorer: 0 | 1 | null = gain[0] > 0 ? 0 : gain[1] > 0 ? 1 : null;
  const out: BugEvent[] = [];
  const how = howText(r);

  if (scorer !== null && gain[scorer] === 6) {
    const kind = sp ? "return-touchdown" : scorer === off ? "touchdown" : "defensive-touchdown";
    const id = kind === "defensive-touchdown" ? r.spec.defPlayers[o.defenderIdx ?? -1]?.id : kind === "return-touchdown" ? r.spec.defPlayers[0]?.id : r.spec.offPlayers[o.kind === "complete" || (o.kind === "fumble" && o.targetIdx !== undefined) ? o.targetIdx ?? -1 : o.carrierIdx ?? 6]?.id;
    const line = id !== undefined ? playerRef(v, id).line : "";
    out.push({ kind, size: "takeover", side: scorer, title: kind === "defensive-touchdown" && o.kind === "interception" ? "Pick six" : "Touchdown", how, detail: kind === "touchdown" ? driveDetail(v, to, r) : line || undefined, scoreFrom: from, ...(id !== undefined && v.players[id] ? { man: v.players[id] } : {}) });
  } else if (scorer !== null && gain[scorer] === 2 && sp !== "twopoint") {
    out.push({ kind: "safety", size: "takeover", side: scorer, title: "Safety", how: o.kind === "sack" ? how : r.spec.offPlayers[o.carrierIdx ?? 0]?.name ? `${r.spec.offPlayers[o.carrierIdx ?? 0].name} down in the end zone` : undefined, detail: `${v.teams[scorer].name} also receive the free kick`, scoreFrom: from });
  } else if (o.kind === "penalty") {
    // The play did not count. The flag below is the whole story.
  } else if (sp === "fg") {
    out.push(o.good
      ? { kind: "field-goal", size: "panel", side: off, title: "Field goal", how, scoreFrom: from }
      : { kind: "missed-field-goal", size: "panel", side: def, title: "No good", how, detail: `${v.teams[def].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}` });
  } else if (sp === "pat" || sp === "twopoint") {
    out.push(o.good
      ? { kind: "point", size: "inline", side: off, title: sp === "pat" ? "Extra point good" : "Two-point try good", scoreFrom: from }
      : { kind: "no-point", size: "inline", side: off, title: sp === "pat" ? "Extra point no good" : "Two-point try stopped" });
  } else if (o.kind === "interception") {
    out.push({ kind: "interception", size: "panel", side: def, title: "Interception", how, detail: to.periodOver || to.phase === "final" ? undefined : `${v.teams[def].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}` });
  } else if (o.kind === "fumble" && o.recoveredByDefense) {
    out.push({ kind: "fumble", size: "panel", side: def, title: "Fumble lost", how, detail: to.periodOver || to.phase === "final" ? undefined : `${v.teams[def].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}` });
  } else if (o.turnoverOnDowns) {
    out.push({ kind: "downs", size: "panel", side: def, title: "Turnover on downs", how: `Stopped on 4th & ${r.ballOn + r.dist >= 100 ? "goal" : r.dist}`, detail: to.periodOver || to.phase === "final" ? undefined : `${v.teams[def].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}` });
  } else {
    if ((o.kind === "run" || o.kind === "complete" || o.kind === "scramble") && !sp && !o.penalty && o.yards >= 20) out.push({ kind: "big-play", size: "panel", side: off, title: `${o.yards} yards`, how, detail: o.airYards && o.kind === "complete" ? `${o.airYards} in the air` : undefined, ms: 4600 });
    if (o.kind === "sack") out.push({ kind: "sack", size: "inline", side: def, title: "Sack", detail: plural(-o.yards, "yard") + " lost" });
    else if (o.firstDown && !o.penalty) out.push({ kind: "first-down", size: "inline", side: off, title: "First down" });
    const open = to.phase === "play" && !to.periodOver;
    if (open && to.poss !== off && sp) out.push({ kind: "takeover", size: "inline", side: to.poss, title: `${v.teams[to.poss].abbr} ball` });
    if (open && to.poss === off && !sp && to.ballOn >= 80 && at.ballOn < 80) out.push({ kind: "red-zone", size: "inline", side: off, title: "Red zone" });
  }
  // The referee last: what was called, or that it was waved away.
  if (o.penalty && !o.penalty.waved) out.push(flagEvent(o.penalty, o.penalty.on === "off" ? off : def, to, v, sp === "kickoff" || sp === "punt"));
  else if (o.declined) {
    const side = o.declined.on === "off" ? off : def;
    out.push({ kind: "flag", size: "takeover", ms: 3600, side, title: "Flag declined", how: `${o.declined.name}, ${v.teams[side].name}`, detail: o.penalty?.waved ? "Same down, same place" : "The play stands" });
  }
  // A new leader is news of its own, once the points are on the board.
  if (scorer !== null) {
    const lead = (s: [number, number]) => (s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : null);
    const now = lead(to.score);
    if (now !== null && now !== lead(from) && to.phase !== "final" && from[0] + from[1] > 0) out.push({ kind: "lead", size: "inline", side: now, title: `${v.teams[now].abbr} lead by ${Math.abs(to.score[0] - to.score[1])}` });
  }
  const count = out.length ? countOf(v.plays) : undefined;
  return out.map((e) => ({ ...e, count }));
}

/** A flag: what it was, who did it, what it costs and where that leaves the offense. */
function flagEvent(pen: NonNullable<PlayRecord["spec"]["outcome"]["penalty"]>, side: 0 | 1, to: Seen, v: View, kick: boolean): BugEvent {
  const open = to.phase === "play" && !to.periodOver;
  if (pen.offset) return { kind: "flag", size: "takeover", ms: 4600, side, title: "Offsetting penalties", how: `${pen.name}, ${v.teams[side].name}. ${pen.offset.name}, ${v.teams[other(side)].name}`, detail: `The down is replayed${open ? `. ${downText(to)}` : ""}` };
  return {
    kind: "flag", size: "takeover", ms: 4600, side, title: "Flag on the play",
    how: `${pen.name}${pen.by !== undefined && !NAMELESS.has(pen.name) && v.players[pen.by] ? `, ${shortName(v.players[pen.by])}` : ""}, ${v.teams[side].name}`,
    detail: [pen.yards === 0 && kick ? "" : `${plural(Math.abs(pen.yards), "yard")}${pen.after ? (pen.later ? " on the kickoff" : kick ? " from the spot" : pen.on === "off" ? " after the play" : " added to the play") : ""}${pen.lossOfDown ? " and loss of down" : ""}${pen.autoFirst ? ", first down" : ""}`, open ? (kick && pen.after ? `${v.teams[to.poss].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}` : `Now ${downText(to)}`) : ""].filter(Boolean).join(". "),
  };
}
/** Players hurt on the last play: who, what, and how long he is expected to miss. */
export function injuryEvents(list: View["injuries"], v: View): BugEvent[] {
  return list.flatMap((x) => {
    const p = v.players[x.playerId];
    if (!p) return [];
    return [{ kind: "injury" as const, size: "takeover" as const, ms: 5000, side: p.teamId === v.teams[0].id ? (0 as const) : (1 as const), title: "Injury on the play", how: `${p.pos} ${p.first} ${p.last}: ${x.name.toLowerCase()}`, detail: x.weeks >= 18 ? "Out for the season" : `Out today. Expected back in ${plural(x.weeks, "week")}` }];
  });
}

export function finalEvent(seen: Seen, v: View): BugEvent {
  const [h, a] = seen.score;
  const winner = h > a ? 0 : a > h ? 1 : null;
  return { kind: "final", size: "takeover", side: winner ?? 0, winner, title: seen.quarter > 4 ? "Final in overtime" : "Final", how: winner === null ? "The game ends in a tie" : `${v.teams[winner].city} ${v.teams[winner].name} win` };
}

export const timeoutEvent = (side: 0 | 1, left: number, v: View): BugEvent => ({ kind: "timeout", size: "inline", side, title: `${v.teams[side].abbr} timeout`, detail: left === 0 ? "none left" : `${left} left` });
/** A star catching fire, or cooling off. */
export const takeoverEvent = (on: boolean, player: string, name: string, text: string, side: 0 | 1): BugEvent => ({ kind: "ruling", size: "panel", side, title: on ? `${player}: ${name}` : `${player} cools off`, detail: text });
export const rulingEvent = (title: string, text: string, side: 0 | 1): BugEvent => ({ kind: "ruling", size: "panel", side, title, detail: text });

