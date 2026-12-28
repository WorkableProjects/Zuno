/** What every network's scorebug is made of: the numbers, when a score may be shown, and the fact of the moment. */
import { BOWL } from "../gmWords";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Team } from "../gmTypes";
import { REVEAL, shownScore, type BugEvent } from "./bugEvents";
import type { BugInfo } from "./bugLine";
import type { BugState } from "./bugState";
import type { QItem } from "./eventQueue";
import type { PanelColors } from "./situation";
import type { Conditions, Theme } from "./themes";

export const themeVars = (t: Theme): CSSProperties =>
  ({
    "--plate": t.plate, "--plate-ink": t.plateInk, "--plate-soft": t.plateSoft, "--ink": t.ink, "--ink-text": t.inkText, "--ink-soft": t.inkSoft, "--line": t.line, "--line-text": t.lineText,
    "--trim": t.trim, "--trim-2": t.trim2, "--flag": t.flag, "--flag-text": t.flagText, "--bc-mark-cut": t.plate,
  }) as CSSProperties;
export const panelVars = (p: PanelColors): CSSProperties => ({ "--tc": p.bg, "--tc-ink": p.ink, "--tc-trim": p.trim }) as CSSProperties;

/** Digits on drums: each one rolls to its new value. */
export function Roll({ text }: { text: string }) {
  return (
    <span className="bug-roll" aria-hidden="true">
      {[...text].map((ch, i) => {
        const n = "0123456789".indexOf(ch);
        // Keyed from the right, so "9" to "10" adds a drum instead of re-reading every digit.
        const key = text.length - i;
        return n < 0 ? (
          <span key={`s${key}`} className="roll-sep">{ch}</span>
        ) : (
          <span key={`d${key}`} className="roll-drum">
            <span className="roll-strip" style={{ transform: `translateY(${-n * 10}%)` }}>
              {"0123456789".split("").map((d) => <b key={d}>{d}</b>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** How far into the event on air we are, in the two steps the bar cares about: before and after its reveal. */
export function useReveal(item: QItem<BugEvent> | null, truth: [number, number]): { score: [number, number]; scored: 0 | 1 | null } {
  const [done, setDone] = useState(0);
  const id = item?.id ?? 0;
  useEffect(() => {
    if (!item?.payload.scoreFrom) return;
    const t = window.setTimeout(() => setDone(id), item.ms * REVEAL[item.payload.size]);
    return () => window.clearTimeout(t);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = !!item && done === id;
  return { score: shownScore(truth, item?.payload ?? null, out ? 1 : 0), scored: out ? item.payload.side : null };
}

export interface BugProps {
  bug: BugState;
  /** [home, away] */
  teams: [Team, Team];
  colors: [PanelColors, PanelColors];
  theme: Theme;
  cond: Conditions;
  event: QItem<BugEvent> | null;
  reduced: boolean;
  /** The line under the bar. Left out while the ball is live, and it folds away. */
  info?: BugInfo;
  /** A flag is down and nobody has said for what yet. */
  flag?: boolean;
  /** Set once, at the start, when the bar assembles itself on screen. */
  entering?: boolean;
}

/** How the bar itself takes the news. */
export const HIT: Partial<Record<BugEvent["kind"], "hard" | "soft" | "lead">> = { sack: "hard", interception: "hard", fumble: "hard", safety: "hard", "big-play": "soft", "first-down": "soft", "field-goal": "soft", downs: "hard", lead: "lead", takeover: "soft" };

/** The playoffs hang their name on the bar for the whole game. */
export const ROUND_TAB: Partial<Record<Theme["id"], string>> = { wildcard: "Wild Card", divisional: "Divisional", conference: "Championship", get bowl() { return BOWL; } };


/** One fact at a time, changing every few seconds. The play that just ended comes first. */
export function useFact(info: BugInfo | undefined, bug: BugState) {
  const [n, setN] = useState(0);
  const stamp = info ? `${info.last?.label ?? ""}|${bug.down}|${bug.spot}` : "";
  const items = info ? [...(info.last ? [{ key: "last", tag: info.last.label, text: "", tone: info.last.tone, side: undefined }] : []), ...info.lines.map((l) => ({ ...l, tone: undefined }))] : [];
  useEffect(() => setN(0), [stamp]);
  useEffect(() => {
    if (items.length < 2) return;
    const id = window.setTimeout(() => setN((x) => (x + 1) % items.length), n === 0 && info?.last ? 2600 : 4600);
    return () => window.clearTimeout(id);
  }, [n, stamp, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = items[Math.min(n, items.length - 1)];
  // The last words stay on it while it folds away.
  const held = useRef(now);
  if (now) held.current = now;
  return { at: now ?? held.current, open: !!now && !bug.final, items };
}
/** The drive along the field the way it is on screen, 0 to 100 from the left goal line. */
export function driveOn(info: BugInfo | undefined, bug: BugState): { from: number; ball: number; gain: number | null } | null {
  if (bug.ballX === null) return null;
  const x = (v: number) => Math.max(0, Math.min(100, v - 10));
  const start = info && info.from !== null ? (bug.dir > 0 ? 10 + info.from : 110 - info.from) : bug.ballX;
  return { from: x(start), ball: x(bug.ballX), gain: bug.gainX !== null ? x(bug.gainX) : null };
}
