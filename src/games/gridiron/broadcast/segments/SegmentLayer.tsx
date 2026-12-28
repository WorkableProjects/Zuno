/** Puts the director's segment on air: a full board, a lower-third card or a replay. */
import { isAir } from "../air/engine";
import { AirBoard, AirReplay } from "./AirFrames";
import { Hall } from "./Hall";
import { Glyph } from "../../control/Glyph";
import { useState, type CSSProperties } from "react";
import type { QItem } from "../eventQueue";
import { isSegment, type OnAir, type Segment } from "../director";
import { panelVars, themeVars } from "../Scorebug";
import { HOLIDAYS, showOf, type Theme } from "../themes";
import { Tunnel } from "../networks/Deep";
import { SeasonMark } from "../networks/SeasonMark";
import { NetMark } from "../networks/NetMark";
import { HolidayTrim } from "../HolidayTrim";
import { Transition } from "../fx/Fx";
import { clockAt } from "../../gmTracking";
import { TrackTiles } from "./TrackTiles";
import { WipeArt } from "../WipeArt";
import { lengthOf } from "../../field3d/ceremonyPlan";
import { LeagueMark } from "../marks";
import { isLive } from "../playoffShow";
import { Drives, Story, Tape, Throws } from "./Charts";
import { HalfScore, League, Overtime, Performers, Quarter, Race, TeamStats, TwoMinute } from "./Breaks";
import { Card } from "./Cards";
import { FinalPlayer, StandingsAfter } from "./Final";
import { Hook } from "../hook/Hook";
import type { Stage } from "./parts";
import { Flat, Live } from "./Playoff";
import { Keys, Lineup, Open, Stories, Stakes, Toss, TrophyIntro, HolidayOpen } from "./Pregame";
import { UnitCard, WalkOnCard } from "./Unit";
import { CountryMap } from "./CountryMap";
import { BoothView, DraftStand, FiveStand, RatingStand, StatStand, TimeoutView } from "./Stands";
import { BestRoom, CoinRoom, HalfRoom, StakesRoom, StoriesRoom, ThrowsRoom } from "../hook/Scenes";
import { SeasonDress } from "../networks/Season";
import { Gate } from "./Gates";
import { GenStats } from "./Gen";
import { NextGen } from "./Wipes";
import { STATION_IDS } from "../networks/stations";
import "./segments.css";
import "../networks/boards.css";
import "../networks/tvboards.css";

/** The stations of the NFL: their replays come and go through Next Gen Stats, the word or the club. */
const ON_TV: ReadonlySet<string> = new Set(STATION_IDS);
function BoardOf({ s, d, theme, moves }: { s: Stage; d: Extract<Segment, { lane: "show" }>; theme: Theme; /** Boards may stand in the picture. */ moves: boolean }) {
  const [flat, setFlat] = useState(false), big = moves && ON_TV.has(theme.tv ?? "");
  switch (d.kind) {
    case "five": return <FiveStand s={s} d={d} theme={theme} />;
    case "ratings": return <RatingStand s={s} d={d} theme={theme} />;
    case "draft-class": return <DraftStand s={s} d={d} />;
    case "holiday": return <HolidayOpen s={s} d={d} />;
    case "trophy": return <TrophyIntro s={s} d={d} />;
    case "hook": return <Open s={s} d={d.open} />;
    case "open": return <Open s={s} d={d} />;
    case "stakes": return big ? <StakesRoom s={s} d={d} theme={theme} /> : <Stakes s={s} d={d} />;
    case "stories": return big ? <StoriesRoom s={s} rows={d.rows} theme={theme} flat={<Stories s={s} d={d} />} /> : <Stories s={s} d={d} />;
    case "keys": return <Keys s={s} d={d} />;
    case "lineup": return <Lineup s={s} d={d} />;
    case "toss": return <Toss s={s} d={d} />;
    case "quarter": return <Quarter s={s} d={d} />;
    case "league": return big && !flat && d.games.length > 0 ? <CountryMap s={s} d={d} theme={theme} onNone={() => setFlat(true)} /> : <League s={s} d={d} />;
    case "two-minute": return <TwoMinute s={s} d={d} />;
    case "half-score": return big ? <HalfRoom s={s} d={d} theme={theme} /> : <HalfScore s={s} d={d} />;
    case "team-stats": return big ? <StatStand s={s} d={d} /> : <TeamStats s={s} d={d} />;
    case "performers": return big ? <BestRoom s={s} d={d} theme={theme} /> : <Performers s={s} d={d} />;
    case "race": return <Race s={s} d={d} />;
    case "overtime": return <Overtime s={s} d={d} />;
    case "hall": return <Hall s={s} d={d} />;
    case "final-player": return <FinalPlayer s={s} d={d} />;
    case "standings": return <StandingsAfter s={s} d={d} />;
    case "story": return <Story s={s} d={d} />;
    case "drives": return <Drives s={s} d={d} />;
    case "throws": return big ? <ThrowsRoom s={s} d={d} theme={theme} /> : <Throws s={s} d={d} />;
    case "tape": return <Tape s={s} d={d} />;
    case "coin": return big ? <CoinRoom s={s} d={d} theme={theme} /> : <Flat s={s} d={d} />;
    case "walkout": case "halfshow": case "podium": case "mvp": case "tradition": return <Flat s={s} d={d} />;
  }
}

