/**
 * Where mindsets come from, and the stories your week throws at you. Everything starts with something that really happened:
 * a bad game, a trade, a date on the schedule, two tempers in one room. What you say lands according to who hears it.
 */
import { teamPlayers } from "./gmLeague";
import { fullName, ovr, POS_GROUP } from "./gmPlayers";
import { clamp, rngFor } from "./gmRandom";
import { DNA, endMind, fadeMinds, giveMind, hasMind, landing, MIND, mindsOf, readOn, type Approach } from "./gmPersona";
import type { Career, GameResult, Player, ScheduledGame, StatLine } from "./gmTypes";

export interface Story { tale: string; playerId: number; otherId?: number; title: string; stakes: string; choices: Array<{ id: string; label: string; effect: string }>; weight: number }
const on = (c: Career) => c.rules?.personas !== "off";
const star = (p: Player) => ovr(p) >= 74;

/** How big a day he had, from about -2 to 3. */
function dayOf(p: Player, s: StatLine): number {
  switch (POS_GROUP[p.pos]) {
    case "QB": return s.pAtt < 12 ? 0 : (s.pTd * 1.1 - s.pInt * 1.3 + (s.pYds - 230) / 110);
    case "RB": case "WR": return (s.rYds + s.recYds - 70) / 45 + (s.rTd + s.recTd) * 0.8 - s.fum * 1.2;
    case "DL": case "LB": case "DB": return s.sck * 1.1 + s.dInt * 1.5 + s.ff * 0.8 + s.defTd * 1.5 + s.pd * 0.4 - 0.6;
    default: return s.fga ? s.fgm - (s.fga - s.fgm) * 1.6 : 0;
  }
}
/** Hook: a game has been played. */
export function mindsAfterGame(c: Career, g: ScheduledGame, r: GameResult) {
  if (!on(c)) return;
  for (const k in r.players ?? {}) {
    const p = c.players[Number(k)];
    if (!p || (p.teamId !== g.home && p.teamId !== g.away) || ovr(p) < 66) continue;
    const day = dayOf(p, r.players![Number(k)]);
    if (day >= 2.2) giveMind(p, "hot", 2);
    else if (day <= -1.6) giveMind(p, p.persona?.includes("Chip on his shoulder") || p.persona?.includes("Fiery") ? "doubted" : "cold", p.persona?.includes("Perfectionist") ? 3 : p.persona?.includes("Ice cold") ? 1 : 2);
    if (hasMind(p, "spotlight")) endMind(p, "spotlight");
  }
}
/** Hook: a week has gone by. */
export function mindsAfterWeek(c: Career) {
  for (const p of Object.values(c.players)) fadeMinds(p);
}
/** Hook: a new season. Who is playing for a contract, and who for the last time. */
export function mindsForSeason(c: Career) {
  if (!on(c)) return;
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.retired || !star(p)) continue;
    if (p.age >= 35) giveMind(p, "last-ride", 24);
    else if (p.contract.years.length === 1 && p.age <= 33) giveMind(p, "contract-year", 22);
  }
}
/** Hook: he has left a club. Loyal men are hurt the most, and hired hands hardly notice. */
export function mindsMoved(c: Career, p: Player, from: number | null | undefined) {
  endMind(p, "feud");
  endMind(p, "promised");
  endMind(p, "grateful");
  if (!on(c) || from === null || from === undefined || from === p.teamId || ovr(p) < 68 || p.persona?.includes("Mercenary")) return;
  giveMind(p, "grudge", p.persona?.includes("Loyal") ? 40 : 28, { team: from });
}

