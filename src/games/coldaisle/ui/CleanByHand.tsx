/**
 * Cleaning text by hand: strike out what no model should learn from. What was found decides how clean the rest gets; nobody ends below the usual.
 * The lines are examples written for the game, the same ones for the same text.
 */
import { useMemo, useState } from "react";
import { next, rngState } from "../sim/math";

const GOOD = [
  "The tide comes in twice a day.", "Boil the pasta for nine minutes.", "She closed the shop at six.", "A square has four equal sides.", "The train to the coast leaves at noon.",
  "Bees carry pollen between flowers.", "He read the letter twice.", "Water freezes at zero degrees.", "The library is behind the station.", "Two and two make four.",
  "Rain is likely in the afternoon.", "Turn the screw to the right to close it.",
];
const JUNK = [
  "CLICK HERE CLICK HERE CLICK HERE", "asdf jkl; asdf jkl; asdf", "Home | About | Login | Home | About", "You are visitor number 0000417", "xX_fr33_r1ngt0nes_Xx", "404 404 404 page not found",
  "$$$ win win win $$$", "Lorem ipsum dolor sit amet", "the the the the the the", "Accept all cookies Accept all",
];
/** Clean enough to train on, and what a good eye adds. */
export const CLEAN_BASE = 0.7, CLEAN_BEST = 0.85;

/** Eight lines, three to five of them junk. */
export function linesFor(seed: number): { text: string; junk: boolean }[] {
  const rng = rngState(seed * 7919 + 13), junk = 3 + Math.floor(next(rng) * 3);
  const pick = (from: readonly string[], n: number) => { const left = [...from]; return Array.from({ length: n }, () => left.splice(Math.floor(next(rng) * left.length), 1)[0]); };
  const lines = [...pick(JUNK, junk).map((text) => ({ text, junk: true })), ...pick(GOOD, 8 - junk).map((text) => ({ text, junk: false }))];
  for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(next(rng) * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]]; }
  return lines;
}
export function qualityOf(lines: readonly { junk: boolean }[], struck: ReadonlySet<number>): number {
  // All kept is what is right without looking: only what is better than that counts.
  const right = lines.filter((l, i) => l.junk === struck.has(i)).length, asIs = lines.filter((l) => !l.junk).length;
  return CLEAN_BASE + (CLEAN_BEST - CLEAN_BASE) * Math.max(0, (right - asIs) / Math.max(1, lines.length - asIs));
}

export function CleanByHand({ seed, from, onDone }: { seed: number; from: number; onDone: (quality: number) => void }) {
  const lines = useMemo(() => linesFor(seed), [seed]);
  const [struck, setStruck] = useState<ReadonlySet<number>>(new Set());
  const press = (i: number) => setStruck((old) => { const now = new Set(old); if (!now.delete(i)) now.add(i); return now; });
  return <>
    <p className="ca-work-note">The text is {Math.round(from * 100)}% clean. Strike out the junk; the rest is cleaned the way you did it.</p>
    <div className="ca-sheet">{lines.map((l, i) => <button key={i} type="button" className={struck.has(i) ? "is-struck" : ""} aria-pressed={struck.has(i)} onClick={() => press(i)}><span>{l.text}</span></button>)}</div>
    <div className="ca-work-actions"><button type="button" className="ca-btn ca-btn-primary" disabled={struck.size === 0} onClick={() => onDone(qualityOf(lines, struck))}>Clean the text</button></div>
  </>;
}
