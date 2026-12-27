import type { CSSProperties, ReactNode } from "react";
import { listEngines } from "../../games/registry";
import { TileCover } from "../dashboard/GameTile";
import { EMBLEMS } from "./trophyEmblems";

/**
 * The show for the last trophy there is: every other one in Zuno. The trophies come out as stars and turn round one another, faster
 * and closer, until they fall into a single point. Nothing, two heartbeats, and it goes up as a supernova: the cup, on wings of
 * light, with a halo, and all the games circling it like planets (godShow.css). Only transforms and opacity move.
 */
const css = (o: Record<string, string | number>) => o as CSSProperties;
const rnd = (n: number) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const HUES = ["#ffe9a8", "#a9c6e8", "#f3f9ff", "#e2ac3c", "#c9b3ff", "#ffb59c"];
/** Half of them is plenty of stars. */
const ICONS = Object.values(EMBLEMS).filter((_, i) => i % 2 === 0);

export function GodShow({ children }: { /** The cup, on its way to the plate. */ children: ReactNode }) {
  return (
    <span className="gs">
      <span className="gs-sky">{Array.from({ length: 90 }, (_, i) => <i key={i} style={css({ left: `${(rnd(i) * 100).toFixed(1)}%`, top: `${(rnd(i + 100) * 100).toFixed(1)}%`, "--s": (0.5 + rnd(i + 200) * 1.8).toFixed(2), "--d": `${(rnd(i + 300) * 1.4).toFixed(2)}s`, "--x": `${((rnd(i) - 0.5) * 90).toFixed(0)}vw`, "--y": `${((rnd(i + 100) - 0.44) * 90).toFixed(0)}vh` })} />)}</span>
      <span className="gs-cloud" /><span className="gs-cloud" /><span className="gs-cloud" />
      <span className="gs-disc" />
      <span className="gs-spin">{ICONS.map((Icon, i) => <i key={i} style={css({ "--a": `${Math.round(i * 137.5) % 360}deg`, "--far": `${Math.round(16 + rnd(i + 400) * 50)}vmax`, "--d": `${(rnd(i + 500) * 0.8).toFixed(2)}s`, "--c": HUES[i % HUES.length] })}><Icon strokeWidth={1.75} /></i>)}</span>
      <span className="gs-point" />
      <span className="gs-quake">
        <span className="gs-rays" /><span className="gs-rays is-back" />
        <span className="gs-nova" />
        <i className="gs-ring" /><i className="gs-ring" /><i className="gs-ring" /><i className="gs-ring" />
        <span className="gs-planets">{listEngines().map((e, i, l) => <i key={e.gameType} style={css({ "--a": `${(i / l.length) * 360}deg`, "--i": i })}><TileCover gameType={e.gameType} /></i>)}</span>
        {[0, 1].map((side) => <span key={side} className="gs-wing">{Array.from({ length: 11 }, (_, i) => <i key={i} style={css({ "--i": i, "--turn": `${-62 + i * 11.5}deg`, "--long": (1 - Math.abs(i - 3.2) * 0.075).toFixed(2) })} />)}</span>)}
        <span className="gs-aura" />
        {children}
        <span className="gs-halo"><i /></span>
        <strong className="gs-word">{[..."GOD"].map((c, i) => <b key={i} style={css({ "--i": i })}><i />{c}</b>)}</strong>
        <small className="gs-line">Every trophy in Zuno</small>
      </span>
    </span>
  );
}
