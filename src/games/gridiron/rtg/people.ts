/**
 * The people round you. Each has a mood, a memory and something they want. A talk is short: one thing they say, and three or four things
 * you can answer. What they bring up comes from what happened, and what you said comes back later.
 */
import { clamp, hashSeed } from "../gmRandom";
import type { Life } from "./life";

export type Who = "coach" | "teach" | "caller" | "agent" | "wideout" | "rival" | "home" | "doctor" | "school" | "press" | "town" | "friend";
export interface Person { who: Who; name: string; role: string; mood: number; /** Things they have not forgotten. */ keeps: Array<{ year: number; week: number; what: string }>; /** Last week you talked. */ seen: number }
export interface Effect { mood?: number; energy?: number; composure?: number; skill?: number; mind?: number; body?: number; cash?: number; fans?: number; regard?: number; study?: number; trust?: number; chem?: number }
export interface Answer { say: string; back: string; does: Effect; keep?: string }
export interface Talk { who: Who; line: string; answers: Answer[] }

export const ROLES: Record<Who, string> = { coach: "Head coach", teach: "Quarterbacks coach", caller: "Coordinator", agent: "Agent", wideout: "Your first receiver", rival: "The other quarterback", home: "Home", doctor: "Trainer", school: "Teacher", press: "Reporter", town: "The town", friend: "Oldest friend" };
export const MATTERS: Record<Who, string> = { coach: "Snaps, and how much of the plan is yours", teach: "How fast you learn", caller: "Which plays are called for you", agent: "Offers, sponsors and what clubs hear", wideout: "Timing with him", rival: "How hard he pushes you", home: "Composure and energy", doctor: "Wear, and how honest your body is with you", school: "Whether you may play", press: "Fans, and what clubs read", town: "Your name", friend: "Composure, and sometimes your money" };

