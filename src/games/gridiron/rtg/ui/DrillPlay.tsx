/** One drill after another, by hand: what it is, the drill itself with a controller, the keyboard or a finger, and how it went. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { claimPad } from "../../../../components/navigation/padNav";
import { watchPads } from "../../../../lib/pads";
import { Glyph } from "../../control/Glyph";
import { usePadKind, usePlayPad } from "../../control/playPad";
import { padWords } from "../../sim/control/pad";
import { gearOf } from "../../gmGear";
import { gmUi } from "../../gmUiSfx";
import type { Venue } from "../../field3d/DrillScene";
import { rngFor } from "../../gmRandom";
import { DRILLS, makeDrill, usual, type DKey, type Drill, type DrillDone, type DrillId, type Shown } from "../drills";
import { man, myTeam } from "../life";
import { Press, useRoad } from "./bits";
import "./drills.css";

const Scene = lazy(() => import("../../field3d/DrillScene"));
const PAD: Partial<Record<number, DKey>> = { 0: "a", 1: "b", 2: "x", 3: "y", 12: "up", 13: "down", 14: "left", 15: "right" };
const KEYS: Record<string, DKey> = { Space: "a", Enter: "a", KeyK: "a", KeyL: "b", KeyJ: "x", KeyI: "y", KeyU: "both", KeyO: "both", ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down" };
const MARK: Record<DKey, Parameters<typeof Glyph>[0]["k"][]> = { a: ["cross"], b: ["circle"], x: ["square"], y: ["triangle"], both: ["l1", "r1"], left: ["left"], right: ["right"], up: ["up"], down: ["down"] } as never;
const Mark = ({ k, size = 34 }: { k: DKey; size?: number }) => <>{MARK[k].map((g) => <Glyph key={g as string} k={g as never} size={size} />)}</>;
/** Buttons in braces, drawn. */
function How({ text }: { text: string }) { return <>{text.split(/(\{\w+\})/).map((x, i) => (/^\{/.test(x) ? <Glyph key={i} k={x.slice(1, -1) as never} size={26} /> : x))}</>; }

export function DrillPlay({ ids, title, venue, seed, onDone }: { ids: DrillId[]; title: string; venue: Venue; seed: string; onDone: (list: DrillDone[]) => void }) {
  const { l } = useRoad(), p = man(l), team = myTeam(l), c = l.world!, kind = usePadKind(), pad = usePlayPad();
  const [n, setN] = useState(0), [on, setOn] = useState<"intro" | "play" | "end">("intro"), [list, setList] = useState<DrillDone[]>([]), [shown, setShown] = useState<Shown | null>(null), [wait, setWait] = useState(false), drill = useRef<Drill | null>(null), spots = useRef<Array<{ x: number; y: number; on: boolean }>>([]);
  const id = ids[n], info = DRILLS[id], rand = useMemo(() => rngFor(l.seed, seed, l.year, n), [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const mates = useMemo(() => [...(team.depth.WR ?? []), ...(team.depth.TE ?? []), ...(team.depth.RB ?? [])].map((x) => c.players[x]).filter((x) => x && x.id !== p.id), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Something to look at behind the words: the drill, standing still.
  if (!drill.current || drill.current.id !== id) drill.current = makeDrill(id, p, rand);
  const finish = useCallback((d: DrillDone) => { gmUi(d.score >= 85 ? "award" : d.score >= 50 ? "confirm" : "back"); setList((x) => [...x, d]); setShown(null); setOn("end"); setWait(true); window.setTimeout(() => setWait(false), 900); }, []);
  const again = useRef(finish); again.current = finish;

  useEffect(() => {
    if (on !== "play") return;
    const d = (drill.current = makeDrill(id, p, rand)), free = claimPad(), down = new Set<string>();
    const press = (from: string, k: DKey) => { if (down.has(from)) return; down.add(from); const said = d.said; d.press(k); if (d.said !== said || d.saidAt === d.t) gmUi(/Wrong|False|Covered|Stuck|Into|slow|Early|early|not him|Too/.test(d.said) ? "back" : "lockIn"); };
    const release = (from: string, k: DKey) => { if (down.delete(from)) d.release(k); };
    const type = (e: KeyboardEvent) => { const k = KEYS[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); if (e.type === "keyup") release(e.code, k); else if (!e.repeat) press(e.code, k); };
    window.addEventListener("keydown", type, true); window.addEventListener("keyup", type, true);
    // Whatever is held as it begins was meant for something else.
    let first = true; const old = new Set<string>();
    const stop = watchPads((g) => {
      const now = new Map<string, DKey>();
      g.buttons.forEach((b, i) => { if (PAD[i] && b.pressed) now.set(`p${i}`, PAD[i]!); });
      if (g.buttons[4]?.pressed && g.buttons[5]?.pressed) now.set("p45", "both");
      const [x = 0, y = 0] = g.axes;
      if (x < -0.55) now.set("sl", "left"); if (x > 0.55) now.set("sr", "right"); if (y < -0.55) now.set("su", "up"); if (y > 0.55) now.set("sd", "down");
      if (first) { first = false; for (const k of now.keys()) old.add(k); }
      for (const k of old) if (!now.has(k)) old.delete(k);
      for (const [from, k] of now) if (!old.has(from)) press(from, k);
      for (const from of [...down]) if (/^[ps]/.test(from) && !from.startsWith("t:") && !now.has(from)) release(from, (from === "p45" ? "both" : PAD[Number(from.slice(1))] ?? { sl: "left", sr: "right", su: "up", sd: "down" }[from]) as DKey);
    });
    touch.current = { press: (k) => press(`t:${k}`, k), release: (k) => release(`t:${k}`, k) };
    let raf = 0, was = performance.now(), drawn = 0;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) { was = ms; return; }
      d.tick((ms - was) / 1000); was = ms;
      if (d.done) { cancelAnimationFrame(raf); again.current(d.done); return; }
      if (ms - drawn > 30) { drawn = ms; setShown(d.show()); }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); stop(); free(); window.removeEventListener("keydown", type, true); window.removeEventListener("keyup", type, true); };
  }, [on, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const touch = useRef<{ press: (k: DKey) => void; release: (k: DKey) => void }>({ press: () => undefined, release: () => undefined });
  const skip = () => finish(usual(id, p, rand)), next = () => { if (n + 1 >= ids.length) onDone(list); else { setN(n + 1); setOn("intro"); } };
  const got = list[list.length - 1], d = drill.current, fresh = d && on === "play" && d.said && d.t - d.saidAt < 1.1;
  return (
    <div className="dr" role="dialog" aria-modal="true" aria-label={`${title}: ${info.name}`} data-nav-scope data-on={on}>
      <Suspense fallback={null}><Scene drill={drill} venue={venue} title={title} p={p} team={team} other={c.teams[(c.userTeam + 1) % c.teams.length]} mates={mates} left={gearOf(p).throws === "left"} motion={p.motion as never} spots={spots} /></Suspense>
      <header className="dr-top"><strong>{title}</strong><ol>{ids.map((x, i) => <li key={`${x}${i}`} data-now={i === n || undefined}>{list[i] ? <b>{list[i].letter}</b> : null}{DRILLS[x].name}</li>)}</ol></header>
      {on === "intro" && <section className="dr-card">
        <h1>{info.name}</h1><p className="dr-about">{info.about}</p>
        <p className="dr-how"><How text={!pad && kind === "ps" ? info.how : info.how} /></p>
        <p className="dr-small">{pad ? "" : "Keyboard: Space is the main button, J K L I the four on the right, arrows to turn. "}An A leaves him {Object.entries(info.gift).map(([k, v]) => `+${v} ${({ spd: "speed", str: "strength", agi: "agility", awr: "awareness", thp: "throw power", tas: "short accuracy", tam: "medium accuracy", tad: "deep accuracy" } as Record<string, string>)[k]}`).join(" and ")} for good.</p>
        <div className="rd-row"><Press big autoFocus key={id} onClick={() => setOn("play")}>Start</Press><Press quiet onClick={skip}>Let it go by</Press></div>
      </section>}
      {on === "play" && shown && <>
        <div className="dr-left"><b>{shown.left}</b>{shown.clock !== null && <span className="dr-clock" role="timer">{shown.clock.toFixed(2)}</span>}</div>
        {shown.targets.map((x, i) => { const s = spots.current[i]; return s?.on && x.state !== "wait" ? <span key={i} className="dr-target" data-state={x.state} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}>{x.state === "lit" && x.ring > 0 && x.ring < 1.4 && <i style={{ transform: `scale(${Math.max(1, 2.5 - 1.5 * x.ring)})` }} />}<Mark k={x.key} size={40} /></span> : null; })}
        {shown.meter && <div className="dr-meter" role="img" aria-label={`${shown.meter.name} ${Math.round(shown.meter.at * 100)}`}><span>{shown.meter.name}</span><div><i className="is-ok" style={{ left: `${shown.meter.from * 100}%`, right: `${(1 - shown.meter.to) * 100}%` }} />{shown.meter.best && <i className="is-best" style={{ left: `${shown.meter.best[0] * 100}%`, right: `${(1 - shown.meter.best[1]) * 100}%` }} />}<b style={{ left: `${shown.meter.at * 100}%` }} /></div></div>}
        {shown.prompt && !["passing", "hotread"].includes(id) && <div className="dr-prompt" key={shown.prompt} data-mash={(id === "forty" || id === "race") && shown.prompt === "a" ? "" : undefined}><Mark k={shown.prompt} size={64} /></div>}
        {fresh && <p className="dr-said" role="status" key={d.saidAt}>{d.said}</p>}
        <div className="dr-touch" aria-hidden="true">{info.keys.filter((k) => !(id === "bench" && k === "a")).map((k) => <button key={k} type="button" tabIndex={-1} onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); touch.current.press(k); }} onPointerUp={() => touch.current.release(k)} onPointerCancel={() => touch.current.release(k)}><Mark k={k} size={38} /></button>)}</div>
      </>}
      {on === "end" && got && <section className="dr-card is-end" data-good={got.score >= 85 || undefined}>
        <b className="dr-letter">{got.letter}</b><h1>{got.text}</h1><p className="dr-about">{info.name}. {got.score >= 93 ? "They will be talking about that one." : got.score >= 85 ? "Heads came up from the clipboards." : got.score >= 67 ? "Good. Somebody wrote it down." : got.score >= 48 ? "About what they expected." : "He has had better days."}</p>
        <div className="rd-row"><Press big disabled={wait} key={String(wait)} autoFocus={!wait} onClick={next}>{n + 1 >= ids.length ? "Done" : `Next: ${DRILLS[ids[n + 1]].name}`}</Press></div>
      </section>}
      <p className="gr-sr" role="status">{padWords(info.how, kind)}</p>
    </div>
  );
}
