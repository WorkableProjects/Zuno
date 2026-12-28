/**
 * Press conferences. Every question comes from something in this career that can be looked up: a game that was played, a trade
 * that was made, a man who is hurt, or what you said yourself weeks ago. Answers move the locker room, the owner, the fans and the
 * reporter who asked, and they are remembered.
 */
import { userTeam } from "./gmCareer";
import { computeStandings, teamPlayers } from "./gmLeague";
import { addNews, newsFeed } from "./gmLiving";
import { fullName, ovr } from "./gmPlayers";
import { clamp, hashSeed, mulberry32 } from "./gmRandom";
import type { Career, Player, ScheduledGame, StatLine, Team } from "./gmTypes";

export type Tone = "back" | "honest" | "deflect" | "fire" | "silent";
export const TONES: Record<Tone, { name: string; hint: string }> = {
  back: { name: "Back them", hint: "The locker room likes it" },
  honest: { name: "Be honest", hint: "Reporters and fans like it" },
  deflect: { name: "Deflect", hint: "Safe, and nobody learns anything" },
  fire: { name: "Fire back", hint: "Loud. It will be quoted" },
  silent: { name: "Say nothing", hint: "They will write that, too" },
};
export type Topic = "win" | "loss" | "tie" | "star" | "goat" | "streak" | "slide" | "injury" | "trade" | "next" | "job" | "said";
export interface Reporter { id: number; name: string; outlet: string; way: "fair" | "sharp" | "warm" | "numbers"; look: number }
export interface Question { id: string; topic: Topic; by: number; text: string; /** Who it is about, when it is one man. */ about?: number; answers: Array<{ tone: Tone; text: string }> }
export interface Said { year: number; week: number; topic: Topic; tone: Tone; text: string; about?: number; foe?: number; by: number; /** Somebody has brought it up again. */ used?: boolean }
export interface PressState { /** How each of them feels about you, 0 to 100. */ mood: Record<number, number>; said: Said[]; /** No clock on the answers. */ slow?: boolean }
/** A conference: your questions, then one for a player, who answers for himself. */
export interface Conference { key: string; title: string; questions: Question[]; player: { id: number; by: number; ask: string; says: string } | null }

const FIRST = ["Dana", "Marcus", "Priya", "Tom", "Elena", "Curtis", "Naomi", "Greg", "Yolanda", "Ian", "Bea", "Hector"], LAST = ["Okafor", "Lindgren", "Raman", "Bellweather", "Cruz", "Tate", "Ashby", "Mullaney", "Whitfield", "Petrov", "Sandoval", "Quill"];
const OUTLETS = ["{c} Ledger", "{c} Sports Radio", "The Sideline Report", "Channel 8", "Football Weekly", "The Film Room", "{c} Tribune", "Gridiron Daily"];
const WAYS: Reporter["way"][] = ["fair", "sharp", "warm", "numbers", "sharp", "numbers", "fair", "warm"];
/** The eight who cover your club. The same ones, as long as you are there. */
export function reportersOf(c: Pick<Career, "seed" | "userTeam" | "teams">): Reporter[] {
  const r = mulberry32(hashSeed("reporters", c.seed, c.userTeam)), city = c.teams[c.userTeam].city, a = [...FIRST].sort(() => r() - 0.5), b = [...LAST].sort(() => r() - 0.5);
  return OUTLETS.map((o, id) => ({ id, name: `${a[id]} ${b[id]}`, outlet: o.replace("{c}", city), way: WAYS[id], look: Math.floor(r() * 1e6) }));
}
export function pressState(c: Career): PressState {
  const s = (c.press && typeof c.press === "object" ? c.press : {}) as Partial<PressState>;
  const mood = s.mood && typeof s.mood === "object" ? s.mood : {}, said = Array.isArray(s.said) ? s.said.filter((x) => x && typeof x.text === "string" && typeof x.week === "number") : [];
  return (c.press = { mood, said, ...(s.slow ? { slow: true } : {}) });
}
export const moodToward = (c: Career, id: number) => pressState(c).mood[id] ?? 50;

