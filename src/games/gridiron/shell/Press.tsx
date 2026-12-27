/** The podium: reporters ask about what happened, you have a few seconds, and every answer is kept. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { myLook, inventLook, type CoachLook } from "../gmCoachLook";
import { pressConference, userTeam } from "../gmCareer";
import { fullName } from "../gmPlayers";
import { heightOf } from "../gmPhysique";
import { answerPress, closePress, conferenceOf, moodToward, pressState, reportersOf, TONES, type Effect, type Question, type Tone } from "../gmPress";
import { micOn } from "../gmShowSfx";
import { gmUi } from "../gmUiSfx";
import type { Player } from "../gmTypes";
import { useGm } from "../screens/ui";
import { Btn, Empty, Slab, Title } from "./parts";
import { faceOf, skinOf } from "./portrait";
import "./press.css";

const Room = lazy(() => import("../field3d/PressRoom"));
/** Seconds to answer. */
const CLOCK = 20;
const ORDER: Tone[] = ["back", "honest", "deflect", "fire", "silent"];
const HAIR: Record<string, CoachLook["hair"]> = { bald: "bald", locs: "long", long: "long", swept: "swept", curly: "curly", afro: "curly" };
/** A player on his way home: showered, no helmet, the club's hoodie. */
function atPodium(p: Player): { look: CoachLook; skin: string; heightIn: number } {
  const f = faceOf(p), b = String(f.beard);
  return { skin: skinOf(p), heightIn: heightOf(p), look: { ...inventLook("player", p.id), age: 0, heightIn: heightOf(p), build: 2, hair: HAIR[String(f.hair)] ?? "short", hairColor: 0, beard: /full|long/.test(b) ? "full" : /goatee|chin/.test(b) ? "goatee" : /must/.test(b) ? "mustache" : /none|clean/.test(b) ? "none" : "stubble", glasses: "none", hat: p.id % 5 === 0 ? "cap" : "none", hatColor: "first", top: p.id % 2 ? "hoodie" : "quarterzip", topColor: "first", headset: false, card: false, whistle: false, watch: p.id % 3 === 0 } };
}

