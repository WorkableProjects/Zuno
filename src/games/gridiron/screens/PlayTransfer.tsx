/** Many plays at once: tick the ones to share, switch or delete, and look through what is in a file before it comes in. */
import { useMemo, useRef, useState, type DragEvent } from "react";
import { Check, ClipboardCopy, Download, FileUp, Trash2, Upload, X } from "lucide-react";
import { customToDefDef, customToOffDef, customToSpecialDef, exportCustomPlaysJson, MAX_CUSTOM_PLAYS, mergePlays, readPlayFiles, type CustomPlay, type Incoming, type PlayUnit } from "../gmCustomPlays";
import { PlayArt } from "../plays/PlayArt";
import { SpecialArt } from "../plays/SpecialArt";
import { defPlanOf, planOf, STANDARD_PLAN } from "../plays/pickList";

const UNITS: Array<[PlayUnit, string]> = [["offense", "Offense"], ["defense", "Defense"], ["special", "Special teams"]];
const plural = (n: number) => `${n} play${n === 1 ? "" : "s"}`;
export function Thumb({ p }: { p: CustomPlay }) {
  if (p.unit === "special") return <SpecialArt plan={customToSpecialDef(p).plan} aspect={1.7} />;
  if (p.unit === "defense") return <PlayArt plan={STANDARD_PLAN} def={defPlanOf(customToDefDef(p))} aspect={1.7} />;
  return <PlayArt plan={planOf(customToOffDef(p))} aspect={1.7} />;
}

export function ManagePlays({ plays, onChange, onExport, onClose }: { plays: CustomPlay[]; onChange: (plays: CustomPlay[], text: string) => void; onExport: (list: CustomPlay[], file: string) => void; onClose: () => void }) {
  const [on, setOn] = useState<ReadonlySet<string>>(() => new Set(plays.map((p) => p.id)));
  const [file, setFile] = useState("My playbook");
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const picked = plays.filter((p) => on.has(p.id));
  const set = (ids: string[], yes: boolean) => { const next = new Set(on); for (const id of ids) if (yes) next.add(id); else next.delete(id); setOn(next); setAsk(false); setCopied(false); };
  const name = `${file.trim().replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, "-").toLowerCase() || "my-playbook"}.json`;
  return (
    <section className="gp gp-move" aria-label="Export and manage plays">
      <header><div><h2>Export and manage</h2><p>Pick any number of your plays, then share them as one file or change them together.</p></div><button type="button" className="gp-icon" onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button></header>
      <div className="gp-move-list">
        {UNITS.map(([u, label]) => {
          const list = plays.filter((p) => p.unit === u);
          if (!list.length) return null;
          const ids = list.map((p) => p.id), n = ids.filter((id) => on.has(id)).length;
          return (
            <fieldset key={u}>
              <legend><label className="gp-check"><input type="checkbox" checked={n === ids.length} ref={(e) => { if (e) e.indeterminate = n > 0 && n < ids.length; }} onChange={(e) => set(ids, e.target.checked)} />{label}, {n} of {ids.length}</label></legend>
              <ul>{list.map((p) => (
                <li key={p.id} className={on.has(p.id) ? "is-on" : ""}><label><input type="checkbox" checked={on.has(p.id)} onChange={(e) => set([p.id], e.target.checked)} /><span className="gp-move-art"><Thumb p={p} /></span><b>{p.name}</b><small>{p.enabled ? "On game day list" : "Off game day list"}</small></label></li>
              ))}</ul>
            </fieldset>
          );
        })}
      </div>
      <footer>
        <strong aria-live="polite">{picked.length ? `${plural(picked.length)} picked` : "Nothing picked"}</strong>
        <label className="gp-move-name">File name<input type="text" value={file} maxLength={40} onChange={(e) => setFile(e.target.value)} /></label>
        <button type="button" className="gp-go" disabled={!picked.length} onClick={() => onExport(picked, name)}><Download size={17} aria-hidden="true" />Export {picked.length ? plural(picked.length) : ""}</button>
        <button type="button" className="gp-tool" disabled={!picked.length} onClick={() => void navigator.clipboard?.writeText(exportCustomPlaysJson(picked)).then(() => setCopied(true), () => setCopied(false))}>{copied ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}{copied ? "Copied" : "Copy as text"}</button>
        <button type="button" className="gp-tool" disabled={!picked.some((p) => !p.enabled)} onClick={() => onChange(plays.map((p) => (on.has(p.id) ? { ...p, enabled: true } : p)), `${plural(picked.length)} on your game day list.`)}>Turn on</button>
        <button type="button" className="gp-tool" disabled={!picked.some((p) => p.enabled)} onClick={() => onChange(plays.map((p) => (on.has(p.id) ? { ...p, enabled: false } : p)), `${plural(picked.length)} off your game day list.`)}>Turn off</button>
        {ask
          ? <span className="gp-move-ask" role="alertdialog" aria-label="Delete plays">Delete {plural(picked.length)} for good? <button type="button" autoFocus className="gp-tool" onClick={() => setAsk(false)}>Keep</button><button type="button" className="gp-tool is-bad" onClick={() => { onChange(plays.filter((p) => !on.has(p.id)), `Deleted ${plural(picked.length)}.`); setAsk(false); setOn(new Set()); }}>Delete</button></span>
          : <button type="button" className="gp-tool" disabled={!picked.length} onClick={() => setAsk(true)}><Trash2 size={17} aria-hidden="true" />Delete</button>}
      </footer>
    </section>
  );
}

