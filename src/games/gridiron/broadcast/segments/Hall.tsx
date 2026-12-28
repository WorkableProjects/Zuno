/**
 * The acts of Colossus, before, during and after a game: an oath, a saga carved in stone, scales, the last fire, the play that turned it, a
 * number forged from hot iron, and the gates that close on all of it. Every word and number in them comes from the game (director.ts).
 */
import type { CSSProperties, ReactNode } from "react";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import type { SegmentOf } from "../director";
import { panelVars } from "../Scorebug";
import type { Stage } from "./parts";
import "./hall.css";

const v = (o: Record<string, string | number>) => o as CSSProperties, many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
export function Hall({ s, d }: { s: Stage; d: SegmentOf<"hall"> }) {
  const [l] = d.lines, team = (x: 0 | 1, size: number) => <TeamLogo team={s.teams[x]} size={size} />, man = d.id !== undefined ? s.show.c.players[d.id] : undefined;
  const body = (): ReactNode => {
    switch (d.act) {
      case "oath": return <div className="ha-oath">{d.lines.map((x, i) => <section key={x.side} style={{ ...panelVars(s.colors[x.side]), ...v({ "--i": i }) }}><span className="ha-banner">{team(x.side, 190)}</span><strong>{x.big}</strong><b>{x.text}</b><small>{x.sub}</small></section>)}<i className="ha-blade" /><i className="ha-blade is-r" /></div>;
      case "saga": return <><ol className="ha-saga">{d.lines.map((x, i) => <li key={i} style={{ ...panelVars(s.colors[x.side]), ...v({ "--i": i }) }}><span>{team(x.side, 92)}</span><strong>{x.big}</strong><b>{x.text}</b><small>{x.sub}</small></li>)}</ol><i className="ha-chisel" style={v({ "--n": d.lines.length })} /></>;
      case "weigh": return <div className="ha-weigh">{d.lines.map((x, i) => { const [h, a] = x.weigh!, tip = Math.max(-14, Math.min(14, ((h - a) / Math.max(1, h + a)) * 34)); return <section key={x.big} style={v({ "--i": i, "--tip": `${tip}deg`, "--back": `${-tip}deg` })}><div className="ha-beam"><i />{([1, 0] as const).map((q) => <span key={q} data-r={q ? undefined : ""} style={panelVars(s.colors[q])}><em>{q ? a : h}</em>{team(q, 54)}</span>)}</div><strong>{x.big}</strong></section>; })}</div>;
      case "fire": return <div className="ha-last"><div className="ha-hearth">{many(9, (i) => <i key={i} style={v({ "--i": i })} />)}<b>4</b></div>{d.lines.map((x, i) => <section key={x.side} data-r={i ? "" : undefined} style={panelVars(s.colors[x.side])}>{team(x.side, 120)}<strong>{x.big}</strong><b>{x.text}</b></section>)}</div>;
      case "turning": return <div className="ha-turn" style={{ ...panelVars(s.colors[l.side]), ...v({ "--a": `${(l.weigh![0] / 100) * 180 - 90}deg`, "--b": `${(l.weigh![1] / 100) * 180 - 90}deg` }) }}><div className="ha-dial">{many(19, (i) => <i key={i} style={v({ "--a": `${i * 10 - 90}deg`, "--i": i })} />)}<span>{team(l.side, 130)}</span><b /></div><div><strong>{l.big}</strong><b>{l.text}</b><small>{l.sub}</small></div></div>;
      case "relic": return <div className="ha-relic" style={panelVars(s.colors[l.side])}><div className="ha-anvil"><b data-n={l.big}>{l.big}</b><i className="ha-hammer" />{many(14, (i) => <u key={i} style={v({ "--i": i, "--a": `${i * 13 - 172}deg` })} />)}</div>{man && <img src={portraitUrl(man, s.teams[l.side].colors)} alt="" />}<div className="ha-name"><strong>{l.text}</strong><b>{l.sub}</b></div></div>;
      case "gates": return <div className="ha-gates">{d.lines.map((x, i) => <section key={x.side} data-r={i ? "" : undefined} style={panelVars(s.colors[x.side])}><i className="ha-studs" /><span>{team(x.side, 210)}</span><strong>{x.big}</strong><b>{x.text}</b><small>{x.sub}</small></section>)}<i className="ha-seam" /><i className="ha-bar" /></div>;
    }
  };
  return <div className="bd ha" data-act={d.act}><div className="ha-air" aria-hidden="true">{many(16, (i) => <i key={i} style={v({ "--i": i, "--r": ((i * 37) % 23) / 23 })} />)}</div><h2>{[...d.title].map((c, i) => <span key={i} style={v({ "--i": i })}>{c === " " ? "\u00a0" : c}</span>)}</h2>{body()}</div>;
}