const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const num = (n: number) => NUM[n] ?? String(n);
const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/** His day, as somebody in the room would put it. */
export function dayWords(s: StatLine): string {
  if (s.pAtt >= 8) return `${s.pCmp} of ${s.pAtt} for ${s.pYds} yards${s.pTd ? `, ${plural(s.pTd, "touchdown")}` : ""}${s.pInt ? `, ${plural(s.pInt, "interception")}` : ""}`;
  if (s.rAtt >= 5 && s.rYds >= s.recYds) return `${s.rAtt} carries for ${s.rYds} yards${s.rTd ? ` and ${plural(s.rTd, "touchdown")}` : ""}`;
  if (s.rec) return `${plural(s.rec, "catch", "catches")} for ${s.recYds} yards${s.recTd ? ` and ${plural(s.recTd, "touchdown")}` : ""}`;
  const d = [s.sck ? plural(s.sck, "sack") : "", s.dInt ? plural(s.dInt, "interception") : "", s.ff ? plural(s.ff, "forced fumble") : "", s.tkl ? plural(s.tkl, "tackle") : ""].filter(Boolean);
  if (d.length) return d.slice(0, 2).join(" and ");
  return s.fga ? `${s.fgm} of ${s.fga} on field goals` : "a quiet day";
}

export interface Facts { g: ScheduledGame; foe: Team; mine: number; theirs: number; won: boolean; tie: boolean; streak: number; star: Player | null; goat: { p: Player; what: string; line: StatLine } | null; hurt: { p: Player; name: string; weeks: number } | null; next: { g: ScheduledGame; foe: Team; rival: boolean } | null; record: string }
/** What is true about the last game this club played. Null when there is none this season. */
export function factsOf(c: Career): Facts | null {
  const me = c.userTeam, mine = c.schedule.filter((g) => (g.home === me || g.away === me)), played = mine.filter((g) => g.result).sort((a, b) => a.week - b.week), g = played.at(-1);
  if (!g?.result) return null;
  const side = g.home === me ? 0 : 1, r = g.result, scoreOf = (x: ScheduledGame) => { const s = x.home === me ? 0 : 1; return x.result!.score[s] - x.result!.score[s ? 0 : 1]; };
  let streak = 0;
  const sign = Math.sign(scoreOf(g));
  for (let i = played.length - 1; i >= 0 && sign && Math.sign(scoreOf(played[i])) === sign; i--) streak++;
  const ours = Object.entries(r.players ?? {}).map(([id, line]) => ({ p: c.players[Number(id)], line })).filter((x) => x.p?.teamId === me);
  const good = (s: StatLine) => s.pYds * 0.04 + s.pTd * 5 - s.pInt * 5 + (s.rYds + s.recYds) * 0.11 + (s.rTd + s.recTd) * 6 - s.fum * 5 + s.sck * 4 + s.dInt * 6 + s.ff * 3 + s.defTd * 7 + s.tkl * 0.5 + s.fgm * 1.6;
  const best = [...ours].sort((a, b) => good(b.line) - good(a.line))[0];
  const bad = ours.map(({ p, line }) => ({ p, line, cost: line.pInt * (line.pInt > 1 ? 3 : 1.4) + line.fum * 2.4 + (line.fga - line.fgm) * 2.2, what: line.pInt > 1 ? `${num(line.pInt)} interceptions` : line.fum ? (line.fum > 1 ? `${num(line.fum)} fumbles` : "the fumble") : line.fga > line.fgm ? (line.fga - line.fgm > 1 ? `${num(line.fga - line.fgm)} missed kicks` : "the missed kick") : line.pInt ? "the interception" : "" })).filter((x) => x.what).sort((a, b) => b.cost - a.cost)[0];
  const inj = r.injuries.map((x) => ({ p: c.players[x.playerId], name: x.name, weeks: x.weeks })).filter((x) => x.p?.teamId === me && x.weeks >= 3).sort((a, b) => ovr(b.p) - ovr(a.p))[0];
  const nx = mine.filter((x) => !x.result).sort((a, b) => a.week - b.week)[0], foe2 = nx ? c.teams[nx.home === me ? nx.away : nx.home] : null, t = c.teams[me];
  const st = computeStandings(c.teams, c.schedule)[me];
  return {
    g, foe: c.teams[side ? g.home : g.away], mine: r.score[side], theirs: r.score[side ? 0 : 1], won: scoreOf(g) > 0, tie: scoreOf(g) === 0, streak,
    star: best && good(best.line) > 9 ? best.p : null, goat: bad && bad.cost >= 2 ? { p: bad.p, what: bad.what, line: bad.line } : null, hurt: inj ?? null,
    next: nx && foe2 ? { g: nx, foe: foe2, rival: foe2.conf === t.conf && foe2.div === t.div } : null, record: `${st.w}-${st.l}${st.t ? `-${st.t}` : ""}`,
  };
}