const say = (p: Player, a: Approach, more = "") => `${readOn(p, a)}${more ? ` ${more}` : ""}`;
/** This week's stories, the ones worth your time first. */
export function storiesFor(c: Career, next: ScheduledGame | null): Story[] {
  if (!on(c) || !next) return [];
  const mine = teamPlayers(c.userTeam, c.players).filter((p) => !p.injury).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id);
  const foe = c.teams[next.home === c.userTeam ? next.away : next.home];
  const r = rngFor(c.seed, "stories", c.year, c.week);
  const out: Story[] = [];
  const old = mine.find((p) => mindsOf(p).some((m) => m.id === "grudge" && m.team === foe.id));
  if (old) out.push({ tale: "return", playerId: old.id, weight: 74, title: `${fullName(old)} faces his old club`, stakes: `The ${foe.name} let him go, and he has not stopped talking about it.`, choices: [
    { id: "feature", label: "Build the plan around him", effect: say(old, "trust", "He gets a growth point, and he plays with fire on Sunday.") },
    { id: "calm", label: "Tell him it is one game", effect: say(old, "calm", "Takes the edge off, both ways.") },
    { id: "bait", label: "Ask what they said about him", effect: say(old, "challenge", "Risky. He could play the game of his life or lose his head.") },
  ] });
  const qb = mine.filter((p) => p.pos === "QB");
  if (qb[0] && qb[1] && hasMind(qb[0], "cold") && ovr(qb[0]) - ovr(qb[1]) <= 9) out.push({ tale: "quarterback", playerId: qb[0].id, otherId: qb[1].id, weight: 78, title: "Who starts at quarterback?", stakes: `${fullName(qb[0])} (${ovr(qb[0])}) had a bad day, and the town wants ${fullName(qb[1])} (${ovr(qb[1])}).`, choices: [
    { id: "back", label: `Stand by ${qb[0].last}`, effect: say(qb[0], "trust", "He plays with your backing for a month.") },
    { id: "open", label: "Open it up in practice", effect: say(qb[0], "challenge", "Both earn a growth point.") },
    { id: "talk", label: "Talk it through in private", effect: say(qb[0], "calm", "It may clear his head.") },
  ] });
  const hot = mine.filter((p) => p.persona?.some((x) => x === "Short fuse" || x === "Fiery" || x === "Showman") && !hasMind(p, "feud"));
  const pair = hot.length >= 2 && r() < 0.24 ? [hot[Math.floor(r() * Math.min(5, hot.length))], hot.find((x) => x.morale < 70)] : null;
  if (pair?.[0] && pair[1] && pair[0] !== pair[1]) { const [a, b] = pair as [Player, Player]; out.push({ tale: "feud", playerId: a.id, otherId: b.id, weight: 66, title: `${a.last} and ${b.last} go at it`, stakes: "It started in a drill and it did not end there. Everybody saw it.", choices: [
    { id: "sit", label: "Sit them down together", effect: `${a.last}: ${readOn(a, "calm")} ${b.last}: ${readOn(b, "calm")}` },
    { id: "fine", label: "Fine them both", effect: `${a.last}: ${readOn(a, "discipline")} ${b.last}: ${readOn(b, "discipline")}` },
    { id: "let", label: "Let them sort it out", effect: `${a.last}: ${readOn(a, "freedom")} ${b.last}: ${readOn(b, "freedom")}` },
  ] }); }
  const loud = mine.slice(0, 16).find((p) => p.persona?.some((x) => x === "Showman" || x === "Front runner") && !hasMind(p, "spotlight"));
  if (loud && r() < 0.3) out.push({ tale: "guarantee", playerId: loud.id, weight: 62, title: `${fullName(loud)} guarantees a win`, stakes: `He said it into six microphones. The ${foe.name} have it on their wall by now.`, choices: [
    { id: "loud", label: "Back him up", effect: say(loud, "praise", `He plays in the spotlight. So does somebody on the ${foe.name}.`) },
    { id: "quiet", label: "Tell him to let his play talk", effect: say(loud, "discipline") },
    { id: "joke", label: "Laugh it off", effect: say(loud, "freedom", "It blows over.") },
  ] });
  const vet = mine.find((p) => hasMind(p, "last-ride"));
  if (vet && r() < 0.16) out.push({ tale: "ring", playerId: vet.id, weight: 58, title: `${fullName(vet)} wants a word`, stakes: `He is ${vet.age}. He says he has one more run in him, and he wants to know if you do too.`, choices: [
    { id: "promise", label: "Tell him this is the year", effect: say(vet, "trust", "He will hold you to it.") },
    { id: "teach", label: "Ask him to teach the young ones", effect: say(vet, "praise", "Two young teammates earn a growth point.") },
    { id: "honest", label: "Tell him where you stand", effect: say(vet, "calm") },
  ] });
  const flying = mine.slice(0, 22).find((p) => hasMind(p, "hot"));
  if (flying && r() < 0.42) out.push({ tale: "praise", playerId: flying.id, weight: 54, title: `Everybody is talking about ${fullName(flying)}`, stakes: "He was the best man on the field, and the phone has not stopped.", choices: [
    { id: "praise", label: "Say he is the best in the league", effect: say(flying, "praise") },
    { id: "bar", label: "Raise the bar", effect: say(flying, "challenge", "A growth point if it lands.") },
    { id: "room", label: "Give the credit to the whole room", effect: say(flying, "calm", "The team likes it.") },
  ] });
  const flat = mine.slice(0, 22).find((p) => hasMind(p, "cold") && p.pos !== "QB");
  if (flat && r() < 0.5) out.push({ tale: "slump", playerId: flat.id, weight: 57, title: `${fullName(flat)} is in his own head`, stakes: "Last week was one to forget and he has watched it forty times.", choices: [
    { id: "calm", label: "Take the film away from him", effect: say(flat, "calm", "It can end the slump.") },
    { id: "push", label: "Challenge him in front of the group", effect: say(flat, "challenge", "It can end the slump, or make it worse.") },
    { id: "trust", label: "Call the first play for him", effect: say(flat, "trust", "It can end the slump.") },
  ] });
  return out.sort((a, b) => b.weight - a.weight);
}

