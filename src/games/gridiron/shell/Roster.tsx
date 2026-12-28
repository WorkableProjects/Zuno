/** Roster: the locker-room home with its rail, the full squad, injuries, upgrades and schemes. */
import { useMemo, useState } from "react";
import { ArrowLeftRight, ArrowUpDown, Binoculars, ChevronsUp, CircleDollarSign, Crosshair, FileSignature, HeartPulse, LayoutGrid, Lock, Shuffle, UserPlus, Users } from "lucide-react";
import { hurtOf, playThrough, promotePs, PS_MAX, rosterCounts, rosterLimit, severityOf, SEVERITY_LABEL, toggleIR, userTeam } from "../gmCareer";
import { autoDepth, teamPlayers, teamRating } from "../gmLeague";
import { capHit, fullName, ovr, POS_GROUP, schemeFit } from "../gmPlayers";
import { COVERAGES, DEF_BASES, OFF_SCHEMES, POSITIONS, type Player } from "../gmTypes";
import { growthOf, isHoldout, readyToGrow, spendAllGrowth, spendGrowth, wearOf } from "./living";
import { Badges, wearTone } from "./PlayerLife";
import { Bar, Btn, Choice, Delta, Empty, Field, Flag, Hurt, Person, PlayerName, Portrait, Rating, Ring, Roll, Scroller, Slab, Title, toneOf, useDeal, useShell } from "./parts";
import { capBreakdown, cash, GROUP_LABEL, health, isStarter, morale, moodWatch, openTalks, plural, railItems, thinnest } from "./selectors";
import { sceneFor } from "./Scenes";
import { useGm } from "../screens/ui";
import { classOf, CLASSES } from "../gmWords";

const ICON = { upgrade: ChevronsUp, lineup: LayoutGrid, roster: Users, contract: FileSignature, depth: ArrowUpDown, cap: CircleDollarSign, injury: HeartPulse, trade: ArrowLeftRight, sign: UserPlus, scout: Binoculars, subs: Shuffle, scheme: Crosshair } as const;