type Choice = "skip" | "add" | "replace";
export function ImportPlays({ plays, onDone, onClose }: { plays: CustomPlay[]; onDone: (plays: CustomPlay[], text: string) => void; onClose: () => void }) {
  const [files, setFiles] = useState<Array<{ name: string; text: string }>>([]);
  const [choice, setChoice] = useState<Record<string, Choice>>({});
  const [over, setOver] = useState(false);
  const [paste, setPaste] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const found = useMemo(() => readPlayFiles(files, plays), [files, plays]);
  const of = (x: Incoming): Choice => choice[x.key] ?? (x.state === "same" ? "skip" : "add");
  const add = async (list: FileList | File[] | null | undefined) => {
    const got = await Promise.all([...(list ?? [])].map(async (f) => ({ name: f.name, text: await f.text().catch(() => "") })));
    if (got.length) setFiles((old) => [...old, ...got]);
    if (input.current) input.current.value = "";
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); };
  const adding = found.plays.filter((x) => of(x) === "add").length, replacing = found.plays.filter((x) => of(x) === "replace").length;
  const room = MAX_CUSTOM_PLAYS - plays.length;
  const all = (c: Choice) => setChoice(Object.fromEntries(found.plays.map((x) => [x.key, c === "replace" && !x.match ? "add" : c])));
  const finish = () => {
    const r = mergePlays(plays, found.plays.filter((x) => of(x) !== "skip").map((item) => ({ item, replace: of(item) === "replace" })));
    const said = [r.added ? `Imported ${plural(r.added)}` : "", r.replaced ? `${r.added ? "replaced" : "Replaced"} ${r.replaced}` : "", r.left ? `${r.left} did not fit` : ""].filter(Boolean);
    onDone(r.plays, `${said.join(", ")}.`);
  };
  return (
    <section className="gp gp-move" aria-label="Import plays">
      <header><div><h2>Import plays</h2><p>Add as many files as you like. Nothing changes until you press Import.</p></div><button type="button" className="gp-icon" onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button></header>
      <div className={`gp-drop${over ? " is-over" : ""}${files.length ? " is-small" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <FileUp size={files.length ? 22 : 40} aria-hidden="true" />
        <p>{files.length ? `${files.length} file${files.length === 1 ? "" : "s"} read` : "Drop play files here"}</p>
        <button type="button" className="gp-tool" onClick={() => input.current?.click()}><Upload size={17} aria-hidden="true" />{files.length ? "Add more files" : "Choose files"}</button>
        <input ref={input} type="file" multiple hidden accept="application/json,.json" aria-label="Play files" onChange={(e) => void add(e.target.files)} />
        <label>Or paste plays as text<input type="text" value={paste} onChange={(e) => setPaste(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && paste.trim()) { setFiles((o) => [...o, { name: "Pasted text", text: paste }]); setPaste(""); } }} placeholder="Paste, then press Enter" /></label>
      </div>
      {found.problems.length > 0 && <ul className="gp-move-bad" role="alert">{found.problems.slice(0, 6).map((p, i) => <li key={i}><b>{p.from}</b> {p.reason}</li>)}{found.problems.length > 6 && <li>And {found.problems.length - 6} more.</li>}</ul>}
      {found.plays.length > 0 && <div className="gp-move-all"><span>{plural(found.plays.length)} found</span><button type="button" className="gp-chip" onClick={() => all("add")}>Add all</button><button type="button" className="gp-chip" onClick={() => all("replace")}>Replace mine where they match</button><button type="button" className="gp-chip" onClick={() => all("skip")}>Skip all</button></div>}
      <div className="gp-move-list">
        {UNITS.map(([u, label]) => {
          const list = found.plays.filter((x) => x.play.unit === u);
          return list.length > 0 && (
            <fieldset key={u}><legend>{label}, {list.length}</legend>
              <ul>{list.map((x) => (
                <li key={x.key} className={of(x) === "skip" ? "" : "is-on"}>
                  <span className="gp-move-art"><Thumb p={x.play} /></span><b>{x.play.name}</b>
                  <small>{x.state === "same" ? `You already have this one${x.match!.name === x.play.name ? "" : `, as ${x.match!.name}`}` : x.state === "name" ? "You have a different play by this name" : x.from}</small>
                  <span className="gp-move-pick" role="group" aria-label={`What to do with ${x.play.name}`}>{(["add", ...(x.match ? ["replace"] : []), "skip"] as Choice[]).map((c) => <button key={c} type="button" className="gp-chip" aria-pressed={of(x) === c} onClick={() => setChoice({ ...choice, [x.key]: c })}>{c === "add" ? (x.state === "new" ? "Add" : "Add as new") : c === "replace" ? "Replace mine" : "Skip"}</button>)}</span>
                </li>
              ))}</ul>
            </fieldset>
          );
        })}
      </div>
      <footer>
        <strong aria-live="polite">{adding > room ? `Only ${room} more will fit` : `${plays.length + adding} of ${MAX_CUSTOM_PLAYS} after this`}</strong>
        <button type="button" className="gp-go" disabled={!adding && !replacing} onClick={finish}><Upload size={17} aria-hidden="true" />Import {adding + replacing ? plural(adding + replacing) : ""}</button>
        <button type="button" className="gp-tool" onClick={onClose}>Cancel</button>
      </footer>
    </section>
  );
}
