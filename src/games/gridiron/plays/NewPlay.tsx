/** Making a new play: first the side of the ball, then what kind of play, then the drawing board. Nothing is chosen for the coach. */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG, type OffPlayDef } from "../gmPlayCatalog";
import type { PlayUnit } from "../gmCustomPlays";
import { standard, USE_NAME, USES, type SpecialUse } from "../sim/plan/special";
import { PlayArt } from "./PlayArt";
import { defPlanOf, planOf, STANDARD_PLAN } from "./pickList";
import { SpecialArt } from "./SpecialArt";

export interface PlayType { label: string; what: string; from: string; use?: SpecialUse }
const USE_WHAT: Record<SpecialUse, string> = {
  punt: "Protection, coverage and the kick itself, or a fake.", puntret: "Who rushes, who blocks and where he runs.", fg: "The wall in front of the holder, or a fake.", pat: "One point, or a fake for two.",
  fgblock: "Which gaps they come through.", kickoff: "Where it lands, how it flies and who covers.", kickret: "The blocks and the lane behind them.",
};
export const TYPES: Record<PlayUnit, PlayType[]> = {
  offense: [
    { label: "Quick pass", what: "Out of his hand in two seconds.", from: "stick" },
    { label: "Dropback pass", what: "Time for routes to break 10 to 20 yards downfield.", from: "dig" },
    { label: "Deep shot", what: "Everybody long.", from: "four-verticals" },
    { label: "Play action", what: "Fake the run, then throw behind it.", from: "pa-cross" },
    { label: "Screen", what: "Let the rush come, throw over it.", from: "rb-screen" },
    { label: "Inside run", what: "Between the tackles.", from: "inside-zone" },
    { label: "Power run", what: "Pull a guard and lead through the hole.", from: "power-o" },
    { label: "Outside run", what: "Race them to the edge.", from: "outside-zone" },
    { label: "Draw", what: "Looks like a pass until it is not.", from: "draw" },
    { label: "Option", what: "He reads the end and keeps it or gives it.", from: "read-keep" },
    { label: "Run-pass option", what: "Hand it off or throw, decided after the snap.", from: "rpo-stick" },
    { label: "Trick play", what: "Pass the ball around as often as you like.", from: "flea-flicker" },
  ],
  defense: [
    { label: "Zone", what: "Everybody guards a piece of the field.", from: "nickel-cover-3" },
    { label: "Man", what: "Everybody guards somebody.", from: "cover-1-man" },
    { label: "Blitz", what: "Send more than they can block.", from: "fire-zone" },
    { label: "Run defense", what: "Extra men near the ball, a job for every gap.", from: "run-stack" },
    { label: "Goal line", what: "Big men, no room.", from: "goal-line" },
    { label: "Prevent", what: "Give up the short one, never the long one.", from: "dime-prevent" },
  ],
  special: USES.map((u) => ({ label: USE_NAME[u], what: USE_WHAT[u], from: "", use: u })),
};
const SIDES: Array<{ unit: PlayUnit; label: string; what: string }> = [
  { unit: "offense", label: "Offense", what: "Runs, passes, options and tricks" },
  { unit: "defense", label: "Defense", what: "Coverages, blitzes and fronts" },
  { unit: "special", label: "Special teams", what: "Kicks, returns, blocks and fakes" },
];

function Art({ unit, type }: { unit: PlayUnit; type: PlayType }) {
  if (unit === "special") return <SpecialArt plan={standard(type.use!)} aspect={1.9} />;
  if (unit === "defense") return <PlayArt plan={STANDARD_PLAN} def={defPlanOf(DEF_CATALOG.find((p) => p.id === type.from)!)} aspect={1.9} />;
  return <PlayArt plan={planOf([...OFF_CATALOG, ...TRICK_CATALOG].find((p) => p.id === type.from) as OffPlayDef)} aspect={1.9} />;
}

export function NewPlay({ onPick, onCancel }: { onPick: (unit: PlayUnit, type: PlayType) => void; onCancel: () => void }) {
  const [unit, setUnit] = useState<PlayUnit | null>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [unit]);
  const side = SIDES.find((s) => s.unit === unit);
  return (
    <div className="gp gp-new" onKeyDown={(e) => { if (e.key === "Escape") { if (unit) setUnit(null); else onCancel(); } }}>
      <header className="gp-new-head">
        <button type="button" className="gp-tool" onClick={() => (unit ? setUnit(null) : onCancel())}><ArrowLeft size={17} aria-hidden="true" />{unit ? "Side of the ball" : "Playbook"}</button>
        <h2 ref={head} tabIndex={-1}>{side ? `What kind of ${side.unit === "defense" ? "call" : side.unit === "special" ? "special teams play" : "play"}?` : "Which side of the ball?"}</h2>
        <p>{side ? "You start from a plain one of its kind and can change everything about it." : "Then you choose what kind of play it is."}</p>
      </header>
      {!unit ? (
        <ul className="gp-new-sides">{SIDES.map((s) => (
          <li key={s.unit}><button type="button" onClick={() => setUnit(s.unit)}><span className="gp-new-art"><Art unit={s.unit} type={TYPES[s.unit][s.unit === "special" ? 5 : s.unit === "offense" ? 1 : 0]} /></span><span className="gp-new-text"><b>{s.label}</b><span>{s.what}</span></span><ChevronRight size={22} aria-hidden="true" /></button></li>))}</ul>
      ) : (
        <ul className="gp-new-types">{TYPES[unit].map((t) => (
          <li key={t.label}><button type="button" onClick={() => onPick(unit, t)}><span className="gp-new-art"><Art unit={unit} type={t} /></span><span className="gp-new-text"><b>{t.label}</b><span>{t.what}</span></span></button></li>))}</ul>
      )}
    </div>
  );
}
