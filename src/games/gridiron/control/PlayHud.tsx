/** What is on screen while you are playing: who you have, what the buttons do right now, and the menu you have open at the line. */
import { FIRM, GOLD, TAP } from "../sim/play/passMeter";
import type { LiveState } from "../sim/play/manual";
import { sheetOf, type Row } from "../sim/control/scheme";
import { PlayArt } from "../plays/PlayArt";
import { flip, flipDefense } from "../sim/plan/build";
import { hotRoute, type Menu } from "../sim/control/menus";
import type { LiveSetup } from "../sim/play/manual";
import type { PlayPlan } from "../sim/plan/types";
import { padWords } from "../sim/control/pad";
import { useSyncExternalStore } from "react";
import { hearMeter, meterNow } from "./meter";
import { usePadKind } from "./playPad";
import { Glyph, RowText } from "./Glyph";
import { KickPanel } from "./KickPanel";

/** Which side of the ball he is on, read off his own sheet: "in" is on the key that points at the ball. */
const routeSide = (m: Menu): 1 | -1 => (m.options.some((o) => o.route && ["in", "cross", "over", "swingIn"].includes(o.route) && o.key.includes("right")) ? -1 : 1);
/** One route, small enough to sit beside its name. */
function RouteMark({ route, inward }: { route: string; inward: 1 | -1 }) {
  const x = 3 * inward, j = hotRoute({ x, y: 0 }, route);
  if (route === "stem") return <svg className="ph-route" viewBox="0 0 34 34" aria-hidden="true"><path d="M17 29V11M17 11h9M9 15l-4-5-4 5M5 10v14M1 19l4 5 4-5" /></svg>;
  if (route === "smart") return <svg className="ph-route" viewBox="0 0 34 34" aria-hidden="true"><path d="M13 30V13h13M22 9l4 4-4 4M4 17h26" strokeDasharray="none" /></svg>;
  if (j.do !== "route") return <svg className="ph-route" viewBox="0 0 34 34" aria-hidden="true"><path d="M17 28V17M9 17h16" /></svg>;
  const pts = [{ x, y: 0 }, ...j.pts], k = Math.min(1.5, 24 / Math.max(6, ...pts.map((p) => p.y)), 13 / Math.max(3, ...pts.map((p) => Math.abs(p.x - x))));
  const at = pts.map((p) => [17 + (p.x - x) * k, 30 - p.y * k] as const), [a, b] = at.slice(-2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return <svg className="ph-route" viewBox="0 0 34 34" aria-hidden="true"><path d={`M${at.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`} /><path d={`M${(b[0] - ux * 5 - uy * 4).toFixed(1)} ${(b[1] - uy * 5 + ux * 4).toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}L${(b[0] - ux * 5 + uy * 4).toFixed(1)} ${(b[1] - uy * 5 - ux * 4).toFixed(1)}`} /></svg>;
}

/** How hard he will throw it. A tap is a lob; it fills while the button is down, through a touch pass to a bullet with a gold band. */
function PassMeter({ timing }: Pick<LiveState, "timing">) {
  const { power, gold } = useSyncExternalStore(hearMeter, meterNow, meterNow);
  if (power <= 0 && !timing) return null;
  const on = power <= 0 ? -1 : power < TAP ? 0 : power < FIRM ? 1 : 2;
  return (
    <div className="ph-meter" data-said={(power <= 0 && timing) || undefined}>
      <div className="ph-meter-bar" aria-hidden="true">
        <i className="ph-gold" style={{ left: `${(GOLD - gold) * 100}%`, width: `${gold * 200}%` }} />
        <i className="ph-fill" style={{ transform: `scaleX(${Math.min(1, power)})` }} />
        {[TAP, FIRM].map((x) => <i key={x} className="ph-tick" style={{ left: `${x * 100}%` }} />)}
        {power > 0 && <i className="ph-tip" style={{ transform: `translateX(${Math.min(1, power) * 100}%)` }}><i /></i>}
      </div>
      <div className="ph-meter-names" aria-hidden="true" style={{ gridTemplateColumns: `${TAP}fr ${FIRM - TAP}fr ${1 - FIRM}fr` }}>{["Lob", "Touch", "Bullet"].map((p, i) => <span key={p} data-on={i === on || undefined}>{p}</span>)}</div>
      {power <= 0 && timing && <strong key={timing} role="status">{timing}</strong>}
    </div>
  );
}
/** The few that matter most in each situation, by their words. The full sheets are one press away. */
const SHORT: Record<string, string[]> = {
  ballcarrier: ["Sprint", "Juke", "Spin", "Stiff arm", "Hurdle", "Truck", "Slide (QB), tap"], passing: ["Tight end, tap", "Free form (placement)", "Playmaker", "Scramble", "Throw ball away"], preoff: ["Snap ball", "Fake hut", "Hot route", "Audible", "Pass protection", "Switch player", "Show play art"],
  predef: ["Switch player", "Coverage audible", "Audible", "Defensive hot route", "Global coverage", "Show play art"], air: ["Offense: aggressive catch", "Offense: possession catch", "Offense: run after catch", "Switch player"], engaged: ["Bull rush", "Rip", "Swim", "Spin", "Disengage"],
  pursuit: ["Hit stick", "Dive tackle", "Breakdown tackle", "Strip ball", "Sprint", "Switch player"], coverage: ["Defensive assist", "Strafe", "Press, chuck receiver", "Switch player"], blocking: ["Aggressive impact block", "Aggressive cut block", "Switch player"], receiver: ["Just-go release", "Foot fire release", "Hop step release", "Route running, move player"],
};
export interface HudProps { state: LiveState; name: string; num: number; pos: string; clock: number | null; hints: boolean; defense: boolean; onSheets: () => void; /** The plays behind the menus, and what is called now. */ setup: LiveSetup; plan: PlayPlan; /** Everybody on the field, in the order of the plan. */ names: string[] }

export function PlayHud({ state, name, num, pos, clock, hints, defense, onSheets, setup, plan, names }: HudProps) {
  const kind = usePadKind();
  const sheet = sheetOf(state.sheet), rows = SHORT[state.sheet].filter((t) => (setup.lock === undefined || t !== "Switch player") && (t !== "Audible" || defense || setup.audibles.length > 0)).map((t) => sheet.rows.find((r) => r.text === t)).filter((r): r is Row => !!r)
    .map((r) => (state.sheet === "air" && r.more ? { ...r, more: undefined, text: (defense ? r.more[0] : r.text).replace(/^\w+: /, "").replace(/^\w/, (c) => c.toUpperCase()) } : r.text.startsWith("Slide") ? { ...r, more: undefined, text: "Slide, hold to dive" } : r));
  return (
    <div className="ph" data-set={state.set || undefined}>
      <div className="ph-me" key={state.me}><b>{num}</b><span><strong>{name}</strong><small>{pos}{state.locked ? ", locked" : ""}</small></span></div>
      {state.set && clock !== null && <div className="ph-clock" data-low={clock <= 5 || undefined} role="timer" aria-label={`Play clock ${clock}`}>{clock}</div>}
      {state.menu ? (
        <div className="ph-menu" data-menu={state.menu.id} role="group" aria-label={state.menu.title}>
          <strong>{state.menu.title}</strong>
          {["audible", "cover", "defaudible"].includes(state.menu.id) ? (
            <ul className="ph-plays">{state.menu.options.map((o, i) => { const { id, page = 0, flipped } = state.menu!, a = id === "audible" ? setup.audibles[page]?.plays[i]?.plan : undefined, b = id === "cover" ? setup.covers[page]?.plays[i]?.plan : id === "defaudible" ? setup.defAudibles[page]?.plays[i]?.plan : undefined, off = a && flipped ? flip(a) : a, d = b && flipped ? flipDefense(b) : b; if (!off && !d) return null; return (
              <li key={o.key}><span className="ph-art">{(off || d) && <PlayArt plan={off ?? plan} def={d} aspect={1.7} />}</span><span className="ph-play"><Glyph k={o.key} size={28} />{o.text}</span></li>
            ); })}
              <li className="ph-more">{state.menu.options.filter((o) => !["cross", "circle", "square", "triangle"].includes(o.key)).map((o) => <span key={o.key}><Glyph k={o.key} size={24} />{o.text}</span>)}</li>
            </ul>
          ) : <ul>{state.menu.options.map((o, i) => <li key={o.key}><Glyph k={o.key} size={28} />{state.menu!.id === "route" && o.route && <RouteMark route={o.route} inward={routeSide(state.menu!)} />}<span>{state.menu!.id === "who" ? names[state.targets[i]] ?? o.text : o.text}</span></li>)}</ul>}
        </div>
      ) : hints && !state.boot && (
        <ul className="ph-keys" aria-label={`Controls: ${sheet.name}`}>{rows.map((r) => <li key={r.text}><RowText row={r} size={22} /></li>)}<li><button type="button" onClick={onSheets}>All controls</button></li></ul>
      )}
      {state.set && state.hint && !state.menu && <p className="ph-hint">{padWords(state.hint, kind)}</p>}
      {state.note && !state.menu && <p className="ph-note" role="status" key={state.note}>{state.note}</p>}
      {state.boot && <KickPanel />}
      {!defense && <PassMeter timing={state.timing} />}
    </div>
  );
}
