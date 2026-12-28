/** Read-only views of the career for the menus. Nothing here changes the career or makes anything up. */
import { BOWL, groupName, LEVEL } from "../gmWords";
import { conferenceTable } from "../ladder/season";
import { offersOut, placesLeft } from "../ladder/recruit";
import {
  lastWeek, rosterLimit, askingSalary, askingYears, capSpace, deadMoney, findPick, freeAgents, gamesThisWeek, leaders, OFFSEASON, payroll, phaseName, summerOf, playoffSeedMap, pressTopic, PRESS_CHOICES, rosterCounts,
  gameSeed, severityOf, tradeWindowOpen, TRADE_DEADLINE_WEEK, userGame, userTeam, weekLabel,
} from "../gmCareer";
import { staffOwns } from "../gmAuto";
import { currentPick, pickLabel, SCOUT_COST, teamNeeds } from "../gmDraft";
import { computeStandings, CONF_NAMES, DIV_NAMES, divisionOrder, recordText, SLOT_STARTERS, starters, teamPlayers, teamRating } from "../gmLeague";
import { pickedSky, pickWeather } from "../gmEngine";
import { capHit, fullName, ovr, POS_GROUP } from "../gmPlayers";
import { validateRules } from "../gmRules";
import { dayNote, dayOf } from "../gmSky";
import { clockWords, kickoffAt } from "../gmSun";
import { analyzeTrade } from "../gmTrade";
import { refusesTeam } from "../gmNegotiate";
import type { Career, DepthSlot, InboxItem, Player, Pos, ScheduledGame, Standing, Team, TradeOffer } from "../gmTypes";
import { newsFeed, undraftedWindow, type NewsItem } from "../gmLiving";
import { askedThisWeek, decisionsForWeek, holdoutAsk, isHoldout, moodOf, readyToGrow, type Decision } from "./living";

export const ROUND_NAME: Record<NonNullable<ScheduledGame["round"]>, string> = { get WC() { return LEVEL === "pro" ? "Wild Card" : "First round"; }, get DIV() { return LEVEL === "pro" ? "Divisional round" : "Quarterfinal"; }, get CONF() { return LEVEL === "pro" ? "Conference championship" : "Semifinal"; }, get BOWL() { return BOWL; } };
export const roundLabel = (g: ScheduledGame) => g.special ?? (g.round ? ROUND_NAME[g.round] : `Week ${g.week}`);
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A team without a salary cap has 10,000 to spend, which is not a figure worth printing. */
export const cash = (m: number) => m >= 9000 ? "No limit" : `${m < 0 ? "-" : ""}$${Math.abs(m).toFixed(1)}M`;
export const isOffseason = (c: Career) => OFFSEASON.includes(c.phase);

/** Standings are asked for by many parts of one screen, so the last answer is kept until a result changes. */
let stKey = "";
let stVal: Record<number, Standing> = {};
let stFor: Career["schedule"] | null = null;
export function table(c: Career): Record<number, Standing> {
  const key = `${c.year}|${c.schedule.length}|${c.schedule.reduce((s, g) => s + (g.result ? 1 : 0), 0)}`;
  if (stFor !== c.schedule || key !== stKey) { stFor = c.schedule; stKey = key; stVal = computeStandings(c.teams, c.schedule); }
  return stVal;
}
export const recordOf = (c: Career, id: number) => recordText(table(c)[id]);

export const userGames = (c: Career) => c.schedule.filter((g) => g.home === c.userTeam || g.away === c.userTeam).sort((a, b) => a.week - b.week);
export const oppOf = (c: Career, g: ScheduledGame): Team => c.teams[g.home === c.userTeam ? g.away : g.home];
/** [yours, theirs], or null before the game. */
export function myScore(c: Career, g: ScheduledGame): [number, number] | null {
  if (!g.result) return null;
  const [h, a] = g.result.score;
  return g.home === c.userTeam ? [h, a] : [a, h];
}
export const outcome = (s: [number, number]) => (s[0] > s[1] ? "W" : s[0] < s[1] ? "L" : "T");

/** The game the Gameday screen opens on: this week's, else the next unplayed one, else the last. */
export function focusGame(c: Career): ScheduledGame | null {
  if (c.phase !== "regular" && c.phase !== "playoffs") return null;
  const list = userGames(c);
  return userGame(c) ?? list.find((g) => !g.result && g.week >= c.week) ?? list[list.length - 1] ?? null;
}

export function divisionPlace(c: Career, id = c.userTeam) {
  const t = c.teams[id];
  if (c.level === "college" && t.conf === 0) { const order = conferenceTable(c); return { place: order.indexOf(id) + 1, order, name: groupName(t) }; }
  const order = divisionOrder(t.conf, t.div, c.teams, table(c), c.schedule, c.seed);
  return { place: order.indexOf(id) + 1, order, name: c.level ? groupName(t) : `${CONF_NAMES[t.conf].replace(" Conference", "")} ${DIV_NAMES[t.div]}` };
}

