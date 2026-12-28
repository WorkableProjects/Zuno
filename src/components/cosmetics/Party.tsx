import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { AvatarSpec } from "../avatar/avatarData";
import { cleanCosmeticId } from "../../lib/cosmetics";
import { playSfx } from "../../lib/sfx";
import { PALS } from "./pals";
import "./party-cosmetics.css";

type Who = AvatarSpec | null | undefined;

/** Classes for a player's row: the nameplate behind it, and in a lobby the way it arrives. */
export function seatClass(avatar: Who, arriving = false): string {
  const plate = cleanCosmeticId(avatar?.plate), enter = arriving ? cleanCosmeticId(avatar?.enter) : null;
  return `${plate ? ` plate plate-${plate}` : ""}${enter ? ` enter enter-${enter}` : ""}`;
}

export type Mood = "idle" | "ready" | "win" | "out";
/** The companion by a player's picture. Unknown ones are simply not there. */
export function Sidekick({ avatar, mood = "idle", size = 26 }: { avatar: Who; mood?: Mood; size?: number }) {
  const id = cleanCosmeticId(avatar?.pal), draw = id ? PALS[id] : undefined;
  if (!draw) return null;
  return (
    <span className={`pal pal-${mood}`} aria-hidden="true" data-pal={id}>
      <svg width={size} height={size} viewBox="0 0 32 32">{draw}</svg>
      {mood === "out" && <i className="pal-z">z</i>}
    </span>
  );
}

const ink = { fill: "currentColor" } as const;
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const MARKS: Record<string, ReactNode> = {
  paw: <g {...ink}><ellipse cx="7" cy="14" rx="2.8" ry="3.8" /><ellipse cx="13" cy="8" rx="2.8" ry="4" /><ellipse cx="20" cy="8" rx="2.8" ry="4" /><ellipse cx="26" cy="14" rx="2.8" ry="3.8" /><path d="M16.500 14c4.500 0 8 5 8 8.500 0 4-4 3.500-8 3.500s-8 .5-8-3.500c0-3.500 3.500-8.500 8-8.500z" /></g>,
  thumb: <path {...ink} d="M5 15h5v12H5zM12 15l5-11c3 0 4 2 3.500 4.500L19.500 13H26c2 0 3 1.500 2.500 3.500l-2 8c-.4 1.600-1.500 2.500-3 2.500H12z" />,
  wax: <g><path {...ink} d="M16 3c3 0 3.500 2 6 2.500S27 8 27 11s2.500 3.500 2 6-3 2.500-3.500 5.500-3 3.500-5 5-3 1-5 1-4 .5-6-1.500-4-2-4.500-5S2.500 19 3 16s2.500-3 3-6 3-4 5-4.500S13 3 16 3z" /><path d="M11 12h10l-9 9h10" fill="none" stroke="var(--surface, #111)" strokeWidth="2.6" strokeLinejoin="round" /></g>,
  "bj-21-50": <g><rect x="7" y="3" width="18" height="26" rx="3" {...line} /><path {...ink} d="M16 9c3 4 6 5.500 6 8.500 0 2.500-3 3.500-5 1.500l1.200 4h-4.400L15 19c-2 2-5 1-5-1.500 0-3 3-4.500 6-8.500z" /></g>,
  "liar-perfect": <g {...line}><path d="M4 17c3-5 7-3 8.500-1.500 1 1 6 1 7 0C21 14 25 12 28 17c-3 6-7 8-12 8S7 23 4 17zM4 17h24" /><path d="M10 14v6M16 15v5M22 14v6" /></g>,
  "gm-hall": <g><path {...ink} d="M4 24C2 14 12 3 28 4c1 16-10 26-20 24-2 0-4-2-4-4z" /><path d="M11 21l9-9M12.500 16.500l3 3M15.500 13.500l3 3" fill="none" stroke="var(--surface, #111)" strokeWidth="2" strokeLinecap="round" /></g>,
  builder: <g {...line}><rect x="3" y="8" width="26" height="16" rx="2" /><path d="M8 17l4 3 6-8M21 14h4M21 18h4" /></g>,
  crown: <path {...ink} d="M3 9l6 6 7-10 7 10 6-6-3 16H6z" />,
};
/** What a lobby row says about being ready. A stamp lands instead of the word; the word stays for screen readers. */
export function ReadyMark({ avatar, ready, label }: { avatar: Who; ready: boolean; label?: string }) {
  const id = cleanCosmeticId(avatar?.stamp), mark = id ? MARKS[id] : undefined;
  const text = label ?? (ready ? "Ready" : "Not ready");
  if (!ready || !mark) return <>{text}</>;
  return <span className={`mark mark-${id}`}><svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">{mark}</svg><span className="sr-only">{text}</span></span>;
}

/** Same places every time, so the picture is composed and not left to luck. */
const spread = (i: number, n: number) => ({ x: ((i * 61.8) % 100), t: ((i * 37) % n) / n, r: ((i * 83) % 360), s: 0.7 + ((i * 29) % 60) / 100 });
const PIECES: Record<string, number> = { confetti: 44, balloons: 12, "rpg-last-chip": 34, "draw-perfect-night": 9, "gm-back-to-back": 40, "tide-storm": 40, "head-clean-night": 16, marathon: 9, meteor: 12, ufo: 1 };
export const VICTORY_IDS = Object.keys(PIECES);

/** Over the final scores, once, for everybody in the room: the winner's own victory. It never takes a click. */
export function Victory({ avatar, name, preview = false }: { avatar: Who; name: string; preview?: boolean }) {
  const id = cleanCosmeticId(avatar?.win), n = id ? PIECES[id] : undefined;
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!n) return;
    if (!preview) playSfx("applause");
    const t = window.setTimeout(() => setOn(false), 7000);
    return () => window.clearTimeout(t);
  }, [n, preview]);
  if (!id || !n || !on) return null;
  return (
    <div className={`vic vic-${id}${preview ? " is-preview" : ""}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const p = spread(i, n);
        return <i key={i} style={{ "--x": p.x, "--t": p.t, "--r": `${p.r}deg`, "--s": p.s, "--c": i % 5 } as CSSProperties}>{id === "marathon" && Array.from({ length: 14 }, (_, k) => <b key={k} style={{ "--a": `${(k * 360) / 14}deg` } as CSSProperties} />)}{id === "ufo" && <><svg viewBox="0 0 120 50"><ellipse cx="60" cy="20" rx="22" ry="17" fill="#9fe8ff" opacity=".75" /><ellipse cx="60" cy="29" rx="56" ry="14" fill="#8b93a7" /><ellipse cx="60" cy="26" rx="56" ry="12" fill="#c9d0de" />{[18, 39, 60, 81, 102].map((x) => <circle key={x} cx={x} cy={29} r="3.5" fill="#ffe27a" />)}</svg><em>{name}</em></>}</i>;
      })}
    </div>
  );
}
