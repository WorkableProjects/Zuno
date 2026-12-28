/** God Mode, the one-of-a-kind sections: each is a fold, and each change goes through `set`, so it can be taken back. */
import { KNOCK } from "../knocks";
import { CLUBS, MAJORS, MARKS, more, VENTURES } from "../more";
import { HexColor } from "../../shell/HexColor";
import { useState } from "react";
import { Btn, Field } from "../../shell/parts";
import { Check, Grid, Num, Pick, Row, Text } from "../../shell/GodScreen";
import { fullName, ovr } from "../../gmPlayers";
import { ATTR_LABELS, type AttrKey, type Pos } from "../../gmTypes";
import { DRILLS, EVENTS, type DrillId } from "../drills";
import * as M from "../godMore";
import { overallOf } from "../growth";
import { man, type Life } from "../life";
import { Fold } from "./Fold";

export type Set = (name: string, how: (x: Life) => string | void) => boolean;
interface Part { set: Set; l: Life }

export function Ratings({ set, l }: Part) {
  const p = man(l);
  return <Fold title="His own ratings" start aside={<strong>{Math.round(overallOf(p))} overall</strong>}>
    <Row><Btn small onClick={() => set("Every rating at 99", M.setEveryRating(99))}>All at 99</Btn><Btn small onClick={() => set("Every rating at 75", M.setEveryRating(75))}>All at 75</Btn></Row>
    <Grid>
      {(Object.keys(p.attrs) as AttrKey[]).filter((k) => ATTR_LABELS[k]).map((k) => <Num key={k} label={ATTR_LABELS[k]} value={Math.round(p.attrs[k])} range={M.RATING} onSet={(v) => set(`${ATTR_LABELS[k]}: ${Math.round(v)}`, M.setRating(k, v))} />)}
      <Num label="Potential" value={Math.round(p.pot)} range={[40, 99]} onSet={(v) => set(`Potential: ${Math.round(v)}`, M.setPotential(v))} />
    </Grid>
    <p className="gx-dim">A rating past 99 is past what anybody earns.</p>
  </Fold>;
}

export function Age({ set, l }: Part) {
  return <Fold title="His age">
    <Row><Num label="Age" value={man(l).age} range={M.AGES} onSet={(v) => set(`He is ${Math.round(v)}`, M.setAge(v))} />
      <Check label="Never gets older" on={!!l.god?.rules.ageless} onSet={(on) => set(on ? "His age is frozen" : "He ages again", (x) => { x.god!.rules.ageless = on; delete x.god!.age; })} /></Row>
  </Fold>;
}

export function Health({ set, l }: Part) {
  const p = man(l);
  return <Fold title="Injury and comeback" aside={<strong>{p.injury ? `${p.injury.name}, ${p.injury.weeks} wk` : "Healthy"}</strong>}>
    <Row><Btn small look="main" onClick={() => set("The comeback starts", M.comeback)}>Start a comeback</Btn><span className="gx-dim">Healed, rested, trusted again and back as the starter.</span></Row>
    <Row>{M.HURTS.map(([name, weeks]) => <Btn key={name} small look="bad" onClick={() => set(`${name}, ${weeks} weeks`, M.hurt(name, weeks))}>{name} ({weeks} wk)</Btn>)}</Row>
  </Fold>;
}

export function WhatIf({ set, l }: Part) {
  return <Fold title="What if" start>
    <Row><Btn small look="main" onClick={() => { const x = M.whatIf(l); if (x) set(x.name, x.how); }}>What if...</Btn><span className="gx-dim">Something you did not see coming happens to him. Undo takes it back.</span></Row>
  </Fold>;
}

export function ThisWeek({ set, l }: Part) {
  const up = M.nextUp(l), rig = M.riggedNow(l), sky = M.skyNow(l);
  const [us, setUs] = useState(rig?.score?.[0] ?? 24), [them, setThem] = useState(rig?.score?.[1] ?? 17), [yds, setYds] = useState(rig?.line?.pYds ?? 250), [td, setTd] = useState(rig?.line?.pTd ?? 2), [int, setInt] = useState(rig?.line?.pInt ?? 0), [exact, setExact] = useState(false), [his, setHis] = useState(false);
  if (!up) return <Fold title="This week's game"><p className="gx-dim">There is no game waiting to be played.</p></Fold>;
  const said = !rig ? "Decided on the field" : rig.score ? `${rig.score[0]}-${rig.score[1]}` : rig.win === undefined ? "His numbers are set" : rig.win ? "A win" : "A loss";
  const decide = (name: string, win?: boolean) => set(name, M.rigGame({ win, ...(exact ? { score: [us, them] as [number, number] } : {}), ...(his ? { line: { pYds: yds, pTd: td, pInt: int } } : {}) }));
  return <Fold title="This week's game" aside={<strong>{said}</strong>}>
    <p>Against the {up.foe.city} {up.foe.name}. Decided before it is played or simmed. If you play it by hand, the final still goes down the way you said.</p>
    <Row><Check label="Say the score" on={exact} onSet={setExact} />{exact && <><Num label="His side" value={us} range={[0, 99]} onSet={setUs} /><Num label="Them" value={them} range={[0, 99]} onSet={setThem} /></>}</Row>
    <Row><Check label="Say his stat line" on={his} onSet={setHis} />{his && <><Num label="Passing yards" value={yds} range={[0, 700]} onSet={setYds} /><Num label="Touchdown passes" value={td} range={[0, 9]} onSet={setTd} /><Num label="Interceptions" value={int} range={[0, 9]} onSet={setInt} /></>}</Row>
    <Row>
      {exact ? <Btn small look="main" onClick={() => decide(`This week ends ${us}-${them}`)}>Set the final</Btn>
        : <><Btn small look="main" onClick={() => decide("This week is a win", true)}>A win</Btn><Btn small onClick={() => decide("This week is a loss", false)}>A loss</Btn>{his && <Btn small onClick={() => decide("His numbers for this week are set")}>Only his numbers</Btn>}</>}
      {rig && <Btn small look="quiet" onClick={() => set("This week is decided on the field", M.rigGame(null))}>Leave it to the game</Btn>}
    </Row>
    <Row><Pick label="Weather for this game" value={sky ?? ""} options={[["", "Whatever comes"], ...M.SKIES] as const} onSet={(v) => set(v ? `The weather: ${v}` : "The weather does as it likes", M.setSky(v || null))} /></Row>
  </Fold>;
}