export function PressScreen() {
  const { c, update, go, openPlayer } = useGm();
  const t = userTeam(c), conf = useMemo(() => (c.pressPending ? conferenceOf(c) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const staff = useMemo(() => reportersOf(c), [c]), look = useMemo(() => myLook(c), [c]);
  const [at, setAt] = useState(-1);
  const [said, setSaid] = useState<{ text: string; effects: Effect[]; tone: Tone } | null>(null);
  const [given, setGiven] = useState<Array<{ q: Question; tone: Tone }>>([]);
  const [left, setLeft] = useState(CLOCK);
  const [head, setHead] = useState("");
  const [slow, setSlow] = useState(!!pressState(c).slow);
  const box = useRef<HTMLDivElement>(null);
  const q = conf?.questions[at], total = conf ? conf.questions.length + (conf.player ? 1 : 0) : 0, his = conf?.player && at === conf.questions.length ? conf.player : null, over = !!head;
  const man = conf?.player ? c.players[conf.player.id] : undefined, seat = useMemo(() => (man ? atPodium(man) : null), [man]);
  const [asked, setAsked] = useState(false);
  // The question is asked first; the answers and the clock come when it is.
  useEffect(() => {
    if (!q && !his) return;
    setAsked(false); setLeft(CLOCK); micOn();
    const id = window.setTimeout(() => setAsked(true), Math.min(3600, 900 + (q?.text ?? his!.ask).length * 26));
    return () => window.clearTimeout(id);
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (tone: Tone) => {
    if (!q || said) return;
    const a = answerPress(c, q, tone);
    setSaid({ ...a, tone }); setGiven((g) => [...g, { q, tone }]);
    gmUi(tone === "fire" ? "blocked" : "lockIn"); update();
  };
  const next = () => {
    setSaid(null);
    if (at + 1 < total) return setAt(at + 1);
    setHead(closePress(c, given) || "Nothing worth printing"); gmUi("sign"); update();
  };
  useEffect(() => {
    if (!q || said || slow || !asked) return;
    const id = window.setInterval(() => setLeft((x) => x - 0.25), 250);
    return () => window.clearInterval(id);
  }, [q, said, slow, asked]);
  useEffect(() => { if (left <= 0 && q && !said) say("silent"); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [at, !!said, over]);
  if (!conf) return <div className="gx-page"><Title>Press room</Title><Slab><Empty>Nobody is waiting. The press comes after your games.</Empty><Btn onClick={() => go("week")}>This week</Btn></Slab></div>;
  const by = staff[q?.by ?? his?.by ?? conf.questions[0].by], talking = at < 0 || over ? null : his ? (asked ? "player" : "asker") : said ? "coach" : asked ? null : "asker";
  const shot = at < 0 || over ? "wide" : his ? (asked ? "player" : "asker") : said ? "coach" : asked ? "coach" : "asker";
  const order = staff.map((x) => x.id);
  return (
    <div className="gx-page gx-press">
      <Title note={<span>{conf.title}{at >= 0 && !over ? `, ${Math.min(at + 1, total)} of ${total}` : ""}</span>}>Press room</Title>
      <div className="gx-press-stage">
        <Suspense fallback={<div className="gx-press-room"><p role="status">The room is filling up</p></div>}><Room team={t} coach={look} player={seat} press={staff.map((x) => x.look)} shot={shot} asker={order.indexOf(by.id)} talking={talking} hot={by.way === "sharp" || moodToward(c, by.id) < 30} /></Suspense>
        {at >= 0 && !over && (
          <div className="gx-press-plate" key={`${at}${asked ? "b" : "a"}${said ? "c" : ""}`}>
            {said || (his && asked) ? <><b>{his ? fullName(man!) : c.coachName === "Coach" ? "Head coach" : c.coachName}</b><span>{his ? `${t.name}, ${man!.pos}` : `${t.name} head coach`}</span></> : <><b>{by.name}</b><span>{by.outlet}</span></>}
          </div>
        )}
        {at >= 0 && !over && <p className="gx-press-words" key={`w${at}${said ? 1 : 0}${asked ? 1 : 0}`}>{(his ? (asked ? his.says : his.ask) : said ? said.text || "He looks at the next hand." : q!.text).split(" ").map((w, i) => <span key={i} style={{ "--w": i } as CSSProperties}>{w} </span>)}</p>}
        {over && <div className="gx-press-head"><span>{by.outlet}</span><h2>{head}</h2></div>}
      </div>
      <div className="gx-press-desk" ref={box} tabIndex={-1} aria-live="polite">
        {at < 0 && <div className="gx-row"><Btn look="main" onClick={() => setAt(0)}>Take questions</Btn><Btn onClick={() => { const m = pressConference(c, "credit"); update(m); go("week"); }}>Let an assistant do it</Btn>
          <label className="gx-check"><input type="checkbox" role="switch" checked={slow} onChange={(e) => { setSlow(e.target.checked); pressState(c).slow = e.target.checked || undefined; update(); }} /> No clock on my answers</label></div>}
        {q && !said && <>
          {!slow && <div className="gx-press-clock" role="timer" aria-label={`${Math.ceil(left)} seconds left`}><i style={{ transform: `scaleX(${Math.max(0, left / CLOCK)})` }} data-low={left < 6 || undefined} /></div>}
          <div className="gx-press-answers" data-on={asked || undefined}>{ORDER.map((tone, i) => <button key={tone} type="button" data-tone={tone} style={{ "--i": i } as CSSProperties} onClick={() => { if (!asked) setAsked(true); say(tone); }}><b>{TONES[tone].name}</b><span>{q.answers.find((a) => a.tone === tone)?.text ?? TONES.silent.hint}</span></button>)}</div>
        </>}
        {said && <div className="gx-press-after"><ul>{said.effects.map((e, i) => <li key={e.label} data-tone={e.by > 0 ? "good" : "bad"} style={{ "--i": i } as CSSProperties}><b>{e.by > 0 ? "+" : ""}{e.by}</b> {e.label}</li>)}</ul><Btn look="main" onClick={next}>{at + 1 < total ? "Next question" : "That is all"}</Btn></div>}
        {his && asked && !over && <div className="gx-press-after"><p>{fullName(man!)} answers for himself.</p><Btn look="main" onClick={next}>That is all</Btn></div>}
        {over && <div className="gx-row"><Btn look="main" onClick={() => go("week")}>Back to the week</Btn>{man && <Btn onClick={() => openPlayer(man.id)}>See {man.last}</Btn>}</div>}
      </div>
    </div>
  );
}
