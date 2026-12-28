/** Test it, for special teams: the kick or the return in the real engine, and one of the runs to watch. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DEF_CATALOG } from "../gmPlayCatalog";
import { SPECIAL_CATALOG } from "../gmCustomPlays";
import { answers } from "../gmSpecial";
import type { Career } from "../gmTypes";
import { kicks, playOf, type SpecialPlan, type SpecialUse } from "../sim/plan/special";
import type { PlayInput } from "../sim/play/football";
import type { Played } from "../sim/play/run";
import { MEASURE } from "./judgeSpecial";
import { filmRun, inputFor, report, runTest, type TestRun, type TestSetup } from "./testPlay";
import { TopView } from "./TopView";

const Run3D = lazy(() => import("./Run3D"));
const faced = (use: SpecialUse): SpecialUse => (use === "puntret" ? "punt" : use === "kickret" ? "kickoff" : use === "fgblock" ? "fg" : answers(use));

export function SpecialTest({ plan, career, blocked }: { plan: SpecialPlan; career?: Career | null; blocked: string | null }) {
  const list = SPECIAL_CATALOG.filter((p) => p.use === faced(plan.use));
  const [against, setAgainst] = useState(list[0].id);
  const [n, setN] = useState(10);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [film, setFilm] = useState<{ played: Played; input: PlayInput; seed: number } | null>(null);
  const [flat, setFlat] = useState(false);
  const [loading, setLoading] = useState<number | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const filmStop = useRef<(() => void) | null>(null);
  const tested = useRef<TestSetup | null>(null);
  const [stale, setStale] = useState(false);
  useEffect(() => () => { stop.current?.(); filmStop.current?.(); }, []);
  useEffect(() => { if (tested.current && tested.current.special?.mine !== plan) setStale(true); }, [plan]);
  const mine = kicks(plan.use) ? "offense" as const : "defense" as const;

  const start = async () => {
    const other = list.find((p) => p.id === against)!.plan;
    const s: TestSetup = { plan: playOf(kicks(plan.use) ? plan : other), def: DEF_CATALOG[0].call, mine, career, special: { mine: plan, other } };
    stop.current?.();
    tested.current = s;
    setStale(false);
    setRuns([]);
    setFilm(null);
    setError("");
    setBusy(true);
    const t = runTest(s, n, (r) => setRuns((x) => [...x, r]));
    stop.current = t.stop;
    try { await t.done; } catch { setError("The engine stopped before it finished. Try again."); }
    if (stop.current === t.stop) setBusy(false);
  };
  const watch = async (seed: number) => {
    const s = tested.current;
    if (!s) return;
    filmStop.current?.();
    setLoading(seed);
    const f = filmRun(s, seed);
    filmStop.current = f.stop;
    try { setFilm({ played: await f.film, input: inputFor(s, seed), seed }); } catch { setError("That run could not be shown."); }
    setLoading(null);
  };
  const r = useMemo(() => report(runs), [runs]);
  const posts = !plan.fake && (plan.use === "fg" || plan.use === "pat" || plan.use === "fgblock") && !tested.current?.special?.other.fake;
  const sorted = useMemo(() => [...runs].sort((a, b) => Number(!!a.wrong) - Number(!!b.wrong) || b.yards - a.yards), [runs]);
  const picks = sorted.length > 2 ? [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted[sorted.length - 1]] : sorted;
  const said = (x: TestRun) => (posts ? (x.wrong ?? (plan.use === "fgblock" ? "No good" : "Good")) : `${x.yards} yards`);
  const film3d = film && career && !flat;
  return (
    <div className="gp-test">
      <div className="gp-form is-two">
        <label>Against<select value={against} disabled={busy} onChange={(e) => setAgainst(e.target.value)}>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Runs<select value={n} disabled={busy} onChange={(e) => setN(Number(e.target.value))}>{[5, 10, 20, 30].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {busy ? <button type="button" className="gp-go is-stop" onClick={() => { stop.current?.(); setBusy(false); }}>Stop after {runs.length}</button> : <button type="button" className="gp-go" disabled={!!blocked} onClick={() => void start()}>Test it {n} times</button>}
      {blocked && <p className="gp-note-line">Fix this first: {blocked}</p>}
      {busy && <div className="gp-progress"><progress max={n} value={runs.length} aria-label="Runs finished" /><span role="status">{runs.length} of {n}</span></div>}
      {error && <p role="alert" className="gp-note-line is-bad">{error}</p>}
      {runs.length > 0 && (
        <div className="gp-result">
          {stale && <p className="gp-note-line">You changed the play since this test.</p>}
          <dl>
            {!posts && <div><dt>{plan.fake || tested.current?.special?.other.fake ? "Average" : MEASURE[plan.use]}</dt><dd>{r.avg.toFixed(1)}<small> yards</small></dd></div>}
            <div><dt>{posts ? MEASURE[plan.use] : "Went right"}</dt><dd>{Math.round((r.worked / r.n) * 100)}%<small> {r.worked} of {r.n}</small></dd></div>
            {!posts && <div><dt>Usual range</dt><dd>{r.low} to {r.high}</dd></div>}
          </dl>
          <h3>What went wrong</h3>
          {r.wrong.length ? <ol className="gp-wrong">{r.wrong.slice(0, 4).map((w) => <li key={w.text}><span>{w.text}</span><b>{w.n} of {r.n}</b></li>)}</ol> : <p className="gp-note-line">Nothing.</p>}
          <h3>Watch a run</h3>
          <div className="gp-watch">{picks.map((x) => <button key={x.seed} type="button" className="gp-tool" aria-pressed={film?.seed === x.seed} disabled={loading !== null} onClick={() => void watch(x.seed)}>{loading === x.seed ? "Loading" : said(x)}</button>)}</div>
          {film && career && <div className="gp-watch" role="group" aria-label="How to watch"><button type="button" className="gp-tool" aria-pressed={!flat} onClick={() => setFlat(false)}>On the 3D field</button><button type="button" className="gp-tool" aria-pressed={flat} onClick={() => setFlat(true)}>From above</button></div>}
          {film && !film3d && <TopView key={film.seed} played={film.played} plan={film.input.plan} ballY={film.input.ballY} los={film.input.los} toGo={100} />}
          {film3d && <Suspense fallback={<p className="gp-note-line" role="status">Loading the field</p>}><Run3D key={film.seed} played={film.played} plan={film.input.plan} ballY={film.input.ballY} seed={film.seed} career={career} mine={mine} los={film.input.los} onLost={() => setFlat(true)} /></Suspense>}
        </div>
      )}
    </div>
  );
}
