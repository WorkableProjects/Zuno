/** Training camp: two men, one job, three sessions. */
import { campOf, edge, runSession, SESSIONS, tally, testsFor, type Battle } from "../gmCamp";
import { ATTR_LABELS } from "../gmTypes";
import { ovr } from "../gmPlayers";
import { tightest } from "./selectors";
import { useGm } from "../screens/ui";
import { Btn, Empty, Person, PlayerName, Portrait, Rating, Slab, Title, useDeal } from "./parts";

export function CampBattles() {
  const { c } = useGm();
  const camp = campOf(c);
  const root = useDeal("", 70);
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span>Best of {SESSIONS}. The winner starts</span>}>Camp battles</Title>
      {!camp ? <>
        <p className="gx-lead">Battles are settled in training camp, after the draft. If it opened today, these are the jobs worth watching.</p>
        <Slab title="Closest jobs"><ul className="gx-thin">{tightest(c).map(({ p, next, drop }) => <li key={p.id}><Person p={p} sub={`${p.pos}, ${ovr(p)}, starts`} /><Person p={next!} sub={`${next!.pos}, ${ovr(next!)}, behind him`} /><b>{drop > 0 ? `+${drop}` : drop === 0 ? "Even" : drop}</b></li>)}</ul></Slab>
      </>
        : !camp.battles.length ? <Empty>No job is close enough to fight over this summer.</Empty>
        : <div className="gx-battles">{camp.battles.map((b, i) => <Fight key={`${b.a}-${b.b}`} b={b} i={i} />)}</div>}
    </div>
  );
}

function Fight({ b, i }: { b: Battle; i: number }) {
  const { c, update } = useGm();
  const men = [c.players[b.a], c.players[b.b]] as const;
  if (!men[0] || !men[1]) return null;
  const score = tally(b), done = b.winner !== undefined;
  return (
    <Slab className="gx-fight" title={`${b.pos} battle`} aside={<span className="gx-dim">{done ? "Settled" : `Session ${b.sessions.length + 1} of ${SESSIONS}`}</span>}>
      <div className="gx-fight-men" data-deal>
        {men.map((p, k) => (
          <div key={p.id} className={done ? (b.winner === k ? "is-won" : "is-out") : ""}>
            <Portrait player={p} size={104} plate mood={done ? b.winner === k ? "pleased" : "annoyed" : undefined} />
            <p><PlayerName p={p} /><span>Age {p.age} <Rating p={p} /></span></p>
            <strong aria-label={`${score[k]} sessions won`}>{score[k]}</strong>
          </div>
        ))}
      </div>
      <ul className="gx-lines">{b.sessions.map((s, n) => <li key={n}><b>{ATTR_LABELS[s.test]}</b>{men[s.won].last} won it.</li>)}</ul>
      {done ? <p className="gx-verdict is-good"><strong>{men[b.winner!].last} wins the job.</strong> He starts, and is a point better at everything camp tested.</p> : (
        <div className="gx-fight-tests" role="group" aria-label="What the next session tests">
          {testsFor(b.pos).map((k) => { const e = edge(c, b, k); return <Btn key={k} small onClick={() => update(runSession(c, i, k))}><b>{ATTR_LABELS[k]}</b> <span>{Math.abs(e - 0.5) < 0.03 ? "Even" : `Favors ${men[e > 0.5 ? 0 : 1].last}`}</span></Btn>; })}
        </div>
      )}
    </Slab>
  );
}
