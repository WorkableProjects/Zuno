/** How any player moves: his running, his hands, his blocking or his kicking leg. Pick a way, bend it, and watch him do it. */
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { wearOf } from "../gmGear";
import { GAIT_DIALS, GAITS, gaitOf, gaitPreset, ownGait, partsFor, surpriseGait, type Gait, type GaitKey, type GaitPart } from "../gmGait";
import { teamPlayers } from "../gmLeague";
import { POS_GROUP } from "../gmPlayers";
import { heightOf, weightOf } from "../gmPhysique";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";
import { Btn, Slab } from "./parts";

const GearView = lazy(() => import("../field3d/GearView"));

export function GaitEditor({ p, canEdit, onGear, onMotion }: { p: Player; canEdit: boolean; onGear: () => void; onMotion?: () => void }) {
  const { c, update } = useGm();
  const team = c.teams[p.teamId ?? c.userTeam];
  const parts = partsFor(p.pos);
  const [part, setPart] = useState<GaitPart>(parts[0]);
  const [past, setPast] = useState<Array<Player["gait"]>>([]);
  const [seed, setSeed] = useState(1);
  const [said, setSaid] = useState("");
  const [drag, setDrag] = useState<Gait | null>(null);
  const kept = JSON.stringify(gaitOf(p));
  const now = useMemo<Gait>(() => JSON.parse(kept), [kept]);
  const gait = drag ?? now, own = ownGait(p), named = gaitPreset(gait);
  const wear = wearOf(p);
  const man = useMemo(() => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }), [p]);
  const act = useMemo(() => ({ scene: "all" as const, left: false, gait: { dials: gait, scene: part, oneHand: part === "catch" && gait.flash > 55 } }), [gait, part]);
  const give = (x: Gait | undefined, say = "") => {
    const was = p.gait && { ...p.gait };
    setPast((l) => [...l.slice(-49), was]);
    if (x) p.gait = { ...x }; else delete p.gait;
    setDrag(null);
    setSaid(say);
    gmUi("lockIn");
    update();
  };
  const undo = () => { const last = past[past.length - 1]; if (last) p.gait = last; else delete p.gait; setPast(past.slice(0, -1)); setSaid(""); update(); };
  const settle = () => { if (drag) give(drag); };
  const dial = (k: GaitKey, v: number) => setDrag({ ...gait, [k]: v });
  const share = () => {
    const mates = teamPlayers(p.teamId!, c.players).filter((x) => x.id !== p.id && POS_GROUP[x.pos] === POS_GROUP[p.pos]);
    for (const x of mates) x.gait = { ...gait };
    setSaid(`${mates.length} ${mates.length === 1 ? "teammate moves" : "teammates move"} the same way now.`);
    gmUi("lockIn");
    update();
  };
  const list = [...GAITS].sort((a, b) => Number(b.like.includes(p.pos)) - Number(a.like.includes(p.pos)));
  return (
    <div className="gx-gear gx-motion">
      <div className="gx-gear-left">
        <Suspense fallback={<div className="gx-gear-stage"><p role="status">Warming up</p></div>}><GearView man={man} wear={wear} team={team} away={false} look="whole" act={act} /></Suspense>
      </div>
      <Slab className="gx-gear-right">
        <div className="gx-gear-kind" role="group" aria-label="What to change"><button type="button" aria-pressed="false" onClick={onGear}>Gear</button>{onMotion && <button type="button" aria-pressed="false" onClick={onMotion}>Stance and throw</button>}<button type="button" aria-pressed="true">How he moves</button></div>
        <fieldset disabled={!canEdit}>
          <legend>Start from</legend>
          <div className="gx-presets">
            <button type="button" aria-pressed={!p.gait} onClick={() => p.gait && give(undefined, "Back to the way he has always moved.")}><b>His own</b><span>Closest to {own.from.name}</span></button>
            {list.map((x) => <button key={x.id} type="button" aria-pressed={!!p.gait && named?.id === x.id} onClick={() => give(x.gait, `${x.name}. Bend it any way you like.`)}><b>{x.name}</b><span>{x.about}</span></button>)}
          </div>
        </fieldset>
        <div className="gx-gear-tabs" role="tablist" aria-label="Part of his game">{parts.map((s, i) => <button key={s} type="button" role="tab" id={`gait-${s}`} aria-controls="gait-panel" aria-selected={part === s} tabIndex={part === s ? 0 : -1} onClick={() => setPart(s)} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; e.preventDefault(); const to = parts[(i + by + parts.length) % parts.length]; setPart(to); document.getElementById(`gait-${to}`)?.focus(); }}>{GAIT_DIALS[s].name}</button>)}</div>
        <div id="gait-panel" role="tabpanel" aria-labelledby={`gait-${part}`}>
          <p className="gx-dim">{GAIT_DIALS[part].about}</p>
          <div className="gx-dials">
            {GAIT_DIALS[part].dials.map((d) => (
              <label key={d.key}>
                <span><b>{d.label}</b><output>{gait[d.key]}</output></span>
                <input type="range" min={0} max={100} value={gait[d.key]} disabled={!canEdit} aria-valuetext={`${gait[d.key]}, from ${d.low.toLowerCase()} to ${d.high.toLowerCase()}`} onChange={(e) => dial(d.key, Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle} />
                <span className="gx-dial-ends"><i>{d.low}</i><i>{d.high}</i></span>
              </label>
            ))}
          </div>
        </div>
        {canEdit ? (
          <div className="gx-gear-do">
            <Btn small onClick={() => { give(surpriseGait(seed * 41 + p.id), "Something new."); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
            <Btn small onClick={share}>Same for his position group</Btn>
          </div>
        ) : <p className="gx-dim">He plays for another club. You can only watch.</p>}
        <p className="gx-gear-said" role="status">{said || (part === "catch" ? "A showman tries more one-handed catches in games. Whether they stick is up to his hands." : "Looks only. His ratings decide how fast and how strong he is.")}</p>
      </Slab>
    </div>
  );
}