/** The words on the transition: what is coming up. */
function labelOf(d: Extract<Segment, { lane: "show" }>): string | undefined {
  switch (d.kind) {
    case "holiday": return d.title;
    case "stories": return "The stories tonight";
    case "keys": return "Keys to the game";
    case "lineup": return "Starting lineup";
    case "stakes": return "What is at stake";
    case "quarter": return `End of the ${["first", "second", "third", "fourth"][d.quarter - 1] ?? "fifth"}`;
    case "league": case "team-stats": case "performers": return d.title;
    case "two-minute": return "Two-minute warning";
    case "half-score": return "Halftime";
    case "story": case "drives": case "throws": return d.title;
    case "tape": return "Head to head";
    case "five": return "Tonight";
    case "ratings": return "Player ratings";
    case "draft-class": return "The young players";
    case "race": return "The race";
    case "overtime": return "Overtime";
    case "hall": return d.title;
    case "final-player": return "Player of the game";
    case "standings": return "The standings";
    default: return undefined;
  }
}

/** When the slow part of a replay is on screen. */
function slowOf(d: Extract<Segment, { lane: "replay" }>): CSSProperties | null {
  const slow = d.pace.filter((x) => x.rate < 0.6);
  if (!slow.length) return null;
  const from = clockAt(d.pace, slow[0].from);
  return { "--from": `${Math.round(from)}ms`, "--long": `${Math.round(clockAt(d.pace, slow[slow.length - 1].to) - from)}ms` } as CSSProperties;
}