interface Seen { won: boolean | null; grade: number; energy: number; study: number; picks: number; yards: number; cash: number; fans: number; streak: number; big: boolean; starter: boolean; week: number; last: string | null; mood: number; hs: boolean; pro: boolean; rivalWeek: boolean; opp: string; wideout: string; rival: string }
interface Topic { who: Who; when?: (s: Seen) => boolean; line: (s: Seen) => string; answers: Answer[] }
const A = (say: string, back: string, does: Effect, keep?: string): Answer => ({ say, back, does, ...(keep ? { keep } : {}) });
const TOPICS: Topic[] = [
  { who: "coach", when: (s) => s.won === true && s.grade >= 80, line: (s) => `I watched it twice. You ran that huddle like you own it. What do you want more of against ${s.opp}?`, answers: [A("Let me change plays at the line.", "We will put two more checks in. Do not make me regret it.", { trust: 5, mood: 2 }, "asked for checks at the line"), A("More for the line. They earned it.", "That is the right answer, and you know it.", { mood: 5, regard: 1 }), A("Nothing. I liked the plan.", "Good. It stays, then.", { mood: 3, trust: 2 })] },
  { who: "coach", when: (s) => s.won === false && s.picks > 0, line: (s) => `${s.picks === 1 ? "That throw" : "Those throws"}. Tell me what you saw.`, answers: [A("I saw what I wanted to see. My fault.", "Say that to the room and they will follow you anywhere.", { trust: 5, mood: 4, mind: 1 }, "owned a bad throw"), A("The route was short.", "Maybe. I asked what you saw.", { trust: -3, mood: -3, chem: -4 }, "blamed a receiver"), A("Show me on film. All of it.", "Six in the morning. Bring coffee.", { mind: 3, energy: -5, trust: 3 })] },
  { who: "coach", when: (s) => s.won === false, line: () => "Nobody in here likes how that felt. What do I tell them?", answers: [A("Tell them I will be first in tomorrow.", "I will hold you to that.", { trust: 4, energy: -3 }), A("Tell them to forget it.", "You first.", { composure: 2 }), A("Ask the defense.", "I asked you.", { trust: -5, mood: -4 }, "pointed at the defense")] },
  { who: "coach", when: (s) => !s.starter, line: (s) => `You want the job. ${s.rival} has it. Tell me why that changes.`, answers: [A("Watch me on Tuesday. That is all.", "I always watch on Tuesday.", { trust: 4, skill: 1 }), A("Because I am better than him.", "Then it will show. It has not yet.", { trust: -1, composure: 2 }, "said he is better than the other quarterback"), A("It changes when you say so, coach.", "That is not how a job is won.", { mood: 2 })] },
  { who: "coach", line: (s) => `${s.opp} brings pressure on third down. Are you ready to throw it before you want to?`, answers: [A("I will know where it goes before the snap.", "That is the job.", { trust: 2, mind: 1 }), A("I would rather run it.", "Do that twice and they will be waiting.", { body: 1 }), A("Give me an easy one early.", "Fair. First play is yours.", { trust: 1, composure: 2 })] },
  { who: "teach", when: (s) => s.grade > 0 && s.grade < 62, line: () => "Your feet stopped before your eyes did. Four times. Want to fix the feet or the eyes first?", answers: [A("The feet.", "Ladders, then. Until you hate me.", { skill: 3, energy: -4, mood: 2 }), A("The eyes.", "Then we sit in the dark and name coverages.", { mind: 3, mood: 2 }), A("Neither. It was one game.", "It was four times.", { mood: -6 }, "did not want to work on it")] },
  { who: "teach", line: () => "One thing this week. Pick it, and we do only that.", answers: [A("The ball that drops over the linebacker.", "Fifty of them. Then fifty more.", { skill: 2, energy: -2 }), A("Reading the safeties.", "Good. They lie, you know.", { mind: 2 }), A("Getting rid of it.", "The most useful throw there is.", { composure: 2, mind: 1 })] },
  { who: "caller", line: (s) => `I have eleven plays for third down against ${s.opp}. You like four. Which kind do I throw out?`, answers: [A("The slow ones. I want it gone.", "Quick game it is.", { trust: 2, skill: 1 }, "wants the ball out quick"), A("The short ones. Let me push it.", "Then your line had better love you.", { trust: 1, skill: 1 }, "wants to throw it deep"), A("Keep them all. I will learn them.", "I was hoping you would say that.", { mind: 3, energy: -3, trust: 3 })] },
  { who: "wideout", when: (s) => s.grade > 0 && s.won === false, line: (s) => `I was open. Third quarter, all by myself. You looked right at me, ${s.hs ? "man" : "seven"}.`, answers: [A("I know. It is on me.", "All right. Next time I start waving.", { chem: 6, mood: 5 }, "said sorry to his receiver"), A("I had somebody in my lap.", "You always do.", { chem: -2, mood: -2 }), A("Stay after practice. We fix it now.", "Say less.", { chem: 9, energy: -4, skill: 1 })] },
  { who: "wideout", line: () => "Want to throw some? No coaches. Just routes and music.", answers: [A("Until it gets dark.", "Knew it.", { chem: 9, energy: -5, skill: 1 }), A("Dinner instead. I am buying.", "Then I am bringing the line.", { chem: 6, cash: -40, mood: 6 }), A("Not tonight.", "Yeah. Next week, then.", { mood: -2, energy: 3 })] },
  { who: "rival", when: (s) => s.starter, line: () => "I hope you know I am not here to hold a clipboard.", answers: [A("Good. Push me.", "Every day.", { mood: 6, skill: 1 }, "told his backup to push him"), A("It is a nice clipboard.", "Keep laughing.", { mood: -8, composure: 2 }), A("Want to go over the film together?", "You would do that? Yeah. All right.", { mood: 10, mind: 2, regard: 1 }, "studied with his rival")] },
  { who: "rival", line: () => "They like you. I like winning. Which of those do you think matters?", answers: [A("Whoever plays better. That is fine by me.", "Then we understand each other.", { mood: 6, regard: 1 }), A("You will see.", "I will be watching from the huddle.", { composure: 2, mood: -3 }), A("Can you show me how you read that blitz?", "You are asking me? Sure. Sit down.", { mind: 3, mood: 8 })] },
  { who: "home", when: (s) => s.won === false, line: () => "Your plate is in the oven. We do not have to talk about it.", answers: [A("Thank you.", "Eat.", { composure: 4, energy: 4, mood: 4 }), A("I let everybody down.", "You are not everybody's. You are ours.", { composure: 6, mood: 4 }), A("I cannot tonight.", "All right. It will keep.", { mood: -3, mind: 1 }, "did not come home after a loss")] },
  { who: "home", when: (s) => s.pro && s.cash > 50000, line: () => "Your cousin has an idea for a restaurant. I told him to ask you himself.", answers: [A("I will help him start. Once.", "You are a good man. Too good, maybe.", { cash: -20000, mood: 8, regard: 2 }, "paid for the restaurant"), A("Tell him I will read his plan first.", "He does not have a plan.", { mood: 1, mind: 1 }), A("No. Not this one.", "I will tell him. He will live.", { mood: -4 })] },
  { who: "home", line: (s) => (s.hs ? "Have you done your homework, or have you done football?" : "Are you eating? And I do not mean pizza."), answers: [A("Both. Look.", "Well. Look at you.", { study: 5, composure: 2, mood: 4 }), A("I miss you too.", "Come home on Sunday if you can.", { composure: 5, mood: 6 }), A("I have to go.", "You always have to go.", { mood: -4, mind: 1 })] },
  { who: "doctor", when: (s) => s.energy < 45, line: () => "You are walking like your grandfather. Can you go on game day?", answers: [A("I can go. It hurts, though.", "Thank you for telling me. We tape it and we cut your reps.", { energy: 9, trust: 1, mood: 5 }, "was honest about the pain"), A("I am fine.", "You are a bad liar.", { energy: -3, trust: 2, mood: -4 }, "said he was fine when he was not"), A("Give me a day off.", "Take two. I will tell coach.", { energy: 15, trust: -2 })] },
  { who: "doctor", line: () => "You sleep six hours. I can see it in your knees. What will it take?", answers: [A("I will put the phone in the kitchen.", "The cheapest medicine there is.", { energy: 8, fans: -50 }), A("Less practice?", "Nice try.", { energy: 2 }), A("I sleep when we lose.", "You are not losing, though.", { mood: -2, composure: 1 })] },
  { who: "school", when: (s) => s.study < 55, line: () => "You are one test away from sitting on the bench in a tie. What are we going to do about it?", answers: [A("I will stay after class. Every day this week.", "I will bring the coffee.", { study: 16, energy: -5, mood: 6 }), A("Could a tutor help?", "He could. He costs forty dollars.", { study: 12, cash: -40 }), A("Coach will fix it.", "Coach does not teach this class.", { study: -4, mood: -10, regard: -1 }, "said coach would fix his grades")] },
  { who: "school", line: () => "You wrote two pages on why a quarterback counts to three. It was good. Write more like that.", answers: [A("What should I read?", "Oh, I have a list.", { study: 7, mind: 1, mood: 6 }), A("Can I write about losing?", "Those are the best ones.", { study: 5, composure: 3 }), A("Is there extra credit?", "There is always extra credit.", { study: 9, energy: -3 })] },
  { who: "agent", when: (s) => s.grade >= 80, line: () => "My phone has not stopped. This is when people make mistakes. Do you want money, or do you want time?", answers: [A("Money, while it is hot.", "I will make them bid.", { fans: 400, mood: 4 }, "told his agent to chase money"), A("Time. Keep them away from me.", "Then I am the wall.", { composure: 4, energy: 4, mood: 2 }), A("Make sure my line gets something too.", "I like you more every week.", { regard: 2, mood: 5, chem: 3 })] },
  { who: "agent", line: () => "Clubs are asking me what you are like. What do I tell them?", answers: [A("That I am the first one in.", "Is it true? Then I will say it.", { regard: 2, trust: 1 }), A("That I want to win.", "They all say that. I will say it better.", { regard: 1 }), A("Tell them to turn on the film.", "Ha. I will use that.", { composure: 2, fans: 200 })] },
  { who: "press", when: (s) => s.won === true, line: (s) => `Big one. ${s.yards} yards. Is this the best you can play?`, answers: [A("Ask the five men in front of me.", "They will read that tomorrow and block all day.", { regard: 2, chem: 3, fans: 150 }), A("Not even close.", "That is my headline. Thank you.", { fans: 600, composure: 1 }, "said he can play much better"), A("We won. Good night.", "Short and sweet.", { composure: 2 })] },
  { who: "press", line: (s) => `People say ${s.opp} has your number. Do they?`, answers: [A("We will know on game day.", "Fair enough.", { composure: 1, regard: 1 }), A("They have a good defense. We have a good plan.", "Safe. But true.", { regard: 1, trust: 1 }), A("They should worry about mine.", "Oh, they are going to pin that up.", { fans: 700, trust: -1 }, "gave the other side something to pin up")] },
  { who: "town", line: (s) => (s.hs ? "The little league needs somebody to throw to them on Saturday. They all asked for you." : "The hospital has a boy who wears your number. Would you come by?"), answers: [A("I will be there.", "You have no idea what that means to them.", { regard: 4, energy: -4, fans: 300, composure: 2 }, "turned up when he was asked"), A("Can I send something?", "That would be kind.", { regard: 2, cash: -50 }), A("Not this week.", "Another time, then.", { regard: -1 })] },
  { who: "friend", when: (s) => s.pro || s.cash > 800, line: () => "Do not take this the wrong way. Can you lend me some? I will pay it back.", answers: [A("How much? Here.", "You are the only one who asked how much and not why.", { cash: -300, mood: 8 }, "lent his friend money"), A("What is it for?", "Never mind. Forget I asked.", { mood: -6 }), A("I will come over. We work it out.", "Yeah? All right. Yeah.", { mood: 6, composure: 4, energy: -3 })] },
  { who: "friend", line: () => "Remember when we threw at the garage until the light broke? I found the ball.", answers: [A("Bring it. I will sign it.", "I would rather you threw it to me.", { composure: 5, mood: 6 }), A("You never could catch it.", "You never could aim.", { composure: 6, mood: 4 }), A("I have to study.", "Look at you. All right.", { mind: 1, study: 3, mood: -2 })] },
];

