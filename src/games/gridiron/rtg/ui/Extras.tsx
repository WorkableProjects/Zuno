/** The locker's other corners: what you wear, what you do well, and the minute between two chapters. */
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { GearTab } from "../../shell/GearTab";
import { canRecord, hearOwn, keepOwn, loadOwn, ownNow, record, type Word } from "../../gmOwnVoice";
import { reducedMotion } from "../../shell/motion";
import { portraitUrl } from "../../shell/portrait";
import { ability, asHeld, FINDS, found, learn, letGo, levelUp, mayName, name, nextLevel, owned, PRICE, room, SIGNATURES, WAYS, type Way } from "../abilities";
import { man, myTeam } from "../life";
import { FaceFields, LogoPick } from "./Create";
import { Leaf, Press, useRoad } from "./bits";

const WORDS: Array<[Word, string]> = [["set", "Set"], ["hut", "Hut!"]];
/** Two words, said once, heard on every snap he takes. */
function Voice() {
  const [got, setGot] = useState<Word[]>([]), [on, setOn] = useState<Word | null>(null), [said, setSaid] = useState("");
  useEffect(() => { void loadOwn().then((x) => setGot([...x])); }, []);
  const take = async (w: Word) => {
    setOn(w); setSaid("");
    try {
      const x = await record();
      if (!x) setSaid("Nothing was heard. Louder: the whole line has to hear it.");
      else { await keepOwn(w, x); hearOwn(x); setGot([...await loadOwn()]); }
    } catch { setSaid("The microphone was refused. The recorded voices are used instead."); }
    setOn(null);
  };
  return <>
    <h2 className="rd-h">Your own voice at the line</h2>
    <p className="rd-lead">Say it once and you hear yourself on every snap. It is kept on this device and sent nowhere.</p>
    {canRecord() ? <div className="rd-row">{WORDS.map(([w, t]) => <span key={w} className="rd-row"><Press disabled={!!on} onClick={() => void take(w)}>{on === w ? "Say it now" : got.includes(w) ? `Say "${t}" again` : `Record "${t}"`}</Press>{got.includes(w) && <><Press quiet onClick={() => { const x = ownNow(w); if (x) hearOwn(x); }}>Listen</Press><Press quiet onClick={() => { void keepOwn(w, null).then(async () => setGot([...await loadOwn()])); }}>Clear</Press></>}</span>)}</div> : <p>This browser cannot record. The recorded voices are used.</p>}
    {said && <p role="status">{said}</p>}
  </>;
}
export function LookPage() {
  const { l, go, touch } = useRoad(), [tab, setTab] = useState<"gear" | "face" | "voice">("gear");
  const p = man(l);
  return (
    <Leaf title="Your look" wide onClose={() => go(null)}>
      <div className="rd-tabs" role="tablist">{([["gear", "Gear and motion"], ["face", "Face and ink"], ["voice", "Your voice"]] as const).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === "gear" && <div className="gx rd-gear"><GearTab p={p} canEdit /></div>}
      {tab === "face" && <div className="rd-make"><div className="rd-make-face"><img src={portraitUrl(p, myTeam(l).colors, "neutral")} alt="" /></div><div className="rd-fields">
        <label>Beard<select value={p.look?.beard ?? "none"} onChange={(e) => { p.look = { ...p.look!, beard: e.target.value }; touch(); }}>{["none", "stubble", "goatee", "moustache", "strap", "boxed", "full", "heavy"].map((b) => <option key={b}>{b}</option>)}</select></label>
        <label>Hair<select value={p.look?.hair ?? ""} onChange={(e) => { p.look = { ...p.look!, hair: e.target.value || undefined }; touch(); }}>{["", "bald", "buzz", "fade", "crop", "waves", "afro", "locs", "curls", "rows", "bun"].map((b) => <option key={b} value={b}>{b || "As it falls"}</option>)}</select></label>
        <FaceFields look={p.look ?? {}} put={(x) => { p.look = { ...p.look!, ...x }; touch(); }} />
      </div>
      {l.chapter === "hs" && <div className="rd-wide"><h2 className="rd-h">Your school's logo</h2><LogoPick school={{ name: myTeam(l).city, mascot: myTeam(l).name, colors: myTeam(l).colors, image: myTeam(l).logo.image }} onPick={(image) => { const t = myTeam(l); l.school.image = image; t.logo = { ...t.logo, image }; touch(); }} /></div>}</div>}
      {tab === "voice" && <Voice />}
    </Leaf>
  );
}
export function Abilities() {
  const { l, touch } = useRoad(), mine = owned(l), [called, setCalled] = useState(`The ${man(l).last}`), left = room(l) - mine.length;
  return <>
    <h2 className="rd-h">What you do well</h2>
    <p className="rd-lead">You find it by doing it. {mine.length} of {room(l)} places taken{left > 0 ? "" : "; there is more room as your name grows"}. Each costs {PRICE} mind points.</p>
    <div className="rd-ways">{(Object.keys(WAYS) as Way[]).map((w) => (
      <section key={w}><h3>{w}</h3><p>{WAYS[w]}</p><ul>
        {FINDS.filter((f) => f.way === w).map((f) => { const a = ability(asHeld(l, f.id))!, up = nextLevel(l, f), on = mine.includes(f.id), ok = found(l, f), n = Math.min(f.need, l.deeds[f.deed] ?? 0); return (
          <li key={f.id} data-on={on || undefined} data-shut={!ok || undefined}><b>{!ok && <Lock size={15} aria-hidden="true" />}{a.name}</b><small>{ok ? a.text : `${n} of ${f.need} ${f.how}`}</small>
            {on && up && <><small>{up.ready ? `${ability(`${f.id}:${up.to}`)!.name}: ${ability(`${f.id}:${up.to}`)!.text}` : `Next level: ${up.why}`}</small>{up.ready && <Press disabled={l.bank.mind < up.price} onClick={() => touch(levelUp(l, f.id) ?? `${ability(asHeld(l, f.id))!.name}.`)}>Go further, {up.price} mind</Press>}</>}
            {ok && (on ? <Press quiet onClick={() => { letGo(l, f.id); touch(`You let ${a.name} go.`); }}>Let it go</Press> : <Press disabled={left < 1 || l.bank.mind < PRICE} onClick={() => touch(learn(l, f.id) ?? `${a.name} is yours.`)}>Learn it</Press>)}</li>); })}
        {l.signature?.id === SIGNATURES[w] ? <li data-on><b>{l.signature.name}</b><small>Yours alone. {ability(SIGNATURES[w])!.text}</small></li>
          : mayName(l, w) && <li><b>Your signature</b><small>{ability(SIGNATURES[w])!.text}</small><label>What do they call it?<input value={called} maxLength={24} onChange={(e) => setCalled(e.target.value)} /></label><Press big onClick={() => { name(l, w, called); touch(l.signature!.name); }}>That is its name</Press></li>}
      </ul></section>))}</div>
  </>;
}
/** A minute made of what he really did. Nothing is shown that did not happen. */
export function Bridge() {
  const { l, touch } = useRoad(), b = l.bridge!, [n, setN] = useState(0), done = () => { l.bridge = null; touch(); };
  useEffect(() => { if (reducedMotion()) return; const id = window.setTimeout(() => (n + 1 < b.lines.length ? setN(n + 1) : undefined), 3400); return () => window.clearTimeout(id); }, [n, b.lines.length]);
  const k = b.lines.length > 1 ? n / (b.lines.length - 1) : 1;
  return (
    <div className="rd-bridge" role="dialog" aria-modal="true" aria-label={`${b.from} to ${b.to}`} style={{ "--a": b.a[0], "--b": b.a[1], "--a2": b.b[0], "--b2": b.b[1] } as React.CSSProperties}>
      <i aria-hidden="true" style={{ opacity: k }} />
      <p className="rd-bridge-top">{b.from}</p>
      <ol>{b.lines.map((x, i) => <li key={i} data-now={i === n || undefined} data-gone={i < n || undefined}><b>{x.text}</b><small>{x.note}</small></li>)}</ol>
      <div className="rd-row"><Press quiet onClick={done}>Skip</Press>{n + 1 >= b.lines.length ? <Press big autoFocus data-pad-go="" onClick={done}>{b.to}</Press> : <Press data-pad-go="" onClick={() => setN(n + 1)}>Next</Press>}</div>
    </div>
  );
}
