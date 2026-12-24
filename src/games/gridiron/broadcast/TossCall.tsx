/** The coin toss, before the show starts: the visitors call it, and whoever wins it picks the ball now or the ball after halftime. */
import { useEffect, useRef, useState } from "react";
import { coinCall, coinFace, settleToss, type Coin, type GameState } from "../gmEngine";
import { TeamLogo } from "../screens/ui";
import "./toss.css";

export function TossCall({ g, side, onDone }: { g: GameState; side: 0 | 1; onDone: () => void }) {
  const [call, setCall] = useState<Coin | null>(side === 0 ? coinCall(g) : null);
  const [flying, setFlying] = useState(false);
  const [landed, setLanded] = useState(false);
  const face = coinFace(g);
  const winner: 0 | 1 = call === face ? 1 : 0;
  const teams = [g.home, g.away];
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); }, [landed]);
  const flip = (c: Coin) => { setCall(c); setFlying(true); };
  useEffect(() => {
    if (!flying) return;
    const id = window.setTimeout(() => { setFlying(false); setLanded(true); }, window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 60 : 1500);
    return () => window.clearTimeout(id);
  }, [flying]);
  const finish = (takes: boolean) => { settleToss(g, winner, takes); onDone(); };
  const mine = winner === side;
  const Face = face === "heads" ? "Heads" : "Tails";
  return (
    <div className="tc" role="group" aria-label="Coin toss" ref={box}>
      <div className="tc-coin" data-fly={flying || undefined} data-face={landed ? face : call ?? "heads"} aria-hidden="true">
        <span className="is-heads"><TeamLogo team={teams[0]} size={74} /></span><span className="is-tails"><TeamLogo team={teams[1]} size={74} /></span>
      </div>
      {!landed ? (
        <>
          <h2>{flying ? `${call === "heads" ? "Heads" : "Tails"} is the call` : side === 1 ? "You are the visitors. Call it in the air" : `${teams[1].name} call ${call}`}</h2>
          <div className="tc-row">
            {flying ? null : side === 1 ? <><button type="button" className="btn btn-primary" onClick={() => flip("heads")}>Heads</button><button type="button" className="btn btn-primary" onClick={() => flip("tails")}>Tails</button></>
              : <button type="button" className="btn btn-primary" onClick={() => flip(call!)}>Flip the coin</button>}
            {!flying && <button type="button" className="btn btn-quiet" onClick={onDone}>Skip the toss</button>}
          </div>
        </>
      ) : (
        <>
          <h2>{Face}. {mine ? "You win the toss" : `${teams[winner].name} win the toss and defer`}</h2>
          <div className="tc-row">
            {mine ? <><button type="button" className="btn btn-primary" onClick={() => finish(false)}>Defer: ball after halftime</button><button type="button" className="btn btn-primary" onClick={() => finish(true)}>Take the ball now</button></>
              : <button type="button" className="btn btn-primary" onClick={() => finish(false)}>You get the ball first</button>}
          </div>
        </>
      )}
      <p className="gr-sr" role="status">{landed ? `${Face}. ${teams[winner].name} win the toss.` : ""}</p>
    </div>
  );
}
