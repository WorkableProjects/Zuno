/**
 * What stands round every board and every replay of the three guests, so that a break is still their show: the window of a stream with its
 * chat, the rundown down the side of a studio, the pillars and braziers of a hall. The world behind it moves (hook/air3d.ts).
 */
import type { CSSProperties, ReactNode } from "react";
import { Air3D } from "../air/Air3D";
import type { AirPack } from "../air/engine";
import type { Segment, SegmentKind } from "../director";
import type { Stage } from "./parts";
import "./airframes.css";

const v = (o: Record<string, string | number>) => o as CSSProperties, many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
/** Boards that bring no studio of their own: these get the world of the package. */
const PLAIN: ReadonlySet<SegmentKind> = new Set<SegmentKind>(["hall", "quarter", "final-player", "standings", "drives", "story", "tape", "race", "overtime", "two-minute", "lineup", "keys", "toss", "holiday"]);
/** The parts of a break in the order they come, for the rundown: only what this very break is made of. */
const RUN: Array<Array<[SegmentKind[], string]>> = [
  [[["quarter"], "End of the quarter"], [["league"], "Around the league"], [["ratings", "draft-class"], "Players"], [["tradition"], "Fourth quarter"]],
  [[["half-score"], "Halftime"], [["team-stats"], "The numbers"], [["hall"], "Top plays"], [["throws", "drives"], "The drives"], [["performers"], "The leaders"], [["race"], "The race"], [["league"], "The scores"]],
  [[["final-player"], "Player of the game"], [["story", "team-stats"], "How it was won"], [["standings"], "The standings"], [["hall"], "Good night"]],
];
const CHAT = ["ok that was wild", "defense wins these", "run it again", "who is stopping him", "clean pocket all day", "this game has everything", "one more half", "good adjustments", "that line is a wall", "love this matchup", "do not blink", "coach is cooking"];
export function AirBoard({ pack, d, stage }: { pack: AirPack; d: Segment; stage: Stage }) {
  if (!PLAIN.has(d.kind)) return null;
  const run = pack === "sc" ? RUN.find((l) => l.some(([k]) => k.includes(d.kind)) && (d.kind !== "hall" || (stage.show.teams.length > 0 && ("act" in d && d.act === "signoff" ? l === RUN[2] : l === RUN[1])))) : undefined;
  return (
    <>
      <Air3D pack={pack} mode="calm" win={stage.colors[0].bg} lose={stage.colors[1].bg} className="is-board" />
      {pack === "tw" && <div className="fr-tw" aria-hidden="true"><header><i /><b>Live</b><span>{stage.teams[1].name} at {stage.teams[0].name}</span></header><aside>{many(9, (i) => <p key={i} style={v({ "--i": i })}><i style={v({ "--c": ["#BF94FF", "#00F593", "#FF7AB0", "#7ACBFF"][i % 4] })} />{CHAT[(i * 5 + d.kind.length) % CHAT.length]}</p>)}</aside><footer><i /></footer></div>}
      {run && <aside className="fr-sc" aria-hidden="true"><b>Rundown</b>{run.map(([k, name], i) => <span key={name} data-on={k.includes(d.kind) || undefined} style={v({ "--i": i })}>{name}</span>)}<i /></aside>}
      {pack === "colossus" && <div className="fr-co" aria-hidden="true">{many(2, (k) => <span key={k}><i /><u>{many(4, (i) => <b key={i} style={v({ "--i": i })} />)}</u></span>)}{many(2, (k) => <em key={k}>{many(9, (i) => <i key={i} />)}</em>)}</div>}
    </>
  );
}
/** Round a replay. It stays at the edges: the film is what people came for. */
export const AirReplay = ({ pack }: { pack: AirPack }) => (
  <div className={`fr-film is-${pack}`} aria-hidden="true">{pack === "tw" ? <>{many(4, (i) => <i key={i} />)}<b><u />Clip</b></> : pack === "sc" ? <>{many(2, (i) => <span key={i}>{many(26, (k) => <i key={k} />)}</span>)}</> : <>{many(4, (i) => <i key={i} />)}{many(12, (i) => <u key={i} style={v({ "--i": i, "--r": ((i * 53) % 29) / 29 })} />)}</>}</div>
);
