/**
 * The Monday call-in show: a host, a former player and whoever got through on the phones, talking about the week that really
 * happened. Every line comes from results, standings, players and prices in this career.
 */
import { computeStandings, recordText, teamRating } from "./gmLeague";
import { clubOf, fairPrice } from "./gmOwner";
import { fullName, ovr } from "./gmPlayers";
import { rngFor } from "./gmRandom";
import type { Career, ScheduledGame, StatLine } from "./gmTypes";

export interface Line { who: "host" | "analyst" | "caller"; name: string; text: string }
export const HOST = "Mags Delaney", ANALYST = "Big Ray Tolliver";
const NAMES = ["Denise", "Hector", "Lou", "Priya", "Walt", "Shauna", "Tommy", "Ingrid", "Marcus", "Bev", "Omar", "Kit", "Gus", "Yolanda", "Artie", "Mei"];
const STREETS = ["the north side", "out by the airport", "a parked truck", "the east end", "section 312", "his mother's kitchen", "two towns over", "the late shift"];

function line(s: StatLine): string | null {
  if (s.pYds >= 280 || s.pTd >= 3) return `${s.pYds} yards and ${s.pTd} touchdown${s.pTd === 1 ? "" : "s"} through the air`;
  if (s.rYds >= 90 || s.rTd >= 2) return `${s.rYds} yards on ${s.rAtt} carries${s.rTd ? `, ${s.rTd} of them scores` : ""}`;
  if (s.recYds >= 90 || s.recTd >= 2) return `${s.rec} catches for ${s.recYds}${s.recTd ? ` and ${s.recTd} in the end zone` : ""}`;
  if (s.sck >= 2) return `${s.sck} sacks`;
  if (s.dInt >= 2) return `${s.dInt} interceptions`;
  return null;
}

/** The week the show is about: the latest one with your result in it, or the latest anybody finished. */
export function radioShow(c: Career, games: ScheduledGame[]): Line[] {
  const done = games.filter((g) => g.result);
  if (!done.length) return [];
  const r = rngFor(c.seed, "radio", c.year, done[0].week);
  const one = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const me = c.teams[c.userTeam];
  const st = computeStandings(c.teams, c.schedule);
  const names = NAMES.slice().sort(() => r() - 0.5);
  const out: Line[] = [];
  const host = (text: string) => out.push({ who: "host", name: HOST, text });
  const ray = (text: string) => out.push({ who: "analyst", name: ANALYST, text });
  const call = (text: string) => { const n = names.pop() ?? "Sam"; out.push({ who: "caller", name: `${n}, from ${one(STREETS)}`, text }); };

  const mine = done.find((g) => g.home === me.id || g.away === me.id);
  host(one([`Good morning, ${me.city}. The phones are already lit.`, `It is Monday, it is ${me.city}, and there is only one thing to talk about.`, `You are up early, ${me.city}. So are we.`]));
  if (mine?.result) {
    const s = mine.result.score, us = mine.home === me.id ? s[0] : s[1], them = mine.home === me.id ? s[1] : s[0];
    const foe = c.teams[mine.home === me.id ? mine.away : mine.home];
    const by = us - them;
    host(by > 0 ? `The ${me.name} ${by >= 17 ? "ran over" : by <= 3 ? "held off" : "beat"} the ${foe.name}, ${us} to ${them}. That makes them ${recordText(st[me.id])}.` : by < 0 ? `The ${me.name} ${by <= -17 ? "were taken apart by" : by >= -3 ? "let one slip against" : "lost to"} the ${foe.name}, ${them} to ${us}. They are ${recordText(st[me.id])}.` : `The ${me.name} and the ${foe.name} finished level at ${us}.`);
    const best = Object.entries(mine.result.players).map(([id, x]) => ({ p: c.players[Number(id)], said: line(x) })).filter((x) => x.p?.teamId === me.id && x.said).sort((a, b) => ovr(b.p) - ovr(a.p))[0];
    if (best) ray(`Say what you like, ${fullName(best.p)} showed up. ${best.said![0].toUpperCase()}${best.said!.slice(1)}. ${one(["That is a man earning his money.", "You build a week around that.", "I have played with stars who never had that day."])}`);
    if (by < -16) call(one([`I turned it off at halftime and painted the fence. The fence was more exciting.`, `My dog left the room. He has never left the room.`]));
    else if (by < 0) call(one([`We had it. We had it, Mags. I have not slept.`, `Who is calling the plays on third down? I just want a name.`]));
    else if (by > 16) call(one([`Print the tickets. I'm serious. Print them.`, `My voice is gone and I could not be happier.`]));
    else call(one([`A win is a win, but my heart can't take many more like that.`, `Ugly, beautiful, I'll take it.`]));
    const hurt = mine.result.injuries.map((i) => ({ p: c.players[i.playerId], w: i.weeks })).filter((x) => x.p?.teamId === me.id && x.w >= 3).sort((a, b) => b.w - a.w)[0];
    if (hurt) ray(`The worry is ${fullName(hurt.p)}. ${hurt.w} weeks is a long time, and the man behind him has to be ready on Sunday.`);
  } else if (games.some((g) => g.home === me.id || g.away === me.id)) host(`The ${me.name} have not kicked off yet this week. While we wait, let's look around the league.`);
  else host(`The ${me.name} were off this week at ${recordText(st[me.id])}, so let's look around the league.`);

  const upset = done.map((g) => { const [h, a] = g.result!.score; const w = h > a ? g.home : g.away, l = w === g.home ? g.away : g.home; return { w: c.teams[w], l: c.teams[l], tie: h === a, gap: teamRating(c.teams[l], c.players).ovr - teamRating(c.teams[w], c.players).ovr, g }; }).filter((x) => !x.tie && x.gap >= 3 && x.g !== mine).sort((a, b) => b.gap - a.gap)[0];
  if (upset) ray(`Nobody had the ${upset.w.name} over the ${upset.l.name}. ${one(["That is why you play the games.", "Somebody in that building forgot to set an alarm.", "I had to check the score twice."])}`);

  if (c.phase === "regular" || c.phase === "playoffs") {
    const club = clubOf(c);
    const dear = club.prices.ticket / fairPrice(me, club.fans, "ticket");
    const last = [...club.books].reverse().find((b) => b.crowd !== undefined);
    if (dear > 1.25) call(`$${club.prices.ticket} for a seat? I have three kids. We watched it on the couch.`);
    else if (dear < 0.8) call(`$${club.prices.ticket} a ticket. I brought the whole street. Tell the owner thank you.`);
    else if (last && last.full! > 0.97 && r() < 0.6) call(`You could not have fit one more person in ${me.stadium}. I know, I tried.`);
    else if (last && last.full! < 0.7) call(`There were more seagulls than people in ${me.stadium}. Somebody has to fix that.`);
    if (club.building) host(`And the cranes are up at the club: the builders have about ${club.building.weeks} week${club.building.weeks === 1 ? "" : "s"} to go.`);
  }
  const next = c.schedule.find((g) => !g.result && (g.home === me.id || g.away === me.id));
  if (next) {
    const foe = c.teams[next.home === me.id ? next.away : next.home];
    ray(`Next up, the ${foe.name}, ${recordText(st[foe.id])}. ${st[foe.id].w > st[foe.id].l ? "That is a real test." : "That is one you have to have."}`);
  }
  host(one(["Stay on the line, we will get to all of you.", "We are back after this. Do not touch that dial.", "That is the hour. Be good to each other until Sunday."]));
  return out;
}
