/** What the people on the air know about you. Every line is something that happened in this life; the same one is not told twice in a game. */
import { hashSeed } from "../gmRandom";
import { FINDS, ability } from "./abilities";
import { overallOf } from "./growth";
import { isBig, man, myTeam, ORIGINS, race, starts, teamWord, type Life } from "./life";
import { COLLEGES } from "./schools";
import { recordOf } from "./world";

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
export function tales(l: Life): string[] {
  const p = man(l), out: string[] = [], c = l.world!, foe = c.schedule.find((g) => g.week === c.week && (g.home === c.userTeam || g.away === c.userTeam)), them = foe && c.teams[foe.home === c.userTeam ? foe.away : foe.home], recent = l.grades.slice(-3), hs = l.book.find((b) => b.chapter === "hs"), last = l.book.at(-1);
  if (l.origin === "famous") out.push(`Everybody knew his name before they knew him. He has been answering for that since ${l.school.name}.`);
  if (l.origin === "small") out.push(`${l.school.name} has one traffic light. Tonight somebody has turned a television round to face the street.`);
  if (l.origin === "coachkid") out.push("His father drew plays on napkins. He could read a coverage before he could drive.");
  if (l.origin === "late") out.push("Nobody wanted a second look at him at fifteen. He has kept a list.");
  if (l.origin === "moved") out.push("He changed schools without knowing one name in the huddle. He learned them all in a night.");
  if (l.origin === "two") out.push("He gave up another sport for this one, and you still see it in his feet.");
  if (l.chapter !== "hs" && hs) out.push(`At ${l.school.name} they went ${hs.record.join("-")} with him${l.titles.some((t) => t.startsWith("State")) ? " and won the state" : ""}. His old coach still has the first helmet.`);
  if (l.chapter === "pro" && l.college) out.push(`He played his college football at ${COLLEGES[l.college.id].name}${l.college.moved ? ", and he went there on his own two feet" : ""}.`);
  if (l.drafted && l.chapter === "pro") {
    const d = l.drafted, by = them && d.passed.includes(them.id);
    if (by) out.push(`${them.city} was on the phone about him on draft night, and hung up. He has not said a word about it this week.`);
    out.push(d.pick ? `Pick number ${d.pick}, in round ${d.round}. ${d.passed.length ? `${n(d.passed.length, "club")} looked at him and looked away.` : ""}`.trim() : "Seven rounds went by without his name. Look where he is standing.");
  }
  if (recent.length === 3) { const a = Math.round(recent.reduce((x, y) => x + y, 0) / 3); if (a >= 78) out.push(`Three games in a row he has been the best man on the field. That is not luck any more.`); else if (a < 58) out.push("Three hard weeks. He was the last one out of the building on Thursday."); }
  const m = l.moments.find((x) => x.year === l.year);
  if (m) out.push(`${m.text}, ${m.when}, against ${m.against}. They are still showing that one.`);
  if (last && l.chapter === last.chapter && last.games) out.push(`Last season: ${last.line.pTd} touchdowns, ${last.line.pInt} picked off, and ${last.record.join("-")}.`);
  const kept = l.vows.find((v) => v.kept !== undefined);
  if (kept) out.push(kept.kept ? `They told him: ${kept.text.toLowerCase()}. They kept it.` : `They told him: ${kept.text.toLowerCase()}. He remembers.`);
  if (l.did.includes("throw")) out.push("He stayed after practice this week, with his receivers and a speaker, until somebody turned the lights off.");
  if (l.did.includes("film")) out.push("He asked for the film on Monday and gave it back on Friday with notes on it.");
  if (l.did.includes("town")) out.push("He was with the little ones on Saturday morning. No cameras. Somebody's father told us.");
  if (l.energy < 45) out.push("Look at how he gets up. That body has been through a week.");
  if (l.chapter === "college" || l.chapter === "pro") { const x = race(l); if (starts(l) && x.me - x.him < 3) out.push(`${x.name} is one bad afternoon away from this job, and both of them know it.`); }
  const best = Math.max(p.attrs.thp, p.attrs.tas, p.attrs.tam, p.attrs.tad, p.attrs.awr);
  if (best > 99) out.push("There are things he does now that nobody has a number for.");
  for (const f of FINDS) if ((l.deeds[f.deed] ?? 0) >= f.need && p.abilities?.some((id) => id.startsWith(f.id))) { out.push(`${ability(f.id)!.name}, they call it. ${n(l.deeds[f.deed] ?? 0, "time")} he has done it now.`.replace(/(\d+) times? he has done it now/, (_x, d: string) => `${d} ${f.how} so far`)); break; }
  if (l.signature) out.push(`They have a name for it: ${l.signature.name}.`);
  if (l.rings) out.push(`${n(l.rings, "ring")}. He keeps ${l.rings === 1 ? "it" : "them"} in his locker, not at home.`);
  if (l.deals.length) out.push(`You have seen him with ${l.deals[0].brand}. He is better at this.`);
  const [w, x] = recordOf(c, c.userTeam);
  if (w + x >= 3) out.push(`${teamWord(myTeam(l))} are ${w}-${x}, and they go as he goes.`);
  // A different order every week.
  return out.map((t, i) => ({ t, k: hashSeed(l.seed, l.year, l.week, i) })).sort((a, b) => a.k - b.k).map((q) => q.t);
}
export const headline = (l: Life): { title: string; text: string } => {
  const all = tales(l), p = man(l);
  return { title: isBig(l) ? "The biggest one yet" : l.chapter === "hs" ? ORIGINS[l.origin].name : l.chapter === "college" ? (p.yrs === 0 && l.grades.length < 1 ? "First start" : "The man to watch") : overallOf(p) >= 90 ? "The best there is" : l.book.filter((b) => b.chapter === "pro").length ? "The quarterback" : "The rookie", text: all[0] ?? "Watch number " + p.num + "." };
};
