/** Contract talks: his face and mood answer every offer, three rounds, and a signature at the end. */
import { useEffect, useRef, useState } from "react";
import { capSpace } from "../gmCareer";
import { MAX_ROUNDS, counter, openNegotiation, type Terms } from "../gmNegotiate";
import { capHit, fullName, shortName } from "../gmPlayers";
import { gmUi } from "../gmUiSfx";
import { Btn, Portrait, Ring, Roll, toneOf, useShell } from "./parts";
import { cash } from "./selectors";
import { sceneFor } from "./Scenes";
import { useGm } from "../screens/ui";

const word = (m: number) => (m >= 70 ? "Eager" : m >= 45 ? "Open" : m >= 20 ? "Irritated" : "About to walk");
export const termsText = (t: Terms) => `${t.years} ${t.years === 1 ? "year" : "years"}, ${cash(t.perYear)} a year, ${Math.round(t.guar * 100)}% guaranteed`;

export function Talks({ playerId, onResult }: { playerId: number; onResult?: (message: string, signed: boolean) => void }) {
  const { c, update } = useGm();
  const { scene, save } = useShell();
  const p = c.players[playerId];
  const n = c.negotiations?.[playerId] ?? openNegotiation(c, playerId);
  const [offer, setOffer] = useState<Terms>(() => ({ years: n.ask.years, perYear: Math.max(0.5, Math.round(n.ask.perYear * 0.9 * 10) / 10), guar: n.ask.guar }));
  const [said, setSaid] = useState<Array<{ who: "You" | "Agent"; text: string }>>([]);
  const [, tick] = useState(0);
  const log = useRef<HTMLOListElement>(null);
  useEffect(() => { log.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" }); }, [said.length]);
  const open = n.status === "open";
  const ratio = offer.perYear / Math.max(0.5, n.ask.perYear);
  const space = capSpace(c, c.userTeam) + (p.teamId === c.userTeam ? capHit(p) : 0);
  const send = () => {
    const mine = termsText(offer);
    const r = counter(c, playerId, offer);
    setSaid((h) => [...h, { who: "You", text: mine }, { who: "Agent", text: r.message }]);
    if (r.status === "open") setOffer((o) => ({ ...o, years: r.ask.years }));
    tick((x) => x + 1);
    const signed = r.status === "signed";
    gmUi(signed ? "sign" : r.status === "open" ? "counter" : "tradeNo");
    update(signed ? r.message : undefined);
    if (signed) { save(); void scene(sceneFor.signing({ playerId, line: mine }, fullName(p))); }
    onResult?.(r.message, signed);
  };
  return (
    <div className="gx-talks" role="group" aria-label={`Contract talks with ${fullName(p)}`}>
      <div className="gx-talks-him">
        <Portrait player={p} size={170} plate mood={n.mood >= 62 ? "pleased" : n.mood < 40 ? "annoyed" : "neutral"} />
        <div className="gx-talks-rings">
          <Ring size={92} value={n.mood} label={word(n.mood)} note="Interest" tone={toneOf(n.mood, 60, 35)} />
          <Ring size={92} value={((MAX_ROUNDS - n.round) / MAX_ROUNDS) * 100} center={`${Math.max(0, MAX_ROUNDS - n.round)}`} label="Patience" note={`of ${MAX_ROUNDS} rounds`} tone={n.round >= 2 ? "bad" : n.round === 1 ? "warn" : "good"} />
        </div>
      </div>
      <div className="gx-talks-table">
        <dl><dt>His agent asks</dt><dd>{termsText(n.ask)}</dd></dl>
        {n.status === "walked" && <p className="gx-verdict is-bad" role="status">{fullName(p)} walked away. He will not negotiate with you for the rest of the offseason.</p>}
        {n.status === "signed" && <p className="gx-verdict is-good" role="status">Signed.</p>}
        {open && (
          <>
            <label className="gx-slide"><span><b>Years</b><strong><Roll value={offer.years} /></strong></span><input type="range" min={1} max={6} step={1} value={offer.years} onChange={(e) => setOffer({ ...offer, years: Number(e.target.value) })} /></label>
            <label className="gx-slide"><span><b>Per year</b><strong>{cash(offer.perYear)}</strong></span><input type="range" min={0.5} max={Math.max(10, Math.ceil(n.ask.perYear * 1.6))} step={0.1} value={offer.perYear} onChange={(e) => setOffer({ ...offer, perYear: Number(e.target.value) })} /></label>
            <label className="gx-slide"><span><b>Guaranteed</b><strong>{Math.round(offer.guar * 100)}%</strong></span><input type="range" min={0} max={100} step={5} value={Math.round(offer.guar * 100)} onChange={(e) => setOffer({ ...offer, guar: Number(e.target.value) / 100 })} /></label>
            <p className={`gx-dim${offer.perYear > space ? " is-bad" : ""}`}>{offer.perYear > space ? `That is ${cash(offer.perYear - space)} over your cap room.` : `Leaves ${cash(space - offer.perYear)} of cap room.`} You are at {Math.round(ratio * 100)}% of his ask.</p>
            <div className="gx-row"><Btn look="main" onClick={send}>Send offer</Btn><Btn onClick={() => setOffer({ years: n.ask.years, perYear: n.ask.perYear, guar: n.ask.guar })}>Match his ask</Btn></div>
          </>
        )}
        {said.length > 0 && <ol className="gx-said" ref={log} aria-label="Offers so far" aria-live="polite">{said.map((h, i) => <li key={i} className={h.who === "You" ? "is-you" : ""}><b>{h.who === "You" ? "You" : `${shortName(p)}'s agent`}</b>{h.text}</li>)}</ol>}
      </div>
    </div>
  );
}
