/** What is on screen while you are playing: who you have, what the buttons do right now, and the menu you have open at the line. */
import type { LiveState } from "../sim/play/manual";
import { sheetOf, type Row } from "../sim/control/scheme";
import { Glyph, RowText } from "./Glyph";

/** The few that matter most in each situation, by their words. The full sheets are one press away. */
const SHORT: Record<string, string[]> = {
  ballcarrier: ["Sprint", "Juke", "Spin", "Stiff arm", "Hurdle", "Truck", "Slide (QB), tap"], passing: ["High pass modifier", "Free form (placement)", "Scramble", "Throw ball away"], preoff: ["Snap ball", "Hot route", "Audible", "Pass protection", "Switch player", "Show play art"],
  predef: ["Switch player", "Coverage audible", "Audible", "Defensive hot route", "Global coverage", "Show play art"], air: ["Offense: aggressive catch", "Offense: possession catch", "Offense: run after catch", "Switch player"], engaged: ["Bull rush", "Rip", "Swim", "Spin", "Disengage"],
  pursuit: ["Hit stick", "Dive tackle", "Breakdown tackle", "Strip ball", "Sprint", "Switch player"], coverage: ["Defensive assist", "Strafe", "Press, chuck receiver", "Switch player"], blocking: ["Aggressive impact block", "Aggressive cut block", "Switch player"], receiver: ["Just-go release", "Foot fire release", "Hop step release", "Route running, move player"],
};
export interface HudProps { state: LiveState; name: string; num: number; pos: string; clock: number | null; hints: boolean; defense: boolean; onSheets: () => void }

export function PlayHud({ state, name, num, pos, clock, hints, defense, onSheets }: HudProps) {
  const sheet = sheetOf(state.sheet), rows = SHORT[state.sheet].map((t) => sheet.rows.find((r) => r.text === t)).filter((r): r is Row => !!r)
    .map((r) => (state.sheet === "air" && r.more ? { ...r, more: undefined, text: (defense ? r.more[0] : r.text).replace(/^\w+: /, "").replace(/^\w/, (c) => c.toUpperCase()) } : r.text.startsWith("Slide") ? { ...r, more: undefined, text: "Slide, hold to dive" } : r));
  return (
    <div className="ph" data-set={state.set || undefined}>
      <div className="ph-me" key={state.me}><b>{num}</b><span><strong>{name}</strong><small>{pos}{state.locked ? ", locked" : ""}</small></span></div>
      {state.set && clock !== null && <div className="ph-clock" data-low={clock <= 5 || undefined} role="timer" aria-label={`Play clock ${clock}`}>{clock}</div>}
      {state.menu ? (
        <div className="ph-menu" role="group" aria-label={state.menu.title}>
          <strong>{state.menu.title}</strong>
          <ul>{state.menu.options.map((o) => <li key={o.key}><Glyph k={o.key} size={28} /><span>{o.text}</span></li>)}</ul>
        </div>
      ) : hints && (
        <ul className="ph-keys" aria-label={`Controls: ${sheet.name}`}>{rows.map((r) => <li key={r.text}><RowText row={r} size={22} /></li>)}<li><button type="button" onClick={onSheets}>All controls</button></li></ul>
      )}
      {state.set && state.hint && !state.menu && <p className="ph-hint">{state.hint}</p>}
      {state.note && !state.menu && <p className="ph-note" role="status" key={state.note}>{state.note}</p>}
      {state.power > 0 && <div className="ph-power" aria-hidden="true"><i style={{ transform: `scaleX(${state.power})` }} /></div>}
    </div>
  );
}
