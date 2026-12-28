/**
 * One note for every screen: the most useful thing on that subject today, in a sentence, and where to go about it. Worked out
 * from the career as it stands, so it is never the same advice twice for long. A screen with nothing worth saying says nothing.
 */
import { SESSIONS, campOf } from "../gmCamp";
import { capSpace, gameSeed } from "../gmCareer";
import { myLook } from "../gmCoachLook";
import { factsOf } from "../gmPress";
import { crewFor } from "../sim/rules/fouls";
import { needProspects, SCOUT_COST, teamNeeds } from "../gmDraft";
import { teamPlayers, teamRating } from "../gmLeague";
import { clubOf, fairPrice, PLACES, upgradeCost, TOP, type PlaceId } from "../gmOwner";
import { fullName, ovr, schemeFit } from "../gmPlayers";
import { doing } from "../gmSpecialists";
import { needsOf, offersOut, placesLeft } from "../ladder/recruit";
import type { Career, Player } from "../gmTypes";
import { cash, divisionPlace, focusGame, forecast, isOffseason, isStarter, moodWatch, morale, myScore, oppOf, ordinal, outcome, plural, recordOf, roundLabel, table, thinnest, tightest, userGames, whyItMatters } from "./selectors";

export interface Note { text: string; /** Button and where it goes. `player:ID` opens a player. */ act?: string; go?: string }
const mine = (c: Career) => teamPlayers(c.userTeam, c.players, true);
const top = <T,>(list: T[], by: (x: T) => number): T | undefined => list.reduce<T | undefined>((a, b) => (a === undefined || by(b) > by(a) ? b : a), undefined);
const see = (p: Player): Pick<Note, "act" | "go"> => ({ act: `Open ${p.last}`, go: `player:${p.id}` });
/** "an 89", "a 67". */
const rated = (n: number) => `${/^(8|11$|18$)/.test(String(n)) ? "an" : "a"} ${n}`;
const last = (c: Career) => userGames(c).filter((g) => g.result).at(-1);