export function talkWith(l: Life, who: Who, s: Seen): Talk {
  const own = TOPICS.filter((t) => t.who === who && (t.when ? t.when(s) : true));
  // What just happened goes first. With nothing to say about it, they come back to the things they always do.
  const sharp = own.filter((t) => t.when), from = sharp.length ? sharp : own, t = from[hashSeed(l.seed, who, l.year, l.week) % from.length] ?? TOPICS.find((x) => x.who === who)!;
  const kept = l.people.find((p) => p.who === who)?.keeps.at(-1), back = kept && (l.year - kept.year) * 20 + l.week - kept.week > 2 && hashSeed(l.seed, "remember", who, l.week) % 3 === 0 ? `I have not forgotten that you ${kept.what}. ` : "";
  return { who, line: back + t.line(s), answers: t.answers };
}
export function answer(l: Life, t: Talk, n: number): Answer {
  const a = t.answers[n], p = l.people.find((x) => x.who === t.who);
  if (p) { p.seen = l.week; if (a.keep) { p.keeps.push({ year: l.year, week: l.week, what: a.keep }); if (p.keeps.length > 6) p.keeps.shift(); } }
  affect(l, a.does, t.who);
  return a;
}
/** Writes down what moved the coach, so his page can say why he thinks what he thinks. */
export function noteTrust(l: Life, by: number, why: string) {
  if (Math.abs(by) < 0.05) return;
  l.trusts = [...(l.trusts ?? []), { year: l.year, week: l.week, by: Math.round(by * 10) / 10, why }].slice(-14);
}
/** Everything a choice changes goes through here, so that the button and the game can never disagree. */
export function affect(l: Life, e: Effect, who?: Who, why?: string) {
  const p = who && l.people.find((x) => x.who === who), up = (v: number, by = 0) => clamp(v + by, 0, 100);
  if (p) p.mood = up(p.mood, e.mood);
  l.energy = up(l.energy, e.energy);
  l.calm = up(l.calm, e.composure);
  l.study = up(l.study, e.study);
  const felt = l.trust;
  l.trust = up(l.trust, e.trust);
  noteTrust(l, l.trust - felt, why ?? (who ? `What you said to ${p ? p.name : ROLES[who].toLowerCase()}` : "The way you work"));
  l.chem = up(l.chem, e.chem);
  l.cash = Math.max(0, l.cash + (e.cash ?? 0));
  l.fans = Math.max(0, l.fans + (e.fans ?? 0) * (l.chapter === "hs" ? 0.2 : l.chapter === "pro" ? 6 : 1));
  l.regard = Math.max(0, l.regard + (e.regard ?? 0));
  for (const k of ["skill", "mind", "body"] as const) l.bank[k] = Math.max(0, l.bank[k] + (e[k] ?? 0));
}
const NAMES: Record<keyof Effect, string> = { mood: "mood", energy: "energy", composure: "composure", skill: "skill points", mind: "mind points", body: "body points", cash: "dollars", fans: "fans", regard: "your name", study: "grades", trust: "coach's trust", chem: "timing with your receivers" };
/** "+3 mind points, -4 energy": what is on the button. */
export const effectText = (e: Effect): string => (Object.entries(e) as Array<[keyof Effect, number]>).filter(([k, v]) => v && k !== "mood").map(([k, v]) => (k === "cash" ? `${v > 0 ? "+" : "-"}$${Math.abs(v).toLocaleString("en-US")}` : `${v > 0 ? "+" : ""}${v.toLocaleString("en-US")} ${NAMES[k]}`)).join(", ") || "Nothing you can count";
export type { Seen };
