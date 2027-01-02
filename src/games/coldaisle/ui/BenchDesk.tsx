/**
 * The bench. Everything is done with the hands: a part is picked up from the lower edge and carried to its place, paste is rubbed on, plugs are
 * pulled into their sockets, the lid is pressed shut, the stick goes into its port and the button is pressed on the case itself.
 * A press picks up and a second press puts down, so nobody has to hold a button. With keys or a pad the one button in the line does the same moves.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { Cable, Check, CircuitBoard, Cpu, Fan, HardDrive, MemoryStick, Network, PcCase, PlugZap, Usb, Video, type LucideIcon } from "lucide-react";
import type { Action, ActionResult, View } from "../sim/api";
import type { CaWalkStage, Held } from "../field3d/api";
import type { CableRunId, SlotKind } from "../types";
import type { HandSound } from "../audio/plan";
import { PART_BY_ID } from "../data";
import { formatMoney, formatNum } from "./format";
import { formatBytes, partName } from "./guide";
import { SLOT_NAMES, RUN_NAMES, blockedBy, extrasOf, itemsIn, jobText, jobsOf, looseRuns } from "./build";
import { partFacts } from "./WorkDrawer";

const ICONS: Record<Held, LucideIcon> = { chassis: PcCase, board: CircuitBoard, processor: Cpu, cooler: Fan, memory: MemoryStick, drive: HardDrive, psu: PlugZap, cable: Cable, network: Network, accelerator: Video, usb: Usb };
interface Carried { uid: number; partId: string; slot: Held }
type Grip = { kind: "part"; part: Carried } | { kind: "plug"; run: CableRunId } | { kind: "paste" };
/** Further than this and it is a drag, not a press. */
const FAR = 8;
/** A finger covers what it holds: the part is shown above it. */
const LIFT = 46;