const NOTES: Record<string, (c: Career) => Note | null> = {
  gameday(c) {
    const g = focusGame(c);
    if (!g || g.result) return null;
    const o = oppOf(c, g), a = teamRating(c.teams[c.userTeam], c.players), b = teamRating(o, c.players);
    const edge = a.off - b.def, stop = a.def - b.off, sky = forecast(c, g).note;
    if (sky) return { text: `${sky} Plan for it before you face the ${o.name}.`, act: "Game plan", go: "plan" };
    return edge >= stop
      ? { text: `Your offense rates ${a.off} against a ${b.def} defense. That is where you beat the ${o.name}.`, act: "Game plan", go: "plan" }
      : { text: `Your defense rates ${a.def} against their ${b.off} offense. Win it on that side of the ball.`, act: "Game plan", go: "plan" };
  },
  weekrecap(c) {
    const g = last(c), s = g && myScore(c, g);
    if (!g || !s) return null;
    const t = g.result!.team[g.home === c.userTeam ? 0 : 1];
    if (t.turnovers >= 3) return { text: `${t.turnovers} turnovers decided more than anything else did. Ball security starts in practice.`, act: "Practice", go: "practice" };
    if (t.thirdAtt >= 6 && t.thirdConv / t.thirdAtt < 0.3) return { text: `${t.thirdConv} of ${t.thirdAtt} on third down. Shorter calls on first and second make those easier.`, act: "Game plan", go: "plan" };
    return { text: outcome(s) === "W" ? `A ${s[0]}-${s[1]} win. See who earned upgrade points for it.` : `A ${s[0]}-${s[1]} loss. See where the depth ran out.`, act: outcome(s) === "W" ? "Upgrades" : "Depth chart", go: outcome(s) === "W" ? "upgrade" : "depth" };
  },
  week(c) {
    const worst = top(mine(c).filter((p) => !p.ps && !p.injury && isStarter(c, p)), (p) => p.fatigue);
    if (worst && worst.fatigue >= 55) return { text: `${fullName(worst)} is worn down at ${Math.round(worst.fatigue)}% fatigue. A light week of practice brings legs back.`, act: "Practice", go: "practice" };
    const g = focusGame(c);
    return g && !g.result ? { text: whyItMatters(c, g), act: "Matchup", go: "gameday" } : null;
  },
  camp(c) {
    const b = campOf(c)?.battles.find((x) => x.sessions.length < SESSIONS);
    return b ? { text: `${c.players[b.a].last} and ${c.players[b.b].last} still have ${plural(SESSIONS - b.sessions.length, "session")} to settle who starts at ${b.pos}.` } : { text: "Every job is settled. The depth chart follows the winners.", act: "Depth chart", go: "depth" };
  },
  practice(c) {
    if (isOffseason(c)) return null;
    const men = mine(c).filter((p) => !p.ps), tired = Math.round(men.reduce((n, p) => n + p.fatigue, 0) / Math.max(1, men.length)), hurt = men.filter((p) => p.injury).length;
    if (tired >= 35 || hurt >= 7) return { text: `Average fatigue is ${tired}% and ${plural(hurt, "man is", "men are")} hurt. Go light this week.` };
    const young = men.filter((p) => p.age <= 24 && p.pot - ovr(p) >= 6).length;
    return young >= 6 ? { text: `${young} young players have real room to grow. Rookie work pays off most for this roster.` } : { text: `Average fatigue is only ${tired}%. They can take a hard week.` };
  },
  plan(c) {
    const g = focusGame(c);
    if (!g || g.result) return null;
    const o = oppOf(c, g), def = teamPlayers(o.id, c.players), rate = (pos: string[]) => { const l = def.filter((p) => pos.includes(p.pos) && !p.injury).map(ovr).sort((a, b) => b - a).slice(0, 4); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
    const front = rate(["DE", "DT", "OLB", "MLB"]), back = rate(["CB", "FS", "SS"]);
    return { text: front > back + 1 ? `The ${o.name} are weaker in coverage (${back.toFixed(0)}) than up front (${front.toFixed(0)}). Throw it.` : back > front + 1 ? `The ${o.name} are softer up front (${front.toFixed(0)}) than in coverage (${back.toFixed(0)}). Run it.` : `The ${o.name} are even at ${front.toFixed(0)} up front and ${back.toFixed(0)} in coverage. Stay balanced.` };
  },
  roster(c) {
    const need = teamNeeds(c, c.userTeam)[0], m = morale(c);
    return m < 50 ? { text: `Morale has slipped to ${m}. Someone needs a word.`, act: "Players", go: "squad" } : need ? { text: `${need} is the thinnest spot on the roster.`, act: "Free agency", go: "fa" } : null;
  },
  squad(c) { const m = moodWatch(c, 1)[0]; return m && m.value < 55 ? { text: `${fullName(m.p)} is ${m.word.toLowerCase()}. ${m.why}`, ...see(m.p) } : (() => { const p = top(mine(c).filter((x) => x.age <= 24), (x) => x.pot - ovr(x)); return p ? { text: `${fullName(p)} has the most room to grow of anyone here: ${ovr(p)} now, with a ceiling well above it.`, ...see(p) } : null; })(); },
  depth(c) { const x = tightest(c, 1)[0]; return x?.next ? { text: x.drop <= 0 ? `${x.next.last} rates as high as ${x.p.last} at ${x.p.pos}. He has a case to start.` : `${x.next.last} is only ${plural(x.drop, "point")} behind ${x.p.last} at ${x.p.pos}.`, ...see(x.next) } : null; },
  specialists(c) {
    const t = c.teams[c.userTeam], p = doing(t, "kr", c.players) ?? doing(t, "pr", c.players);
    const k = top(mine(c).filter((x) => x.pos === "K"), ovr);
    return p && isStarter(c, p) && ovr(p) >= 82 ? { text: `${fullName(p)} is ${rated(ovr(p))} starter and returns kicks too. One hit there costs you twice.`, ...see(p) } : k ? { text: `${fullName(k)} is ${rated(ovr(k))} kicker. ${ovr(k) >= 80 ? "Trust him from long range." : "Keep him inside 48 yards."}`, ...see(k) } : null;
  },
  upgrade(c) { const p = top(mine(c), (x) => x.growth ?? 0), n = mine(c).filter((x) => (x.growth ?? 0) > 0).length; return p && (p.growth ?? 0) > 0 ? { text: `${plural(n, "player has", "players have")} points waiting. ${fullName(p)} has the most, ${p.growth}.`, ...see(p) } : { text: "Nobody has points to spend. Playing time and good games earn them." }; },
  contracts(c) {
    const list = mine(c).filter((p) => p.contract.years.length === 1), p = top(list, ovr), room = capSpace(c, c.userTeam);
    return room < 0 ? { text: `You are ${cash(-room)} over the cap. Something has to give before the next game.` } : p ? { text: `${plural(list.length, "deal")} end this season. ${fullName(p)} (${ovr(p)}) is the one to keep, and you have ${cash(room)}.`, ...see(p) } : { text: `Nobody's deal is ending and you have ${cash(room)} to work with.`, act: "Free agency", go: "fa" };
  },
  injuries(c) {
    const x = thinnest(c, 1)[0], hurt = mine(c).filter((p) => p.injury && isStarter(c, p)), worn = top(mine(c).filter((p) => !p.injury && isStarter(c, p)), (p) => p.wear ?? 0);
    if (worn && (worn.wear ?? 0) >= 60) return { text: `${fullName(worn)} is healthy but beaten up, at ${Math.round(worn.wear!)}% wear. Rest him before it becomes an injury.`, ...see(worn) };
    return hurt.length ? { text: `${plural(hurt.length, "starter is", "starters are")} out. Check that the right men have moved up.`, act: "Depth chart", go: "depth" } : x ? { text: `No starter is hurt. ${fullName(x.p)} is the one you can least afford to lose.`, ...see(x.p) } : null;
  },
  trades(c) { const need = teamNeeds(c, c.userTeam)[0]; return c.offers.length ? { text: `${plural(c.offers.length, "offer is", "offers are")} on the table. They do not wait forever.` } : need ? { text: `You need a ${need}. Clubs with one to spare will ask for a pick or a young player.` } : null; },
  fa(c) {
    const needs = teamNeeds(c, c.userTeam), out = new Set(c.prospects.map((p) => p.playerId)), free = Object.values(c.players).filter((p) => p.teamId === null && !p.retired && !out.has(p.id));
    const p = top(free.filter((x) => needs.slice(0, 3).includes(x.pos)), ovr) ?? top(free, ovr);
    return p ? { text: `${fullName(p)}, ${rated(ovr(p))} ${p.pos}, is the best fit still out there. You have ${cash(capSpace(c, c.userTeam))}.`, ...see(p) } : null;
  },
  draft(c) {
    const p = needProspects(c, c.userTeam, 1)[0], man = p && c.players[p.playerId];
    return !man ? null : c.scoutPoints >= SCOUT_COST && p.scouted < 3 ? { text: `${fullName(man)}, a ${man.pos}, fits what you need. You can still afford ${plural(Math.floor(c.scoutPoints / SCOUT_COST), "scouting trip")}.`, ...see(man) } : { text: `${fullName(man)}, a ${man.pos} ranked ${ordinal(p.rank)}, fits what you need most.`, ...see(man) };
  },
  schemes(c) { const t = c.teams[c.userTeam], p = top(mine(c).filter((x) => isStarter(c, x)), (x) => -schemeFit(x, t.offScheme, t.defBase)); return p && schemeFit(p, t.offScheme, t.defBase) < 0 ? { text: `${fullName(p)} is the starter this scheme suits least.`, ...see(p) } : { text: "Every starter fits what you run." }; },
  league(c) { const d = divisionPlace(c), first = d.order[0], a = table(c)[c.userTeam], b = table(c)[first]; if (!a || a.w + a.l + a.t === 0) return null; const back = ((b.w - a.w) + (a.l - b.l)) / 2; return d.place === 1 ? { text: `You lead the ${d.name} at ${recordOf(c, c.userTeam)}.`, act: "Playoff picture", go: "bracket" } : { text: `${ordinal(d.place)} in the ${d.name}, ${back <= 0 ? "level with" : `${plural(back, "game")} behind`} the ${c.teams[first].name}.`, act: "Playoff picture", go: "bracket" }; },
  bracket(c) { const left = userGames(c).filter((g) => !g.result && !g.round); return left.length ? { text: `${plural(left.length, "game")} left to play your way in. ${left.filter((g) => c.teams[oppOf(c, g).id].conf === c.teams[c.userTeam].conf).length} are against your own conference, and those break ties.`, act: "Matchup", go: "gameday" } : null; },
  scores(c) { const g = top(c.schedule.filter((x) => x.result && x.home !== c.userTeam && x.away !== c.userTeam && x.week >= c.week - 1), (x) => -Math.abs(x.result!.score[0] - x.result!.score[1])); return g ? { text: `Closest one lately: ${c.teams[g.away].name} ${g.result!.score[1]}, ${c.teams[g.home].name} ${g.result!.score[0]}.` } : null; },
  schedules(c) { const mine = c.schedule.filter((x) => x.home === c.userTeam || x.away === c.userTeam), left = mine.filter((x) => !x.result).length; return mine.length ? { text: left ? `You have ${left} ${left === 1 ? "game" : "games"} left on the calendar.` : `All ${mine.length} of your games are in the books.` } : null; },
  leaders(c) { const p = top(mine(c).filter((x) => c.seasonStats[x.id]), (x) => { const s = c.seasonStats[x.id]; return s.pYds / 2.5 + s.rYds + s.recYds + s.sck * 90 + s.dInt * 120; }); return p ? { text: `${fullName(p)} ${isOffseason(c) ? "had" : "is having"} your best season.`, ...see(p) } : null; },
  awards(c) { const p = top(mine(c).filter((x) => c.seasonStats[x.id]?.gp), ovr); return p ? { text: `${fullName(p)} is your best case for a trophy. Voters like winning teams, and you are ${recordOf(c, c.userTeam)}.`, ...see(p) } : null; },
  history(c) { return { text: c.trophies.length ? `${plural(c.trophies.length, "trophy", "trophies")} in the case. The last one came in ${c.trophies[c.trophies.length - 1].year}.` : "The case is empty. Everybody starts there." }; },
  hof(c) { const p = top(Object.values(c.players).filter((x) => !x.retired && x.yrs >= 9), (x) => ovr(x) + x.awards.length * 3); return p ? { text: `${fullName(p)} is building the best case of anyone still playing: ${plural(p.yrs, "season")}${p.awards.length ? ` and ${plural(p.awards.length, "award")}` : ""}.`, ...see(p) } : null; },
  records(c) {
    const KEY = { "Passing yards (season)": "pYds", "Rushing yards (season)": "rYds", "Receiving yards (season)": "recYds", "Sacks (season)": "sck" } as const, played = Math.max(1, Math.min(c.week, 18));
    let best: { p: Player; k: string; pace: number; of: number } | undefined;
    if (!isOffseason(c)) for (const [k, stat] of Object.entries(KEY)) { const r = c.records[k]; if (!r) continue; for (const id in c.seasonStats) { const pace = (c.seasonStats[id][stat] / played) * 18, p = c.players[id]; if (p && played >= 4 && (!best || pace / r.value > best.pace / best.of)) best = { p, k, pace, of: r.value }; } }
    return best && best.pace / best.of > 0.8 ? { text: `${fullName(best.p)} is on pace for ${Math.round(best.pace)} ${best.k.replace(" (season)", "").toLowerCase()}. The record is ${best.of}.`, ...see(best.p) } : null;
  },
  crews(c) {
    const g = userGames(c).find((x) => !x.result), crew = g && crewFor(gameSeed(c, g));
    return crew ? { text: `${crew.referee} has your next game. ${crew.about}`, act: "Game plan", go: "plan" } : null;
  },
  creator(c) { const l = myLook(c); return { text: `${({ calm: "You are the calm one on that sideline", loud: "They can hear you in the top row", stern: "Nobody jokes on your sideline", joker: "You keep it light on that sideline" })[l.manner]}. Your look and your manner show in every game.` }; },
  press(c) {
    if (!c.pressPending) return { text: "Nobody is waiting for you. The reporters come back after your next game." };
    const f = factsOf(c), hot = c.press?.said[0];
    return f ? { text: hot?.tone === "fire" ? `They will want to talk about ${f.won ? "the win" : f.tie ? "the tie" : "the loss"}, and they have not forgotten what you said last time.` : `They will want to talk about ${f.won ? "the win over" : f.tie ? "the tie with" : "the loss to"} the ${f.foe.name}. Whatever you say will be printed.` } : null;
  },
  coach(c) { return { text: c.jobSecurity >= 70 ? `Your job is safe. The owner still wants this: ${c.goal}.` : c.jobSecurity >= 40 ? `The owner is watching. The goal is: ${c.goal}.` : `Your job is in danger. Nothing matters more than this: ${c.goal}.`, act: "Owner", go: "owner" }; },
  owner(c) {
    const club = clubOf(c), t = c.teams[c.userTeam], ticket = club.prices.ticket, fair = fairPrice(t, club.fans, "ticket");
    if (club.building) return { text: `Work on ${PLACES[club.building.what].name.toLowerCase()} finishes in ${plural(club.building.weeks, "week")}.` };
    if (ticket > fair * 1.15) return { text: `Tickets cost $${ticket} and fans think $${Math.round(fair)} is fair. Empty seats follow.` };
    const next = (Object.keys(club.built) as PlaceId[]).filter((k) => club.built[k] < TOP && upgradeCost(k, club.built[k]) <= club.cash).sort((a, b) => club.built[a] - club.built[b])[0];
    return next ? { text: `You can afford to improve ${PLACES[next].name.toLowerCase()}, for ${cash(upgradeCost(next, club.built[next]))}.` } : { text: `${cash(club.cash)} in the bank, and nothing you can build with it yet.` };
  },
  stadium(c) { const club = clubOf(c); return { text: `The town's mood is ${Math.round(club.fans)} of 100. ${club.fans >= 65 ? "This place is loud." : "Winning at home is what fills it."}`, act: "Owner", go: "owner" }; },
  staff(c) { const men = Object.values(c.teams[c.userTeam].staff ?? {}).filter((x) => !!x), w = top(men, (x) => -x!.rating), pool = w && top(c.coachPool.filter((x) => x.role === w.role), (x) => x.rating); return w && pool && pool.rating > w.rating + 4 ? { text: `${pool.name} (${pool.rating}) is available and rates higher than your ${w.role}, ${w.name} (${w.rating}).` } : w ? { text: `${w.name} is the lowest-rated man on your staff, at ${w.rating}. Nobody free is much better.` } : null; },
  auto(c) { const n = Object.values(c.auto?.jobs ?? {}).filter((x) => x === "computer").length; return { text: n ? `The computer does ${plural(n, "job")} for you. Take back the ones you enjoy.` : "You do every job yourself. Hand over any that feel like chores." }; },
  playbook(c) { const n = (c.customPlays ?? []).length; return { text: n ? `${plural(n, "play")} of your own in the book. Test one against three looks before you call it in a game.` : "You have not drawn a play yet. Start from one you like and change a single route." }; },
  rules(c) { const g = last(c), s = g && myScore(c, g); return s && Math.abs(s[0] - s[1]) >= 24 ? { text: `Your last game was decided by ${Math.abs(s[0] - s[1])}. The sliders here make games closer.` } : null; },
  recap(c) { const p = mine(c).filter((x) => x.contract.years.length <= 1).length; return { text: `${plural(p, "player")} could leave this summer. Next season starts there.`, act: "Contracts", go: "contracts" }; },
  god(c) { return c.god?.edits ? { text: `${plural(c.god.edits, "change")} so far. During a game, the God button in the controls changes the score, the clock and the weather.` } : { text: "Many at once changes a whole team or league. During a game, look for the God button in the controls." }; },
  playoffs: (c) => playoff(c), playoffgames: (c) => playoff(c), road: (c) => playoff(c),
  playoffleaders: (c) => NOTES.leaders(c),
  team() { return { text: "Rosters, depth and results of any club are open here. Know who you play before they know you.", act: "Matchup", go: "gameday" }; },
  leagues(c) { const n = c.ladder?.up?.college.length ?? 0; return c.ladder ? { text: n ? `${plural(n, "college senior")} will be in your next draft. Follow them while they still play for somebody else.` : "The other leagues play every week too. Their best seniors are the ones you will see next summer." } : { text: "This career was started before the other leagues were played. A new one has all three." }; },
  coachbook(c) { const l = c.ladder; return l ? { text: l.book.length ? `${plural(l.book.length, "season")} in the book, and a reputation of ${Math.round(l.rep)}. Winning more than people expect is what moves it.` : `Your reputation starts at ${Math.round(l.rep)}. Win more than people expect and better jobs come looking.` } : { text: "Your seasons are listed here as you play them. Trophies stay with you wherever you go.", act: "History", go: "history" }; },
  jobs(c) { const n = c.ladder?.offers.length ?? 0; return { text: n ? `${plural(n, "team")} would hire you today. The offers are gone when the new season starts.` : "Nobody has called. Offers come after a season, to coaches who did better than their team should have." }; },
  recruits(c) { const l = c.teams[c.userTeam].level, left = l ? placesLeft(c) : 0, out = l ? offersOut(c) : 0, need = l ? needsOf(c, c.userTeam)[0] : undefined; return l ? { text: `${plural(left, "place")} left and ${plural(out, "offer")} out. ${need ? `You are thinnest at ${need}, so start there.` : "Take the best man on the list."}` } : null; },
  transfers(c) { const need = c.teams[c.userTeam].level ? needsOf(c, c.userTeam)[0] : undefined; return c.teams[c.userTeam].level ? { text: `Men who want to play now are quicker help than freshmen.${need ? ` You need one at ${need} most.` : ""}` } : null; },
};
function playoff(c: Career): Note | null {
  const g = focusGame(c);
  if (!g || g.result || !g.round) return null;
  const o = oppOf(c, g), before = c.schedule.filter((x) => x.result && [x.home, x.away].includes(c.userTeam) && [x.home, x.away].includes(o.id)).at(-1), s = before && myScore(c, before);
  return { text: s ? `You met the ${o.name} in week ${before.week} and ${s[0] > s[1] ? "won" : s[0] < s[1] ? "lost" : "tied"} ${s[0]}-${s[1]}. Lose this one and the season is over.` : `You have not seen the ${o.name} this year. Learn them before the ${roundLabel(g)}.`, act: "Game plan", go: "plan" };
}
export const HAS_NOTE = Object.keys(NOTES);
/** What to say on a screen, or null. Advice is never worth breaking a screen over. */
export function noteFor(c: Career, screen: string): Note | null {
  try { return NOTES[screen]?.(c) ?? null; } catch { return null; }
}
