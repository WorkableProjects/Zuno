/** Small pieces that show a player's abilities, wear and what you can do with him. */
import { useState } from "react";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { abilitiesOf, doPlayerAction, goalText, holdoutAsk, isHoldout, playerActions, wantsTrade, wearOf } from "./living";
import { AbilityIcon } from "./AbilityIcon";
import { Bar, Btn, Flag, useShell, type Tone } from "./parts";
import { cash } from "./selectors";
import { useGm } from "../screens/ui";

/** Ability marks: a burning gold hexagon for a takeover, a blue square for an ability, outline for a trait. Each names itself and its number. */
export function Badges({ p, max = 3, names }: { p: Player; max?: number; names?: boolean }) {
  const list = abilitiesOf(p).filter((a) => names || a.tier !== "trait").slice(0, max);
  if (!list.length) return null;
  return <span className="gx-abs">{list.map((a) => <span key={a.id} className={`gx-ab is-${a.tier}`} title={`${a.name}. ${a.text}`}><AbilityIcon id={a.id} size={names ? 24 : 21} /><span className={names ? "" : "sr-only"}>{a.name}</span></span>)}</span>;
}

export const wearTone = (v: number): Tone => (v >= 70 ? "bad" : v >= 45 ? "warn" : "good");
export function WearBar({ p }: { p: Player }) {
  const w = wearOf(p);
  return (
    <div className="gx-wear"><span>Wear</span><Bar value={w.value} tone={wearTone(w.value)} label={`Wear, ${w.label}`} /><b>{w.value}</b>
      <p className="gx-dim">{w.label}.{w.risk > 0 ? ` Each game carries a ${w.risk}% chance of a strain.` : " No added injury risk."}</p></div>
  );
}

/** Anything about him that needs saying before you deal with him. */
export function Standing({ p }: { p: Player }) {
  const { c } = useGm();
  const ask = holdoutAsk(c, p);
  const goal = p.teamId === c.userTeam ? goalText(c, p) : undefined;
  return <>{isHoldout(p) && <Flag tone="bad">Holding out{ask ? ` for ${cash(ask)} a year` : ""}</Flag>}{wantsTrade(c, p) && <Flag tone="bad">Wants a trade</Flag>}{goal && <Flag tone="good">Goal: {goal.toLowerCase()}</Flag>}</>;
}

/** Talk to him, name him captain, set his goal. */
export function Deeds({ p, full, onDone }: { p: Player; full?: boolean; onDone: (message: string) => void }) {
  const { c, update } = useGm();
  const { save } = useShell();
  const [goals, setGoals] = useState(false);
  const all = playerActions(c, p);
  const run = (id: string) => { const r = doPlayerAction(c, p, id); gmUi(r.ok ? "confirm" : "blocked"); setGoals(false); onDone(r.message); update(r.ok ? r.message : undefined); if (r.ok) save(); };
  const set = all.filter((a) => a.group === "goal");
  const btn = (a: (typeof all)[number]) => full
    ? <button key={a.id} type="button" className="gx-pick" disabled={!!a.blocked} onClick={() => run(a.id)}><b>{a.label}</b><span>{a.blocked ?? a.detail}</span></button>
    : <Btn key={a.id} disabled={!!a.blocked} title={a.blocked ?? a.detail} onClick={() => run(a.id)}>{a.label}</Btn>;
  return (
    <>
      {all.filter((a) => !a.group).map(btn)}
      {set.length > 0 && (full
        ? <button type="button" className="gx-pick" aria-expanded={goals} onClick={() => setGoals(!goals)}><b>Set his season goal</b><span>One a season</span></button>
        : <Btn aria-expanded={goals} onClick={() => setGoals(!goals)}>Set his goal</Btn>)}
      {goals && <div className="gx-goalpick" role="group" aria-label="Season goal"><p className="gx-dim">{set[0]?.detail}</p>{set.map((a) => <button key={a.id} type="button" className="gx-pick" onClick={() => run(a.id)}><b>{a.label}</b></button>)}</div>}
    </>
  );
}