/** What each choice is, as a way of dealing with a man. */
const WAY: Record<string, Approach> = {
  "return:feature": "trust", "return:calm": "calm", "return:bait": "challenge", "quarterback:back": "trust", "quarterback:open": "challenge", "quarterback:talk": "calm",
  "feud:sit": "calm", "feud:fine": "discipline", "feud:let": "freedom", "guarantee:loud": "praise", "guarantee:quiet": "discipline", "guarantee:joke": "freedom",
  "ring:promise": "trust", "ring:teach": "praise", "ring:honest": "calm", "praise:praise": "praise", "praise:bar": "challenge", "praise:room": "calm", "slump:calm": "calm", "slump:push": "challenge", "slump:trust": "trust",
};
const bump = (p: Player, d: number) => { p.morale = clamp(Math.round(p.morale + d), 0, 100); };
const earn = (p: Player, n: number) => { p.growth = clamp((p.growth ?? 0) + n, 0, 30); };
const landed = (n: number) => (n >= 3 ? "It lands perfectly." : n > 0 ? "He takes it well." : n === 0 ? "He nods and goes back to work." : n > -3 ? "He does not like it." : "He slams the door on his way out.");

/** Your answer to a story. Says what came of it. */
export function tellStory(c: Career, tale: string, choice: string, p: Player, other: Player | undefined, next: ScheduledGame | null): string | null {
  const way = WAY[`${tale}:${choice}`];
  if (!way) return null;
  const n = landing(p, way);
  bump(p, n * 3 + (n >= 0 ? 1 : 0));
  const mine = teamPlayers(c.userTeam, c.players);
  switch (`${tale}:${choice}`) {
    case "return:feature": earn(p, 1); giveMind(p, "hot", 1); break;
    case "return:calm": endMind(p, "grudge"); break;
    case "return:bait": if (n >= 1) giveMind(p, "doubted", 1); else giveMind(p, "cold", 1); break;
    case "quarterback:back": endMind(p, "cold"); giveMind(p, "grateful", 4); if (other) bump(other, -4); break;
    case "quarterback:open": earn(p, 1); if (other) { earn(other, 1); bump(other, 5); } if (n < 0) giveMind(p, "cold", 2); else endMind(p, "cold"); break;
    case "quarterback:talk": case "slump:calm": case "slump:push": case "slump:trust":
      if (n > 0) { endMind(p, "cold"); giveMind(p, "grateful", 2); } else if (n < 0) giveMind(p, "cold", 3); else if (choice !== "push") endMind(p, "cold");
      break;
    case "feud:sit": case "feud:fine": case "feud:let": {
      const m = other ? landing(other, way) : 0;
      if (other) bump(other, m * 3 + (m >= 0 ? 1 : 0));
      if (n + m < 0) { giveMind(p, "feud", 3, { player: other?.id }); if (other) giveMind(other, "feud", 3, { player: p.id }); return `${fullName(p)} and ${other ? fullName(other) : "his teammate"} are not speaking. It will be felt on Sunday.`; }
      return `${fullName(p)} and ${other ? fullName(other) : "his teammate"} shake hands. It is over.`;
    }
    case "guarantee:loud": {
      giveMind(p, "spotlight", 1);
      const foe = next ? (next.home === c.userTeam ? next.away : next.home) : null;
      const him = foe === null ? undefined : teamPlayers(foe, c.players).filter((x) => !x.injury && ["LB", "DB", "DL"].includes(POS_GROUP[x.pos])).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)[0];
      if (him) { giveMind(him, "doubted", 1); return `${fullName(p)}: ${landed(n)} ${fullName(him)} of the ${c.teams[foe!].name} read every word of it.`; }
      break;
    }
    case "ring:promise": giveMind(p, "promised", 12); break;
    case "ring:teach": for (const x of mine.filter((y) => y.age <= 24).sort((a, b) => b.pot - a.pot || a.id - b.id).slice(0, 2)) earn(x, 1); break;
    case "praise:bar": if (n >= 0) earn(p, 1); break;
    case "praise:room": for (const x of mine) if (x !== p) bump(x, 1); break;
    default:
  }
  return `${fullName(p)}: ${landed(n)}`;
}