export function BenchDesk({ view, host, stage, helper, tabs, onAction, onSay, onHand, onClose }: {
  view: View;
  host: RefObject<HTMLDivElement | null>;
  stage: RefObject<CaWalkStage | null>;
  /** The line of the tutorial; without it the bench says itself what is next. */
  helper: ReactNode;
  tabs: ReactNode;
  onAction: (action: Action) => Promise<ActionResult>;
  onSay: (text: string) => void;
  onHand: (sound: HandSound) => void;
  onClose: () => void;
}) {
  const server = view.bench?.server ?? null, jobs = jobsOf(view), job = jobs.find((j) => !j.done) ?? null;
  const [chosen, setChosen] = useState<SlotKind | null>(null);
  const [grip, setGrip] = useState<Grip | null>(null), [over, setOver] = useState(false), [spread, setSpread] = useState(0);
  const extras = extrasOf(view);
  const wanted = chosen && server && !server.closed && itemsIn(server, chosen).some((x) => !x) ? chosen : null;
  const slot = wanted ?? (job && job.id in SLOT_NAMES ? (job.id as SlotKind) : null);
  const spot = wanted ?? job?.spot ?? null;
  const live = useRef({ view, server, job, spot, grip, spread });
  useEffect(() => { live.current = { view, server, job, spot, grip, spread }; });
  const drag = useRef<{ x: number; y: number; id: number; far: boolean; pull: { slot: SlotKind; index: number } | null } | null>(null);

  useEffect(() => { stage.current?.need(spot); }, [spot, stage]);
  useEffect(() => { if (spot !== "paste") setSpread(0); }, [spot, server?.uid]);
  useEffect(() => () => { stage.current?.need(null); stage.current?.drop("back"); }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Under a finger that carries, the part is held above it; where somebody taps is where it goes. */
  const above = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  // What the lines above and the parts below leave free is where the machine is framed.
  useEffect(() => {
    const el = root.current, box = host.current;
    if (!el || !box) return;
    const measure = () => {
      const r = box.getBoundingClientRect(), mid = r.left + r.width / 2;
      let top = 52;
      for (const c of el.children) {
        const b = c.getBoundingClientRect();
        if (c.tagName !== "FOOTER" && b.width && b.left < mid && b.right > mid) top = Math.max(top, (c as HTMLElement).offsetTop + b.height);
      }
      const edge = el.querySelector<HTMLElement>("footer")!;
      stage.current?.room(top + 6, edge.offsetTop - 6);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    for (const c of el.children) ro.observe(c);
    return () => ro.disconnect();
  }, [host, stage, helper === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = useCallback((e: { clientX: number; clientY: number; pointerType?: string }) => {
    const r = host.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) - (above.current && e.pointerType === "touch" ? LIFT : 0) };
  }, [host]);

  const take = useCallback((next: Grip | null) => { live.current.grip = next; setGrip(next); setOver(false); }, []);
  /** Lets go of what is in the hand. */
  const back = useCallback(() => {
    const g = live.current.grip;
    if (g?.kind === "part") stage.current?.drop("back");
    if (g?.kind === "plug") stage.current?.letGo(g.run, false);
    take(null);
  }, [stage, take]);
  const pasted = useCallback((covered: number) => {
    const s = live.current.server;
    if (!s) return;
    take(null);
    void onAction({ type: "paste", serverUid: s.uid, quality: covered });
    onHand("screw");
  }, [onAction, onHand, take]);
  const moveTo = useCallback((p: { x: number; y: number }, start = false) => {
    const g = live.current.grip, st = stage.current;
    if (!g || !st) return false;
    if (g.kind === "paste") {
      const n = st.dab(p.x, p.y, start);
      if (n !== live.current.spread) { live.current.spread = n; setSpread(n); if (n >= 0.999) pasted(1); }
      return false;
    }
    const fits = g.kind === "part" ? !!st.hold(g.part, p.x, p.y) : st.pull(g.run, p.x, p.y);
    setOver(fits);
    return fits;
  }, [pasted, stage]);
  const putIn = useCallback(() => {
    const { grip: g, server: s } = live.current, st = stage.current;
    if (!g || !s || !st) return;
    if (g.kind === "plug") {
      st.letGo(g.run, true);
      void onAction({ type: "cable", serverUid: s.uid, run: g.run, plugged: true, route: "tidy" });
      onHand("plug");
    } else if (g.kind === "part") {
      st.drop("fit");
      if (g.part.slot === "usb") { void onAction({ type: "installSystem", serverUid: s.uid }).then((r) => { if (r.ok) onHand("plug"); else st.drop("back"); }); }
      else void onAction({ type: "fitPart", serverUid: s.uid, partUid: g.part.uid }).then((r) => { if (r.ok) setChosen(null); });
    }
    take(null);
  }, [onAction, onHand, stage, take]);

  const pickUp = useCallback((part: Carried, p: { x: number; y: number }) => {
    if (live.current.server?.closed && part.slot !== "usb") { onSay("Press the lid to open the case first."); return false; }
    if (part.slot !== "usb") setChosen((c) => (live.current.job?.id === part.slot ? c : (part.slot as SlotKind)));
    take({ kind: "part", part });
    onHand("lift");
    stage.current?.hold(part, p.x, p.y);
    return true;
  }, [onHand, onSay, stage, take]);

  // What the pointer does on the machine, and with something in the hand anywhere on the page.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const down = (e: PointerEvent) => {
      const { grip: g, server: s } = live.current, st = stage.current;
      if (!st || !s || drag.current || (e.target as HTMLElement).closest("button, header, aside, nav, footer")) return;
      // Something is in the hand already: this press puts it down.
      above.current = false;
      if (g) { drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: true, pull: null }; moveTo(at(e)); return; }
      const r = el.getBoundingClientRect(), hit = st.touch(e.clientX - r.left, e.clientY - r.top);
      if (!hit) return;
      drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: false, pull: hit.kind === "part" ? { slot: hit.slot, index: hit.index } : null };
      if (hit.kind === "button") { drag.current = null; onHand("button"); void onAction({ type: "power", serverUid: s.uid, on: !s.powered }); }
      else if (hit.kind === "lid") {
        drag.current = null;
        if (s.powered) { onSay("It is running. Press its button to switch it off first."); return; }
        onHand("panel"); void onAction({ type: "closeCase", serverUid: s.uid, closed: !s.closed });
      }
      else if (hit.kind === "paste") { take({ kind: "paste" }); moveTo({ x: e.clientX - r.left, y: e.clientY - r.top }, true); }
      else if (hit.kind === "plug") {
        if (s.powered) { drag.current = null; return; }
        if (hit.plugged) { onHand("unplug"); void onAction({ type: "cable", serverUid: s.uid, run: hit.run, plugged: false, route: "loose" }); }
        take({ kind: "plug", run: hit.run });
      }
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (d && e.pointerId !== d.id) return;
      if (d && !d.far && Math.hypot(e.clientX - d.x, e.clientY - d.y) > FAR) {
        d.far = true;
        if (d.pull) {
          // Pulled out of the case: it comes along in the hand.
          const { slot: from, index } = d.pull, s = live.current.server;
          d.pull = null;
          const item = s && itemsIn(s, from)[index], why = s && blockedBy(s, from);
          if (!s || !item || s.powered) return;
          if (why) { onSay(why); return; }
          above.current = true;
          const p = at(e);
          void onAction({ type: "removePart", serverUid: s.uid, slot: from, index }).then((res) => {
            if (!res.ok) return;
            pickUp({ uid: item.uid, partId: item.partId, slot: from }, p);
            // Let go before the answer came: it goes to the lower edge.
            if (!drag.current) back();
          });
        }
      }
      const g = live.current.grip;
      if (!g || (g.kind === "paste" && !d)) return;
      if (g.kind === "paste") { const r = el.getBoundingClientRect(); moveTo({ x: e.clientX - r.left, y: e.clientY - r.top }); }
      else moveTo(at(e));
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      drag.current = null;
      const g = live.current.grip;
      if (!g) return;
      if (g.kind === "paste") { take(null); return; }
      if (e.type === "pointercancel") { back(); return; }
      // A press without a drag: it stays in the hand until the next press.
      if (!d.far) return;
      if (moveTo(at(e))) putIn(); else back();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && live.current.grip) { e.preventDefault(); e.stopImmediatePropagation(); back(); } };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", key, true);
    };
  }, [at, back, host, moveTo, onAction, onHand, onSay, pickUp, putIn, stage, take]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const cardDown = (part: Carried) => (e: ReactPointerEvent) => {
    if (e.button || drag.current) return;
    e.preventDefault();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const same = live.current.grip?.kind === "part" && live.current.grip.part.uid === part.uid;
    if (live.current.grip) back();
    above.current = true;
    if (!same && pickUp(part, at(e))) drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: false, pull: null };
  };
  /** The same moves without a pointer. */
  const byKeys = () => {
    const st = stage.current, s = server;
    if (!st || !s) return;
    if (grip) { putIn(); return; }
    if (spot === "paste") { const n = st.dabNext(); setSpread(n); if (n >= 0.999) pasted(1); return; }
    if (spot === "lid") { onHand("panel"); void onAction({ type: "closeCase", serverUid: s.uid, closed: !s.closed }); return; }
    if (spot === "button" || !spot) { onHand("button"); void onAction({ type: "power", serverUid: s.uid, on: !s.powered }); return; }
    if (spot === "plugs") {
      const run = looseRuns(s)[0], p = run && st.spot("plugs", run);
      if (run && p) { take({ kind: "plug", run }); st.pull(run, p.x, p.y); setOver(true); }
      return;
    }
    const part = spot === "usb" ? { uid: -1, partId: "", slot: "usb" as const } : cards.find((c) => c.slot === spot);
    if (!part) { onSay("Buy the part first."); return; }
    const p = st.spot(spot);
    if (p && pickUp(part, p)) { st.hold(part, p.x, p.y); setOver(true); }
  };

  const inHand = grip?.kind === "part" ? grip.part.uid : null;
  const cards: Carried[] = view.inventory.flatMap((i) => { const def = PART_BY_ID.get(i.partId); return def ? [{ uid: i.uid, partId: i.partId, slot: def.slot as Held }] : []; })
    .sort((a, b) => Number(b.slot === slot) - Number(a.slot === slot));
  const have = cards.some((c) => c.slot === slot);
  const forSale = slot && !server?.closed && !have ? view.parts.filter((p) => p.unlocked && PART_BY_ID.get(p.partId)?.slot === slot).sort((a, b) => a.cost - b.cost) : [];
  const stick = !!server && server.closed && !server.systemInstalled;
  const bench = view.bench;
  const line = grip?.kind === "plug" ? `${RUN_NAMES[grip.run]}. Its ring glows.`
    : grip?.kind === "part" ? (over ? "Let go." : grip.part.slot === "usb" ? "Into the port at the front." : `${partName(grip.part.partId)}. Carry it to where it lights up.`)
      : !server || !bench ? "The bench is empty. Start a new server."
        : server.powered ? `Running: ${formatNum(bench.computeTF)} TF, ${bench.memoryGB > 0 ? `${formatBytes(bench.memoryGB)} of memory, ` : ""}${Math.round(server.temperature)} °C.`
          : wanted ? (have ? `Drag the ${SLOT_NAMES[wanted].toLowerCase()} to where it lights up.` : `Pick a ${SLOT_NAMES[wanted].toLowerCase()} to buy.`.replace("a memory", "memory"))
            : job ? jobText(job, view) : "";
  const doneCount = jobs.filter((j) => j.done).length;

  return <div className={`ca-bench${grip ? " is-holding" : ""}`} role="region" aria-label="Bench" ref={root}>
    {helper}
    <ol className="ca-bench-jobs" aria-label="Jobs" style={{ "--ca-n": jobs.length } as CSSProperties}>
      {jobs.map((j) => <li key={j.id} className={j.done ? "is-done" : j === job ? "is-now" : ""} aria-current={j === job ? "step" : undefined}>
        <i aria-hidden="true">{j.done && <Check size={12} strokeWidth={3.4} />}</i><span>{j.name}</span></li>)}
    </ol>
    <div className="ca-bench-line" role="status">
      {jobs.length > 0 && <b>{doneCount}/{jobs.length}</b>}
      <p key={line.replace(/\d+/g, "")}>{line}</p>
      {spot === "paste" && spread > 0 && <span className="ca-bench-meter" aria-label={`${Math.round(spread * 100)}% covered`}><i style={{ transform: `scaleX(${spread})` }} /></span>}
      {spot === "paste" && spread >= 0.4 && <button type="button" className="ca-btn ca-btn-compact" onClick={() => pasted(spread)}>Enough</button>}
      {server && <button type="button" className="ca-btn ca-btn-compact ca-by-keys" data-coach="hands" onClick={byKeys}>{grip ? "Put it in" : spot === "paste" ? "Spread some" : spot === "lid" ? (server.closed ? "Open the lid" : "Close the lid") : spot === "button" || !spot ? (server.powered ? "Switch off" : "Press the button") : "Pick it up"}</button>}
    </div>
    <footer className="ca-bench-edge">
      <div className="ca-bench-top">
        {tabs}
        {view.servers.length > 1 && view.servers.map((s) => <button key={s.uid} type="button" className={`ca-btn ca-btn-compact${s.uid === server?.uid ? " is-selected" : ""}`} aria-pressed={s.uid === server?.uid} onClick={() => { back(); setChosen(null); void onAction({ type: "selectServer", uid: s.uid }); }}>{s.name}{s.powered ? " (on)" : ""}</button>)}
        <button type="button" className="ca-btn ca-btn-compact" onClick={() => { back(); setChosen(null); void onAction({ type: "newServer" }); }}>New server</button>
        {extras.map((x) => <button key={x} type="button" className={`ca-btn ca-btn-compact${wanted === x ? " is-selected" : ""}`} aria-pressed={wanted === x} onClick={() => setChosen(wanted === x ? null : x)}>{SLOT_NAMES[x]} +</button>)}
        <button type="button" className="ca-btn ca-btn-compact ca-bench-leave" onClick={onClose}>Step back</button>
      </div>
      <div className="ca-bench-parts" key={slot ?? "none"}>
        {stick && <Card icon={ICONS.usb} name="USB stick" fact="The system" coach="part-usb" held={inHand === -1} now onDown={cardDown({ uid: -1, partId: "", slot: "usb" })} />}
        {!server?.closed && cards.map((c) => <Card key={c.uid} icon={ICONS[c.slot]} name={partName(c.partId)} fact={partFacts(c.partId) || SLOT_NAMES[c.slot as SlotKind]} coach={`part-${c.slot}`} held={inHand === c.uid} now={c.slot === slot} onDown={cardDown(c)} />)}
        {forSale.map((p) => { const Icon = ICONS[slot!]; return <button key={p.partId} type="button" className="ca-bench-card is-sale" disabled={!p.affordable} aria-label={`Buy ${partName(p.partId)} for ${formatMoney(p.cost, view.settings.notation)}`} onClick={() => void onAction({ type: "buyPart", partId: p.partId })}>
          <Icon size={26} strokeWidth={1.6} aria-hidden="true" /><strong>{partName(p.partId)}</strong><small>{partFacts(p.partId) || SLOT_NAMES[slot!]}</small><b>{formatMoney(p.cost, view.settings.notation)}</b></button>; })}
        {forSale.length > 0 && forSale.every((p) => !p.affordable) && <p className="ca-bench-note">Not enough cash yet. Answer questions or guess letters at the computer.</p>}
      </div>
    </footer>
  </div>;
}

function Card({ icon: Icon, name, fact, coach, held, now, onDown }: { icon: LucideIcon; name: string; fact: string; coach: string; held: boolean; now: boolean; onDown: (e: ReactPointerEvent) => void }) {
  return <div className={`ca-bench-card${held ? " is-held" : ""}${now ? " is-now" : ""}`} data-coach={coach} onPointerDown={onDown}>
    <Icon size={26} strokeWidth={1.6} aria-hidden="true" /><strong>{name}</strong><small>{fact}</small></div>;
}