/** One line on why a game matters, from the standings and the bracket. */
export function whyItMatters(c: Career, g: ScheduledGame): string {
  const me = userTeam(c), them = oppOf(c, g);
  const st = table(c);
  const played = st[me.id].w + st[me.id].l + st[me.id].t;
  if (g.result) {
    const s = myScore(c, g)!;
    return s[0] > s[1] ? `You beat the ${them.name} by ${s[0] - s[1]}.` : s[0] < s[1] ? `The ${them.name} won it by ${s[1] - s[0]}.` : `It ended level with the ${them.name}.`;
  }
  if (g.round === "BOWL") return "One game for the title. Win it and the banner hangs in your stadium.";
  if (g.special) return g.week === 19 ? "The winner is champion of the conference, and closer to the playoff." : "A trophy, a trip, and the last game for your seniors.";
  if (g.round) return "Lose and your season is over. Win and you play next week.";
  const d = divisionPlace(c);
  if (them.conf === me.conf && them.div === me.div) {
    const lead = c.teams[d.order[0]];
    if (played === 0) return `${c.level === "college" ? "A conference" : c.level ? "A district" : "A division"} game: it counts twice when the ${d.name} is tied.`;
    const gap = Math.abs((st[lead.id].w - st[me.id].w + st[me.id].l - st[lead.id].l) / 2);
    if (them.id === lead.id && gap === 0) return `You and the ${them.name} have the same record at the top of the ${d.name}.`;
    if (them.id === lead.id) return `The ${them.name} lead the ${d.name} by ${plural(gap, "game")}. Win and you close on them.`;
    if (lead.id === me.id) return `You lead the ${d.name}. The ${them.name} are trying to catch you.`;
    return `${/^[AEIOU]/.test(d.name) ? "An" : "A"} ${d.name} game against the ${them.name}, and ${c.level === "college" ? "conference" : c.level ? "district" : "division"} record breaks ties.`;
  }
  if (played >= 8 && c.level !== "college") {
    const seeds = playoffSeedMap(c);
    if (seeds[me.id]) return `You hold the ${ordinal(seeds[me.id])} seed in your conference. A loss could let someone past.`;
    return them.conf === me.conf ? `You are outside the playoff field and the ${them.name} are in your conference.` : "You are outside the playoff field. Every loss from here costs more.";
  }
  const s = st[me.id].streak;
  if (s >= 2) return `You have won ${s} in a row.`;
  if (s <= -2) return `You have lost ${-s} in a row.`;
  const a = teamRating(me, c.players).ovr, b = teamRating(them, c.players).ovr;
  return a > b + 2 ? `You are rated ${a - b} points higher than the ${them.name}.` : b > a + 2 ? `The ${them.name} are rated ${b - a} points higher than you.` : `Two evenly rated teams: ${a} against ${b}.`;
}