/** The three best stories in a game, for the broadcast. */
export function gameStories(c: Career, g: Pick<ScheduledGame, "home" | "away" | "round">): Array<{ player: Player; side: 0 | 1; title: string; text: string }> {
  if (!on(c)) return [];
  const all: Array<{ player: Player; side: 0 | 1; title: string; text: string; w: number }> = [];
  for (const side of [0, 1] as const) {
    const foe = side === 0 ? g.away : g.home;
    for (const p of teamPlayers(side === 0 ? g.home : g.away, c.players)) {
      if (p.injury || ovr(p) < 70) continue;
      for (const m of mindsOf(p)) if (m.id !== "grudge" || m.team === foe) all.push({ player: p, side, title: MIND[m.id].name, text: MIND[m.id].tale, w: ovr(p) + ({ grudge: 26, spotlight: 24, "last-ride": 14, doubted: 12, feud: 12, cold: 8, hot: 9 } as Record<string, number>)[m.id]! || ovr(p) });
      const d = g.round ? p.persona?.find((x) => x === "Big game" || x === "Showman") : undefined;
      if (d) all.push({ player: p, side, title: d, text: `${DNA[d].is} ${DNA[d].when}`, w: ovr(p) + 6 });
    }
  }
  all.sort((a, b) => b.w - a.w || a.player.id - b.player.id);
  const out: typeof all = [];
  for (const x of all) if (out.length < 3 && !out.some((y) => y.player.id === x.player.id || (y.title === x.title && out.length < 2)) && out.filter((y) => y.side === x.side).length < 2) out.push(x);
  return out.map(({ w: _w, ...x }) => x);
}
