/** Before you coach: who carries the game tonight. Ten networks, each shown as it will really look, in whatever the season has them wearing. */
import { startHook } from "../gmHook";
import type { Package } from "../broadcast/hook/plan";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ScheduledGame } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { bugState, type Seen } from "../broadcast/bugState";
import { eventItem, type BugEvent } from "../broadcast/bugEvents";
import { NETWORK_IDS, NETWORKS, type NetworkId, type NetworkSetting } from "../broadcast/networks/networks";
import { STATION_IDS, STATIONS, type Station, type StationSetting } from "../broadcast/networks/stations";
import { Scorebug, themeVars } from "../broadcast/Scorebug";
import { loadSettings, saveSettings } from "../broadcast/settings";
import { matchupColors } from "../broadcast/situation";
import { conditions, themeFor } from "../broadcast/themes";
import { TeamLogo } from "../screens/ui";
import { useGm } from "../screens/ui";
import { closetOf, inkHex, uniformOf, type Ink } from "../field3d/uniforms";
import { setsOf } from "../nfl/uniforms";
import { Btn, Sheet } from "./parts";
import { recordOf } from "./selectors";
import { usePadKind, usePlayPad } from "../control/playPad";
import { ControlSheets } from "../control/Controls";
import { PsMark, XboxMark } from "../control/PadBadge";
import "../broadcast/gameday.css";
import "./broadcastPick.css";

/** The picture is laid out at this size and shrunk to fit its card. */
const WIDE = 1000;
const SEEN: Seen = { quarter: 2, clock: 512, down: 2, dist: 7, ballOn: 62, poss: 0, phase: "play", score: [17, 14], timeouts: [3, 2], challenges: [2, 2], perHalf: 3, periodOver: false } as Seen;
const Jersey = ({ shell, body, trim, number, pants }: { shell: string; body: string; trim: string; number: string; pants: string }) => <svg viewBox="0 0 60 74" aria-hidden="true"><path d="M20 3c-7 0-11 5-11 11 0 4 1 7 3 9h9l1-4h9V13c0-6-4-10-11-10z" fill={shell} transform="translate(9 0)" /><path d="M20 27h20l12 6-4 11-6-2v14H18V42l-6 2-4-11z" fill={body} /><path d="M9 39l4 1.500 1-3.500-4-1.700zM51 39l-4 1.500-1-3.500 4-1.700z" fill={trim} /><text x="30" y="49" textAnchor="middle" fontSize="13" fontWeight="800" fill={number}>1</text><path d="M18 57h24l-1 16h-9l-2-9-2 9h-9z" fill={pants} /></svg>;