type Lines = Record<Exclude<Tone, "silent">, string>;
const four = (l: Lines): Question["answers"] => (["back", "honest", "deflect", "fire"] as const).map((tone) => ({ tone, text: l[tone] }));

/** Everything they could fairly ask today, the most pressing first. */
export function topicsOf(c: Career): Array<Omit<Question, "by"> & { weight: number }> {
  const f = factsOf(c), out: Array<Omit<Question, "by"> & { weight: number }> = [], t = userTeam(c), s = pressState(c), now = c.year * 100 + c.week;
  const add = (topic: Topic, weight: number, text: string, l: Lines, about?: number) => out.push({ id: `${topic}-${about ?? 0}`, topic, weight, text, answers: four(l), ...(about !== undefined ? { about } : {}) });
  const pick = <T,>(k: string, l: readonly T[]) => l[hashSeed("press", c.seed, c.year, c.week, k) % l.length];
  if (f) {
    const by = Math.abs(f.mine - f.theirs), score = `${Math.max(f.mine, f.theirs)}-${Math.min(f.mine, f.theirs)}`, them = f.foe.name;
    if (f.won) add("win", 5 + by * 0.05, pick("w", by >= 17 ? [`${score} over the ${them}. Did you see that coming?`, `You never let the ${them} breathe tonight. What did you see on film?`] : by <= 4 ? [`You got out of there with a ${score} win. How close was that to going the other way?`, `${score}. What did you tell them before the last drive?`] : [`A ${score} win over the ${them}. What was the difference?`, `You are ${f.record} now. What does this one say about your team?`]), {
      back: "That is all them. They prepared like it was a playoff game, and it showed.", honest: by <= 4 ? "We got away with some things tonight. I will take the win, and we will fix it on Monday." : "We won up front, on both sides. The rest is easier when that happens.", deflect: "It counts for one. We are on to next week.", fire: "Plenty of people in this room picked the other team. I hope you all enjoyed the game.",
    });
    else if (f.tie) add("tie", 5, `${f.mine}-${f.theirs}. How do you feel about a tie?`, { back: "They fought until there was nothing left on the clock. I am proud of that.", honest: "It feels like we left one out there.", deflect: "It is not a win and it is not a loss. We move on.", fire: "I do not coach for ties. Ask me again when we have finished one." });
    else add("loss", 6 + by * 0.06, pick("l", by >= 17 ? [`${score}. Was your team ready to play tonight?`, `The ${them} did what they wanted out there. Where do you even start?`] : by <= 4 ? [`You lose by ${num(by)}. Which play do you want back?`, `${score}. You had it in reach. What happened?`] : [`What went wrong against the ${them}?`, `${score}, and you are ${f.record}. What do you tell them in there?`]), {
      back: "I would not trade that locker room for anybody's. They will answer this.", honest: "I got beat tonight. I did not have us ready for what they showed us, and that is my job.", deflect: "I have to look at the film before I say anything.", fire: "If you want to bury us in this week, go ahead. Keep the headline.",
    });
    if (f.streak >= 3 && f.won) add("streak", 4 + f.streak * 0.3, `That is ${num(f.streak)} in a row. How do you keep them from reading their own headlines?`, { back: "They police that themselves. I hardly have to say a word.", honest: "It worries me a little. We won two of those without playing well.", deflect: "I could not tell you what the streak is.", fire: "Let them read. We earned every line of it." });
    if (f.streak >= 3 && !f.won && !f.tie) add("slide", 6 + f.streak * 0.5, `${num(f.streak).replace(/^./, (x) => x.toUpperCase())} losses in a row now. Is this team still listening to you?`, { back: "You saw how they played to the last whistle. That is a team that listens.", honest: "That is a fair question. I have to give them something better than I have.", deflect: "We take them one week at a time.", fire: "Come and stand in a meeting before you ask me that." });
    if (c.jobSecurity < 30) add("job", 6, "There is talk about your job. Have you spoken with the owner?", { back: "The people upstairs have backed us from the first day.", honest: "We talk every week. He wants to win, and so do I.", deflect: "I worry about the next game. That is all I can do.", fire: "When I need career advice, I will not get it from the back row." });
    const st = f.star && f.g.result!.players[f.star.id];
    if (f.star && st && f.won) add("star", 4.4, pick("s", [`${f.star.last} had ${dayWords(st)}. How good can he be?`, `Talk about ${fullName(f.star)}: ${dayWords(st)}.`]), { back: `He has been doing that in practice since camp. ${f.star.last} is as good as anybody at what he does.`, honest: `He was great. He also knows there were ${f.star.pos === "QB" ? "throws" : "plays"} he would like back.`, deflect: "It takes eleven. He would tell you the same.", fire: `Remember this one when you fill out your ballots.` }, f.star.id);
    if (f.goat && !f.won) add("goat", 5, `${f.goat.p.last} and ${f.goat.what}. Did that cost you the game?`, { back: `No. ${f.goat.p.last} is my guy, tomorrow and the day after.`, honest: `It hurt us. He knows it, and he will be the first one in on Monday.`, deflect: "One play never decides a game.", fire: `We cannot win like that. ${f.goat.p.last} has to be better, and he has heard it from me.` }, f.goat.p.id);
    if (f.hurt && f.hurt.p.injury) add("injury", 4.6, `${f.hurt.p.last} went down with a ${f.hurt.name.toLowerCase()}. What can you tell us?`, { back: "He is as tough as they come. The whole room is behind him.", honest: `It will be about ${plural(f.hurt.weeks, "week")}. It is a loss, and nobody replaces him alone.`, deflect: "I am not a doctor. We will know more later in the week.", fire: "A man is hurt and you want to know about the depth chart?" }, f.hurt.p.id);
    if (f.next && (f.next.rival || f.next.g.round)) add("next", f.next.g.round ? 5 : 3.6, f.next.g.round ? `The ${f.next.foe.name} in the playoffs. What worries you about them?` : `The ${f.next.foe.name} are next, and nobody here likes them. Is this week different?`, { back: "Our guys do not need me to tell them what this one is.", honest: "They are good, and they know us. It will come down to who blocks.", deflect: "It is the next game on the schedule.", fire: `They can hear it from me now: we are going to beat the ${f.next.foe.name}.` }, f.next.foe.id);
  }
  // What changed on the roster since the last time: read off the club's own news.
  for (const n of newsFeed(c).slice(0, 30)) {
    if (n.year !== c.year || n.kind !== "trade" || n.teamId === undefined || (n.teamId !== t.id && !n.body.includes(t.name))) continue;
    add("trade", 4.2, `You made a move: ${n.title.replace(/\.$/, "")}. Why now?`, { back: "It makes that room better, and the guys who are here made it possible.", honest: "We were not good enough there. I could not wait for it to fix itself.", deflect: "We look at everything, every week.", fire: "Because I want to win now. Some of you should try it." });
    break;
  }
  // They keep notes. The best question is your own words.
  const old = s.said.find((x) => !x.used && (x.tone === "fire" || x.tone === "back") && x.year === c.year && now - (x.year * 100 + x.week) >= 1 && x.year * 100 + x.week < now);
  if (old && f) {
    if (old.topic === "next" && old.tone === "fire" && old.foe !== undefined && f.foe.id === old.foe) add("said", 7, f.won ? `You told us you would beat the ${f.foe.name}, and you did. Anything to add?` : `You told us you would beat the ${f.foe.name}. You did not. Do you regret saying it?`, f.won ? { back: "I only said it because I had seen them practice.", honest: "I was nervous from the moment I said it.", deflect: "I do not remember every word I say up here.", fire: "Write it down next time. It saves us both an evening." } : { back: "I believed in them then, and I do now.", honest: "I should have kept that to myself. It gave them something to put on the wall.", deflect: "That was last week.", fire: "I would say it again tomorrow." });
    else if (old.about !== undefined && old.topic === "goat" && c.players[old.about]?.teamId === t.id) { const p = c.players[old.about], ago = Math.max(1, c.week - old.week); add("said", 5.4, old.tone === "back" ? `${ago === 1 ? "Last week" : `${num(ago).replace(/^./, (x) => x.toUpperCase())} weeks ago`} you said "${old.text}" Is ${p.last} still your guy?` : `${ago === 1 ? "Last week" : `${num(ago).replace(/^./, (x) => x.toUpperCase())} weeks ago`} you called out ${p.last} in this room. Have you two talked?`, { back: `I said it and I meant it. Nothing has changed with ${p.last}.`, honest: "We talked for a long time. It was good for both of us.", deflect: "What we say to each other stays in the building.", fire: "You have a good memory. Use it for the good ones too." }, p.id); }
  }
  return out.sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
}

