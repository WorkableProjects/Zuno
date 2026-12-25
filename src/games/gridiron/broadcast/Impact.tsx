/** What a big hit puts on the screen: the word, the man, and how hard it was. And who the game is leaning toward. */
import type { CSSProperties } from "react";
import { FELT } from "../sim/log/impacts";
import "./impact.css";

export interface Struck { key: number; word: string; num: number; name: string; side: 0 | 1; power: number; /** A body took it: it has a force worth a number. */ body: boolean }
export function Impact({ hit, vars, flash }: { hit: Struck; vars: CSSProperties; flash: boolean }) {
  const n = Math.round(hit.power * 100);
  return (
    <div className="gi" data-big={hit.power >= 0.82 || undefined} style={{ ...vars, "--p": hit.power } as CSSProperties} aria-hidden="true">
      {flash && hit.power >= FELT && <i className="gi-flash" />}
      <div className="gi-card">
        <b>{hit.num}</b>
        <span className="gi-text"><small>{hit.name}</small><strong>{hit.word}</strong></span>
        {hit.body && <span className="gi-power"><em>{n}</em><small>Hit power</small><i><u /></i></span>}
      </div>
    </div>
  );
}
export function Momentum({ team, level, vars }: { team: string; level: number; vars: CSSProperties }) {
  return (
    <div className="gi-mo" style={{ ...vars, "--m": Math.min(1, level) } as CSSProperties} role="status">
      <span><small>Momentum</small><strong>{team}</strong></span><i aria-hidden="true"><u /></i>
    </div>
  );
}