export function Rival({ set, l }: Part) {
  const names = M.rivals(l), now = l.rival;
  return <Fold title="His rival" aside={now && <strong>{now.name}</strong>}>
    <Row>
      <Pick label="Rival" value={now?.name ?? ""} options={[["", "Nobody"], ...names.map((n) => [n, n] as const), ...(now && !names.includes(now.name) ? [[now.name, now.name] as const] : [])]} onSet={(v) => set(v ? `${v} is the rival` : "No rival", M.setRival(v || null, now?.heat ?? 2))} />
      {now && <Pick label="How fierce" value={now.heat} options={M.HEAT} onSet={(v) => set(`The rivalry: ${M.HEAT[v - 1][1].toLowerCase()}`, M.setRival(now.name, v))} />}
    </Row>
    <p className="gx-dim">Beating them brings more fans and a bigger name, losing to them stings. From bad blood up, it is played as a big game.</p>
  </Fold>;
}

export function Mates({ set, l }: Part) {
  const list = M.mates(l).sort((a, b) => ovr(b) - ovr(a)), [id, setId] = useState(list[0]?.id ?? 0), [pos, setPos] = useState<Pos>("WR"), who = list.find((p) => p.id === id) ?? list[0];
  return <Fold title="Teammates">
    {who && <Row><Pick label="Teammate" value={who.id} options={list.map((p) => [p.id, `${fullName(p)}, ${p.pos} ${ovr(p)}`] as const)} onSet={setId} /><Btn small look="main" onClick={() => set(`${fullName(who)} is a star`, M.starMate(who.id))}>Make him a star</Btn></Row>}
    <Row><Pick label="Position" value={pos} options={M.STAR_SPOTS.map((p) => [p, p] as const)} onSet={setPos} /><Btn small onClick={() => set(`A star ${pos} arrives`, M.bringStar(pos))}>Bring in a star</Btn></Row>
  </Fold>;
}

const UNITS: Partial<Record<DrillId, string>> = { forty: "seconds", bench: "reps", jump: "inches", shuttle: "seconds", cone: "seconds", passing: "of 9 caught", longball: "yards" };
export function Testing({ set, l, event }: Part & { event: M.Testing }) {
  const title = event === "combine" ? "Combine results" : "Pro day results", now = M.testingOf(l, event);
  if (!M.canTest(l, event)) return <Fold title={title}><p className="gx-dim">That was a long time ago, and nobody kept the sheet.</p></Fold>;
  return <Fold title={title} aside={now.booked ? <strong>Decided: {Math.round(now.booked.score)} of 100</strong> : now.done && <strong>{now.done.score} of 100</strong>}>
    <Grid>{EVENTS[event].map((id) => <Num key={id} label={`${DRILLS[id].name}, ${UNITS[id]}`} step={id === "forty" || id === "shuttle" || id === "cone" ? 0.01 : 1} value={now.list.find((d) => d.id === id)?.value ?? 0} range={M.DRILL_RANGE[id]} onSet={(v) => set(`${DRILLS[id].name}: ${v}`, M.setTesting(event, { [id]: v }))} />)}</Grid>
    <p className="gx-dim">{now.done ? "Already run. Changing it rewrites the sheet, and the clubs think again." : "Not run yet. What you put here is what he does on the day; the rest goes as usual."}</p>
    {now.booked && <Row><Btn small look="quiet" onClick={() => set("The day is open again", M.freeTesting(event))}>Let him run it</Btn></Row>}
  </Fold>;
}

