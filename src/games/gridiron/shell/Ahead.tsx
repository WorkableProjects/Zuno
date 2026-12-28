/** The calendar you can jump along: the moments that matter, any week, and what goes by on the way. */
import { useMemo, useState } from "react";
import { FastForward } from "lucide-react";
import { isWeek, moments, onTheWay, type Moment } from "../gmAhead";
import type { Career } from "../gmTypes";
import { Btn, Sheet } from "./parts";
import "./ahead.css";

export function Ahead({ c, going, onGo, onStop, onClose }: { c: Career; /** Where it is now, while it runs. */ going: string | null; onGo: (m: Moment) => void; onStop: () => void; onClose: () => void }) {
  const list = useMemo(() => moments(c), [c, c.week, c.phase, c.year]), [id, setId] = useState(() => list.find((m) => !isWeek(m))?.id ?? list[0].id); // eslint-disable-line react-hooks/exhaustive-deps
  const big = list.filter((m) => !isWeek(m)), weeks = list.filter(isWeek), on = list.find((m) => m.id === id) ?? list[0], way = onTheWay(c, on.id);
  return (
    <Sheet title="Jump ahead" onClose={() => (going ? onStop() : onClose())} className="gx-ahead">
      {going ? <div className="gx-ahead-run"><p role="status"><b>{going}</b>On the way to {on.name.toLowerCase()}</p><Btn autoFocus onClick={onStop}>Stop here</Btn></div> : <>
        <div className="gx-ahead-list" role="radiogroup" aria-label="Where to">
          {big.map((m, i) => <button key={m.id} type="button" role="radio" aria-checked={m.id === id} onClick={() => setId(m.id)} data-turn={(i > 0 && big[i - 1].year !== m.year) || undefined}><b>{m.name}</b><span>{m.about}</span><i>{m.year}</i></button>)}
        </div>
        {weeks.length > 0 && <div className="gx-ahead-weeks"><h3 id="ahead-weeks">Or a week</h3><div role="radiogroup" aria-labelledby="ahead-weeks">{weeks.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === id} aria-label={`${m.name}, ${m.year}`} onClick={() => setId(m.id)}>{m.name.slice(5)}</button>)}</div></div>}
        <footer>
          <div><p><b>{on.name}, {on.year}</b></p>{way.length > 0 && <ul>{way.map((w) => <li key={w}>{w}</li>)}</ul>}</div>
          <Btn look="main" onClick={() => onGo(on)}><FastForward size={17} aria-hidden="true" />Go there</Btn>
        </footer></>}
    </Sheet>
  );
}
