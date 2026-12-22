/** Contracts and the salary cap. */
import { useState } from "react";
import { deadMoney, OFFSEASON, userTeam } from "../gmCareer";
import { refusesTeam } from "../gmNegotiate";
import { rosterLimit } from "../gmTrade";
import { teamPlayers } from "../gmLeague";
import { capHit, contractSummary, ovr } from "../gmPlayers";
import { Btn, Choice, Empty, Flag, Person, PlayerName, Portrait, Rating, Ring, Roll, Scroller, Slab, Title, useDeal, useOpenPlayer } from "./parts";
import { holdoutAsk, isHoldout } from "./living";
import { capBreakdown, cash, GROUP_LABEL, moraleWord, openTalks, plural } from "./selectors";
import { useGm } from "../screens/ui";

export function Contracts({ start }: { start?: string }) {
  const { c } = useGm();
  const [tab, setTab] = useState<"deals" | "cap">(start === "cap" ? "cap" : "deals");
  const t = userTeam(c);
  const roster = teamPlayers(t.id, c.players, true).sort((a, b) => capHit(b) - capHit(a));
  const cap = capBreakdown(c);
  const years = [0, 1, 2, 3];
  const committed = (i: number) => roster.reduce((s, p) => s + (p.contract.years[i]?.cap ?? 0), 0) + deadMoney(c, t.id, i);
  const expiring = roster.filter((p) => !p.ps && p.contract.years.length === 1).sort((a, b) => ovr(b) - ovr(a));
  const talks = openTalks(c);
  const out = roster.filter(isHoldout);
  const open = useOpenPlayer();
  const root = useDeal(tab, 45);
  const y0 = c.year + (OFFSEASON.includes(c.phase) && c.phase !== "resign" ? 1 : 0);
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span className="gx-home-r"><b className={cap.free < 0 ? "is-bad" : ""}>{cash(cap.free)}</b><i>Cap space</i></span>}>Contracts and cap</Title>
      <div className="gx-tools"><Choice small label="View" value={tab} options={[["deals", "Contracts"], ["cap", "Salary cap"]]} onChange={setTab} /></div>
      {tab === "deals" ? (
        <>
          {out.length > 0 && <Slab title="Holding out">{out.map((p) => <Person key={p.id} p={p} sub={`He wants ${cash(holdoutAsk(c, p) ?? 0)} a year and earns ${cash(capHit(p))}. He misses games until this ends.`} right={<Btn small look="main" onClick={(e) => open(p.id, e.currentTarget)}>Open talks</Btn>} />)}</Slab>}
          <div className="gx-two">
            <Slab title={`${plural(expiring.length, "deal")} expiring this year`}>
              {expiring.length ? <div className="gx-expire">{expiring.slice(0, 8).map((p) => (
                <button key={p.id} type="button" data-deal onClick={(e) => open(p.id, e.currentTarget.querySelector(".gx-face"))}><Portrait player={p} size={76} plate /><b>{p.last}</b><span>{p.pos} <Rating p={p} /></span><i>{refusesTeam(c, p.id) ? "Walked away" : p.ps ? "Practice squad" : `${moraleWord(p.morale)}, ${cash(capHit(p))}`}</i></button>
              ))}</div> : <Empty>Nobody's deal runs out this year.</Empty>}
              {expiring.length > 8 && <p className="gx-dim">And {expiring.length - 8} more in the list below.</p>}
            </Slab>
            <Slab title="Open talks">{talks.length ? talks.map((n) => <Person key={n.playerId} p={c.players[n.playerId]} sub={`Asks ${cash(n.ask.perYear)} a year, round ${n.round + 1} of 3`} right={<Flag tone={n.mood >= 45 ? "good" : "warn"}>Mood {n.mood}</Flag>} />) : <Empty>No talks are under way. Open a player with two years or less on his deal to start.</Empty>}</Slab>
          </div>
          <Scroller label="Contracts">
            <table className="gx-table"><thead><tr><th>Player</th><th>Pos</th><th className="is-n">Ovr</th><th className="is-n">Years</th>{years.map((i) => <th key={i} className="is-n">{y0 + i}</th>)}<th className="is-n">Guaranteed left</th></tr></thead>
              <tbody>
                {roster.map((p) => <tr key={p.id}><td><PlayerName p={p} />{p.ps && <span className="gx-dim"> practice squad</span>}{p.contract.tagged && <span className="gx-dim"> tag</span>}</td><td>{p.pos}</td><td className="is-n"><Rating p={p} /></td><td className="is-n">{contractSummary(p).yearsLeft}</td>{years.map((i) => <td key={i} className="is-n">{p.contract.years[i] ? cash(p.contract.years[i].cap) : ""}</td>)}<td className="is-n">{cash(contractSummary(p).guaranteed)}</td></tr>)}
              </tbody>
              <tfoot><tr><td>Dead money</td><td /><td /><td />{years.map((i) => <td key={i} className="is-n">{cash(deadMoney(c, t.id, i))}</td>)}<td /></tr><tr><td>Committed</td><td /><td /><td />{years.map((i) => <td key={i} className="is-n">{cash(committed(i))}</td>)}<td /></tr></tfoot>
            </table>
          </Scroller>
          <p className="gx-dim">Open a player to restructure, extend, tag or release him. A post-June 1 release splits dead money over two years.</p>
        </>
      ) : (
        <div className="gx-capview">
          <div className="gx-capview-ring" data-deal><Ring size={250} value={(cap.used / cap.cap) * 100} center={cash(cap.free)} label="Free" note={`${cash(cap.used)} used of ${cash(cap.cap)}`} tone={cap.free < 0 ? "bad" : cap.used / cap.cap > 0.97 ? "warn" : "team"} /></div>
          <Slab title="Where it goes"><ul className="gx-capbars is-big">{cap.groups.map(({ g, v }) => <li key={g}><span>{GROUP_LABEL[g]}</span><i><u style={{ transform: `scaleX(${v / Math.max(1, cap.groups[0].v)})` }} /></i><b>{cash(v)}</b></li>)}<li className="is-dead"><span>Dead money</span><i><u style={{ transform: `scaleX(${cap.dead / Math.max(1, cap.groups[0].v)})` }} /></i><b>{cash(cap.dead)}</b></li></ul></Slab>
          <Slab title="Already committed"><div className="gx-years">{years.map((i) => { const v = committed(i); return <div key={i}><b>{cash(v)}</b><i><u style={{ transform: `scaleY(${Math.min(1, v / (c.cap * 1.05))})` }} /></i><span>{y0 + i}</span></div>; })}</div><p className="gx-dim">This year's cap is {cash(c.cap)}. It has grown 4.5% every season.</p></Slab>
          <Slab title="Biggest cap hits">{roster.slice(0, 6).map((p) => <Person key={p.id} p={p} sub={`${p.pos}, ${plural(p.contract.years.length, "year")} left`} right={<strong className="gx-num">{cash(capHit(p))}</strong>} />)}</Slab>
          <Slab title="Roster spots"><p className="gx-big"><Roll value={roster.filter((p) => !p.ps).length} /> <span>of {rosterLimit(c)} active</span></p></Slab>
        </div>
      )}
    </div>
  );
}
