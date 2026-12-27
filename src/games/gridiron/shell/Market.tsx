/** Free agency: the open market, what you need, and talks at the same table. */
import { useMemo, useRef, useState } from "react";
import { askingSalary, askingYears, capSpace, freeAgents, signToPs } from "../gmCareer";
import { teamPlayers } from "../gmLeague";
import { refusesTeam } from "../gmNegotiate";
import { fullName, ovr, POS_GROUP } from "../gmPlayers";
import { gmUi } from "../gmUiSfx";
import { rosterLimit } from "../gmTrade";
import { POSITIONS } from "../gmTypes";
import { Btn, Empty, Field, Flag, Person, PlayerName, Portrait, Rating, Scroller, Slab, Title, useShell } from "./parts";
import { cash, isOffseason, stories, teamNeeds } from "./selectors";
import { signUndrafted, undraftedWindow } from "../gmLiving";
import { heightOf, heightText, weightOf } from "../gmPhysique";
import { Badges } from "./PlayerLife";
import { Talks } from "./Talks";
import { useGm } from "../screens/ui";
import { DayOne } from "./WarRoom";

export function Market({ start }: { start?: string }) {
  const { c, update } = useGm();
  const { save } = useShell();
  const rookies = undraftedWindow(c);
  const [pos, setPos] = useState("All");
  const [fits, setFits] = useState(false);
  const [need, setNeed] = useState(false);
  const [sel, setSel] = useState<number | null>(() => (start && c.players[Number(start)]?.teamId === null ? Number(start) : null));
  const [msg, setMsg] = useState("");
  const table = useRef<HTMLDivElement>(null);
  const space = capSpace(c, c.userTeam);
  const needs = teamNeeds(c, c.userTeam);
  const active = teamPlayers(c.userTeam, c.players).length;
  const all = freeAgents(c);
  const list = all.filter((p) => pos === "All" || p.pos === pos).filter((p) => !fits || askingSalary(c, p) <= space).filter((p) => !need || needs.includes(POS_GROUP[p.pos])).sort((a, b) => ovr(b) - ovr(a)).slice(0, 80);
  const p = sel !== null && c.players[sel]?.teamId === null ? c.players[sel] : null;
  const gone = useMemo(() => stories(c).filter((s) => / sign /.test(s.title)).slice(0, 5), [c, c.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const full = active >= rosterLimit(c);
  const choose = (id: number) => { setSel(id); setMsg(""); if (window.innerWidth <= 1240) requestAnimationFrame(() => table.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })); };
  const top = list.slice(0, 5);
  const fixes = needs.flatMap((n) => { const x = all.filter((y) => POS_GROUP[y.pos] === n).sort((a, b) => Number(askingSalary(c, b) <= space) - Number(askingSalary(c, a) <= space) || ovr(b) - ovr(a))[0]; return x ? [{ n, p: x }] : []; });
  return (
    <div className="gx-page">
      <Title note={<span className="gx-home-r"><b className={space < 0 ? "is-bad" : ""}>{cash(space)}</b><i>Cap space</i><b>{active}/{rosterLimit(c)}</b><i>Active</i></span>}>Free agency</Title>
      {c.phase === "fa" && <DayOne onPick={choose} />}
      <div className="gx-tools">
        <Field label="Position"><select value={pos} onChange={(e) => setPos(e.target.value)}><option>All</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <label className="gx-check"><input type="checkbox" checked={fits} onChange={(e) => setFits(e.target.checked)} /> Fits my cap</label>
        <label className="gx-check"><input type="checkbox" checked={need} onChange={(e) => setNeed(e.target.checked)} /> Biggest needs: {needs.join(", ") || "none"}</label>
      </div>
      {rookies.length > 0 && (
        <Slab title={`Undrafted rookies (${rookies.length})`} aside={<span className="gx-dim">Other clubs call them when camp ends</span>}>
          <ul className="gx-udfa">{rookies.slice(0, 12).map((x) => <li key={x.id}><Portrait player={x} size={62} plate /><span><PlayerName p={x} /><i>{x.pos}, {heightText(heightOf(x))}, {weightOf(x)} lb, {x.college}</i></span><Rating p={x} /><Btn small look="main" aria-label={`Sign ${fullName(x)}`} onClick={() => { const r = signUndrafted(c, x.id); gmUi(r.ok ? "sign" : "blocked"); setMsg(r.message); update(r.message); if (r.ok) save(); }}>Sign</Btn></li>)}</ul>
          <p className="gx-dim">He joins your practice squad, or your roster when the squad is full.</p>
        </Slab>
      )}
      <div className="gx-market">
        <div>
          {top.length > 0 && (
            <ul className="gx-top5" aria-label="Best available">{top.map((x) => <li key={x.id}><button type="button" className={sel === x.id ? "is-on" : ""} onClick={() => choose(x.id)}><Portrait player={x} /><span><b>{x.last}</b><i>{x.pos}</i><Rating p={x} /></span><em>{cash(askingSalary(c, x))} a year</em></button></li>)}</ul>
          )}
          <Scroller label="Free agents">
            <table className="gx-table"><caption>Free agents ({all.length})</caption><thead><tr><th>Player</th><th>Pos</th><th className="is-n">Ovr</th><th className="is-n">Age</th><th className="is-n">Asking</th><th className="is-n">Years</th><th><span className="sr-only">Negotiate</span></th></tr></thead>
              <tbody>{list.map((x) => (
                <tr key={x.id} className={sel === x.id ? "is-sel" : ""}><td><PlayerName p={x} /> <Badges p={x} /></td><td>{x.pos}{needs.includes(POS_GROUP[x.pos]) && <Flag tone="warn">Need</Flag>}</td><td className="is-n"><Rating p={x} /></td><td className="is-n">{x.age}</td><td className={`is-n${askingSalary(c, x) > space ? " is-bad" : ""}`}>{cash(askingSalary(c, x))}{askingSalary(c, x) > space && <span className="sr-only"> over your cap room</span>}</td><td className="is-n">{askingYears(x)}</td><td className="is-act"><Btn small onClick={() => choose(x.id)} aria-label={`Negotiate with ${fullName(x)}`}>Negotiate</Btn></td></tr>
              ))}</tbody></table>
            {!list.length && <Empty>{!all.length ? "No free agents are available right now." : fits ? `Nobody here asks for ${cash(space)} or less. Clear the filter or clear cap space.` : "No free agents match these filters."}</Empty>}
          </Scroller>
        </div>
        <div ref={table}>
          <Slab title="The table" className="gx-sticky">
            {p ? (
              <>
                <p className="gx-lead"><PlayerName p={p} /> {p.pos} <Rating p={p} />, age {p.age}, {heightText(heightOf(p))}, {weightOf(p)} lb, {p.archetype}</p>
                <Badges p={p} names />
                {full && <Flag tone="bad">Your roster is full. Release someone first.</Flag>}
                <Talks key={p.id} playerId={p.id} onResult={(m, signed) => { setMsg(m); if (signed) setSel(null); }} />
                {p.yrs <= 3 && !refusesTeam(c, p.id) && <Btn onClick={() => { const m = signToPs(c, p.id); setMsg(m); update(m); }}>Sign to practice squad</Btn>}
              </>
            ) : <>
              <p className="gx-dim">Pick a player to make an offer. Players weigh money, guarantees, your record and whether they will start.</p>
              {fixes.length > 0 && <><h3 className="gx-h3">Best fit for your needs</h3><ul className="gx-prac is-one">{fixes.map(({ n, p: x }) => <li key={n}><Person p={x} sub={`${x.pos}, ${ovr(x)} overall, asks ${cash(askingSalary(c, x))}`} onOpen={() => choose(x.id)} /><b>{n}</b><span className="gx-dim">need</span></li>)}</ul></>}
            </>}
            {msg && <p className="gx-note" role="status">{msg}</p>}
          </Slab>
          {gone.length > 0 && isOffseason(c) && <Slab title="Off the board"><ul className="gx-lines">{gone.map((s) => <li key={s.id}>{s.title}</li>)}</ul></Slab>}
        </div>
      </div>
    </div>
  );
}