const PLAYER_SAYS: Record<"star" | "stop" | "goat", string[]> = {
  stop: ["The guys up front did the dirty work. I just finished it.", "We saw that look on Wednesday. After that you just go.", "Defense travels. Write that down.", "We are not done. That is all I will say about it."],
  star: ["The line did the hard part. I should be buying dinner.", "I saw it on Wednesday, and I saw it again tonight. After that you just play.", "We are not done. That is all I will say about it.", "My mother is going to watch that one a few hundred times."],
  goat: ["That one is on me. I will not sleep much, and then I will go to work.", "I pressed. I know better. It will not happen like that again.", "The guys picked me up in there. I owe them one.", "No excuses. I have to take care of the ball."],
};
/** Today's conference, or null when nobody has a reason to ask anything. */
export function conferenceOf(c: Career): Conference | null {
  const all = topicsOf(c), f = factsOf(c);
  if (!all.length) return null;
  const staff = reportersOf(c), r = mulberry32(hashSeed("room", c.seed, c.year, c.week, c.phase)), order = [...staff].sort(() => r() - 0.5), questions: Question[] = [];
  for (const { weight: _w, ...q } of all.slice(0, 3)) questions.push({ ...q, by: order[questions.length % order.length].id });
  const who = f && (f.won ? f.star : f.goat?.p ?? f.star), kind = f && !f.won && f.goat ? "goat" : "star";
  const line = who && f ? f.g.result!.players[who.id] : undefined;
  const player = who && line ? { id: who.id, by: order[4].id, ask: kind === "goat" ? `${who.first}, take us through ${f!.goat!.what}.` : `${who.first}, ${dayWords(line)}. How did it feel out there?`, says: PLAYER_SAYS[kind === "star" && /^(DE|DT|OLB|MLB|LB|CB|FS|SS|S|EDGE)$/.test(who.pos) ? "stop" : kind][hashSeed("says", c.seed, c.week, who.id) % 4] } : null;
  return { key: `${c.year}:${c.phase}:${c.week}`, title: f ? (f.won ? "After the win" : f.tie ? "After the tie" : "After the loss") : "At the podium", questions, player };
}

