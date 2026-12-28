/** Making the man, the town and the school. Five minutes, or one press. */
import { HexColor } from "../../shell/HexColor";
import { Dices } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { logoFromFile, type LogoImage } from "../../gmLogoImage";
import { SchoolCrest } from "./bits";
import { portraitUrl, TINTS } from "../../shell/portrait";
import { SKIN_TONES } from "../../gmCoachLook";
import type { Player } from "../../gmTypes";
import { randInt, rngFor } from "../../gmRandom";
import { createLife, KINDS, liveOn, ORIGINS, reached, type Kind, type Life, type Maker, type Origin } from "../life";
import { rollSchool, type School } from "../schools";
import { Leaf, Press } from "./bits";

const FIRST = ["Jalen", "Marcus", "Caleb", "Dante", "Eli", "Mason", "Andre", "Luca", "Kofi", "Wyatt", "Mateo", "Isaiah"], LAST = ["Rivers", "Okafor", "Bennett", "Castillo", "Whitaker", "Hale", "Moreno", "Sutton", "Achebe", "Lindgren", "Fields", "Tran"];
export type FaceBits = Pick<NonNullable<Player["look"]>, "jaw" | "cheek" | "nose" | "brow" | "lips" | "ears" | "tint" | "dye" | "scar" | "ink">;
const PARTS: Array<[keyof FaceBits, string, string, string]> = [["jaw", "Jaw", "narrow", "square"], ["cheek", "Cheeks", "thin", "full"], ["nose", "Nose", "small", "wide"], ["brow", "Brow", "light", "heavy"], ["lips", "Lips", "thin", "full"], ["ears", "Ears", "small", "large"]];
/** His face and his ink, piece by piece. The same editor when he is made and for the rest of his life. */
export function FaceFields({ look, put }: { look: FaceBits; put: (x: Partial<FaceBits>) => void }) {
  return <>
    {PARTS.map(([k, label, lo, hi]) => <label key={k}>{label}<input type="range" min={0} max={4} step={0.5} value={(look[k] as number | undefined) ?? 2} onChange={(e) => put({ [k]: Number(e.target.value) })} aria-valuetext={`between ${lo} and ${hi}`} /></label>)}
    <fieldset><legend>Hair color</legend>{TINTS.map((c, i) => <button key={c} type="button" className="rd-swatch" style={{ background: c }} aria-label={`Hair color ${i + 1}`} aria-pressed={!look.dye && look.tint === i} onClick={() => put({ tint: i, dye: undefined })} />)}<HexColor label="Hair: any color" value={look.dye ?? TINTS[look.tint ?? 0]} on={!!look.dye} onSet={(dye) => put({ dye })} /></fieldset>
    <label>Ink on his arms<select value={look.ink ?? "none"} onChange={(e) => put({ ink: e.target.value as FaceBits["ink"] })}><option value="none">None</option><option value="left">Left sleeve</option><option value="right">Right sleeve</option><option value="both">Both</option></select></label>
    <label className="rd-tick"><input type="checkbox" checked={!!look.scar} onChange={(e) => put({ scar: e.target.checked })} />A scar through the brow</label>
  </>;
}
/** The school's logo: the one it comes with, or a picture from this device. The picture stays on it. */
export function LogoPick({ school, onPick }: { school: Pick<School, "name" | "mascot" | "colors" | "image">; onPick: (i: LogoImage | undefined) => void }) {
  const file = useRef<HTMLInputElement>(null), [clear, setClear] = useState(true), [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  const take = async (f: File) => { setBusy(true); setBad(""); const r = await logoFromFile(f, clear); setBusy(false); if (r.ok) onPick(r.image); else setBad(r.reason); };
  return (
    <div className="rd-logo">
      {school.image ? <img src={school.image.data} alt="Your logo" /> : <SchoolCrest school={school} size={96} level="hs" />}
      <div>
        <div className="rd-row"><Press disabled={busy} onClick={() => file.current?.click()}>{busy ? "One moment" : school.image ? "Choose another picture" : "Upload your own logo"}</Press>{school.image && <Press quiet onClick={() => onPick(undefined)}>Use the school's own</Press>}</div>
        <label className="rd-tick"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} />Remove a plain background</label>
        <small>{bad ? <span role="alert">{bad}</span> : "PNG, JPG or WebP. It goes on the helmet, the field and the scoreboard, and it never leaves this device."}</small>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Logo picture" onChange={(e) => { const f = e.target.files?.[0]; if (f) void take(f); e.target.value = ""; }} />
      </div>
    </div>
  );
}
const HAIR = ["", "bald", "buzz", "fade", "crop", "waves", "afro", "locs"];
export function Create({ onMade, onBack, league }: { onMade: (l: Life) => void; onBack: () => void; league: () => Promise<Maker["league"]> }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9)), r = useMemo(() => rngFor(seed, "roll"), [seed]);
  const roll = () => ({ first: FIRST[randInt(r, 0, 11)], last: LAST[randInt(r, 0, 11)], num: randInt(r, 1, 19), kind: (Object.keys(KINDS) as Kind[])[randInt(r, 0, 3)], origin: (Object.keys(ORIGINS) as Origin[])[randInt(r, 0, 5)], heightIn: randInt(r, 72, 78), weightLb: randInt(r, 192, 226), skin: randInt(r, 0, 7), hair: HAIR[randInt(r, 0, 7)] });
  const [m, setM] = useState(roll), [school, setSchool] = useState<School>(() => rollSchool(rngFor(seed, "school"), 3)), [nfl, setNfl] = useState(false), [busy, setBusy] = useState(""), [bits, setBits] = useState<FaceBits>({}), [from, setFrom] = useState<"hs" | "college" | "draft">("hs");
  const put = (x: Partial<typeof m>) => setM({ ...m, ...x }), at = (x: Partial<School>) => setSchool({ ...school, ...x });
  const face = portraitUrl({ id: 900001, pos: "QB", age: 17, look: { skin: m.skin, beard: "none", ...(m.hair ? { hair: m.hair } : {}), ...bits } } as never, school.colors, "neutral");
  const start = async () => {
    setBusy("One moment");
    const L = nfl ? await league() : null, l = createLife({ seed, ...m, hair: m.hair || undefined, face: bits, school, league: L });
    // The years he skips are lived by the same rules, a week at a time, and written in his book.
    for (let n = 0; n < 200 && !reached(l, from); n++) { liveOn(l); setBusy(`${l.year}, ${l.chapter === "hs" ? l.school.name : "college"}, week ${l.week}`); await new Promise((ok) => window.setTimeout(ok, 0)); }
    if (from !== "hs") l.bridge = null;
    onMade(l);
  };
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
          <FaceFields look={bits} put={(x) => setBits({ ...bits, ...x })} />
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
        <label>First color<HexColor label="First color" value={school.colors[0]} onSet={(x) => at({ colors: [x, school.colors[1]] })} /></label>
        <label>Second color<HexColor label="Second color" value={school.colors[1]} onSet={(x) => at({ colors: [school.colors[0], x] })} /></label>
        <label>How rich it is, {school.stars} of 5<input type="range" min={1} max={5} value={school.stars} onChange={(e) => at({ stars: Number(e.target.value) })} /></label>
      </div>
      <LogoPick school={school} onPick={(image) => at({ image })} />
      <h2 className="rd-h">Where it begins</h2>
      <div className="rd-pick" role="radiogroup" aria-label="Where it begins">{([["hs", "High school", "Your last year. Everything is still open"], ["college", "College", "High school is lived for you, by the same rules"], ["draft", "Draft night", "Two college years are lived for you as well. About half a minute"]] as const).map(([k, t, d]) => <button key={k} type="button" role="radio" aria-checked={from === k} onClick={() => setFrom(k)}><b>{t}</b><small>{d}</small></button>)}</div>
      <h2 className="rd-h">Where it can end</h2>
      <div className="rd-pick" role="radiogroup" aria-label="Which pros"><button type="button" role="radio" aria-checked={!nfl} onClick={() => setNfl(false)}><b>The Zuno league</b><small>32 made-up clubs</small></button><button type="button" role="radio" aria-checked={nfl} onClick={() => setNfl(true)}><b>The NFL</b><small>The real clubs and players</small></button></div>
      <div className="rd-row is-end"><Press big disabled={!!busy || !m.first.trim() || !m.last.trim() || !school.name.trim()} onClick={() => void start()}>{busy || (from === "hs" ? "First day of school" : from === "college" ? "First day of college" : "Draft night")}</Press></div>
    </Leaf>
  );
}
