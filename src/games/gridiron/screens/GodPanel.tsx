/** God Mode's controls in a game. They open over the play picker and change the game between plays. */
import { useState } from "react";
import type { GameState } from "../gmEngine";
import { gameLocked, SKIES, type GamePatch } from "../gmGodGame";
import type { Weather } from "../gmTypes";

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const secs = (t: string) => { const m = /^(\d{1,2}):?(\d{2})?$/.exec(t.trim()); return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : NaN; };
export function GodPanel({ g, ready, onSet, onClose }: { g: GameState; ready: boolean; onSet: (x: GamePatch) => string | null; onClose: () => void }) {
  const [score, setScore] = useState<[number, number]>([...g.score]);
  const [quarter, setQuarter] = useState(Math.min(4, g.quarter)), [clock, setClock] = useState(clockText(g.clock));
  const [poss, setPoss] = useState<0 | 1>(g.poss), [ballOn, setBallOn] = useState(g.ballOn), [down, setDown] = useState(g.down), [dist, setDist] = useState(g.dist);
  const [outs, setOuts] = useState<[number, number]>([...g.timeouts]), [sky, setSky] = useState<Weather>(g.weather), [said, setSaid] = useState("");
  const why = ready ? gameLocked(g) : "Changes wait until the play is over.";
  const teams = [g.home, g.away] as const;
  const go = (x: GamePatch) => { const no = onSet(x); if (no) setSaid(no); else onClose(); };
  const two = (v: [number, number], i: 0 | 1, n: number): [number, number] => (i ? [v[0], n] : [n, v[1]]);
  const num = (label: string, value: number, lo: number, hi: number, set: (n: number) => void) => <label key={label}>{label}<input type="number" min={lo} max={hi} value={value} onChange={(e) => set(Number(e.target.value))} /></label>;
  const end = 100 - ballOn, spot = ballOn === 50 ? "Midfield" : ballOn < 50 ? `Own ${ballOn}` : `Opponent ${end}`;
  return (
    <section className="gd-pop gd-god" role="group" aria-label="God Mode">
      <header><strong>God Mode</strong><button type="button" className="btn btn-quiet btn-sm" onClick={onClose}>Close</button></header>
      {(why || said) && <p className="meta" role="status">{why ?? said}</p>}
      <div className="gd-god-grid">
        {([1, 0] as const).map((i) => num(`${teams[i].abbr} score`, score[i], 0, 99, (n) => setScore(two(score, i, n))))}
        <label>Quarter<select value={quarter} onChange={(e) => setQuarter(Number(e.target.value))}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}</option>)}</select></label>
        <label>Clock<input type="text" inputMode="numeric" value={clock} onChange={(e) => setClock(e.target.value)} /></label>
        <label>Ball<select value={poss} onChange={(e) => setPoss(Number(e.target.value) as 0 | 1)}>{([1, 0] as const).map((i) => <option key={i} value={i}>{teams[i].name}</option>)}</select></label>
        <label>Weather<select value={sky} onChange={(e) => setSky(e.target.value as Weather)}>{SKIES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Down<select value={down} onChange={(e) => setDown(Number(e.target.value))}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}</option>)}</select></label>
        {num("Yards to go", dist, 1, 99, setDist)}
        {([1, 0] as const).map((i) => num(`${teams[i].abbr} timeouts`, outs[i], 0, 3, (n) => setOuts(two(outs, i, n))))}
      </div>
      <label className="gd-god-spot">Ball on: {spot}<input type="range" min={1} max={99} value={ballOn} onChange={(e) => setBallOn(Number(e.target.value))} /></label>
      <div className="gd-god-row">
        <button type="button" className="btn btn-sm" disabled={!!why} onClick={() => { const t = secs(clock); if (Number.isNaN(t)) setSaid("Write the clock as minutes and seconds, like 2:00."); else go({ score, quarter, clock: t, poss, ballOn, down, dist, timeouts: outs, weather: sky }); }}>Set the game</button>
        <button type="button" className="btn btn-quiet btn-sm" disabled={!!why} onClick={() => go({ ballOn: 98, down: 1, dist: 2 })}>Ball at the 2</button>
        <button type="button" className="btn btn-quiet btn-sm" disabled={!!why} onClick={() => go({ poss: g.poss ? 0 : 1 })}>Give them the ball</button>
        <button type="button" className="btn btn-quiet btn-sm" disabled={!!why} onClick={() => go({ quarter: 4, clock: 120 })}>Two-minute drill</button>
      </div>
    </section>
  );
}
