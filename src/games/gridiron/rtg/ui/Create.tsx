/** Making the man, the town and the school. Five minutes, or one press. */
import { Dices } from "lucide-react";
import { useMemo, useState } from "react";
import { portraitUrl } from "../../shell/portrait";
import { SKIN_TONES } from "../../gmCoachLook";
import { randInt, rngFor } from "../../gmRandom";
import { createLife, KINDS, ORIGINS, type Kind, type Life, type Maker, type Origin } from "../life";
import { rollSchool, type School } from "../schools";
import { Leaf, Press } from "./bits";

const FIRST = ["Jalen", "Marcus", "Caleb", "Dante", "Eli", "Mason", "Andre", "Luca", "Kofi", "Wyatt", "Mateo", "Isaiah"], LAST = ["Rivers", "Okafor", "Bennett", "Castillo", "Whitaker", "Hale", "Moreno", "Sutton", "Achebe", "Lindgren", "Fields", "Tran"];
const HAIR = ["", "bald", "buzz", "fade", "crop", "waves", "afro", "locs"];
export function Create({ onMade, onBack, league }: { onMade: (l: Life) => void; onBack: () => void; league: () => Promise<Maker["league"]> }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9)), r = useMemo(() => rngFor(seed, "roll"), [seed]);
  const roll = () => ({ first: FIRST[randInt(r, 0, 11)], last: LAST[randInt(r, 0, 11)], num: randInt(r, 1, 19), kind: (Object.keys(KINDS) as Kind[])[randInt(r, 0, 3)], origin: (Object.keys(ORIGINS) as Origin[])[randInt(r, 0, 5)], heightIn: randInt(r, 72, 78), weightLb: randInt(r, 192, 226), skin: randInt(r, 0, 7), hair: HAIR[randInt(r, 0, 7)] });
  const [m, setM] = useState(roll), [school, setSchool] = useState<School>(() => rollSchool(rngFor(seed, "school"), 3)), [nfl, setNfl] = useState(false), [busy, setBusy] = useState(false);
  const put = (x: Partial<typeof m>) => setM({ ...m, ...x }), at = (x: Partial<School>) => setSchool({ ...school, ...x });
  const face = portraitUrl({ id: 900001, pos: "QB", age: 17, look: { skin: m.skin, ...(m.hair ? { hair: m.hair } : {}) } } as never, school.colors, "neutral");
  const start = async () => { setBusy(true); const L = nfl ? await league() : null; onMade(createLife({ seed, ...m, hair: m.hair || undefined, school, league: L })); };
  return (
    <Leaf title="Who are you?" wide onClose={onBack} aside={<Press quiet onClick={() => { const s = Math.floor(Math.random() * 1e9); setSeed(s); setM(roll()); setSchool(rollSchool(rngFor(s, "school"), 3)); }}><Dices size={20} aria-hidden="true" />Roll the dice</Press>}>
      <div className="rd-make">
        <div className="rd-make-face"><img src={face} alt="" /><b>{m.num}</b></div>
        <div className="rd-fields">
          <label>First name<input value={m.first} maxLength={14} onChange={(e) => put({ first: e.target.value })} /></label>
          <label>Last name<input value={m.last} maxLength={16} onChange={(e) => put({ last: e.target.value })} /></label>
          <label>Number<input type="number" min={1} max={19} value={m.num} onChange={(e) => put({ num: Math.max(1, Math.min(19, Number(e.target.value) || 1)) })} /></label>
          <label>Height, {Math.floor(m.heightIn / 12)}&apos;{m.heightIn % 12}&quot;<input type="range" min={69} max={80} value={m.heightIn} onChange={(e) => put({ heightIn: Number(e.target.value) })} /></label>
          <label>Weight, {m.weightLb} lb<input type="range" min={175} max={250} value={m.weightLb} onChange={(e) => put({ weightLb: Number(e.target.value) })} /></label>
          <fieldset><legend>Skin</legend>{SKIN_TONES.map((c, i) => <button key={c} type="button" className="rd-swatch" style={{ background: c }} aria-label={`Skin ${i + 1}`} aria-pressed={m.skin === i} onClick={() => put({ skin: i })} />)}</fieldset>
          <label>Hair<select value={m.hair} onChange={(e) => put({ hair: e.target.value })}>{HAIR.map((h) => <option key={h} value={h}>{h || "As it falls"}</option>)}</select></label>
        </div>
      </div>
      <h2 className="rd-h">What kind of quarterback</h2>
      <div className="rd-pick" role="radiogroup" aria-label="Kind">{(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} type="button" role="radio" aria-checked={m.kind === k} onClick={() => put({ kind: k })}><b>{k}</b><small>{KINDS[k]}</small></button>)}</div>
      <h2 className="rd-h">Where you come from</h2>
      <div className="rd-pick" role="radiogroup" aria-label="Where you come from">{(Object.keys(ORIGINS) as Origin[]).map((k) => <button key={k} type="button" role="radio" aria-checked={m.origin === k} onClick={() => put({ origin: k })}><b>{ORIGINS[k].name}</b><small>{ORIGINS[k].gives}</small><small>{ORIGINS[k].costs}</small></button>)}</div>
      <h2 className="rd-h">Your school</h2>
      <div className="rd-fields is-row">
        <label>Town<input value={school.name} maxLength={18} onChange={(e) => at({ name: e.target.value, abbr: e.target.value.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "HS" })} /></label>
        <label>Mascot<input value={school.mascot} maxLength={16} onChange={(e) => at({ mascot: e.target.value })} /></label>
        <label>First color<input type="color" value={school.colors[0]} onChange={(e) => at({ colors: [e.target.value, school.colors[1]] })} /></label>
        <label>Second color<input type="color" value={school.colors[1]} onChange={(e) => at({ colors: [school.colors[0], e.target.value] })} /></label>
        <label>How rich it is, {school.stars} of 5<input type="range" min={1} max={5} value={school.stars} onChange={(e) => at({ stars: Number(e.target.value) })} /></label>
      </div>
      <h2 className="rd-h">Where it can end</h2>
      <div className="rd-pick" role="radiogroup" aria-label="Which pros"><button type="button" role="radio" aria-checked={!nfl} onClick={() => setNfl(false)}><b>The Zuno league</b><small>32 made-up clubs</small></button><button type="button" role="radio" aria-checked={nfl} onClick={() => setNfl(true)}><b>The NFL</b><small>The real clubs and players</small></button></div>
      <div className="rd-row is-end"><Press big disabled={busy || !m.first.trim() || !m.last.trim() || !school.name.trim()} onClick={() => void start()}>{busy ? "One moment" : "First day of school"}</Press></div>
    </Leaf>
  );
}