/** When the film all but stops. */
function freezeOf(d: Extract<Segment, { lane: "replay" }>): CSSProperties | null {
  const p = d.pace.find((x) => x.rate < 0.1);
  if (!p) return null;
  const from = clockAt(d.pace, p.from);
  return { "--from": `${Math.round(from)}ms`, "--long": `${Math.round(clockAt(d.pace, p.to) - from + 500)}ms` } as CSSProperties;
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
  /** A PS5 controller is in use: say which button does it. */
  pad?: boolean;
}
export function SegmentLayer({ item, stage, theme, reduced, live = false, clear, onSkip, pad = false }: Props) {
  const d = item && isSegment(item.payload) ? item.payload : null;
  const over = live && isLive(d) && !(d.kind === "coin" && !reduced && ON_TV.has(theme.tv ?? "")) ? d : null;
  return (
    <div className="sg" data-theme={theme.id} data-net={showOf(theme)} data-tv={theme.tv} data-lane={d?.lane} data-live={over ? "" : undefined} data-reduced={reduced || undefined} style={{ ...themeVars(theme), "--ms": `${item?.ms ?? 3000}ms` } as CSSProperties}>
      <p className="gr-sr" role="status" aria-live="polite">{d?.say ?? ""}</p>
      {d?.lane === "show" && <div className="sg-board" key={item!.id}>{isAir(theme.tv) && !reduced && <AirBoard pack={theme.tv} d={d} stage={stage} />}{d.kind === "hook" && !reduced ? <Hook s={stage} d={d} theme={theme} /> : over ? <Live s={stage} d={over} ms={item!.ms} length={lengthOf({ kind: over.kind, stars: over.kind === "walkout" ? over.names.length : 0 })} /> : <Transition theme={theme} colors={stage.colors} label={labelOf(d)} still={reduced}><BoardOf key={item!.id} theme={theme} moves={!reduced} s={stage} d={d} /></Transition>}{over && <Transition theme={theme} colors={stage.colors} still={reduced}>{null}</Transition>}</div>}
      {d?.kind === "open" && theme.tv === "d3" && !reduced && <Tunnel key={`t${item!.id}`} day={d.date.split(",")[0].toUpperCase().replace(/^(SUN|MON|FRI)$/, "$1DAY").replace(/^TUE$/, "TUESDAY").replace(/^WED$/, "WEDNESDAY").replace(/^THU$/, "THURSDAY").replace(/^SAT$/, "SATURDAY")} round={theme.id === "regular" ? null : theme.name.toUpperCase()} />}
      {d?.lane === "show" && d.kind !== "hook" && !over && HOLIDAYS.has(theme.id) && <HolidayTrim id={theme.id} />}
      {theme.tv && theme.id !== "regular" && d && d.lane !== "moment" && d.kind !== "hook" && <SeasonMark key={`m${item!.id}`} theme={theme} lane={d.lane} />}
      {d?.kind === "booth" ? <BoothView key={item!.id} d={d} theme={theme} /> : d?.kind === "timeout" && ON_TV.has(theme.tv ?? "") && !reduced ? <TimeoutView key={item!.id} s={stage} d={d} theme={theme} /> : d?.lane === "card" && <div className={`sg-card is-${clear}`} key={item!.id}><Card s={stage} d={d} /></div>}
      {d?.lane === "replay" && (
        <div className="sg-replay" key={item!.id}>
          {!reduced && <><i className="rp-bar" /><i className="rp-bar is-low" /></>}
          {d.title && <strong className="rp-title" style={{ "--n": d.title.length } as CSSProperties}>{d.title}</strong>}
          {!reduced && freezeOf(d) && d.stamp && <span className="rp-stamp" style={freezeOf(d)!} aria-hidden="true"><b>{d.stamp.value}<i>{d.stamp.unit}</i></b><small>{d.stamp.label}</small></span>}
          {!reduced && slowOf(d) && <span className="rp-slow" style={slowOf(d)!} aria-hidden="true"><b>Slow motion</b></span>}
          {isAir(theme.tv) && !reduced && <AirReplay pack={theme.tv} />}
          <span className="rp-tag"><strong>Replay</strong><span>{d.label}</span></span>
          <span className="rp-how"><strong>{d.how}</strong>{d.facts.length > 0 && <span>{d.facts.join(", ")}</span>}</span>
          {d.stats.length > 0 && (reduced ? <TrackTiles stats={d.stats} pace={d.pace} /> : <GenStats stats={d.stats} pace={d.pace} pack={showOf(theme)} />)}
          {!reduced && <><SeasonDress theme={theme} where="gate" />{d.stats.length > 0 && <SeasonDress theme={theme} where="gen" />}{[false, true].map((back) => <Gate key={String(back)} back={back} pack={showOf(theme)} word={d.rec.scoring && /touchdown/i.test(`${d.title ?? ""} ${d.label} ${d.how} ${d.rec.text}`) ? "Touchdown" : "Replay"} team={stage.teams[d.rec.poss]} colors={stage.colors[d.rec.poss]} />)}{ON_TV.has(theme.tv ?? "") && d.stats.length > 0 && <span className="ng-corner" aria-hidden="true"><NextGen small /></span>}</>}
          <div className="rp-wipe" aria-hidden="true"><i /><WipeArt theme={theme} />{theme.tv ? <NetMark theme={theme} /> : <LeagueMark size={150} ink="var(--flag-text)" cut="var(--flag)" />}</div>
        </div>
      )}
      {d?.kind === "unit" && <UnitCard key={item!.id} s={stage} d={d} />}
      {d?.kind === "walkon" && <WalkOnCard key={item!.id} s={stage} d={d} />}
      {d?.lane === "moment" && (
        <div className={`sg-moment is-${d.scene.kind}`} key={item!.id} style={panelVars(stage.colors[d.side])}>
          <span className="mo-tag"><strong>{d.title}</strong><span>{d.who}</span></span>
          <p>{d.words.split(" ").map((w, i) => <span key={i} style={{ "--w": i } as CSSProperties}>{w} </span>)}</p>
        </div>
      )}
      {d && (
        <div className="sg-skip">
          {(d.lane === "show" || (d.lane === "replay" && d.reel)) && <button type="button" onClick={() => onSkip(true)}>Skip all{pad && <> <small>hold</small> <Glyph k="cross" size={22} /></>}</button>}
          <button type="button" onClick={() => onSkip()} aria-keyshortcuts="s">Skip {pad ? <Glyph k="cross" size={22} /> : <kbd>S</kbd>}</button>
        </div>
      )}
    </div>
  );
}
