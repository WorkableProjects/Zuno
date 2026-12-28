/** One ability in full: what it does, and for a takeover what switches it on and what ends it. With `onPick` it is a choice. */
import type { AbilityView } from "./living";
import { AbilityIcon } from "./AbilityIcon";

export function AbilityCard({ a, on, onPick }: { a: AbilityView; on?: boolean; onPick?: () => void }) {
  const body = (
    <>
      <AbilityIcon id={a.id} size={a.tier === "takeover" ? 58 : 48} />
      <div><b>{a.name}</b>{a.metal && <span className="ab-metal" data-metal={a.metal}>{a.metal}</span>}<p>{a.text}</p>{a.earn && <p><b>Switches on</b>{a.earn}</p>}{a.lose && <p><b>Ends</b>{a.lose.join(" Or: ")}</p>}</div>
    </>
  );
  return onPick ? <button type="button" className={`ab-card is-${a.tier}`} aria-pressed={!!on} onClick={onPick}>{body}</button> : <div className={`ab-card is-${a.tier}`}>{body}</div>;
}