export default function BroadcastPick({ game, side, onPick, onClose }: { game: ScheduledGame; side: 0 | 1; onPick: () => void; onClose: () => void }) {
  const { c, update } = useGm();
  const [saved, setSaved] = useState(loadSettings);
  const pad = usePlayPad(), kind = usePadKind();
  const [sheets, setSheets] = useState(false);
  const part = saved.control === "coach" || (saved.control === "auto" && !pad) ? "coach" : "play";
  /** One side of the ball, and what becomes of the other. */
  const half = { part: saved.part, rest: saved.rest }, setHalf = (x: typeof half) => { const s = { ...saved, ...x }; setSaved(s); saveSettings(s); gmUi("tab"); };
  const setPart = (control: "play" | "coach") => { const s = { ...saved, control }; setSaved(s); saveSettings(s); gmUi("tab"); };
  const [now, setNow] = useState<NetworkId | Station | null>(null);
  const [turn, setTurn] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const teams = useMemo(() => [c.teams[game.home], c.teams[game.away]] as [typeof c.teams[0], typeof c.teams[0]], [c, game]);
  const colors = matchupColors(teams[0], teams[1]);
  const nfl = !!teams[0].nfl, ids: Array<NetworkId | Station> = nfl ? STATION_IDS : NETWORK_IDS;
  const looks = useMemo(() => ids.map((id) => themeFor({ year: c.year, week: game.week, round: game.round, conf: teams[0].conf, ...(nfl ? { tv: id as Station } : { net: id as NetworkId }), today: new Date() })), [c.year, game, teams, nfl]); // eslint-disable-line react-hooks/exhaustive-deps
  const cond = useMemo(() => conditions("Clear", 5, game.week), [game.week]);
  useEffect(() => {
    const el = grid.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const fit = () => { const w = el.querySelector<HTMLElement>(".bp-pic")?.clientWidth; if (w) el.style.setProperty("--s", String(w / WIDE)); };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, []);
  const hush = useRef<(() => void) | null>(null);
  const choose = (id: NetworkSetting | StationSetting) => {
    saveSettings(nfl ? { ...saved, station: id as StationSetting } : { ...saved, network: id as NetworkSetting });
    gmUi("confirm");
    const t = id === "auto" ? null : looks[ids.indexOf(id)];
    hush.current?.();
    // Its opening, long enough to hear the tune.
    if (t) { const stop = startHook(id as Package, t.id, 0, 0.8), end = window.setTimeout(stop, 16_000); hush.current = () => { window.clearTimeout(end); stop(); }; }
    onPick();
  };
  const look = (id: NetworkId | Station) => { if (id !== now) { setNow(id); setTurn((n) => n + 1); } };
  const seen: Seen = { ...SEEN, poss: side, score: side === 0 ? [17, 14] : [14, 17] };
  const touchdown: BugEvent = { kind: "touchdown", size: "takeover", side, title: "Touchdown", how: "38 yards", detail: "7 plays, 80 yards", scoreFrom: seen.score };
  const season = looks[0].id === "regular" ? null : looks[0].name;
  return (
    <Sheet title="Choose your broadcast" className="bp-sheet" onClose={onClose} note={<Btn small onClick={() => choose("auto")}>{nfl ? "Whoever has the game" : "Surprise me"}</Btn>}>
      <div className="bp-part" role="radiogroup" aria-label="Your part in this game">
        <button type="button" role="radio" aria-checked={part === "coach"} onClick={() => setPart("coach")}><b>Coach it</b><span>You call the plays and your team runs them.</span></button>
        <button type="button" role="radio" aria-checked={part === "play"} onClick={() => setPart("play")}><b><PsMark size={20} /><XboxMark size={18} /> Play it</b><span>{pad ? `Your ${kind === "xbox" ? "Xbox" : "PS5"} controller is ready. You control the players.` : "Needs a PS5 or Xbox controller. Connect one and press any button."}</span></button>
        <Btn small onClick={() => setSheets(true)}>Controls</Btn>
      </div>
      <div className="bp-side">
        <span role="radiogroup" aria-label="Your side of the ball">{([["both", "Both sides"], ["offense", "Offense only"], ["defense", "Defense only"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={half.part === k} onClick={() => setHalf({ ...half, part: k })}>{t}</button>)}</span>
        {half.part !== "both" && <span role="radiogroup" aria-label="The rest of the game">{([["ahead", "Play the rest ahead"], ["watch", "Watch the rest"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={half.rest === k} onClick={() => setHalf({ ...half, rest: k })}>{t}</button>)}</span>}
      </div>
      {sheets && <ControlSheets onClose={() => setSheets(false)} />}
      {season && <p className="bp-note">This week they are all dressed for the occasion: {season}.</p>}
      {(() => {
        const me = teams[side], where = side === 0 ? "home" as const : "away" as const, own = me.uniform ?? (nfl ? null : uniformOf(me)), hex = (n: Ink) => inkHex(n, me.colors);
        const sets = nfl && !me.uniform ? setsOf(me.abbr).map((s, i) => ({ i, name: s.name, shell: s.shell[0], kit: s.home })) : own ? [{ i: -1, name: side === 0 ? "Home" : "Road", shell: own.shell[0], kit: side === 0 ? own.home : own.away }, ...closetOf(me).map((a, i) => ({ i: i + 2, name: a.name, shell: a.shell[0], kit: a.kit }))] : [];
        if (sets.length < 2) return null;
        const on = me.closet?.[where] ?? (nfl && !me.uniform ? (side === 0 ? 0 : 1) : -1);
        const asks = me.picksKit !== false;
        return <div className="bp-closet" role="radiogroup" aria-label="Your uniform"><b>Your uniform <button type="button" role="switch" aria-checked={asks} className="bp-asks" onClick={() => { me.picksKit = !asks; update(); }}>{asks ? "You choose" : "The club chooses"}</button></b>{asks && sets.map(({ i, name, shell, kit: k }) => (
          <button key={i} type="button" role="radio" aria-checked={i === on} onClick={() => { me.closet = { ...me.closet, [where]: i < 0 ? undefined : i }; update(); }}>
            <Jersey shell={hex(shell)} body={hex(k.jersey[0])} trim={hex(k.jersey[1])} number={hex(k.number)} pants={hex(k.pants[0])} />
            <span>{name}</span>
          </button>))}</div>;
      })()}
      <div className="bp-grid" ref={grid}>
        {ids.map((id, i) => {
          const theme = looks[i], about = nfl ? STATIONS[id as Station] : NETWORKS[id as NetworkId];
          return (
            <button key={id} type="button" className="bp-card" aria-current={(nfl ? saved.station : saved.network) === id || undefined} onClick={() => choose(id)} onPointerEnter={() => look(id)} onFocus={() => look(id)}>
              <span className="bp-pic" aria-hidden="true">
                <span className="bp-shot gd" data-net={theme.net} data-preview="" style={{ ...themeVars(theme), "--h": teams[0].colors[0] } as CSSProperties}>
                  <span className="bp-stands" /><span className="bp-turf"><i /></span>
                  <span className="bp-mid"><TeamLogo team={teams[0]} size={190} /></span>
                  <Scorebug bug={bugState({ seen, teams, records: [recordOf(c, teams[0].id), recordOf(c, teams[1].id)], playClock: 18 })} teams={teams} colors={colors} theme={theme} cond={cond} reduced={false}
                    event={now === id ? { ...eventItem(touchdown), ms: 5200, id: turn, queuedAt: 0 } as never : null} />
                </span>
              </span>
              <span className="bp-name"><b>{about.name}</b><span>{about.about}</span></span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
