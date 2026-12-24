/** A quarterback's stance and throw: pick one, bend one, or build one from nothing, and watch him do it. */
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { gearOf, setGear, wearOf } from "../gmGear";
import { DIALS, follows, motionCode, motionOf, ownMotion, presetOf, PRESETS, readCode, surprise, THROW_KINDS, throwOf, type MotionKey, type MotionPart, type QbMotion, type SpecialThrow, type ThrowKey } from "../gmMotion";
import type { ThrowHow } from "../sim/log/playlog";
import { heightOf, weightOf } from "../gmPhysique";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import type { Scene } from "../field3d/motionFilm";
import { useGm } from "../screens/ui";
import { Btn, Slab } from "./parts";

const GearView = lazy(() => import("../field3d/GearView"));
const PARTS = Object.keys(DIALS) as MotionPart[];

export function MotionEditor({ p, canEdit, onGear, onGait }: { p: Player; canEdit: boolean; onGear: () => void; onGait?: () => void }) {
  const { c, update } = useGm();
  const team = c.teams[p.teamId ?? c.userTeam];
  const [part, setPart] = useState<MotionPart>("stance");
  const [how, setHow] = useState<ThrowHow>("pocket");
  const [whole, setWhole] = useState(false);
  const [past, setPast] = useState<Array<QbMotion | undefined>>([]);
  const [seed, setSeed] = useState(1);
  const [code, setCode] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  /** While a dial is being dragged the change is only on screen. */
  const [drag, setDrag] = useState<QbMotion | null>(null);
  const kept = JSON.stringify(motionOf(p));
  const now = useMemo<QbMotion>(() => JSON.parse(kept), [kept]);
  const motion = drag ?? now;
  const own = ownMotion(p);
  const left = gearOf(p).throws === "left";
  const wear = wearOf(p);
  const man = useMemo(() => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }), [p]);
  const act = useMemo(() => ({ scene: (whole ? "all" : part) as Scene, motion, left, how: part === "throw" ? how : ("pocket" as ThrowHow) }), [whole, part, motion, left, how]);
  const kind = part === "throw" && how !== "pocket" ? (how as SpecialThrow) : null;
  const shown = kind ? { ...motion, ...throwOf(motion, kind) } : motion;
  const named = presetOf(motion);

  const give = (q: QbMotion | undefined, say = "") => {
    const was = p.motion && { ...p.motion };
    setPast((x) => [...x.slice(-49), was]);
    if (q) p.motion = { ...q }; else delete p.motion;
    setDrag(null);
    setSaid(say);
    gmUi("lockIn");
    update();
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (last) p.motion = last; else delete p.motion;
    setPast(past.slice(0, -1));
    setSaid("");
    update();
  };
  const settle = () => { if (drag) give(drag); };
  const dial = (key: MotionKey, v: number) => setDrag(kind ? { ...motion, kinds: { ...motion.kinds, [kind]: { ...throwOf(motion, kind), [key as ThrowKey]: v } } } : { ...motion, [key]: v });
  /** Lets one throw follow his ordinary one again. */
  const letGo = (k: SpecialThrow) => { const kinds = { ...motion.kinds }; delete kinds[k]; const next = { ...motion, kinds }; if (!Object.keys(kinds).length) delete (next as QbMotion).kinds; give(next, "It follows his ordinary throw again."); };
  /** Only this part of a preset, the rest stays as it is. */
  const take = (id: string, only?: MotionPart) => {
    const x = PRESETS.find((y) => y.id === id)!;
    if (only === "throw" && kind) { give({ ...motion, kinds: { ...motion.kinds, [kind]: { ...follows(x.motion, kind) } } }, `${THROW_KINDS.find((y) => y.id === kind)!.name} from ${x.name}.`); return; }
    give(only ? { ...motion, ...Object.fromEntries(DIALS[only].dials.map((d) => [d.key, x.motion[d.key]])) } : x.motion, only ? `${DIALS[only].name} from ${x.name}.` : `${x.name}. Bend it any way you like.`);
  };
  const paste = () => {
    const q = readCode(code ?? "");
    if (!q) { gmUi("blocked"); setSaid("That code isn't complete. It starts with QB1- and is one line."); return; }
    setCode(null);
    give(q, "Motion copied in.");
  };
  return (
    <div className="gx-gear gx-motion">
      <div className="gx-gear-left">
        <Suspense fallback={<div className="gx-gear-stage"><p role="status">Warming up</p></div>}><GearView man={man} wear={wear} team={team} away={false} look="whole" act={act} /></Suspense>
        <div className="gx-gear-kit" role="group" aria-label="What he shows"><button type="button" aria-pressed={!whole} onClick={() => setWhole(false)}>{DIALS[part].name}</button><button type="button" aria-pressed={whole} onClick={() => setWhole(true)}>Whole play</button></div>
      </div>
      <Slab className="gx-gear-right">
        <div className="gx-gear-kind" role="group" aria-label="What to change"><button type="button" aria-pressed="false" onClick={onGear}>Gear</button><button type="button" aria-pressed="true">Stance and throw</button>{onGait && <button type="button" aria-pressed="false" onClick={onGait}>How he moves</button>}</div>
        <fieldset disabled={!canEdit}>
          <legend>Start from</legend>
          <div className="gx-presets">
            <button type="button" aria-pressed={!p.motion} onClick={() => p.motion && give(undefined, "Back to the way he grew up throwing.")}><b>His own</b><span>Closest to {own.from.name}</span></button>
            {PRESETS.map((x) => <button key={x.id} type="button" aria-pressed={!!p.motion && named?.id === x.id} onClick={() => take(x.id)}><b>{x.name}</b><span>{x.about}</span></button>)}
          </div>
        </fieldset>
        <div className="gx-gear-tabs" role="tablist" aria-label="Part of the motion">{PARTS.map((s) => <button key={s} type="button" role="tab" id={`motion-${s}`} aria-controls="motion-panel" aria-selected={part === s} tabIndex={part === s ? 0 : -1} onClick={() => { setPart(s); setWhole(false); }} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; e.preventDefault(); const to = PARTS[(PARTS.indexOf(s) + by + PARTS.length) % PARTS.length]; setPart(to); setWhole(false); document.getElementById(`motion-${to}`)?.focus(); }}>{DIALS[s].name}</button>)}</div>
        <div id="motion-panel" role="tabpanel" aria-labelledby={`motion-${part}`}>
          {part === "throw" && (
            <div className="gx-kinds" role="group" aria-label="Kind of throw">
              {THROW_KINDS.map((x) => <button key={x.id} type="button" aria-pressed={how === x.id} data-own={(x.id !== "pocket" && motion.kinds?.[x.id]) ? "" : undefined} onClick={() => { setHow(x.id); setWhole(false); }}>{x.name}</button>)}
            </div>
          )}
          <p className="gx-dim">{part === "throw" ? THROW_KINDS.find((x) => x.id === how)!.about : DIALS[part].about}{kind && (motion.kinds?.[kind] ? <> You changed this one. {canEdit && <button type="button" className="gx-letgo" onClick={() => letGo(kind)}>Follow his ordinary throw</button>}</> : " It follows his ordinary throw until you move a dial.")}</p>
          <div className="gx-dials">
            {DIALS[part].dials.map((d) => (
              <label key={d.key}>
                <span><b>{d.label}</b><output>{shown[d.key]}</output></span>
                <input type="range" min={0} max={100} value={shown[d.key]} disabled={!canEdit} aria-valuetext={`${shown[d.key]}, from ${d.low.toLowerCase()} to ${d.high.toLowerCase()}`} onChange={(e) => dial(d.key, Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle} />
                <span className="gx-dial-ends"><i>{d.low}</i><i>{d.high}</i></span>
              </label>
            ))}
          </div>
          {canEdit && <label className="gx-dial-from">Only the {(kind ? THROW_KINDS.find((x) => x.id === kind)!.name : DIALS[part].name).toLowerCase()} {kind ? "motion " : ""}from <select value="" onChange={(e) => e.target.value && take(e.target.value, part)}><option value="">choose one</option>{PRESETS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
        </div>
        {canEdit ? (
          <div className="gx-gear-do">
            <Btn small onClick={() => { give(surprise(seed * 31 + p.id), "Something new."); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
            <Btn small onClick={() => { setGear(p, { throws: left ? "right" : "left" }); gmUi("lockIn"); update(); }}>Throw {left ? "right" : "left"}-handed</Btn>
            <Btn small onClick={() => setCode(code === null ? motionCode(motion) : null)} aria-expanded={code !== null}>Copy or paste a motion</Btn>
          </div>
        ) : <p className="gx-dim">He plays for another club. You can only watch.</p>}
        {code !== null && <div className="gx-motion-code"><label>Motion code<input type="text" value={code} spellCheck={false} onFocus={(e) => e.target.select()} onChange={(e) => setCode(e.target.value)} /></label><Btn small onClick={paste}>Use this code</Btn></div>}
        <p className="gx-gear-said" role="status">{said || part === "throw" ? "He picks the throw himself in a game: by the rush, his feet and how clever he is. These are looks only." : "Looks only. His ratings still decide the throw."}</p>
      </Slab>
    </div>
  );
}