export interface Effect { label: string; by: number }
/** Says it. The effects are real, and what you said is kept. */
export function answerPress(c: Career, q: Question, tone: Tone): { text: string; effects: Effect[] } {
  const s = pressState(c), who = reportersOf(c)[q.by], squad = teamPlayers(c.userTeam, c.players), out: Effect[] = [];
  const team = (n: number) => { if (!n) return; for (const p of squad) p.morale = clamp(p.morale + n, 0, 100); out.push({ label: "Locker room", by: n }); };
  const owner = (n: number) => { if (!n) return; c.jobSecurity = clamp(c.jobSecurity + n, 0, 100); out.push({ label: "Owner", by: n }); };
  const fans = (n: number) => { if (!n || !c.club) return; c.club.fans = clamp(c.club.fans + n, 0, 100); out.push({ label: "Fans", by: n }); };
  const him = (n: number) => { const p = q.about !== undefined && q.topic !== "next" ? c.players[q.about] : undefined; if (!p || !n) return; p.morale = clamp(p.morale + n, 0, 100); out.push({ label: p.last, by: n }); };
  const press = (n: number) => { s.mood[q.by] = clamp((s.mood[q.by] ?? 50) + n, 0, 100); out.push({ label: who.name, by: n }); };
  const text = q.answers.find((a) => a.tone === tone)?.text ?? "";
  const lost = ["loss", "slide", "goat"].includes(q.topic);
  if (tone === "back") { team(lost ? 2 : 1); him(6); press(who.way === "warm" ? 3 : who.way === "sharp" ? -2 : 1); }
  if (tone === "honest") { fans(2); him(q.topic === "goat" ? -3 : 1); owner(lost ? -1 : 1); press(who.way === "warm" ? 3 : 6); }
  if (tone === "deflect") press(who.way === "sharp" || who.way === "numbers" ? -5 : -2);
  if (tone === "fire") { fans(lost ? -1 : 2); team(q.topic === "goat" ? -2 : 1); him(-9); owner(q.topic === "job" ? -3 : lost ? 1 : 0); press(who.way === "sharp" ? 2 : -7); if (q.topic === "next" && q.about !== undefined) { for (const p of teamPlayers(q.about, c.players)) p.morale = clamp(p.morale + 3, 0, 100); out.push({ label: `The ${c.teams[q.about].name}`, by: 3 }); } }
  if (tone === "silent") { fans(-1); press(-9); }
  if (q.topic === "said") { const x = s.said.find((y) => !y.used && (y.tone === "fire" || y.tone === "back") && y.year === c.year && y.week < c.week); if (x) x.used = true; }
  if (text) s.said.unshift({ year: c.year, week: c.week, topic: q.topic, tone, text, by: q.by, ...(q.topic === "next" && q.about !== undefined ? { foe: q.about } : q.about !== undefined ? { about: q.about } : {}) });
  if (s.said.length > 60) s.said.length = 60;
  return { text, effects: out };
}

