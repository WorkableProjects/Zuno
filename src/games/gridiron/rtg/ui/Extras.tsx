/** The locker's other corners: what you wear, what you do well, and the minute between two chapters. */
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { GearTab } from "../../shell/GearTab";
import { reducedMotion } from "../../shell/motion";
import { ability, FINDS, found, learn, letGo, mayName, name, owned, PRICE, room, SIGNATURES, WAYS, type Way } from "../abilities";
import { man } from "../life";
import { Leaf, Press, useRoad } from "./bits";

export function LookPage() {
  const { l, go } = useRoad();
  return <Leaf title="Your look" wide onClose={() => go(null)}><div className="gx rd-gear"><GearTab p={man(l)} canEdit /></div></Leaf>;
}
export function Abilities() {
  const { l, touch } = useRoad(), mine = owned(l), [called, setCalled] = useState(`The ${man(l).last}`), left = room(l) - mine.length;
  return <>
    <h2 className="rd-h">What you do well</h2>
    <p className="rd-lead">You find it by doing it. {mine.length} of {room(l)} places taken{left > 0 ? "" : "; there is more room as your name grows"}. Each costs {PRICE} mind points.</p>
    <div className="rd-ways">{(Object.keys(WAYS) as Way[]).map((w) => (
      <section key={w}><h3>{w}</h3><p>{WAYS[w]}</p><ul>
        {FINDS.filter((f) => f.way === w).map((f) => { const a = ability(f.id)!, on = mine.includes(f.id), ok = found(l, f), n = Math.min(f.need, l.deeds[f.deed] ?? 0); return (
          <li key={f.id} data-on={on || undefined} data-shut={!ok || undefined}><b>{!ok && <Lock size={15} aria-hidden="true" />}{a.name}</b><small>{ok ? a.text : `${n} of ${f.need} ${f.how}`}</small>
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
      <div className="rd-row"><Press quiet onClick={done}>Skip</Press>{n + 1 >= b.lines.length ? <Press big autoFocus onClick={done}>{b.to}</Press> : <Press onClick={() => setN(n + 1)}>Next</Press>}</div>
    </div>
  );
}
