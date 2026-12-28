/** The room behind the draft and the first day of free agency: people round a table, what they think, and the phone. */
import { SafeScreen } from "../../../components/ui/SafeScreen";
import { lazy, Suspense, useMemo, type CSSProperties } from "react";
import { roomFilm } from "../gmFilms";
import { inventLook, myLook } from "../gmCoachLook";
import { marketHour } from "../gmCareer";
import { currentPick } from "../gmDraft";
import { fullName, ovr, POS_GROUP } from "../gmPlayers";
import type { Career, Prospect } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { executeTrade } from "../gmCareer";
import { validateTrade } from "../gmTrade";
import { HOURS, marketBoard, packageWords, scoutsOf, viewsOn, type Call } from "../gmWarRoom";
import { useGm } from "../screens/ui";
import { reducedMotion } from "./motion";
import { Btn, Mark, PlayerName, Portrait, useShell } from "./parts";
import { cash, plural } from "./selectors";
import { teamVars } from "./theme";
import "./warroom.css";

const Theatre = lazy(() => import("../field3d/Theatre"));

/** The magnets on the wall: the best few at each position. */
const wall = (c: Career) => {
  const list = c.phase === "draft" ? [...c.prospects].sort((a, b) => a.rank - b.rank).map((x) => c.players[x.playerId]) : marketBoard(c, 60).map((x) => x.p);
  const by = new Map<string, string[]>();
  for (const p of list) { const g = POS_GROUP[p.pos]; const l = by.get(g) ?? []; if (l.length < 9) l.push(p.last); by.set(g, l); }
  return [...by].filter(([g]) => !/^(K|P|LS|ST|SPEC)/i.test(g)).slice(0, 8).map(([head, names]) => ({ head, names }));
};
function Room({ mood, turn }: { mood: "wait" | "clock" | "call" | "market"; turn: string }) {
  const { c } = useGm(), t = c.teams[c.userTeam], key = `${mood}${turn}`;
  const film = useMemo(() => roomFilm({ mood, seed: c.seed + key.length * 31 + key.charCodeAt(key.length - 1) }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const board = useMemo(() => wall(c), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const cast = useMemo(() => {
    const scouts = scoutsOf(c), seat = (i: number, topColor: "first" | "white" | "gray") => ({ look: { ...inventLook(c.seed, scouts[i].key, scouts[i].name), hat: "none" as const, headset: false, card: false, whistle: false, top: (["polo", "quarterzip", "vest"] as const)[i], topColor } });
    return { man: { look: { ...myLook(c), hat: "none" as const, headset: false, card: false, whistle: false } }, coach: seat(0, "first"), one: seat(1, "white"), two: seat(2, "gray") };
  }, [c.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (reducedMotion()) return null;
  return <div className="gx-war-film" aria-hidden="true"><SafeScreen what="The film" quiet onBack={() => undefined}><Suspense fallback={null}><Theatre key={key} film={film} team={t} cast={cast} num={1} name={t.name} title="" board={board} /></Suspense></SafeScreen></div>;
}

export function WarRoom({ chosen, call, onAnswer }: { chosen: Prospect | undefined; call: Call | null; onAnswer: (said: string) => void }) {
  const { c, update } = useGm(), { save } = useShell(), pk = currentPick(c), mine = pk?.owner === c.userTeam;
  const views = chosen ? viewsOn(c, chosen) : [], p = chosen && c.players[chosen.playerId], yes = views.filter((v) => v.yes).length;
  const answer = (take: boolean) => {
    if (!call) return;
    if (!take) { onAnswer(""); return; }
    // The world may have moved while it rang.
    if (validateTrade(c, call.team, call.give, call.get).length) { onAnswer("They have hung up."); return; }
    const said = `Traded ${packageWords(c, call.give)} to ${c.teams[call.team].city} for ${packageWords(c, call.get)}.`;
    executeTrade(c, call.team, call.give, call.get);
    gmUi("pickIn");
    onAnswer(said);
    update(said);
    save();
  };
  return (
    <section className="gx-war" aria-label="Draft room">
      <Room mood={call ? "call" : mine ? "clock" : "wait"} turn={`${pk?.round ?? 0}`} />
      <div className="gx-war-say">
        {call ? (
          <div className="gx-war-call" style={teamVars(c.teams[call.team])} role="status">
            <Mark team={c.teams[call.team]} size={64} />
            <div>
              <strong>The {c.teams[call.team].name} are on the phone</strong>
              <p>{call.says}</p>
              <dl><div><dt>You send</dt><dd>{packageWords(c, call.give)}</dd></div><div><dt>You get</dt><dd>{packageWords(c, call.get)}</dd></div></dl>
              <Worth give={call.giveValue} get={call.getValue} />
              <div className="gx-row"><Btn look="main" onClick={() => answer(true)}>Take it</Btn><Btn onClick={() => answer(false)}>Hang up</Btn></div>
            </div>
          </div>
        ) : p && (
          <>
            <h3>{fullName(p)}, {p.pos}: {yes === 3 ? "all three want him" : yes === 0 ? "nobody at the table wants him" : `${yes} of 3 want him`}</h3>
            <ul>{views.map((v) => <li key={v.scout.key} data-yes={v.yes || undefined}><b>{v.scout.name}<i>{v.scout.job}</i></b><p>{v.says}</p></li>)}</ul>
          </>
        )}
      </div>
    </section>
  );
}
/** What each side is worth by the usual chart, as two bars of one scale. */
function Worth({ give, get }: { give: number; get: number }) {
  const top = Math.max(give, get, 1);
  return <div className="gx-war-worth" role="img" aria-label={`By the chart you send ${Math.round(give)} and get ${Math.round(get)}`}>{([["Send", give], ["Get", get]] as const).map(([l, v]) => <span key={l}>{l}<i style={{ "--w": v / top } as CSSProperties} />{Math.round(v)}</span>)}</div>;
}

/** Free agency opens at noon. Three times that day the others sign who they can; before each of them you may go first. */
export function DayOne({ onPick }: { onPick: (id: number) => void }) {
  const { c, update } = useGm(), { save } = useShell(), m = c.market?.year === c.year ? c.market : null, hour = m?.hour ?? 0;
  const top = marketBoard(c), latest = (m?.done ?? []).filter((x) => x.hour === hour).sort((a, b) => ovr(c.players[b.player]) - ovr(c.players[a.player]));
  const pass = () => {
    const gone = marketHour(c), star = gone.map((x) => c.players[x.player]).sort((a, b) => ovr(b) - ovr(a))[0];
    gmUi("pickIn");
    update(star ? `${plural(gone.length, "player")} signed. The biggest name: ${fullName(star)}.` : "A quiet hour. Nobody signed.");
    save();
  };
  return (
    <section className="gx-day" aria-label="The first day of free agency">
      <Room mood="market" turn={String(hour)} />
      <div className="gx-day-main">
        <header><b className="gx-day-clock">{HOURS[hour]}</b><h3>{["The market is open", "The first wave is in", "The big money is going", "What is left"][hour]}</h3>{hour < 3 ? <Btn look="main" onClick={pass}>Wait until {HOURS[hour + 1].toLowerCase().replace("pm", "PM")}</Btn> : <span className="gx-dim">The first day is over. Everybody left is still for sale.</span>}</header>
        <ul className="gx-day-men">{top.map(({ p, ask, clubs }) => (
          <li key={p.id}><button type="button" onClick={() => onPick(p.id)}><Portrait player={p} size={56} plate /><span><strong>{fullName(p)}</strong><i>{p.pos}, {ovr(p)} overall, {cash(ask)} a year</i></span></button>
            <span className="gx-day-in">{clubs.length ? <>{clubs.map((id) => <Mark key={id} team={c.teams[id]} size={26} />)}<i>{clubs.length === 1 ? `${c.teams[clubs[0]].name} are talking to him` : `${clubs.length} clubs in`}</i></> : <i>No calls yet</i>}</span></li>
        ))}</ul>
        {latest.length > 0 && <p className="gx-day-wire">{latest.slice(0, 6).map((x) => <span key={x.player} style={teamVars(c.teams[x.team])}><Mark team={c.teams[x.team]} size={24} /><PlayerName p={c.players[x.player]} /> {c.players[x.player].pos}</span>)}{latest.length > 6 && <span>and {latest.length - 6} more</span>}</p>}
      </div>
    </section>
  );
}
