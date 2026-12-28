/** Everything about Gridiron GM on its own page: a field you walk down. A drive to play with, the ways to play, pictures, and the rules. */
import { useCallback, useEffect, useRef, useState } from "react";
import { PadFor, Glyph } from "../control/Glyph";
import { PsMark, XboxMark } from "../control/PadBadge";
import { usePadKind } from "../control/playPad";
import type { PadKind } from "../sim/control/pad";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { after, openness, placeAt, PLAYS, SACK, START, type Drive } from "./drive";
import { FACTS } from "./facts";
import "./hub.css";

const shot = (f: string) => `${import.meta.env.BASE_URL}screens/${f}`;
const X = (yards: number) => 500 + yards * 17, Y = (yards: number) => 440 - yards * 13;
const OL = [-4.4, -2.2, 0, 2.2, 4.4], RUSH = [-5, -1.8, 1.8, 5];
function Chalkboard() {
  const held = usePadKind(), [pad, setPad] = useState<PadKind>(held), [d, setD] = useState<Drive>(START), [live, setLive] = useState(false), [busy, setBusy] = useState(false);
  const men = useRef<Array<SVGGElement | null>>([]), backs = useRef<Array<SVGGElement | null>>([]), rush = useRef<Array<SVGGElement | null>>([]), rings = useRef<Array<SVGCircleElement | null>>([]), qb = useRef<SVGGElement>(null), ball = useRef<SVGGElement>(null), t0 = useRef(0), raf = useRef(0), play = PLAYS[d.play];
  const put = (el: Element | null, x: number, y: number) => el?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  /** Everybody where they are after so many seconds. */
  const pose = useCallback((t: number) => {
    PLAYS[d.play].men.forEach((m, i) => {
      const [x, y] = placeAt(m.path, t), o = openness(m, t), gap = 1.2 + 4.5 * o, side = m.path[0][0] < 0 ? 1 : -1;
      put(men.current[i], X(x), Y(y));
      const on = Math.min(1, t / 0.9), sx = m.path[0][0] * 0.94, sy = 6 + (i % 2) * 5;
      put(backs.current[i], X(sx + (x + side * gap * 0.7 - sx) * on), Y(sy + (y + gap * 0.55 - sy) * on));
      rings.current[i]?.setAttribute("r", String(18 + 13 * o)); rings.current[i]?.setAttribute("stroke-opacity", o > 0.18 ? "1" : "0.25"); rings.current[i]?.setAttribute("stroke-width", String(2 + 5 * o));
    });
    const u = Math.min(1, t / SACK);
    RUSH.forEach((x, i) => put(rush.current[i], X(x + (x > 0 ? 1.5 : -1.5) * Math.sin(u * 3) - x * 0.75 * u * u), Y(1.6 - 7.5 * u * u)));
    const drop = -Math.min(7, 3.6 + t * 2.6); put(qb.current, X(0), Y(drop));
    return drop;
  }, [d.play]);
  useEffect(() => { if (!live && !busy) { const at = pose(0); put(ball.current, X(0), Y(at)); } }, [d, live, busy, pose]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const finish = (who: number | null, t: number) => {
    cancelAnimationFrame(raf.current);
    setLive(false); setBusy(true);
    const next = after(d, who, t, Math.random()), caught = who !== null && (next.ball !== d.ball || !!next.over && next.over === "touchdown"), still = isReducedMotion();
    if (still) { setD(next); setBusy(false); return; }
    const from = performance.now(), start = [X(0), Y(-Math.min(7, 3.6 + t * 2.6))], fly = who === null ? 0.35 : 0.55;
    const turn = (n: number) => {
      const u = Math.min(1, (n - from) / 1000 / fly);
      if (who === null) { put(qb.current, start[0], start[1]); qb.current?.setAttribute("transform", `translate(${start[0]} ${start[1]}) rotate(${80 * u})`); }
      else { pose(t + fly * u); const [x, y] = placeAt(PLAYS[d.play].men[who].path, t + fly * u); put(ball.current, start[0] + (X(x) - start[0]) * u, start[1] + (Y(y) - start[1]) * u - 90 * Math.sin(Math.PI * u) + (!caught && u === 1 ? 16 : 0)); }
      if (u < 1) raf.current = requestAnimationFrame(turn); else window.setTimeout(() => { setBusy(false); setD(next); }, 520);
    };
    raf.current = requestAnimationFrame(turn);
  };
  const snap = () => {
    if (d.over) { setD({ ...START, play: d.play }); return; }
    setLive(true);
    t0.current = performance.now();
    if (isReducedMotion()) return;
    const turn = (n: number) => { const t = (n - t0.current) / 1000; if (t >= SACK) { finish(null, SACK); return; } const at = pose(t); put(ball.current, X(0.6), Y(at)); raf.current = requestAnimationFrame(turn); };
    raf.current = requestAnimationFrame(turn);
  };
  return (
    <section className="fh-board" aria-labelledby="fh-drive">
      <div className="fh-board-say">
        <h2 id="fh-drive">One drive. You have the ball.</h2>
        <p>Snap it, wait for a ring to open up, and press his button. Hold it too long and somebody finds you.</p>
        <p className="fh-said" role="status">{d.said}</p>
        <div className="fh-chains" role="img" aria-label={`Ball at ${d.ball} of 100 yards`}><i style={{ transform: `scaleX(${d.ball / 100})` }} /><b style={{ left: `${Math.min(100, d.ball + d.toGo)}%` }} /></div>
        <div className="fh-row"><button type="button" className="fh-btn is-main" disabled={live || busy} onClick={snap}>{d.over ? "Kick off again" : live || busy ? "Ball is live" : "Snap it"}</button>
          <span className="fh-pads" role="group" aria-label="Buttons of">{(["ps", "xbox"] as const).map((k) => <button key={k} type="button" aria-pressed={pad === k} onClick={() => setPad(k)}>{k === "ps" ? <PsMark size={26} /> : <XboxMark size={23} />}{k === "ps" ? "PlayStation" : "Xbox"}</button>)}</span></div>
      </div>
      <div className="fh-turf">
        <svg viewBox="0 0 1000 560" aria-hidden="true">
          <g className="fh-lines">{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${Y(i * 5 - 5)}H1000`} />)}{Array.from({ length: 34 }, (_, i) => <path key={`h${i}`} d={`M372 ${Y(i - 5)}h16M612 ${Y(i - 5)}h16`} />)}</g>
          <path className="fh-los" d={`M0 ${Y(0.6)}H1000`} /><path className="fh-first" d={`M0 ${Y(Math.min(d.toGo, 100 - d.ball) + 0.6)}H1000`} />
          <g className="fh-routes">{play.men.map((m) => <path key={m.key} d={m.path.map(([x, y], i) => `${i ? "L" : "M"}${X(x)} ${Y(y)}`).join("")} />)}</g>
          {OL.map((x) => <rect key={x} className="fh-o" x={X(x) - 12} y={Y(-0.8) - 12} width="24" height="24" />)}
          {RUSH.map((x, i) => <g key={x} ref={(el) => { rush.current[i] = el; }} className="fh-x"><path d="M-11-11 11 11M11-11-11 11" /></g>)}
          {play.men.map((m, i) => <g key={`b${m.key}`} ref={(el) => { backs.current[i] = el; }} className="fh-x"><path d="M-11-11 11 11M11-11-11 11" /></g>)}
          {play.men.map((m, i) => <g key={`m${m.key}`} ref={(el) => { men.current[i] = el; }}><circle ref={(el) => { rings.current[i] = el; }} className="fh-ring" r="18" /><circle className="fh-o" r="13" /></g>)}
          <g ref={qb}><circle className="fh-o is-qb" r="14" /></g>
          <g ref={ball}><ellipse className="fh-ball" rx="13" ry="8" /><path className="fh-lace" d="M-5 0h10M-3-2.500v5M0-2.500v5M3-2.500v5" /></g>
        </svg>
        <PadFor.Provider value={pad}><div className="fh-keys" role="group" aria-label="Throw it to">{play.men.map((m, i) => <button key={m.key} type="button" disabled={!live} onClick={() => finish(i, isReducedMotion() ? (m.open[0] + m.open[1]) / 2 : (performance.now() - t0.current) / 1000)}><Glyph k={m.key} size={34} /><span>{m.name}</span></button>)}</div></PadFor.Provider>
      </div>
    </section>
  );
}

const WAYS = [
  { yard: 20, name: "Road to Glory", pic: "gridiron-locker.webp", alt: "A college locker: helmet, phone, photos and this week's game", text: "You are the quarterback. One life, from senior year to the Hall of Fame: offers in the mail, a coach to win over, draft night, a shoulder that hurts in the rain.", list: ["Play your own snaps with a controller, the keys or a touchscreen", "Combine, pro day, All-Star week and rookie camp, all by hand", "Dares, goals, businesses, and whoever is at the door this week"] },
  { yard: 30, name: "Franchise", pic: "gridiron-hub.webp", alt: "Gameday in a franchise: both clubs and the week around them", text: "You run the whole club. Start on a high school sideline, a campus or in the pros, and see how far they let you go.", list: ["The Zuno league or the NFL, with real clubs, uniforms and coaches", "Trades of any size, free agency, scouting, the draft and the cap", "Call every play, take over any man on the field, or watch"] },
  { yard: 40, name: "Your workshop", pic: "gridiron-plays.webp", alt: "The play editor with routes drawn on the field", text: "Draw a play, dress a player, build a stadium. What you make is there in every mode.", list: ["Move anybody, draw any route, and test it against a defense", "Any color there is, for gear, uniforms and buildings", "Your own cadence, recorded in your own voice"] },
] as const;
const RULES = [
  ["Kickoff", "Pick a way to play on the front page. Three franchises and three lives are kept side by side, and a franchise can be saved to a file."],
  ["Every snap", "All 22 men are moved by real physics. Nothing decides beforehand who wins a block, breaks a tackle or drops a pass."],
  ["Between games", "The week is yours: practice, film, the injury report, the press, and whoever wants a word with you."],
  ["The season", "A pro season is 17 games, then a 14-team playoff. High school plays for the state title, college for the bowls."],
  ["Overtime", "Turn on God Mode when you want to change anything at all. The save is marked for good, and everybody has more fun."],
] as const;
const PICS = [["gridiron-live.webp", "First down, your ball. Read what they show you, then snap it"], ["gridiron-replay.webp", "Any play again: drag through it, frame by frame, from any side"], ["gridiron-depth.webp", "The depth chart stands in formation"], ["gridiron-draft.webp", "Draft night, and the clock is running"]] as const;

export default function GridironHub({ saves }: { saves: string | null }) {
  return (
    <div className="fh" id="about-game">
      <Chalkboard />
      {WAYS.map((w, i) => (
        <section key={w.name} className="fh-way" data-flip={i % 2 || undefined} aria-labelledby={`fh-${i}`}>
          <span className="fh-yard" aria-hidden="true"><b>{String(w.yard)[0]}</b><b>{String(w.yard)[1]}</b></span>
          <img src={shot(w.pic)} alt={w.alt} width={1440} height={900} loading="lazy" decoding="async" />
          <div><h2 id={`fh-${i}`}>{w.name}</h2><p>{w.text}</p><ul>{w.list.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </section>))}
      <section className="fh-pads-band" aria-labelledby="fh-pad">
        <span className="fh-marks"><PsMark size={92} /><XboxMark size={80} /></span>
        <div><h2 id="fh-pad">Bring your controller</h2><p>PlayStation 5 or Xbox, by cable or Bluetooth. Press any button and the men on the field are yours: hot routes, stick moves, kicks, hits. The marks on the screen change to the ones in your hands.</p></div>
      </section>
      <section className="fh-score" aria-label="How big it is">{FACTS.map(([n, t]) => <span key={t}><b>{n}</b>{t}</span>)}</section>
      <ul className="fh-pics" id="game-shots" aria-label="Gridiron GM screenshots">{PICS.map(([f, t]) => <li key={f}><figure><img src={shot(f)} alt="" width={1440} height={900} loading="lazy" decoding="async" /><figcaption>{t}</figcaption></figure></li>)}</ul>
      <section className="fh-rules" aria-labelledby="fh-how"><h2 id="fh-how">How it is played</h2><ol>{RULES.map(([h, t]) => <li key={h}><h3>{h}</h3><p>{t}</p></li>)}</ol>{saves && <p className="fh-saves">{saves}</p>}</section>
    </div>
  );
}