export interface Duel { mine: Player; theirs: Player; text: string }
/** The one-on-one with the most at stake: your side's best against the man across from him. */
export function keyMatchup(c: Career, g: ScheduledGame): Duel | null {
  const me = userTeam(c), them = oppOf(c, g);
  const top = (t: Team, slots: DepthSlot[]) => slots.flatMap((s) => starters(t, s, c.players)).sort((a, b) => ovr(b) - ovr(a))[0];
  const pairs: Array<[DepthSlot[], DepthSlot[], string]> = [
    [["WR"], ["CB"], "on the outside"], [["LT", "RT"], ["LE", "RE"], "off the edge"], [["RB"], ["MLB"], "in the run game"], [["TE"], ["SS"], "over the middle"], [["C", "LG", "RG"], ["DT"], "in the trenches"],
  ];
  let best: Duel | null = null, v = -1;
  for (const [o, d, where] of pairs) for (const flip of [false, true]) {
    const mine = top(me, flip ? d : o), theirs = top(them, flip ? o : d);
    if (!mine || !theirs) continue;
    const score = ovr(mine) + ovr(theirs);
    if (score > v) {
      v = score;
      const diff = ovr(mine) - ovr(theirs);
      best = { mine, theirs, text: `${mine.last} (${ovr(mine)}) against ${theirs.last} (${ovr(theirs)}) ${where}. ${diff > 1 ? "The edge is yours." : diff < -1 ? "The edge is theirs." : "Nothing between them."}` };
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// News

export type NewsKind = "team" | "league" | "trades" | "draft" | "injuries";
export const NEWS_FILTERS: Array<[NewsKind | "all", string]> = [["all", "Everything"], ["team", "My team"], ["league", "League"], ["trades", "Trades"], ["draft", "Draft"], ["injuries", "Injuries"]];
export interface Story {
  id: string;
  kind: NewsKind;
  when: string;
  from: string;
  title: string;
  body: string;
  unread: boolean;
  /** The message behind it, when it is one. */
  mail?: InboxItem;
  playerId?: number;
  game?: ScheduledGame;
  /** Route that shows more. */
  go?: string;
}

const named = new Map<string, number | undefined>();
function playerIn(c: Career, m: InboxItem): number | undefined {
  const key = `${c.seed}|${c.slot}|${m.id}`;
  if (!named.has(key)) {
    const text = `${m.subject} ${m.body}`;
    const all = Object.values(c.players);
    named.set(key, (all.find((p) => p.teamId === c.userTeam && text.includes(fullName(p))) ?? all.find((p) => text.includes(fullName(p))))?.id);
  }
  const id = named.get(key);
  return id !== undefined && c.players[id] ? id : undefined;
}
const FEED_KIND: Partial<Record<NewsItem["kind"], NewsKind>> = { trade: "trades", demand: "trades", injury: "injuries", wear: "injuries", rookie: "draft" };
/** News that the inbox or the scores already tell in their own words. */
const told = (n: NewsItem, c: Career, mail: Set<string>) =>
  n.kind === "game" || ((n.kind === "injury" || n.kind === "wear" || n.kind === "holdout") && n.teamId === c.userTeam && / hurt$|breaks down|holds out/.test(n.title)) || mail.has(n.body);

const mailKind = (m: InboxItem): NewsKind =>
  m.kind === "injury" ? "injuries" : m.kind === "trade" || /^Trade/.test(m.subject) ? "trades" : /draft|combine|scout/i.test(`${m.from} ${m.subject}`) ? "draft" : m.kind === "news" && /League office|Sports Network|Hall/.test(m.from) || m.kind === "media" ? "league" : "team";

/** Every story: messages, what happened around the league, finished games and draft picks. Newest first within each group. */
export function stories(c: Career): Story[] {
  const out: Story[] = c.inbox.map((m) => {
    const kind = mailKind(m);
    return { id: `m${m.id}`, kind, when: m.week, from: m.from, title: m.subject, body: m.body, unread: !m.read, mail: m, playerId: playerIn(c, m), go: kind === "trades" && m.tradeId !== undefined && c.offers.some((o) => o.id === m.tradeId) ? "trades" : m.kind === "owner" ? "coach" : kind === "draft" ? "draft" : undefined };
  });
  const mail = new Set(c.inbox.map((m) => m.body));
  const feed: Story[] = newsFeed(c).filter((n) => !told(n, c, mail)).map((n) => ({
    id: `n${n.id}`, kind: FEED_KIND[n.kind] ?? (n.teamId !== undefined && n.teamId !== c.userTeam ? "league" : "team"), when: n.week, title: n.title, body: n.body, unread: false,
    from: { decision: "Your call", talk: "Locker room", goal: "Locker room", captain: "Locker room", growth: "Locker room", holdout: "Contracts", demand: "Trade desk", trade: "Trade desk", injury: "Team doctor", wear: "Team doctor", ability: "Coaching staff", coach: "Coaching news", rookie: "Undrafted", game: "Final", story: "The story" }[n.kind],
    playerId: n.playerId !== undefined && c.players[n.playerId] ? n.playerId : undefined, game: n.gameId !== undefined ? c.schedule.find((g) => g.id === n.gameId && g.result) : undefined,
    go: n.kind === "rookie" && undraftedWindow(c).length ? "fa" : n.kind === "coach" && n.teamId === c.userTeam ? "staff" : undefined,
  }));
  const recent = c.schedule.filter((g) => g.result && g.week >= c.week - 1).sort((a, b) => b.week - a.week || Math.abs(a.result!.score[0] - a.result!.score[1]) - Math.abs(b.result!.score[0] - b.result!.score[1]));
  const finals: Story[] = recent.map((g) => {
    const [h, a] = g.result!.score;
    const w = h >= a ? g.home : g.away, l = w === g.home ? g.away : g.home;
    const mvp = g.result!.mvp !== null ? c.players[g.result!.mvp] : undefined;
    const hi = Math.max(h, a), lo = Math.min(h, a);
    return {
      id: `g${c.year}-${g.id}`, kind: g.home === c.userTeam || g.away === c.userTeam ? "team" : "league", when: `${c.year} ${roundLabel(g)}`, from: "Final", unread: false, game: g, playerId: mvp?.id,
      title: h === a ? `${c.teams[g.away].name} and ${c.teams[g.home].name} tie ${h}-${a}` : `${c.teams[w].name} ${hi - lo <= 3 ? "edge" : hi - lo >= 21 ? "rout" : "beat"} ${c.teams[l].name} ${hi}-${lo}`,
      body: `${g.result!.ot ? "Decided in overtime. " : ""}${mvp ? `Player of the game: ${mvp.pos} ${fullName(mvp)}.` : `At ${c.teams[g.home].stadium}.`}`,
    };
  });
  const picks: Story[] = c.picks.filter((p) => p.year === c.year && p.playerId !== undefined && c.players[p.playerId] && (p.round === 1 || p.owner === c.userTeam)).sort((a, b) => b.overall! - a.overall!).map((p) => ({
    id: `d${p.year}-${p.overall}`, kind: "draft", when: `${p.year} Draft`, from: `Round ${p.round}, pick ${p.overall}`, title: `${c.teams[p.owner].name} draft ${c.players[p.playerId!].pos} ${fullName(c.players[p.playerId!])}`, body: `Out of ${c.players[p.playerId!].college}.`, unread: false, playerId: p.playerId,
  }));
  return [...out.slice(0, 6), ...feed.slice(0, 10), ...finals, ...picks, ...out.slice(6), ...feed.slice(10)];
}

/** The one new story worth breaking into the screen for, or null on an ordinary week. */
export function breakingStory(c: Career, since: number): Story | null {
  const big = (s: Story) => {
    const m = s.mail!;
    if (m.kind === "trade") return 4;
    if (m.kind === "injury") { const p = s.playerId !== undefined ? c.players[s.playerId] : undefined; return p?.injury && p.injury.weeks >= 3 ? 3 : 0; }
    if (/is holding out|asks for a trade/.test(m.subject)) return 5;
    if (/sign |trade for|retires|Hall|deadline|berth|hired away|becomes a Superstar/i.test(m.subject)) return 2;
    return m.kind === "owner" ? 1 : 0;
  };
  return stories(c).filter((s) => s.mail && s.mail.id > since).map((s) => ({ s, w: big(s) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w)[0]?.s ?? null;
}

export interface Headline { id: string; text: string; tag: string; hot?: boolean }
/** Short lines for the ticker. */
export function headlines(c: Career): Headline[] {
  const list: Headline[] = [];
  const news = stories(c);
  for (const s of news.filter((x) => x.unread).slice(0, 4)) list.push({ id: s.id, text: s.title, tag: s.from, hot: true });
  for (const s of news.filter((x) => /^n/.test(x.id) && x.kind !== "team").slice(0, 4)) list.push({ id: s.id, text: s.title, tag: s.from });
  for (const s of news.filter((x) => /^g/.test(x.id)).slice(0, 8)) list.push({ id: s.id, text: s.title, tag: "Final" });
  if (c.phase === "regular" || c.phase === "playoffs") for (const [k, label] of [["pYds", "Passing"], ["rYds", "Rushing"], ["recYds", "Receiving"], ["sck", "Sacks"]] as const) {
    const top = leaders(c, k, 1)[0];
    if (top) list.push({ id: `l-${k}`, text: `${fullName(top.p)} ${top.v}${k === "sck" ? "" : " yds"}`, tag: `${label} leader` });
  }
  if (isOffseason(c) && !c.level) {
    const left = freeAgents(c).filter((p) => ovr(p) >= 74).sort((a, b) => ovr(b) - ovr(a)).slice(0, 3);
    for (const p of left) list.push({ id: `fa-${p.id}`, text: `${p.pos} ${fullName(p)} (${ovr(p)}) is still unsigned`, tag: "Free agency" });
  }
  const d = divisionPlace(c);
  if (!isOffseason(c)) list.push({ id: "div", text: d.order.map((id) => `${c.teams[id].abbr} ${recordOf(c, id)}`).join("   "), tag: d.name });
  if (list.length < 3) for (const s of news.slice(0, 4)) if (!list.some((x) => x.id === s.id)) list.push({ id: s.id, text: s.title, tag: s.from });
  return list;
}

// ---------------------------------------------------------------------------
// Week

export type CardKind = "decision" | "press" | "practice" | "trade" | "contract" | "injury" | "growth" | "phase";
export interface WeekCard {
  id: string;
  kind: CardKind;
  title: string;
  body: string;
  /** Short fact shown big on the card. */
  figure?: string;
  figureNote?: string;
  playerId?: number;
  otherId?: number;
  teamId?: number;
  offer?: TradeOffer;
  decision?: Decision;
  /** What the staff will do with it, in one sentence. Missing means only you can do it. */
  staff?: string;
  go?: string;
}

/** What the staff would answer to a trade offer: yes only when it is allowed and worth at least as much as it costs. */
export function staffOnOffer(c: Career, o: TradeOffer): { accept: boolean; give: number; get: number } {
  const a = analyzeTrade(c, o.fromTeam, o.give, o.get);
  return { accept: a.legal && a.getValue >= a.giveValue, give: Math.round(a.giveValue), get: Math.round(a.getValue) };
}

const PRACTICE_STAFF = "Balanced focus at normal intensity.";

/** What needs you now. Only real, open business: a quiet week has few cards. */
export function weekCards(c: Career): WeekCard[] {
  const out: WeekCard[] = [];
  const t = userTeam(c);
  const inSeason = !isOffseason(c);
  const roster = teamPlayers(t.id, c.players, true);
  const asked = askedThisWeek(c);
  const about = (id: number) => asked.some((a) => a.playerId === id);
  for (const d of decisionsForWeek(c)) out.push({ id: `d-${d.id}`, kind: "decision", title: d.title, body: d.body, playerId: d.playerId, otherId: d.otherId, decision: d, staff: d.staffPlan || undefined, ...figureOf(c, d) });
  // A losing streak is already on the table: the press would only ask about it again.
  if (c.pressPending && !asked.some((a) => a.kind === "losses")) {
    const s = PRESS_CHOICES[0];
    out.push({ id: "press", kind: "press", title: "The press is waiting", body: pressTopic(c), staff: `Your spokesman will credit the players: morale +${s.morale}.` });
  }
  for (const o of c.offers) {
    const p = c.players[o.give.players[0]];
    const v = staffOnOffer(c, o);
    out.push({
      id: `t-${o.id}`, kind: "trade", title: `${c.teams[o.fromTeam].city} call about ${p ? p.last : "a trade"}`, body: `They send ${sideText(c, o.get)}.`, playerId: p?.id, teamId: o.fromTeam, offer: o, figure: p ? `${ovr(p)}` : undefined, figureNote: p?.pos, go: "trades",
      staff: v.accept ? `Your staff will accept: worth ${v.get} to you against ${v.give} given up.` : `Your staff will decline: worth ${v.get} to you against ${v.give} given up.`,
    });
  }
  for (const p of roster.filter((x) => x.injury && !x.injury.ir && !isHoldout(x) && !about(x.id) && (x.injury.weeks >= 4 || severityOf(x) !== "season")).sort((a, b) => ovr(b) - ovr(a)).filter((x) => isStarter(c, x) || x.injury!.weeks >= 4).slice(0, 3)) {
    const w = p.injury!.weeks;
    out.push({
      id: `i-${p.id}-${p.injury!.name}`, kind: "injury", title: `${p.last} is hurt`, body: `${p.injury!.name}. ${isStarter(c, p) ? "He is a starter." : "He is a backup."}`, playerId: p.id, figure: `${w}`, figureNote: w === 1 ? "week out" : "weeks out",
      staff: w >= 4 && !c.level ? "Your staff will place him on injured reserve, which opens a roster spot." : "Your staff will rest him until he is healthy.",
    });
  }
  const ready = readyToGrow(c);
  if (ready.length) {
    const n = ready.reduce((a, p) => a + p.growth!, 0);
    out.push({ id: `growth-${n}`, kind: "growth", title: ready.length === 1 ? `${ready[0].last} is ready to improve` : `${ready.length} players are ready to improve`, body: "They have earned points to spend on their ratings.", playerId: ready[0].id, figure: `${n}`, figureNote: n === 1 ? "point" : "points", go: "upgrade", staff: "Your staff will spend every point on the ratings that matter most at each position." });
  }
  const hot = roster.filter((p) => !p.ps && p.contract.years.length === 1 && ovr(p) >= 74 && !refusesTeam(c, p.id) && c.negotiations?.[p.id]?.status !== "signed").sort((a, b) => ovr(b) - ovr(a));
  // The weekly decisions ask about deals until week 12. After that, a reminder every third week.
  if (hot.length && (c.phase === "resign" || (c.phase === "regular" && c.week > 12 && c.week % 3 === 1))) {
    for (const p of hot.filter((x) => !about(x.id)).slice(0, c.phase === "resign" ? 3 : 1)) {
      const ask = c.negotiations?.[p.id]?.ask ?? { years: askingYears(p), perYear: askingSalary(c, p), guar: 0.5 };
      const fits = ask.perYear - capHit(p) <= capSpace(c, t.id);
      out.push({
        id: `c-${p.id}`, kind: "contract", title: `${p.last}'s deal is running out`, body: `${p.pos}, ${ovr(p)} overall, age ${p.age}. This is the last year of his contract.`, playerId: p.id, figure: cash(ask.perYear), figureNote: "a year is his ask",
        staff: fits ? `Your staff will meet his ask: ${ask.years} years at ${cash(ask.perYear)}, ${Math.round(ask.guar * 100)}% guaranteed.` : "Your staff will wait: his ask doesn't fit under the cap.",
      });
    }
  }
  if (inSeason && !asked.length) out.push({ id: "practice", kind: "practice", title: "Set this week's practice", body: `Now: ${c.training.focus.toLowerCase()} focus, ${c.training.intensity.toLowerCase()} intensity.`, staff: `Your staff will run it: ${PRACTICE_STAFF}`, go: "practice" });
  if (!inSeason) out.push(phaseCard(c));
  return out.filter((x) => !staffOwns(c, x));
}

/** The number worth showing big on a decision. */
function figureOf(c: Career, d: Decision): { figure?: string; figureNote?: string } {
  const p = d.playerId !== undefined ? c.players[d.playerId] : undefined;
  if (!p) return {};
  if (d.kind === "wear") return { figure: `${Math.round(p.wear ?? 0)}`, figureNote: "wear out of 100" };
  if (d.kind === "injury" && p.injury) return { figure: `${p.injury.weeks}`, figureNote: p.injury.weeks === 1 ? "week out" : "weeks out" };
  if (d.kind === "holdout") return { figure: cash(holdoutAsk(c, p) ?? askingSalary(c, p)), figureNote: "a year is his price" };
  if (d.kind === "contract") return { figure: cash(askingSalary(c, p)), figureNote: "a year is his ask" };
  return { figure: `${ovr(p)}`, figureNote: p.pos };
}

export const PHASE_HELP: Record<string, string> = {
  resign: "Contracts are expiring. Re-sign, extend or tag your players before they reach free agency.",
  combine: "Spend scouting points now. Advancing posts the combine and gives every prospect a first look.",
  fa: "Free agency is open. Other clubs sign players each time you advance.",
  draft: "Seven rounds. Run it to your pick, choose from the board, or trade the pick away.",
  camp: "Training camp. Young players develop when you advance, and coaches can still be hired.",
  cutdown: "Trim to the active roster limit and up to 16 on the practice squad. Extra players are cut for you when you advance.",
};
const SCHOOL_HELP: Record<string, string> = {
  resign: "The season is over. Look back, answer anybody who has called, and spend what recruiting time is left. Your seniors leave when you move on.",
  fa: "Players from around the country want another school. Ask the ones who would help.",
  draft: "The recruits have made up their minds. Here is who is coming.",
  camp: "Summer camp. Settle who starts, and bring in better assistants.",
};
export const phaseHelp = (c: Career): string => (c.level ? SCHOOL_HELP : PHASE_HELP)[c.phase] ?? "";
function phaseCard(c: Career): WeekCard {
  const k = rosterCounts(c, c.userTeam);
  const pk = c.phase === "draft" ? currentPick(c) : null;
  const base = { id: `p-${c.phase}`, kind: "phase" as const, title: phaseName(c, c.phase), body: phaseHelp(c) };
  if (c.level) {
    const mine = teamPlayers(c.userTeam, c.players), n = (test: (p: Player) => boolean) => `${mine.filter(test).length}`;
    return c.phase === "resign" ? { ...base, figure: n((p) => p.yrs >= 4), figureNote: "seniors leaving", go: c.ladder?.offers.length ? "jobs" : "recruits" } : c.phase === "fa" ? { ...base, figure: `${freeAgents(c).length}`, figureNote: "looking for a school", go: "transfers" } : c.phase === "draft" ? { ...base, figure: n((p) => p.yrs === 0), figureNote: "new players", go: "recruits" } : { ...base, figure: n((p) => p.yrs <= 1), figureNote: "freshmen and sophomores", go: "camp" };
  }
  switch (c.phase) {
    case "resign": return { ...base, figure: `${teamPlayers(c.userTeam, c.players).filter((p) => p.contract.years.length === 1).length}`, figureNote: "expiring deals", go: "contracts" };
    case "combine": return { ...base, figure: `${Math.floor(c.scoutPoints / SCOUT_COST)}`, figureNote: "scouting trips left", go: "draft" };
    case "fa": return { ...base, figure: cash(capSpace(c, c.userTeam)), figureNote: "to spend", go: "fa" };
    case "draft": return { ...base, figure: pk ? `#${pk.overall}` : "Done", figureNote: pk ? `${c.teams[pk.owner].abbr} on the clock` : c.picks.some((p) => p.year === c.year && p.overall) ? "every pick is in" : "no picks to make this year", go: "draft" };
    case "camp": return { ...base, figure: `${teamPlayers(c.userTeam, c.players, true).filter((p) => p.yrs <= 1).length}`, figureNote: "first and second year players", go: "staff" };
    default: return { ...base, figure: `${k.active}/${rosterLimit(c)}`, figureNote: "active", go: "squad" };
  }
}

export const sideText = (c: Career, s: { players: number[]; picks: string[] }) =>
  [...s.players.filter((id) => c.players[id]).map((id) => `${c.players[id].pos} ${fullName(c.players[id])} (${ovr(c.players[id])})`), ...s.picks.map((k) => { const p = findPick(c, k); return p ? pickLabel(p, c.teams) : k; })].join(", ") || "nothing";

export function isStarter(c: Career, p: Player): boolean {
  if (p.teamId === null) return false;
  const d = c.teams[p.teamId].depth;
  for (const k in d) if ((d[k as DepthSlot] ?? []).slice(0, SLOT_STARTERS[k as DepthSlot]).includes(p.id)) return true;
  return false;
}
/** When a game starts and what the sky will do: the same day the game itself is played on. */
export function forecast(c: Career, g: ScheduledGame): { time: string; sky: string; note: string | null } {
  const seed = gameSeed(c, g), home = c.teams[g.home], mode = validateRules(c.rules).weatherMode;
  const sky = g.result?.weather ?? pickedSky(g.sky, home) ?? (mode === "dome" ? "Dome" : mode === "dynamic" || mode === "stormy" ? pickWeather(home, seed, g.week, mode === "stormy") : mode === "clear" ? "Clear" : mode === "rain" ? "Rain" : mode === "snow" ? "Snow" : "Wind");
  const day = dayOf(sky, seed, g.week);
  return { time: clockWords(kickoffAt(seed, g.week, g.round).hour), sky: day.label, note: dayNote(day) };
}
/** The starters you could least afford to lose: how far it is down to the next man at his position. */
export const thinnest = (c: Career, n = 6) => gaps(c).sort((a, b) => b.drop - a.drop || ovr(b.p) - ovr(a.p)).slice(0, n);
/** The jobs nearest to changing hands. */
export const tightest = (c: Career, n = 8) => gaps(c).filter((x) => x.next).sort((a, b) => a.drop - b.drop || ovr(b.p) - ovr(a.p)).slice(0, n);
function gaps(c: Career): Array<{ p: Player; next: Player | null; drop: number }> {
  const squad = teamPlayers(c.userTeam, c.players).filter((p) => !p.injury), first = squad.filter((p) => isStarter(c, p) && !["K", "P", "LS"].includes(p.pos)), rest = squad.filter((p) => !isStarter(c, p));
  return first.map((p) => {
    const next = rest.filter((x) => x.pos === p.pos).sort((a, b) => ovr(b) - ovr(a))[0] ?? null;
    return { p, next, drop: next ? ovr(p) - ovr(next) : 99 };
  });
}

export function slotOf(c: Career, p: Player): DepthSlot | null {
  if (p.teamId === null) return null;
  const d = c.teams[p.teamId].depth;
  let best: DepthSlot | null = null, at = 99;
  for (const k in d) { const i = (d[k as DepthSlot] ?? []).indexOf(p.id); if (i >= 0 && i < at) { at = i; best = k as DepthSlot; } }
  return best;
}

// ---------------------------------------------------------------------------
// Roster home

export interface RailItem { id: string; label: string; note: string; icon: string; /** Why it is closed. */ locked?: string; alert?: boolean }
export function railItems(c: Career): RailItem[] {
  if (c.level) {
    const t = userTeam(c), all = teamPlayers(t.id, c.players), hurt = all.filter((p) => p.injury).length, pts = readyToGrow(c).reduce((s, p) => s + p.growth!, 0), out = offersOut(c);
    return [
      { id: "upgrade", label: "Upgrade", icon: "upgrade", note: pts ? `${plural(pts, "point")} to spend` : "", alert: pts > 0, locked: pts ? undefined : "Nobody has points that can be spent yet" },
      { id: "recruits", label: "Recruiting", icon: "scout", note: c.prospects.length ? `${c.scoutPoints} hours left, ${plural(out, "offer")} out, ${plural(placesLeft(c), "place")} free` : "The next class comes with the season", alert: c.prospects.length > 0 && c.scoutPoints > 0 && !isOffseason(c) },
      { id: "depth", label: "Lineup", icon: "lineup", note: "Who starts" }, { id: "squad", label: "Roster", icon: "roster", note: `${all.length} players` },
      { id: "depth:list", label: "Depth chart", icon: "depth", note: "Order every position" },
      { id: "injuries", label: "Injuries", icon: "injury", note: hurt ? `${hurt} hurt` : "Everyone is healthy", alert: hurt > 0 },
      ...(c.level === "college" ? [{ id: "transfers", label: "Transfers", icon: "sign", note: c.phase === "fa" ? `${freeAgents(c).length} looking for a school` : "In the summer", alert: c.phase === "fa" }] : []),
      { id: "schemes", label: "Schemes", icon: "scheme", note: `${t.offScheme}, ${t.defBase}` },
    ];
  }
  const t = userTeam(c);
  const k = rosterCounts(c, t.id);
  const all = teamPlayers(t.id, c.players, true);
  const hurt = all.filter((p) => p.injury && !isHoldout(p)).length;
  const pts = readyToGrow(c).reduce((s, p) => s + p.growth!, 0);
  const out = all.filter((p) => isHoldout(p));
  const expiring = all.filter((p) => !p.ps && p.contract.years.length === 1).length;
  const holes = Object.entries(SLOT_STARTERS).filter(([s, n]) => (t.depth[s as DepthSlot] ?? []).filter((id) => { const p = c.players[id]; return p && p.teamId === t.id && !p.injury && !p.ps; }).length < n).length;
  const pk = c.phase === "draft" ? currentPick(c) : null;
  return [
    { id: "upgrade", label: "Upgrade", icon: "upgrade", note: pts ? `${plural(pts, "point")} to spend` : "", alert: pts > 0, locked: pts ? undefined : "Nobody has points that can be spent yet" },
    { id: "depth", label: "Lineup", icon: "lineup", note: holes ? `${plural(holes, "spot")} short` : "Every spot is filled", alert: holes > 0 },
    { id: "squad", label: "Roster", icon: "roster", note: `${k.active} of ${rosterLimit(c)} active` },
    { id: "contracts", label: "Contracts", icon: "contract", note: out.length ? `${out.length === 1 ? out[0].last : `${out.length} players`} holding out` : `${plural(expiring, "deal")} expiring`, alert: out.length > 0 },
    { id: "depth:list", label: "Depth chart", icon: "depth", note: "Order every position" },
    { id: "contracts:cap", label: "Cap", icon: "cap", note: capSpace(c, t.id) >= 9000 ? "No limit" : `${cash(capSpace(c, t.id))} free`, alert: capSpace(c, t.id) < 0 },
    { id: "injuries", label: "Injuries", icon: "injury", note: hurt ? `${hurt} hurt` : "Everyone is healthy", alert: hurt > 0 },
    { id: "trades", label: "Trade", icon: "trade", note: c.offers.length ? `${plural(c.offers.length, "offer")} waiting` : c.phase === "regular" ? `Open until week ${TRADE_DEADLINE_WEEK}` : "Open", alert: c.offers.length > 0, locked: tradeWindowOpen(c) ? undefined : c.phase === "playoffs" ? "Closed during the playoffs" : `Trade deadline passed in week ${TRADE_DEADLINE_WEEK}` },
    { id: "fa", label: "Free agency", icon: "sign", note: `${freeAgents(c).length} available` },
    { id: "draft", label: c.phase === "draft" ? "Draft night" : "Scouting", icon: "scout", note: pk ? `${c.teams[pk.owner].abbr} on the clock` : `${c.scoutPoints} points left`, alert: !!pk && pk.owner === c.userTeam },
    { id: "squad:ps", label: "Subs", icon: "subs", note: `${k.ps} on the practice squad` },
    { id: "schemes", label: "Schemes", icon: "scheme", note: `${t.offScheme}, ${t.defBase}` },
  ];
}

export function health(c: Career, id = c.userTeam) {
  const all = teamPlayers(id, c.players).filter((p) => !isHoldout(p));
  const ok = all.filter((p) => !p.injury).length;
  return { pct: all.length ? Math.round((ok / all.length) * 100) : 100, hurt: all.length - ok };
}
export function morale(c: Career, id = c.userTeam): number {
  const all = teamPlayers(id, c.players);
  return all.length ? Math.round(all.reduce((s, p) => s + p.morale, 0) / all.length) : 0;
}
export const moraleWord = (v: number) => (v >= 80 ? "Happy" : v >= 60 ? "Content" : v >= 40 ? "Uneasy" : "Unhappy");

const GROUPS = ["QB", "RB", "WR", "OL", "DL", "LB", "DB", "ST"] as const;
export const GROUP_LABEL: Record<string, string> = { QB: "Quarterback", RB: "Backs", WR: "Receivers", OL: "Offensive line", DL: "Defensive line", LB: "Linebackers", DB: "Secondary", ST: "Specialists" };
export function capBreakdown(c: Career) {
  const by: Record<string, number> = {};
  for (const p of teamPlayers(c.userTeam, c.players, true)) by[POS_GROUP[p.pos]] = (by[POS_GROUP[p.pos]] ?? 0) + (p.ps ? Math.min(capHit(p), 0.25) : capHit(p));
  return { groups: GROUPS.map((g) => ({ g, v: by[g] ?? 0 })).sort((a, b) => b.v - a.v), dead: deadMoney(c, c.userTeam), used: payroll(c, c.userTeam), free: capSpace(c, c.userTeam), cap: c.cap };
}

export interface MoodCard { p: Player; value: number; word: string; why: string }
/** The players whose mood matters most: good and unsettled first. */
export function moodWatch(c: Career, n = 4): MoodCard[] {
  const weight = (p: Player, mood: number) => Math.max(0, ovr(p) - 60) * (POS_GROUP[p.pos] === "ST" ? 0.3 : 1) * (110 - mood) * (p.contract.years.length === 1 ? 1.4 : 1);
  return teamPlayers(c.userTeam, c.players)
    .sort((a, b) => weight(b, b.morale) - weight(a, a.morale) || a.id - b.id)
    // Reading a mood looks at the whole table, so only the likely ones are read.
    .slice(0, n * 4)
    .map((p) => { const m = moodOf(c, p); return { p, value: m.value, word: m.label, why: [m.reason, m.wants].filter(Boolean).join(" ") }; })
    .sort((a, b) => weight(b.p, b.value) - weight(a.p, a.value) || a.p.id - b.p.id)
    .slice(0, n);
}

export const openTalks = (c: Career) => Object.values(c.negotiations ?? {}).filter((n) => n.status === "open" && c.players[n.playerId] && n.round > 0);

// ---------------------------------------------------------------------------
// Grades

export const gradeLetter = (v: number) => (v >= 86 ? "A+" : v >= 82 ? "A" : v >= 78 ? "B+" : v >= 74 ? "B" : v >= 70 ? "C+" : v >= 65 ? "C" : v >= 59 ? "D" : "F");
/** Average of the healthy starters at a slot. */
export function slotRating(t: Team, slot: DepthSlot, players: Career["players"]): number {
  const s = starters(t, slot, players);
  return s.length ? s.reduce((a, p) => a + ovr(p), 0) / s.length : 0;
}
export type Tier = "bronze" | "silver" | "gold";
export const tierOf = (v: number): Tier => (v >= 85 ? "gold" : v >= 75 ? "silver" : "bronze");

/** Skill groups for the player page: plain averages of the ratings listed. */
export function skillGroups(p: Player): Array<{ label: string; value: number }> {
  const a = p.attrs;
  const avg = (...v: number[]) => Math.round(v.reduce((s, x) => s + x, 0) / v.length);
  const G: Record<string, Array<[string, number]>> = {
    QB: [["Arm", a.thp], ["Accuracy", avg(a.tas, a.tam, a.tad)], ["Mobility", avg(a.spd, a.agi)], ["Mind", a.awr]],
    RB: [["Burst", avg(a.spd, a.agi)], ["Power", a.str], ["Vision", a.bcv], ["Hands", a.cat]],
    WR: [["Speed", avg(a.spd, a.agi)], ["Routes", a.rte], ["Hands", a.cat], ["Mind", a.awr]],
    OL: [["Pass block", a.pbk], ["Run block", a.rbk], ["Power", a.str], ["Mind", a.awr]],
    DL: [["Pass rush", a.prs], ["Power", a.str], ["Tackling", a.tak], ["Speed", avg(a.spd, a.agi)]],
    LB: [["Tackling", a.tak], ["Coverage", avg(a.mcv, a.zcv)], ["Pass rush", a.prs], ["Mind", a.awr]],
    DB: [["Man cover", a.mcv], ["Zone cover", a.zcv], ["Speed", avg(a.spd, a.agi)], ["Tackling", a.tak]],
    ST: [["Power", a.kpw], ["Accuracy", a.kac], ["Mind", a.awr]],
  };
  return (p.pos === "TE" ? [["Hands", a.cat], ["Routes", a.rte], ["Blocking", avg(a.rbk, a.pbk)], ["Speed", a.spd]] as Array<[string, number]> : G[POS_GROUP[p.pos]]).map(([label, value]) => ({ label, value }));
}

// ---------------------------------------------------------------------------
// Finder

export interface Finding { id: string; label: string; note: string; kind: "Screen" | "Player" | "Team" | "Action"; run: { go?: string; player?: number; action?: string } }
export function findPeople(c: Career, q: string, limit = 24): Finding[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  const hits: Array<{ f: Finding; w: number }> = [];
  const board = new Set(c.prospects.map((p) => p.playerId));
  for (const p of Object.values(c.players)) {
    const name = fullName(p).toLowerCase();
    const at = name.indexOf(needle);
    const byNum = `#${p.num}` === needle && p.teamId === c.userTeam;
    if (at < 0 && !byNum) continue;
    const where = board.has(p.id) ? (c.level ? "recruit" : "draft prospect") : p.retired ? "retired" : p.teamId === null ? "free agent" : c.teams[p.teamId].abbr;
    // Prospects open their board, so finding one never shows what scouting has not.
    hits.push({ f: { id: `p${p.id}`, kind: "Player", label: fullName(p), note: `${p.pos}, ${where}`, run: board.has(p.id) ? { go: `draft:${p.id}` } : { player: p.id } }, w: (p.teamId === c.userTeam ? 1000 : 0) + (at === 0 || name[at - 1] === " " ? 200 : 0) + (board.has(p.id) ? 0 : ovr(p)) });
  }
  return hits.sort((a, b) => b.w - a.w).slice(0, limit).map((x) => x.f);
}
export function findTeams(c: Career, q: string): Finding[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  return c.teams.filter((t) => t.id !== c.userTeam && `${t.city} ${t.name} ${t.abbr}`.toLowerCase().includes(needle)).map((t) => ({ id: `t${t.id}`, kind: "Team", label: `${t.city} ${t.name}`, note: c.level ? recordOf(c, t.id) : `${recordOf(c, t.id)}, open the trade table with them`, run: { go: `trades:${t.id}` } }));
}

export const thisWeekGames = (c: Career) => (isOffseason(c) ? [] : gamesThisWeek(c));
export const advanceLabel = (c: Career): string => {
  if (c.phase === "regular") return c.week >= lastWeek(c) ? (c.level === "college" ? "Advance to championship week" : "Advance to the playoffs") : `Advance to week ${c.week + 1}`;
  if (c.phase === "playoffs") return c.week >= 22 ? "Finish the season" : "Advance to the next round";
  const summer = summerOf(c);
  if (c.phase === summer[summer.length - 1]) return "Start the season";
  return `Advance to ${phaseName(c, summer[summer.indexOf(c.phase) + 1]).toLowerCase()}`;
};
export { teamNeeds, weekLabel };
export type { Pos };
