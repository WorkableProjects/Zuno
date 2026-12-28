/** Your kick while you line it up: the ball and where your foot meets it, the kind of kick, and the meter. */
import { SWEET, type BootState } from "../sim/play/boot";
import { useSyncExternalStore } from "react";
import { hearMeter, bootNow } from "./meter";
import { Glyph } from "./Glyph";
import type { Key } from "../sim/control/scheme";
import "./kick.css";

const place = (s: BootState) => s.use === "fg" || s.use === "pat";
const HOW: Record<BootState["phase"], string> = { aim: "", power: "Stop it on the line", touch: "Now in the middle", gone: "" };
export function KickPanel() {
  const s = useSyncExternalStore(hearMeter, bootNow, bootNow);
  if (!s) return null;
  const multi = s.style === "multi", up = place(s), full = s.phase === "aim" ? 0 : s.power, keys: Array<[Key[], string]> = [[["ls"], up ? "Aim, height" : s.use === "onside" ? "Aim" : "Aim, distance"], [["rs"], "Where the foot hits it"], [["l1", "r1"], s.use === "onside" ? "Kind of bounce" : "Spin"], ...(up || s.use === "onside" ? [] : [[["triangle"], "Next kick"]] as Array<[Key[], string]>), [["square"], s.use === "punt" ? "Run first" : "Back to the middle"], [["l2"], "Aim slowly"], [["cross"], multi ? "Press in the green, hold, let go" : "Start"]];
  const side = Math.abs(s.aim) < 0.03 ? "Straight" : `${up ? `${(Math.abs(s.aim) * 12).toFixed(1)}°` : `${Math.round(Math.abs(s.aim) * 26.7)} yds`} ${s.aim < 0 ? "left" : "right"}`;
  return (
    <div className="kp" data-phase={s.phase}>
      <div className="kp-ball" role="img" aria-label={`Foot meets the ball ${s.loft > 48 ? "low" : s.loft < 38 ? "high" : "in the middle"}${s.curve ? `, ${s.curve < 0 ? "left" : "right"} of center` : ""}`}>
        <svg viewBox="-60 -84 120 168" aria-hidden="true"><path d="M0-80C38-52 50-26 50 0S38 52 0 80C-38 52-50 26-50 0S-38-52 0-80Z" fill="#7B3F1D" stroke="#2A140A" strokeWidth="3" /><path d="M-37-46Q0-34 37-46M-37 46Q0 34 37 46" fill="none" stroke="#EDE7DA" strokeWidth="7" /><path d="M0-24V24M-9-17H9M-9-6H9M-9 6H9M-9 17H9" stroke="#EDE7DA" strokeWidth="4" fill="none" /></svg>
        <i style={{ transform: `translate(${s.curve * 34}px, ${((s.loft - 42) / 24) * 44}px)` }} />
      </div>
      <div className="kp-main">
        <p className="kp-name"><b>{s.ready || s.ball}</b><span>{s.ready ? `${s.ball}. ` : ""}{side}{up ? `. ${Math.round(s.far)} yards` : s.use === "onside" ? "" : `. ${Math.round(s.far)} yards`}{s.run ? `. Runs ${s.run < 0 ? "left" : "right"}` : ""}</span></p>
        {multi ? (
          <div className="kp-acc" data-locked={s.phase !== "aim" || undefined} aria-hidden="true">
            <i className="kp-green" style={{ left: `${50 - s.green * 50}%`, width: `${s.green * 100}%` }} /><i className="kp-mid" />
            <i className="kp-arrow" style={{ left: `${50 + s.sway * 50}%` }}><svg viewBox="0 0 24 20"><path d="M12 20 1 2h22z" /></svg></i>
          </div>
        ) : <div className="kp-bar" aria-hidden="true">
          <i className="kp-sweet" style={{ left: `${(SWEET - 0.035) * 100}%`, width: "7%" }} />
          <i className="kp-over" />
          <i className="kp-fill" style={{ transform: `scaleX(${Math.min(1, full)})` }} />
          {s.need <= 1 && <i className="kp-need" style={{ left: `${s.need * 100}%` }} />}
          {s.phase === "touch" && <i className="kp-needle" style={{ left: `${Math.max(0, s.needle) * 100}%` }} />}
        </div>}
        {s.need > 1 && s.phase === "aim" && <p className="kp-far" role="status">Too far for his leg from here</p>}
        {HOW[s.phase] ? <p className="kp-how" role="status"><Glyph k="cross" size={24} />{multi ? "Let go on the line" : HOW[s.phase]}<Glyph k="circle" size={24} />Again</p> : s.phase === "aim" && <ul className="kp-keys">{keys.map(([k, t]) => <li key={t}>{k.map((x) => <Glyph key={x} k={x} size={22} />)}{t}</li>)}</ul>}
      </div>
      {multi && <div className="kp-pow" aria-hidden="true"><i className="kp-pover" /><i className="kp-pfill" style={{ transform: `scaleY(${Math.min(1, full)})` }} />{s.need <= 1 && <i className="kp-pneed" style={{ bottom: `${s.need * 100}%` }} />}</div>}
    </div>
  );
}
