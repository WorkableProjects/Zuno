/** What a quarterback says at the line: lines built out of recorded words or said into a microphone, as many as you like, one at random each snap. */
import { useEffect, useMemo, useState } from "react";
import { Mic, Play, Plus, Shuffle, Trash2, Volume2 } from "lucide-react";
import { BODIES, cadenceOf, EVENTS, LAST, LONGEST, MOST, ownCadence, VOICES, WORDS, type Cadence, type CallLine, type EventKind } from "../gmCadence";
import { preview } from "../gmCaller";
import { canRecord, dropTake, hearOwn, keepTake, loadTakes, nameTake, record, type Take } from "../gmOwnVoice";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { Btn, Slab } from "./parts";
import "./cadence.css";

const ODDS = ["Rarely", "Now and then", "Often", "Very often", "Most of the time"], bare = (w: string) => { const x = w.replace(/!/g, ""), [a, b] = [x.slice(0, (x.length - 1) / 2), x.slice((x.length + 1) / 2)]; return a === b ? a : x; };
export function CadenceEditor({ p, canEdit, onChange, onGear }: { p: Player; canEdit: boolean; /** He has a new one: save it. */ onChange: () => void; onGear?: () => void }) {
  const [, again] = useState(0), c = cadenceOf(p), [open, setOpen] = useState(c.lines[0]?.id ?? 1), [takes, setTakes] = useState<Take[]>([]), [on, setOn] = useState<string | null>(null), [said, setSaid] = useState("");
  const at = c.lines.find((l) => l.id === open) ?? c.lines[0], seed = useMemo(() => ({ n: p.id * 31 }), [p.id]);
  useEffect(() => { void loadTakes().then(setTakes); }, []);
  const put = (x: Partial<Cadence>) => { p.cadence = { ...c, ...x, lines: (x.lines ?? c.lines).map((l, i) => ({ ...l, id: i + 1 })) }; again((n) => n + 1); onChange(); };
  const line = (x: Partial<CallLine>) => put({ lines: c.lines.map((l) => (l.id === at.id ? { ...l, ...x } : l)) });
  const add = (l: Omit<CallLine, "id">) => { if (c.lines.length >= MOST) return; put({ lines: [...c.lines, { ...l, id: c.lines.length + 1 }] }); setOpen(c.lines.length + 1); gmUi("lockIn"); };
  /** Listens, keeps what was said, and hands its number on. */
  const take = async (what: string, name: string, then: (id: number) => void) => {
    setOn(what); setSaid("");
    try {
      const x = await record(4200, 3.6);
      const kept = x && await keepTake(x, name);
      if (!x) setSaid("Nothing was heard. Say it louder: the whole line has to hear it.");
      else if (!kept) setSaid("There is no room for more recordings. Delete one first.");
      else { hearOwn(x); setTakes(await loadTakes()); then(kept.take.id); if (!kept.kept) setSaid("This device would not store it, so it lasts until you close the page."); }
    } catch { setSaid("The microphone was refused. You can still build lines out of the recorded words."); }
    setOn(null);
  };
  const title = (l: CallLine) => l.name ?? (l.take !== undefined ? takes.find((t) => t.id === l.take)?.name ?? "Recorded on another device" : l.words.map(bare).join(", "));
  const events = Object.keys(EVENTS) as EventKind[];
  return (
    <div className="gx-cad">
      <Slab title="His cadences" aside={onGear && <Btn small look="quiet" onClick={onGear}>Back to gear</Btn>}>
        <p className="gx-dim">One of these comes up at random each snap, never the same one twice running.</p>
        <ul className="gx-cad-list">{c.lines.map((l) => (
          <li key={l.id} data-on={l.id === at.id || undefined}>
            <button type="button" aria-pressed={l.id === at.id} onClick={() => setOpen(l.id)}><b>{title(l)}</b><span>{l.take !== undefined ? "Your recording" : `${l.words.length} ${l.words.length === 1 ? "word" : "words"}`}. {ODDS[l.odds - 1]}</span></button>
            <Btn small look="quiet" aria-label={`Hear ${title(l)}`} onClick={() => preview(c, l)}><Play size={16} aria-hidden="true" /></Btn>
            {canEdit && c.lines.length > 1 && <Btn small look="quiet" aria-label={`Delete ${title(l)}`} onClick={() => put({ lines: c.lines.filter((x) => x.id !== l.id) })}><Trash2 size={16} aria-hidden="true" /></Btn>}
          </li>))}</ul>
        {canEdit && <div className="gx-row">
          <Btn disabled={c.lines.length >= MOST} onClick={() => add({ words: ["Set!", "Hut!"], odds: 3 })}><Plus size={16} aria-hidden="true" />Build one</Btn>
          {canRecord() && <Btn look="main" disabled={!!on || c.lines.length >= MOST} busy={on === "line"} onClick={() => void take("line", `Take ${takes.length + 1}`, (id) => add({ words: [], take: id, odds: 4 }))}><Mic size={16} aria-hidden="true" />{on === "line" ? "Say it now" : "Record one"}</Btn>}
        </div>}
        {said && <p className="gx-note" role="status">{said}</p>}
      </Slab>
      <Slab title={title(at)} className="gx-cad-edit">
        <fieldset disabled={!canEdit}>
          {at.take !== undefined
            ? <label className="gx-cad-field">Name<input type="text" maxLength={28} defaultValue={title(at)} key={at.id} onBlur={(e) => { const v = e.target.value; if (v.trim() && v !== title(at)) { void nameTake(at.take!, v).then(loadTakes).then(setTakes); line({ name: v.trim() }); } }} /></label>
            : <>
              <ol className="gx-cad-words">{at.words.map((w, i) => <li key={i}><span>{bare(w)}</span>{at.words.length > 1 && <button type="button" aria-label={`Take out ${bare(w)}`} onClick={() => line({ words: at.words.filter((_, k) => k !== i), name: undefined })}>×</button>}</li>)}</ol>
              <p className="gx-dim">{(LAST as readonly string[]).includes(at.words[at.words.length - 1]) ? `The ball is snapped on "${bare(at.words[at.words.length - 1])}".` : 'It does not end on a snap word, so "Hut" is added.'}</p>
              <div className="gx-choices" role="group" aria-label="Add a word">{WORDS.map((w) => <button key={w} type="button" disabled={at.words.length >= LONGEST} onClick={() => { line({ words: [...at.words, w], name: undefined }); }}>{bare(w)}</button>)}</div>
            </>}
          <div className="gx-cad-field"><span id="cad-odds">How often</span><div className="gx-choices" role="group" aria-labelledby="cad-odds">{ODDS.map((t, i) => <button key={t} type="button" aria-pressed={at.odds === i + 1} onClick={() => line({ odds: i + 1 })}>{t}</button>)}</div></div>
        </fieldset>
      </Slab>
      <Slab title="His voice">
        <fieldset disabled={!canEdit}>
          <div className="gx-choices" role="group" aria-label="Voice">{VOICES.map((v, i) => <button key={v} type="button" aria-pressed={c.voice === i} onClick={() => { put({ voice: i }); preview({ ...c, voice: i }, at); }}>{v}</button>)}</div>
          <label className="gx-cad-field">Pitch<input type="range" min={0} max={100} value={c.pitch} onChange={(e) => put({ pitch: Number(e.target.value) })} onPointerUp={() => preview(cadenceOf(p), at)} /></label>
          <label className="gx-cad-field">Pace<input type="range" min={0} max={100} value={c.pace} onChange={(e) => put({ pace: Number(e.target.value) })} onPointerUp={() => preview(cadenceOf(p), at)} /></label>
          <div className="gx-cad-field"><span id="cad-body">Before the snap</span><div className="gx-choices" role="group" aria-labelledby="cad-body">{(Object.keys(BODIES) as Array<Cadence["body"]>).map((k) => <button key={k} type="button" aria-pressed={c.body === k} onClick={() => put({ body: k })}>{BODIES[k]}</button>)}</div></div>
          <div className="gx-row"><Btn onClick={() => preview(c, at)}><Volume2 size={16} aria-hidden="true" />Hear it</Btn><Btn look="quiet" onClick={() => { seed.n += 7919; put(ownCadence({ id: seed.n })); setOpen(1); }}><Shuffle size={16} aria-hidden="true" />Surprise me</Btn>{p.cadence && <Btn look="quiet" onClick={() => { delete p.cadence; setOpen(1); again((n) => n + 1); onChange(); }}>His own again</Btn>}</div>
        </fieldset>
      </Slab>
      {canRecord() && <Slab title="Your own calls">
        <p className="gx-dim">Record what is shouted when something happens. With more than one, a random one is heard. They stay on this device and are sent nowhere.</p>
        <ul className="gx-cad-calls">{events.map((k) => { const mine = c.own?.[k] ?? []; return (
          <li key={k}><b>{EVENTS[k]}</b><span>{mine.map((id) => { const t = takes.find((x) => x.id === id); return <span key={id} className="gx-cad-take">{t?.name ?? "Another device"}<button type="button" aria-label={`Hear ${t?.name ?? "it"}`} disabled={!t} onClick={() => t && hearOwn(t)}><Play size={14} aria-hidden="true" /></button>{canEdit && <button type="button" aria-label={`Delete ${t?.name ?? "it"}`} onClick={() => { put({ own: { ...c.own, [k]: mine.filter((x) => x !== id) } }); void dropTake(id).then(loadTakes).then(setTakes); }}>×</button>}</span>; })}</span>
            {canEdit && <Btn small disabled={!!on || mine.length >= 8} busy={on === k} onClick={() => void take(k, `${EVENTS[k].replace(/^An? /, "")} ${mine.length + 1}`, (id) => put({ own: { ...c.own, [k]: [...mine, id] } }))}><Mic size={15} aria-hidden="true" />{on === k ? "Say it now" : "Record"}</Btn>}</li>); })}</ul>
      </Slab>}
    </div>
  );
}