export function RosterHome() {
  const { c, go } = useGm();
  const t = userTeam(c);
  const rail = railItems(c);
  const hp = health(c), mo = morale(c), cap = capBreakdown(c);
  const moods = moodWatch(c);
  const talks = openTalks(c);
  const r = teamRating(t, c.players);
  const root = useDeal("", 30);
  const [why, setWhy] = useState("");
  const usedPct = Math.min(100, (cap.used / cap.cap) * 100);
  return (
    <div className="gx-page gx-home" ref={root}>
      <Title note={<span className="gx-home-r"><Rating value={r.ovr} big /><i>Overall</i><Rating value={r.off} /><i>Offense</i><Rating value={r.def} /><i>Defense</i></span>}>{t.name} roster</Title>
      <div className="gx-home-grid">
        <nav className="gx-rail" aria-label="Roster desk">
          {rail.map((x) => {
            const Icon = ICON[x.icon as keyof typeof ICON];
            return (
              <button key={x.id} type="button" data-deal className={`${x.locked ? "is-locked" : ""}${x.alert ? " is-alert" : ""}`} aria-describedby={x.locked ? "gx-why" : undefined} onClick={() => (x.locked && x.id !== "trades" ? setWhy(`${x.label}: ${x.locked}.`) : go(x.id))}>
                <Icon size={20} aria-hidden="true" /><b>{x.label}</b><span>{x.locked ?? x.note}</span>{x.locked && <Lock size={15} aria-label="Closed" />}
              </button>
            );
          })}
          <p id="gx-why" className="sr-only" role="status">{why}</p>
        </nav>
        <div className="gx-home-mid">
          <div className="gx-home-rings" data-deal>
            <Ring size={148} value={mo} label="Morale" note="Team average" tone={toneOf(mo, 65, 45)} />
            <Ring size={148} value={hp.pct} label="Health" center={`${hp.pct}%`} note={hp.hurt ? `${plural(hp.hurt, "player")} hurt` : "Nobody hurt"} tone={toneOf(hp.pct, 90, 80)} />
          </div>
          {c.level ? <Slab title="Classes"><ul className="gx-capbars">{CLASSES.map((k, i) => { const n = teamPlayers(t.id, c.players).filter((p) => Math.min(3, p.yrs) === i).length; return <li key={k}><span>{i ? `${k}s` : "Freshmen"}</span><i><u style={{ transform: `scaleX(${n / 30})` }} /></i><b>{n}</b></li>; })}</ul><Btn small onClick={() => go("recruits")}>Recruiting</Btn></Slab> : <><Slab className="gx-home-cap" title="Salary cap" aside={<Btn small onClick={() => go("contracts:cap")}>Open the cap</Btn>}>
            <Ring size={148} value={usedPct} label="Used" center={cash(cap.used)} note={`of ${cash(cap.cap)}`} tone={cap.free < 0 ? "bad" : usedPct > 97 ? "warn" : "team"} />
            <ul className="gx-capbars">{cap.groups.map(({ g, v }) => <li key={g}><span>{GROUP_LABEL[g]}</span><i><u style={{ transform: `scaleX(${v / Math.max(1, cap.groups[0].v)})` }} /></i><b>{cash(v)}</b></li>)}{cap.dead > 0 && <li className="is-dead"><span>Dead money</span><i><u style={{ transform: `scaleX(${cap.dead / Math.max(1, cap.groups[0].v)})` }} /></i><b>{cash(cap.dead)}</b></li>}</ul>
          </Slab>
          <Slab title="Open talks" aside={<Btn small onClick={() => go("contracts")}>All contracts</Btn>}>
            {talks.length ? talks.map((n) => <Person key={n.playerId} p={c.players[n.playerId]} sub={`He asks ${cash(n.ask.perYear)} a year for ${n.ask.years}. Round ${n.round + 1} of 3.`} right={<Flag tone={n.mood >= 45 ? "good" : "warn"}>Mood {n.mood}</Flag>} />) : <Empty>No talks are under way. Open a player to start.</Empty>}
          </Slab></>}
        </div>
        <Slab as="aside" className="gx-home-moods" title="Mood watch">
          {moods.map((m) => (
            <MoodRow key={m.p.id} p={m.p} value={m.value} word={m.word} why={m.why} />
          ))}
        </Slab>
      </div>
    </div>
  );
}

function MoodRow({ p, value, word, why }: { p: Player; value: number; word: string; why: string }) {
  return (
    <div className="gx-mood" data-deal>
      <Portrait player={p} size={84} plate mood={value >= 70 ? "pleased" : value < 45 ? "annoyed" : "neutral"} />
      <div><PlayerName p={p} /><span className="gx-dim">{p.pos}, <Rating p={p} /></span><p>{why}</p></div>
      <Flag tone={value >= 65 ? "good" : value >= 45 ? "warn" : "bad"}>{word} {value}</Flag>
    </div>
  );
}

// ---------------------------------------------------------------------------

type SortKey = "pos" | "ovr" | "age" | "cap" | "name" | "morale";
const POS_AT = Object.fromEntries(POSITIONS.map((p, i) => [p, i]));
const DOWN_FIRST: Record<SortKey, boolean> = { pos: false, name: false, age: false, ovr: true, cap: true, morale: false };

