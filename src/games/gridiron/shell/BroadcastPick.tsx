/** Before you coach: who carries the game tonight. Ten networks, each shown as it will really look, in whatever the season has them wearing. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ScheduledGame } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { signature } from "../gmShowSfx";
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
import { Btn, Sheet } from "./parts";
import { recordOf } from "./selectors";
import "../broadcast/gameday.css";
import "./broadcastPick.css";

/** The picture is laid out at this size and shrunk to fit its card. */
const WIDE = 1000;
const SEEN: Seen = { quarter: 2, clock: 512, down: 2, dist: 7, ballOn: 62, poss: 0, phase: "play", score: [17, 14], timeouts: [3, 2], challenges: [2, 2], perHalf: 3, periodOver: false } as Seen;

export default function BroadcastPick({ game, side, onPick, onClose }: { game: ScheduledGame; side: 0 | 1; onPick: () => void; onClose: () => void }) {
  const { c } = useGm();
  const saved = useMemo(loadSettings, []);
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
  const choose = (id: NetworkSetting | StationSetting) => {
    saveSettings(nfl ? { ...saved, station: id as StationSetting } : { ...saved, network: id as NetworkSetting });
    gmUi("confirm");
    const t = id === "auto" ? null : looks[ids.indexOf(id)];
    if (t) signature(t.sting, t.net, 0.7);
    onPick();
  };
  const look = (id: NetworkId | Station) => { if (id !== now) { setNow(id); setTurn((n) => n + 1); } };
  const seen: Seen = { ...SEEN, poss: side, score: side === 0 ? [17, 14] : [14, 17] };
  const touchdown: BugEvent = { kind: "touchdown", size: "takeover", side, title: "Touchdown", how: "38 yards", detail: "7 plays, 80 yards", scoreFrom: seen.score };
  const season = looks[0].id === "regular" ? null : looks[0].name;
  return (
    <Sheet title="Choose your broadcast" className="bp-sheet" onClose={onClose} note={<Btn small onClick={() => choose("auto")}>{nfl ? "Whoever has the game" : "Surprise me"}</Btn>}>
      {season && <p className="bp-note">This week they are all dressed for the occasion: {season}.</p>}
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