/** After the last answer: one headline, in your own words, from whoever liked or hated them most. */
export function closePress(c: Career, given: Array<{ q: Question; tone: Tone }>): string {
  c.pressPending = false;
  const loud = [...given].sort((a, b) => rank(b.tone) - rank(a.tone))[0];
  if (!loud) return "";
  const who = reportersOf(c)[loud.q.by], text = loud.q.answers.find((a) => a.tone === loud.tone)?.text ?? "", name = c.coachName === "Coach" ? `The ${userTeam(c).name} coach` : `${c.coachName}`;
  const short = text.split(/(?<=[.!?])\s/)[0].replace(/[.]$/, "");
  const head = loud.tone === "silent" ? `${name} has nothing to say` : `"${short}"`;
  addNews(c, head, `${who.name}, ${who.outlet}. ${loud.tone === "silent" ? `Asked "${loud.q.text}", the coach looked at the next hand.` : `${name} on ${ABOUT[loud.q.topic]}: "${text}"`}`, { kind: "talk", teamId: c.userTeam, ...(loud.q.about !== undefined && loud.q.topic !== "next" ? { playerId: loud.q.about } : {}) });
  return head;
}
const rank = (t: Tone) => ({ fire: 4, silent: 3, honest: 2, back: 1, deflect: 0 })[t];
const ABOUT: Record<Topic, string> = { win: "the win", loss: "the loss", tie: "the tie", star: "the man of the day", goat: "the mistake", streak: "the streak", slide: "the losing", injury: "the injury", trade: "the trade", next: "the next opponent", job: "the job", said: "what was said before" };