export function Squad({ start }: { start?: string }) {
  const { c, update } = useGm();
  const t = userTeam(c);
  const [squad, setSquad] = useState<"active" | "ps">(start === "ps" ? "ps" : "active");
  const [group, setGroup] = useState("All");
  const [sort, setSort] = useState<SortKey>("pos");
  const [flip, setFlip] = useState(false);
  const [q, setQ] = useState("");
  const k = rosterCounts(c, t.id);
  const needle = q.trim().toLowerCase();
  const all = teamPlayers(t.id, c.players, true).filter((p) => p.ps === (squad === "ps"));
  const by: Record<SortKey, (a: Player, b: Player) => number> = {
    pos: (a, b) => POS_AT[a.pos] - POS_AT[b.pos] || ovr(b) - ovr(a), ovr: (a, b) => ovr(b) - ovr(a), age: (a, b) => a.age - b.age, cap: (a, b) => capHit(b) - capHit(a), name: (a, b) => a.last.localeCompare(b.last), morale: (a, b) => a.morale - b.morale,
  };
  const list = all.filter((p) => group === "All" || POS_GROUP[p.pos] === group).filter((p) => !needle || `${fullName(p)} ${p.pos} ${p.archetype} ${p.num}`.toLowerCase().includes(needle)).sort(by[sort]);
  if (flip) list.reverse();
  const head = (key: SortKey, label: string, num = false) => {
    const down = DOWN_FIRST[key] !== (sort === key && flip);
    return <th className={num ? "is-n" : ""} aria-sort={sort === key ? (down ? "descending" : "ascending") : "none"}><button type="button" onClick={() => { if (sort === key) setFlip(!flip); else { setSort(key); setFlip(false); } }}>{label}<i aria-hidden="true">{sort === key ? (down ? "▼" : "▲") : ""}</i></button></th>;
  };
  return (
    <div className="gx-page">
      <Title note={c.level ? <span>{k.active} players</span> : <span>{k.active} of {rosterLimit(c)} active, {k.ps} of {PS_MAX} on the practice squad, {k.ir} on injured reserve</span>}>{squad === "ps" ? "Practice squad" : "Full roster"}</Title>
      <div className="gx-tools">
        {!c.level && <Choice small label="Squad" value={squad} options={[["active", "Active"], ["ps", "Practice squad"]]} onChange={setSquad} />}
        <Choice small label="Position group" value={group} options={["All", "QB", "RB", "WR", "OL", "DL", "LB", "DB", "ST"].map((g) => [g, g] as [string, string])} onChange={setGroup} />
        <Field label="Search"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, position or number" /></Field>
      </div>
      <Scroller label={squad === "ps" ? "Practice squad players" : "Active roster players"}>
        <table className="gx-table is-faces">
          <thead><tr>{head("name", "Player")}{head("pos", "Pos")}{head("ovr", "Ovr", true)}<th>Role</th>{head("age", "Age", true)}{c.level ? <th>Class</th> : <><th className="is-n" title="Years of experience">Exp</th>{head("cap", "Cap hit", true)}<th className="is-n">Years left</th></>}{head("morale", "Morale", true)}<th>Abilities</th><th className="is-n">Wear</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><span className="gx-cell-p"><Portrait player={p} size={40} plate /><span><PlayerName p={p} /><i>#{p.num}, {p.archetype}</i></span></span></td>
                <td>{p.pos}</td><td className="is-n"><Rating p={p} /></td>
                <td>{p.ps ? "Practice squad" : isStarter(c, p) ? "Starter" : <span className="gx-dim">Reserve</span>}</td>
                <td className="is-n">{p.age}</td>{c.level ? <td>{classOf(p.yrs)}</td> : <><td className="is-n">{p.yrs === 0 ? "R" : p.yrs}</td><td className="is-n">{cash(capHit(p))}</td>
                <td className="is-n">{p.contract.years.length}{p.contract.tagged ? " (tag)" : ""}</td></>}
                <td className="is-n">{p.morale}</td>
                <td><Badges p={p} /></td><td className={`is-n gx-w-${wearTone(p.wear ?? 0)}`}>{wearOf(p).value}</td>
                <td>{isHoldout(p) ? <Flag tone="bad">Holding out</Flag> : p.injury ? <Hurt p={p} /> : hurtOf(p) ? <Flag tone="warn">Playing hurt, -{hurtOf(p)!.penalty}</Flag> : <span className="gx-dim">Healthy</span>}</td>
                <td className="is-act">{p.ps ? <Btn small onClick={() => update(promotePs(c, p.id))}>Promote</Btn> : p.injury && !isHoldout(p) && !c.level && !p.injury.ir && p.injury.weeks >= 4 ? <Btn small onClick={() => update(toggleIR(c, p.id))}>Place on IR</Btn> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <Empty>{all.length ? "No players match this search or position filter." : squad === "ps" ? "Nobody is on the practice squad." : "Nobody is on the active roster. Sign free agents to fill it."}</Empty>}
      </Scroller>
      <p className="gx-dim" aria-live="polite">{list.length} of {all.length} players shown.{c.level ? "" : " Release a player from his page."}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Injuries() {
  const { c, update } = useGm();
  const all = teamPlayers(c.userTeam, c.players, true);
  const hurt = all.filter((p) => p.injury && !isHoldout(p)).sort((a, b) => a.injury!.weeks - b.injury!.weeks);
  const worn = all.filter((p) => !p.injury && (p.wear ?? 0) >= 20).sort((a, b) => b.wear! - a.wear!).slice(0, 8);
  const through = all.filter((p) => hurtOf(p));
  const hp = health(c);
  const longest = Math.max(8, ...hurt.map((p) => p.injury!.weeks));
  const root = useDeal("", 40);
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span>{hp.hurt ? `${plural(hp.hurt, "active player")} out` : "Everyone is available"}</span>}>Injuries</Title>
      {!hurt.length && !through.length && <div className="gx-allclear"><Ring size={190} value={hp.pct} center={`${hp.pct}%`} label="Healthy" note="Nobody is on the report" tone="good" /></div>}
      <ul className="gx-injuries">
        {hurt.map((p) => {
          const w = p.injury!.weeks;
          return (
            <li key={p.id} data-deal>
              <Portrait player={p} size={92} plate mood="annoyed" />
              <div className="gx-inj-t"><PlayerName p={p} /><span className="gx-dim">{p.pos}, <Rating p={p} />{isStarter(c, p) ? ", starter" : ""}</span><Flag tone="bad">{p.injury!.name}, {SEVERITY_LABEL[severityOf(p)].toLowerCase()}{p.injury!.ir ? ", on injured reserve" : ""}</Flag></div>
              <div className="gx-inj-time" aria-label={`Back in ${plural(w, "week")}`}><i aria-hidden="true">{Array.from({ length: Math.min(longest, 18) }, (_, i) => <u key={i} className={i < w ? "is-out" : ""} />)}</i><span>{w > 18 ? "Out for the year" : `Back in ${plural(w, "week")}`}</span></div>
              <div className="gx-row">
                {!c.level && !p.injury!.ir && w >= 4 && <Btn small look="main" onClick={() => update(toggleIR(c, p.id))}>Place on IR</Btn>}
                {!p.injury!.ir && severityOf(p) !== "season" && <Btn small onClick={() => update(playThrough(c, p.id))}>Play through it</Btn>}
              </div>
            </li>
          );
        })}
        {through.map((p) => <li key={p.id} data-deal><Portrait player={p} size={92} plate /><div className="gx-inj-t"><PlayerName p={p} /><span className="gx-dim">{p.pos}, <Rating p={p} /></span><Flag tone="warn">Playing through {hurtOf(p)!.name.toLowerCase()}</Flag></div><div className="gx-inj-time"><span>-{hurtOf(p)!.penalty} to every rating for {plural(hurtOf(p)!.weeks, "more week", "more weeks")}</span></div></li>)}
      </ul>
      {worn.length > 0 && (
        <Slab title="Carrying the most wear">
          <ul className="gx-wornlist">{worn.map((p) => { const w = wearOf(p); return <li key={p.id}><Person p={p} sub={`${p.pos}, ${w.label.toLowerCase()}`} /><Bar value={w.value} tone={wearTone(w.value)} label={`Wear, ${fullName(p)}`} /><b>{w.value}</b><span className="gx-dim">{w.risk > 0 ? `${w.risk}% strain risk a game` : "No added risk"}</span></li>; })}</ul>
          <p className="gx-dim">Hits add up over a season and fade with rest. A conditioning week takes off more. Above 55 a game can turn wear into an injury.</p>
        </Slab>
      )}
      <Slab title="Hardest to replace" aside={<span>Healthy starters and the next man up</span>}>
        <ul className="gx-thin">{thinnest(c).map(({ p, next, drop }) => <li key={p.id}><Person p={p} sub={`${p.pos}, ${ovr(p)} overall`} />{next ? <Person p={next} sub={`${next.pos}, ${ovr(next)} overall`} /> : <span className="gx-dim">Nobody behind him</span>}<b className={drop >= 12 ? "is-bad" : ""}>{next ? (drop > 0 ? `-${drop}` : "Even") : "None"}</b></li>)}</ul>
      </Slab>
      {hurt.length > 0 && <p className="gx-dim">{c.level ? "" : "Injured reserve opens a roster spot and needs an injury of 4 weeks or more. "}Playing hurt lowers every rating and can make it worse.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Upgrades() {
  const { c, update } = useGm();
  const { save } = useShell();
  const list = readyToGrow(c);
  const [at, setAt] = useState<number | null>(null);
  const on = (at !== null && c.players[at]?.teamId === c.userTeam ? c.players[at] : undefined) ?? list[0];
  const points = list.reduce((s, p) => s + p.growth!, 0);
  return (
    <div className="gx-page">
      <Title note={list.length ? <><span>{plural(points, "point")} across {plural(list.length, "player")}</span><Btn small onClick={() => { update(spendAllGrowth(c)); save(); }}>Let the staff spend them</Btn></> : <span>Nobody is ready yet</span>}>Upgrades</Title>
      {on ? (
        <div className="gx-two">
          <Slab title="Ready to improve">{list.length ? <ul className="gx-lines">{list.slice(0, 12).map((p) => <li key={p.id}><Person p={p} sub={`${p.pos}, ${plural(p.growth!, "point")}`} onOpen={() => setAt(p.id)} right={<Rating p={p} />} /></li>)}</ul> : <Empty>Every point is spent.</Empty>}{list.length > 12 && <p className="gx-dim">And {list.length - 12} more with fewer points.</p>}</Slab>
          <Slab title={fullName(on)}><GrowthPanel key={on.id} p={on} /></Slab>
        </div>
      ) : <Empty>Players earn growth points from practice, games, your weekly decisions and goals they meet. When someone has points, you choose which ratings go up here.</Empty>}
    </div>
  );
}

/** Spend a player's points. Used here and on his own page. */
export function GrowthPanel({ p }: { p: Player }) {
  const { c, update } = useGm();
  const { scene, save } = useShell();
  const g = growthOf(c, p);
  const [msg, setMsg] = useState("");
  if (!g) return <Empty>Only his own club can develop him.</Empty>;
  const spend = (key: (typeof g.options)[number]) => {
    const was = ovr(p);
    const r = spendGrowth(c, p, key.key);
    setMsg(r.message);
    if (!r.ok) return;
    update();
    save();
    // A single point rolls the digit. A point that lifts his overall gets its moment.
    if (ovr(p) > was) void scene(sceneFor.upgrade({ playerId: p.id, label: "Overall", from: was, to: ovr(p) }, `${r.message} He is now ${ovr(p)} overall.`));
  };
  return (
    <div className="gx-growth">
      <p><b className="gx-big"><Roll value={g.points} /></b> {g.points === 1 ? "point" : "points"} to spend</p>
      <div className="gx-pot2"><span>Overall {g.overall}</span><Bar value={g.overall} mark={g.potential} tone="good" label="Overall rating" /><span>Can reach {g.potential}</span></div>
      <ul>{g.options.map((o) => (
        <li key={o.key}><b>{o.label}</b><Roll value={o.from} /><Btn small look="main" disabled={!!o.blocked} title={o.blocked} aria-label={`Raise ${o.label} to ${o.to} for ${plural(o.cost, "point")}`} onClick={() => spend(o)}>{o.blocked ? o.blocked : `+1 for ${plural(o.cost, "point")}`}</Btn></li>
      ))}</ul>
      {msg && <p className="gx-note" role="status">{msg}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Schemes() {
  const { c, update } = useGm();
  const t = userTeam(c);
  const r = teamRating(t, c.players);
  const active = useMemo(() => teamPlayers(t.id, c.players).filter((p) => isStarter(c, p)), [c, c.updatedAt, t.depth]); // eslint-disable-line react-hooks/exhaustive-deps
  const tally = (off: string, def: string, side: "off" | "def") => {
    const list = active.filter((p) => (["QB", "RB", "WR", "OL"].includes(POS_GROUP[p.pos]) ? "off" : POS_GROUP[p.pos] === "ST" ? "st" : "def") === side).map((p) => schemeFit(p, off, def));
    return { good: list.filter((x) => x > 0).length, bad: list.filter((x) => x < 0).length, sum: list.reduce((s, x) => s + x, 0) };
  };
  const row = (on: boolean, name: string, f: { good: number; bad: number; sum: number }, pick: () => void) => (
    <button key={name} type="button" role="radio" aria-checked={on} onClick={pick}><b>{name}</b><span><Flag tone="good">{f.good} fit</Flag>{f.bad > 0 && <Flag tone="warn">{f.bad} clash</Flag>}</span><em>{f.sum > 0 ? "+" : ""}{f.sum} in all</em></button>
  );
  const fits = active.map((p) => ({ p, f: schemeFit(p, t.offScheme, t.defBase) })).filter((x) => x.f !== 0).sort((a, b) => b.f - a.f || ovr(b.p) - ovr(a.p));
  return (
    <div className="gx-page">
      <Title note={<span className="gx-home-r"><Rating value={r.off} /><i>Offense</i><Rating value={r.def} /><i>Defense</i></span>}>Schemes</Title>
      <p className="gx-lead">Starters who fit the scheme play up to 3 points better on gameday. Those who don't play worse.</p>
      <h2 className="gx-h2">Offense</h2>
      <div className="gx-bigpicks" role="radiogroup" aria-label="Offensive scheme">{OFF_SCHEMES.map((x) => row(t.offScheme === x, x, tally(x, t.defBase, "off"), () => { t.offScheme = x; update(); }))}</div>
      <div className="gx-two">
        <div><h2 className="gx-h2">Defensive front</h2><div className="gx-bigpicks is-two" role="radiogroup" aria-label="Defensive front">{DEF_BASES.map((x) => row(t.defBase === x, x, tally(t.offScheme, x, "def"), () => { t.defBase = x; autoDepth(t, c.players); update("Front changed. The depth chart was set to match it."); }))}</div><p className="gx-dim">Changing the front sets the depth chart again from the best available players.</p></div>
        <div><h2 className="gx-h2">Coverage</h2><Choice label="Coverage" value={t.coverage} options={COVERAGES.map((x) => [x, x] as [typeof x, string])} onChange={(v) => { t.coverage = v; update(); }} /></div>
      </div>
      <Slab title="Who it helps and hurts"><div className="gx-fits">{fits.map(({ p, f }) => <span key={p.id}><PlayerName p={p} short /> {p.pos} <Delta v={f} /></span>)}{!fits.length && <Empty>This scheme is neutral for every starter.</Empty>}</div></Slab>
    </div>
  );
}
