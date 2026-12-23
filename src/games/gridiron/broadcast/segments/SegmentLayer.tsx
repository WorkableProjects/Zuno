/** Puts the director's segment on air: a full board, a lower-third card or a replay. */
import type { CSSProperties } from "react";
import type { QItem } from "../eventQueue";
import { isSegment, type OnAir, type Segment } from "../director";
import { themeVars } from "../Scorebug";
import { HOLIDAYS, type Theme } from "../themes";
import { HolidayTrim } from "../HolidayTrim";
import { WipeArt } from "../WipeArt";
import { lengthOf } from "../../field3d/ceremonyPlan";
import { LeagueMark } from "../marks";
import { isLive } from "../playoffShow";
import { HalfScore, League, Overtime, Performers, Quarter, Race, TeamStats, TwoMinute } from "./Breaks";
import { Card } from "./Cards";
import { FinalPlayer, StandingsAfter } from "./Final";
import type { Stage } from "./parts";
import { Flat, Live } from "./Playoff";
import { Keys, Lineup, Open, Stakes, Toss, TrophyIntro, HolidayOpen } from "./Pregame";
import "./segments.css";

function BoardOf({ s, d }: { s: Stage; d: Extract<Segment, { lane: "show" }> }) {
  switch (d.kind) {
    case "holiday": return <HolidayOpen s={s} d={d} />;
    case "trophy": return <TrophyIntro s={s} d={d} />;
    case "open": return <Open s={s} d={d} />;
    case "stakes": return <Stakes s={s} d={d} />;
    case "keys": return <Keys s={s} d={d} />;
    case "lineup": return <Lineup s={s} d={d} />;
    case "toss": return <Toss s={s} d={d} />;
    case "quarter": return <Quarter s={s} d={d} />;
    case "league": return <League s={s} d={d} />;
    case "two-minute": return <TwoMinute s={s} d={d} />;
    case "half-score": return <HalfScore s={s} d={d} />;
    case "team-stats": return <TeamStats s={s} d={d} />;
    case "performers": return <Performers s={s} d={d} />;
    case "race": return <Race s={s} d={d} />;
    case "overtime": return <Overtime s={s} d={d} />;
    case "final-player": return <FinalPlayer s={s} d={d} />;
    case "standings": return <StandingsAfter s={s} d={d} />;
    case "walkout": case "coin": case "halfshow": case "podium": case "mvp": case "tradition": return <Flat s={s} d={d} />;
  }
}

interface Props {
  item: QItem<OnAir> | null;
  stage: Stage;
  theme: Theme;
  reduced: boolean;
  /** The 3D field is playing ceremonies, so words go over the picture instead of on a board. */
  live?: boolean;
  /** Which side of the picture is clear of the ball. */
  clear: "left" | "right";
  onSkip: (all?: boolean) => void;
}
export function SegmentLayer({ item, stage, theme, reduced, live = false, clear, onSkip }: Props) {
  const d = item && isSegment(item.payload) ? item.payload : null;
  const over = live && isLive(d) ? d : null;
  return (
    <div className="sg" data-theme={theme.id} data-lane={d?.lane} data-live={over ? "" : undefined} data-reduced={reduced || undefined} style={{ ...themeVars(theme), "--ms": `${item?.ms ?? 3000}ms` } as CSSProperties}>
      <p className="gr-sr" role="status" aria-live="polite">{d?.say ?? ""}</p>
      {d?.lane === "show" && <div className="sg-board" key={item!.id}>{over ? <Live s={stage} d={over} ms={item!.ms} length={lengthOf({ kind: over.kind, stars: over.kind === "walkout" ? over.names.length : 0 })} /> : <BoardOf s={stage} d={d} />}<div className="sg-wipe" aria-hidden="true"><WipeArt theme={theme} /></div></div>}
      {d?.lane === "show" && !over && HOLIDAYS.has(theme.id) && <HolidayTrim id={theme.id} />}
      {d?.lane === "card" && <div className={`sg-card is-${clear}`} key={item!.id}><Card s={stage} d={d} /></div>}
      {d?.lane === "replay" && (
        <div className="sg-replay" key={item!.id}>
          <span className="rp-tag"><strong>Replay</strong><span>{d.label}</span></span>
          <span className="rp-how"><strong>{d.how}</strong>{d.facts.length > 0 && <span>{d.facts.join(", ")}</span>}</span>
          <div className="rp-wipe" aria-hidden="true"><i /><WipeArt theme={theme} /><LeagueMark size={150} ink="var(--flag-text)" cut="var(--flag)" /></div>
        </div>
      )}
      {d && (
        <div className="sg-skip">
          {d.lane === "show" && <button type="button" onClick={() => onSkip(true)}>Skip all</button>}
          <button type="button" onClick={() => onSkip()} aria-keyshortcuts="s">Skip <kbd>S</kbd></button>
        </div>
      )}
    </div>
  );
}
