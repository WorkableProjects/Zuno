/** Test it: the drawn play in the real engine, many times, with the numbers and one run to watch. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG, type DefCallEx } from "../gmPlayCatalog";
import type { Career } from "../gmTypes";
import type { PlayPlan } from "../sim/plan/types";
import type { Played } from "../sim/play/run";
import { planOf } from "./pickList";
import { filmRun, inputFor, report, runTest, type TestRun, type TestSetup } from "./testPlay";
import { TopView } from "./TopView";

/** The 3D field is heavy, so it is fetched the first time a run is watched on it. */
const Run3D = lazy(() => import("./Run3D"));

export interface TestPanelProps {
  unit: "offense" | "defense";
  /** The play being drawn, or the call when a defense is. */
  plan: PlayPlan | null;
  def: DefCallEx | null;
  career?: Career | null;
  /** Something about the play is against the rules. */
  blocked: string | null;
}

export function TestPanel({ unit, plan, def, career, blocked }: TestPanelProps) {
  const [against, setAgainst] = useState(unit === "offense" ? "nickel-cover-3" : "dig");
  const [n, setN] = useState(20);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [film, setFilm] = useState<{ played: Played; plan: PlayPlan; ballY: number; seed: number } | null>(null);
  const [flat, setFlat] = useState(false);
  const [no3D, setNo3D] = useState(false);
  const [loading, setLoading] = useState<number | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const filmStop = useRef<(() => void) | null>(null);
  const tested = useRef<TestSetup | null>(null);
  const [stale, setStale] = useState(false);
  useEffect(() => () => { stop.current?.(); filmStop.current?.(); }, []);
  useEffect(() => { if (tested.current && (tested.current.plan !== plan && unit === "offense" || unit === "defense" && tested.current.def.plan !== def?.plan)) setStale(true); }, [plan, def, unit]);

  const setup = (): TestSetup | null => {
    const d = unit === "offense" ? DEF_CATALOG.find((p) => p.id === against)?.call : def;
    const o = unit === "offense" ? plan : [...OFF_CATALOG, ...TRICK_CATALOG].filter((p) => p.id === against).map((p) => planOf(p))[0];
    return d && o ? { plan: o, def: d, mine: unit, career } : null;
  };
  const start = async () => {
    const s = setup();
    if (!s) return;
    stop.current?.();
    tested.current = s;
    setStale(false);
    setRuns([]);
    setFilm(null);
    setError("");
    setBusy(true);
    const t = runTest(s, n, (r) => setRuns((x) => [...x, r]));
    stop.current = t.stop;
    try {
      await t.done;
    } catch {
      setError("The engine stopped before it finished. Try again.");
    }
    if (stop.current === t.stop) setBusy(false);
  };
  const watch = async (seed: number) => {
    const s = tested.current;
    if (!s) return;
    filmStop.current?.();
    setLoading(seed);
    const f = filmRun(s, seed);
    filmStop.current = f.stop;
    try {
      const played = await f.film;
      const inp = inputFor(s, seed);
      setFilm({ played, plan: inp.plan, ballY: inp.ballY, seed });
    } catch {
      setError("That run could not be shown.");
    }
    setLoading(null);
  };

  const r = useMemo(() => report(runs), [runs]);
  const sorted = useMemo(() => [...runs].sort((a, b) => b.yards - a.yards), [runs]);
  const lo = Math.min(-5, ...runs.map((x) => x.yards));
  const hi = Math.max(20, ...runs.map((x) => x.yards));
  const usual = sorted.length ? sorted.reduce((a, b) => (Math.abs(b.yards - r.avg) < Math.abs(a.yards - r.avg) ? b : a)) : null;
  const picks: Array<[string, TestRun | undefined | null]> = [["Best", sorted[0]], ["Typical", usual], ["Worst", sorted[sorted.length - 1]]];
  const whole = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v)}`;
  const yd = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`;

  return (
    <div className="gp-test">
      <div className="gp-form is-two">
        <label>{unit === "offense" ? "Against" : "Against the play"}<select value={against} disabled={busy} onChange={(e) => setAgainst(e.target.value)}>{(unit === "offense" ? DEF_CATALOG : [...OFF_CATALOG, ...TRICK_CATALOG]).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Runs<select value={n} disabled={busy} onChange={(e) => setN(Number(e.target.value))}>{[5, 10, 20, 30, 50].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {busy
        ? <button type="button" className="gp-go is-stop" onClick={() => { stop.current?.(); setBusy(false); }}>Stop after {runs.length}</button>
        : <button type="button" className="gp-go" disabled={!!blocked} onClick={() => void start()}>Test it {n} times</button>}
      {blocked && <p className="gp-note-line">Fix this first: {blocked}</p>}
      {busy && <div className="gp-progress"><progress max={n} value={runs.length} aria-label="Runs finished" /><span role="status">{runs.length} of {n}</span></div>}
      {error && <p role="alert" className="gp-note-line is-bad">{error}</p>}
      {runs.length > 0 && (
        <div className="gp-result" aria-live="off">
          {stale && <p className="gp-note-line">You changed the play since this test.</p>}
          <dl>
            <div><dt>Average</dt><dd>{yd(r.avg)}<small> yards</small></dd></div>
            <div><dt>{r.passes ? "Completed" : "Worked"}</dt><dd>{r.passes ? `${Math.round((r.caught / r.passes) * 100)}%` : `${Math.round((r.worked / r.n) * 100)}%`}<small>{r.passes ? ` ${r.caught} of ${r.passes}` : ` ${r.worked} of ${r.n}`}</small></dd></div>
            <div><dt>Usual range</dt><dd>{whole(r.low)} to {whole(r.high)}</dd></div>
          </dl>
          <div className="gp-dots" role="img" aria-label={`Yards gained on each run, from ${sorted[sorted.length - 1].yards} to ${sorted[0].yards}.`}>
            {[0, 10, 20, 30, 40, 50].filter((v) => v <= hi).map((v) => <i key={v} style={{ left: `${((v - lo) / (hi - lo)) * 100}%` }}>{v}</i>)}
            {runs.map((x) => { const k = runs.filter((y) => y.yards === x.yards).indexOf(x); return <span key={x.seed} className={x.wrong ? "" : "is-good"} style={{ left: `${((x.yards - lo) / (hi - lo)) * 100}%`, bottom: 20 + Math.min(k, 6) * 9 }} />; })}
          </div>
          <h3>{unit === "offense" ? "What went wrong" : "How it was stopped"}</h3>
          {r.wrong.length ? <ol className="gp-wrong">{r.wrong.slice(0, 4).map((w) => <li key={w.text}><span>{w.text}</span><b>{w.n} of {r.n}</b></li>)}</ol> : <p className="gp-note-line">{unit === "offense" ? "Nothing. It worked every time." : "It never was. They gained every time."}</p>}
          <h3>Watch a run</h3>
          <div className="gp-watch">
            {picks.map(([l, x]) => x && <button key={l} type="button" className="gp-tool" aria-pressed={film?.seed === x.seed} disabled={loading !== null} onClick={() => void watch(x.seed)}>{loading === x.seed ? "Loading" : `${l}, ${whole(x.yards)}`}</button>)}
          </div>
          {film && career && !no3D && (
            <div className="gp-watch" role="group" aria-label="How to watch">
              <button type="button" className="gp-tool" aria-pressed={!flat} onClick={() => setFlat(false)}>On the 3D field</button>
              <button type="button" className="gp-tool" aria-pressed={flat} onClick={() => setFlat(true)}>From above</button>
            </div>
          )}
          {film && (!career || flat || no3D) && <TopView key={film.seed} played={film.played} plan={film.plan} ballY={film.ballY} />}
          {film && career && !flat && !no3D && <Suspense fallback={<p className="gp-note-line" role="status">Loading the field</p>}><Run3D key={film.seed} played={film.played} plan={film.plan} ballY={film.ballY} seed={film.seed} career={career} mine={unit} onLost={() => setNo3D(true)} /></Suspense>}
        </div>
      )}
    </div>
  );
}