export function Names({ set, l }: Part) {
  const n = M.myName(l);
  return <Fold title="His team's name and colors" aside={<strong>{n.city} {n.name}</strong>}>
    <Row>
      <Text label={l.chapter === "pro" ? "City" : "School"} value={n.city} max={18} onSet={(v) => set(`Renamed to ${v} ${n.name}`, M.rename(v, n.name, n.colors))} />
      <Text label="Mascot" value={n.name} max={16} onSet={(v) => set(`Renamed to ${n.city} ${v}`, M.rename(n.city, v, n.colors))} />
      {([0, 1] as const).map((i) => <Field key={i} label={i ? "Second color" : "First color"}><HexColor label={i ? "Second color" : "First color"} value={n.colors[i]} onSet={(x) => set("New colors", M.rename(n.city, n.name, (i ? [n.colors[0], x] : [x, n.colors[1]]) as [string, string]))} /></Field>)}
    </Row>
  </Fold>;
}

export function Honors({ set, l }: Part) {
  return <Fold title="Hand out an award or a statue" start aside={l.statue && <strong>A statue in {l.statue.where}</strong>}>
    <Row>{M.AWARDS.map((a) => <Btn key={a} small onClick={() => set(a, M.hand(a))}>{a}</Btn>)}</Row>
    <Row><Btn small look="main" onClick={() => set(l.statue ? "The statue comes down" : "A statue goes up", M.statue(!l.statue))}>{l.statue ? "Take the statue down" : "Put up a statue"}</Btn></Row>
  </Fold>;
}

/** The door, the dares, the wall, his studies and his businesses. */
export function Beside({ set, l }: Part) {
  const m = more(l), list = M.visitors(l), [who, setWho] = useState(list[0]?.id ?? ""), [mark, setMark] = useState(MARKS[0].id), [shop, setShop] = useState(VENTURES[0].id), hung = !!m.marks[mark], v = m.ventures.find((x) => x.id === shop), door = m.knock ? KNOCK.get(m.knock) : null;
  return <>
    {list.length > 0 && <Fold title="Who is at the door" aside={<strong>{door ? door.title : "Nobody"}</strong>}>
      <Row><Pick label="Send somebody" value={who} options={list.map((k) => [k.id, `${k.title} (${k.who})`] as const)} onSet={setWho} /><Btn small look="main" onClick={() => set(`At the door: ${KNOCK.get(who)!.title}`, M.sendKnock(who))}>Send them now</Btn>{door && <Btn small look="quiet" onClick={() => set("Nobody is at the door", M.nobody)}>Send them away</Btn>}</Row>
    </Fold>}
    <Fold title="Dares, goals and firsts" aside={<strong>{Object.keys(m.marks).length} of {MARKS.length} firsts</strong>}>
      <Row><Num label="Dares in a row" value={m.streak} range={[0, 999]} onSet={(n) => set(`${n} dares in a row`, M.setStreak(n))} /><Btn small onClick={() => set("Every goal of the season is reached", M.reachGoals)}>Reach every goal</Btn><Btn small look="quiet" onClick={() => set("The goals start over", M.newAims)}>Start the goals over</Btn><Btn small onClick={() => set("He may ask again", M.askAgain)}>Let him ask, bet and duel again</Btn></Row>
      <Row><Pick label="A first" value={mark} options={MARKS.map((x) => [x.id, `${x.name}: ${x.text}`] as const)} onSet={setMark} /><Btn small look="main" onClick={() => set(`${MARKS.find((x) => x.id === mark)!.name}: ${hung ? "taken down" : "on the wall"}`, M.hangMark(mark, !hung))}>{hung ? "Take it down" : "Hang it"}</Btn><Btn small onClick={() => set("The wall is full", M.hangAll)}>Hang them all</Btn></Row>
    </Fold>
    {l.chapter === "college" && <Fold title="Campus"><Row><Pick label="Studies" value={m.major ?? ""} options={[["", "Nothing yet"], ...Object.entries(MAJORS).map(([k, x]) => [k, x.name] as const)] as const} onSet={(x) => set("New studies", M.study(x, m.club ?? ""))} /><Pick label="Evenings" value={m.club ?? ""} options={[["", "Free"], ...Object.entries(CLUBS).map(([k, x]) => [k, x.name] as const)] as const} onSet={(x) => set("New evenings", M.study(m.major ?? "", x))} /></Row></Fold>}
    <Fold title="Businesses and foundation" aside={<strong>{m.ventures.length} {m.ventures.length === 1 ? "business" : "businesses"}</strong>}>
      <Row><Pick label="Business" value={shop} options={VENTURES.map((x) => [x.id, x.name] as const)} onSet={setShop} /><Num key={shop} label="Worth, in dollars" value={Math.round(v?.worth ?? 0)} range={[0, 1e10]} onSet={(n) => set(`${VENTURES.find((x) => x.id === shop)!.name}: worth $${n.toLocaleString("en-US")}`, M.setVenture(shop, n))} /><Num label="Given to the foundation" value={m.fund} range={[0, 1e10]} onSet={(n) => set("The foundation has grown", M.setFund(n))} /></Row>
      <p className="gx-dim">A business worth nothing is gone.</p>
    </Fold>
  </>;
}
