/**
 * What comes after the opening, in the same studio: what the game means, the men to watch and the toss. Eight seconds here, four a man
 * there, and nothing starts before its men are standing. Where no 3D can be drawn the flat boards take over.
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { wearOf } from "../../gmGear";
import { heightOf, weightOf } from "../../gmPhysique";
import type { Player } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { panelVars } from "../bugParts";
import type { SegmentOf } from "../director";
import type { Station } from "../networks/stations";
import type { Stage } from "../segments/parts";
import { HalfScore, Performers } from "../segments/Breaks";
import { Throws } from "../segments/Charts";
import { Stakes, Toss } from "../segments/Pregame";
import { ordinal } from "../situation";
import type { Theme } from "../themes";
import { coinOf, LANDS_AT } from "./coin";
import { filmStakes, filmStory, filmToss, ROW, ROWS_AT, type Rows } from "./films";
import { Cut, FACE, LOOK } from "./Hook";
import { barOf, COIN_MS, STAKES_MS, STORY_S } from "./plan";
import { held, StarStage, type Actor, type Film, type Take } from "./StarStage";
import type { Screen } from "./wall";
import { SeasonDress } from "../networks/Season";
import "./scenes.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const useScreens = (s: Stage, tv: Station) => useMemo(() => s.teams.map((t): Screen => ({ team: t, ink: t.colors, shape: (typeof Path2D === "undefined" ? null : new Path2D(LOOK[tv].shape)) as Path2D, texture: LOOK[tv].texture, font: FACE[tv] ?? '"Saira Variable", sans-serif', lean: LOOK[tv].lean })) as [Screen, Screen], []); // eslint-disable-line react-hooks/exhaustive-deps
const actorOf = (s: Stage, p: Player, x: 0 | 1): Actor => ({ man: { num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }, wear: wearOf(p), team: s.teams[x], away: x === 1, glow: [s.colors[x].bg, s.colors[x].trim] });

/** The room itself. The words over it wait until everybody in it is ready, and so does the time it has on air. */
function Room({ s, theme, tv, kind, ms, actors, takes, film, extra, flat, children }: { s: Stage; theme: Theme; tv: Station; kind: string; ms: number; actors: Actor[]; takes: Take[]; film: Film; extra?: Parameters<typeof StarStage>[0]["extra"]; flat: ReactNode; children: ReactNode }) {
  const [go, setGo] = useState(false), [none, setNone] = useState(false);
  const [ready, setReady] = useState(false), [clear, setClear] = useState(false);
  // The station's own transition is still over the picture for the first moment.
  useEffect(() => { const wipe = window.setTimeout(() => setClear(true), 850), late = window.setTimeout(() => setReady(true), 6000); return () => { window.clearTimeout(wipe); window.clearTimeout(late); }; }, []);
  useEffect(() => { if (ready && clear) setGo(true); }, [ready, clear]);
  // For the screenshot page.
  useEffect(() => { if (!import.meta.env.DEV) return; const stop = (e: Event) => { held.at = (e as CustomEvent<number>).detail; }; window.addEventListener("hk", stop); return () => { held.at = null; window.removeEventListener("hk", stop); }; }, []);
  useEffect(() => { if (go && !none) s.keep?.(ms); }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  if (none) return <>{flat}</>;
  return (
    <div className="st" data-pack={tv} data-kind={kind} style={v({ "--ms": `${ms}ms`, "--beat": `${barOf(tv) / 4}s`, "--lean": `${LOOK[tv].lean}deg` })}>
      <StarStage actors={actors} takes={takes} beat={barOf(tv) / 4} pack={tv} film={film} extra={extra} go={go} onReady={() => setReady(true)} onNone={() => setNone(true)} />
      <i className="st-shade" />
      {go && children}
      {go && <SeasonDress theme={theme} where="studio" />}
    </div>
  );
}

/** Two clubs against each other on the wall, one number after another. */
function Numbers({ s, theme, kind, marks, rows, lines, flat }: { s: Stage; theme: Theme; kind: string; /** Under the clubs' marks, home first. */ marks: readonly [string, string]; rows: Rows[]; lines: string[]; flat: ReactNode }) {
  const tv = theme.tv!, [home, away] = useScreens(s, tv);
  const takes = useMemo((): Take[] => [
    { at: 0, men: [], from: [2.6, 12.5, 0.5, 2.2, 0], to: [1.7, 9.4, 0.12, 2.15, 0], fov: 32 },
    ...rows.map((_, i): Take => ({ at: ROWS_AT + i * ROW, men: [], from: [[0.7, 8.2, 0.26, 2.3, 0], [2.6, 8.6, -0.3, 2.2, 0], [1.4, 9.4, 0.1, 2.2, 0]][i % 3] as Take["from"], to: [[0.9, 7.7, 0.12, 2.3, 0], [2.1, 8, -0.12, 2.2, 0], [1.6, 8, 0, 2.15, 0]][i % 3] as Take["to"], fov: 32 })),
  ], []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Room s={s} theme={theme} tv={tv} kind={kind} ms={STAKES_MS} actors={[]} takes={takes} flat={flat} film={(c, t, beat) => filmStakes(c, tv, away, home, marks, rows, t, beat)}>
      <ul className="st-lines">{lines.map((l, n) => <li key={l + n} style={v({ "--i": n })}><span>{l}</span></li>)}</ul>
    </Room>
  );
}
export const StakesRoom = ({ s, d, theme }: { s: Stage; d: SegmentOf<"stakes">; theme: Theme }) => <Numbers s={s} theme={theme} kind="stakes" marks={d.seasons} lines={d.lines.slice(0, 3)} flat={<Stakes s={s} d={d} />} rows={(["ovr", "off", "def"] as const).map((k) => ({ label: k === "ovr" ? "Overall" : k === "off" ? "Offense" : "Defense", away: d.ratings[1][k], home: d.ratings[0][k] }))} />;
/** Halftime: a quarter, the other quarter, and what it comes to, with the last scores under it. */
export const HalfRoom = ({ s, d, theme }: { s: Stage; d: SegmentOf<"half-score">; theme: Theme }) => <Numbers s={s} theme={theme} kind="half" marks={[s.show.records[0], s.show.records[1]]} flat={<HalfScore s={s} d={d} />}
  rows={[{ label: "1st quarter", away: d.scores[1][0] ?? 0, home: d.scores[0][0] ?? 0 }, { label: "2nd quarter", away: d.scores[1][1] ?? 0, home: d.scores[0][1] ?? 0 }, { label: "Halftime", away: d.total[1], home: d.total[0] }]}
  lines={d.plays.length ? d.plays.slice(-3).map((p) => `${s.teams[p.side].abbr}, ${ordinal(p.quarter)} ${p.clock}: ${p.text}`) : ["No points in the first half."]} />;
/** The best men of the half, one after another. */
export const BestRoom = ({ s, d, theme }: { s: Stage; d: SegmentOf<"performers">; theme: Theme }) => <StoriesRoom s={s} theme={theme} flat={<Performers s={s} d={d} />} rows={[d.top, ...d.rest].slice(0, 3).map((player, i) => ({ player, title: i ? "First half" : "Player of the half", text: player.line }))} />;
/** Where a quarterback has thrown it, with the man himself. */
export const ThrowsRoom = ({ s, d, theme }: { s: Stage; d: SegmentOf<"throws">; theme: Theme }) => <StoriesRoom s={s} theme={theme} flat={<Throws s={s} d={d} />} rows={[{ player: d.player, title: "His throws", text: `${d.bands.map((b) => `${b.label}: ${b.made} of ${b.of}, ${b.yards} yds`).join(". ")}.` }]} />;

export function StoriesRoom({ s, rows: all, theme, flat }: { s: Stage; rows: SegmentOf<"stories">["rows"]; theme: Theme; flat: ReactNode }) {
  const tv = theme.tv!, screens = useScreens(s, tv), rows = all.filter((r) => s.show.c.players[r.player.id]), [n, setN] = useState(0);
  const actors = useMemo(() => rows.map((r) => actorOf(s, s.show.c.players[r.player.id], r.player.side)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const takes = useMemo(() => rows.flatMap((_, k): Take[] => {
    const at = k * STORY_S, x = k % 2 ? -1 : 1, pose = (["fold", "point", "flex"] as const)[k % 3];
    return [
      { at, since: at, men: [{ who: k, pose: "fold", x: 0, yaw: 0 }], from: [1.5, 10.6, 0.3 * x, 1.95, 1.6], to: [1.2, 8.6, 0.12 * x, 1.85, 1.35], fov: 30 },
      { at: at + STORY_S * 0.42, since: at, men: [{ who: k, pose, x: 0, yaw: 0, from: 0.2 }], from: [0.95, 4.9, -0.22 * x, 1.4, 0.72], to: [1.1, 4.2, 0.04 * x, 1.42, 0.66], fov: 32 },
    ];
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const film: Film = (c, t, beat) => { const k = Math.min(rows.length - 1, Math.floor(t / STORY_S)), r = rows[k]; if (r) filmStory(c, tv, screens[r.player.side], r.player.num, r.title, t - k * STORY_S, beat); };
  return (
    <Room s={s} theme={theme} tv={tv} kind="stories" ms={rows.length * STORY_S * 1000 + 300} actors={actors} takes={takes} film={film} flat={flat}>
      <Turns count={rows.length} set={setN} />
      {rows[n] && <div key={n} className="st-man" style={panelVars(s.colors[rows[n].player.side])}>
        <em>{rows[n].title}</em>
        <strong style={v({ "--n": rows[n].player.name.length })}>{rows[n].player.name}</strong>
        <small><b>{rows[n].player.num}</b> {rows[n].player.pos}, {s.teams[rows[n].player.side].name}</small>
        <p>{rows[n].text.split(" ").map((w, i) => <span key={i} style={v({ "--i": i })}>{w} </span>)}</p>
      </div>}
      <ol className="st-bar" aria-hidden="true">{rows.map((r, i) => <li key={r.player.id} data-at={i < n ? "past" : i === n ? "now" : undefined}><i style={v({ "--long": `${STORY_S}s` })} /></li>)}</ol>
      {rows.slice(1).map((r, i) => <Cut key={r.player.id} at={(i + 1) * STORY_S} theme={theme} a={s.colors[rows[i].player.side].bg} b={s.colors[r.player.side].bg} />)}
    </Room>
  );
}
/** Whose turn it is, on the clock of the room. */
function Turns({ count, set }: { count: number; set: (n: number) => void }) {
  useEffect(() => {
    const all = Array.from({ length: count - 1 }, (_, i) => window.setTimeout(() => { if (held.at === null) set(i + 1); }, (i + 1) * STORY_S * 1000));
    const stop = (e: Event) => set(Math.min(count - 1, Math.floor((e as CustomEvent<number>).detail / STORY_S)));
    if (import.meta.env.DEV) window.addEventListener("hk", stop);
    return () => { all.forEach((x) => window.clearTimeout(x)); window.removeEventListener("hk", stop); };
  }, [count, set]);
  return null;
}

export function CoinRoom({ s, d, theme }: { s: Stage; d: SegmentOf<"coin">; theme: Theme }) {
  const tv = theme.tv!, { toss } = d, [home, away] = useScreens(s, tv), w = toss.winner, t = s.teams[w];
  const caps = ([0, 1] as const).map((x) => toss.captains[x].map((p) => s.show.c.players[p.id]).find(Boolean));
  const actors = useMemo(() => ([0, 1] as const).flatMap((x) => (caps[x] ? [actorOf(s, caps[x]!, x)] : [])), []); // eslint-disable-line react-hooks/exhaustive-deps
  const takes = useMemo((): Take[] => {
    const both = actors.length === 2, men = (won: boolean): Take["men"] => (both ? [{ who: 1, pose: won && w === 1 ? "flex" : "fold", x: 1.55, yaw: -0.25, from: 0.3 }, { who: 0, pose: won && w === 0 ? "flex" : "fold", x: -1.55, yaw: 0.25, from: 0.8 }] : []);
    return [
      { at: 0, men: men(false), from: [1.5, 9.8, 0.4, 1.75, 0], to: [1.2, 8, 0.12, 1.7, 0], fov: 31 },
      { at: 1.5, men: men(false), from: [0.35, 6.6, -0.24, 2.2, 0], to: [0.6, 6.2, -0.04, 2.35, 0], fov: 38 },
      { at: LANDS_AT - 0.25, men: men(true), from: [1.6, 4.4, 0.1, 1.7, 0], to: [1.45, 7.2, 0, 1.75, 0], fov: 33 },
    ];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const extra = useMemo(() => coinOf(t, s.teams[w === 0 ? 1 : 0]), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Room s={s} theme={theme} tv={tv} kind="coin" ms={COIN_MS} actors={actors} takes={takes} extra={extra} film={(c, at, beat) => filmToss(c, tv, away, home, w, at, LANDS_AT, beat)} flat={<Toss s={s} d={toss} />}>
      <h2 className="st-title">Coin toss</h2>
      {([1, 0] as const).map((x) => caps[x] && <div key={x} className={`st-cap ${x ? "is-l" : "is-r"}`} style={{ ...panelVars(s.colors[x]), ...v({ "--until": `${LANDS_AT - 0.3}s` }) }}><small>{s.teams[x].name}</small><b>{caps[x]!.num} {caps[x]!.last}</b></div>)}
      <div className="st-won" style={{ ...panelVars(s.colors[w]), ...v({ "--at": `${LANDS_AT + 0.35}s` }) }}><TeamLogo team={t} size={90} /><span><strong>{t.name} win the toss</strong><em>{toss.receives === w ? "They take the ball" : `They defer. ${s.teams[toss.receives].city} gets the ball first`}</em></span></div>
    </Room>
  );
}
