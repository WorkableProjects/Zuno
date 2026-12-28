/**
 * The deep end of the offensive playbook: real formations beyond the six basic ones, and the concepts teams run from them.
 * A look says where the skill men stand, a concept says what each of them does, and a play is one of each.
 */
import type { OffCall } from "../../gmTypes";
import { buildPlan } from "./build";
import type { Exchange, OffJob, PlanPlayer, PlayPlan, Pt } from "./types";

const pt = (x: number, y: number): Pt => ({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });

export interface BookPlay { id: string; like: string; name: string; tagline: string; call: OffCall & { plan: PlayPlan } }

// ---------------------------------------------------------------------------
// Looks. 11 personnel: 6 back, 7 split end, 8 flanker, 9 slot, 10 tight end. 12: 9 and 10 are tight ends. 21: 9 tight end, 10 fullback.

type LookId = "doubles" | "trips" | "bunch" | "stack" | "tight" | "wing" | "nub" | "spread" | "quads" | "empty" | "emptyBunch" | "ace" | "aceWing" | "pistol" | "pistolBunch" | "pistolWing" | "twins" | "offset" | "split" | "heavy" | "singleTrips";
interface Look { name: string; from: string; formation: OffCall["formation"]; personnel: OffCall["personnel"]; at: Record<number, Pt> }
const ON = -0.75;
const OFF = -1.7;
const LOOKS: Record<LookId, Look> = {
  doubles: { name: "Doubles", from: "two men to each side", formation: "Shotgun", personnel: "11", at: { 9: pt(-8.5, OFF) } },
  trips: { name: "Trips", from: "three receivers to one side", formation: "Shotgun", personnel: "10", at: { 9: pt(7.4, OFF), 10: pt(11.4, OFF) } },
  bunch: { name: "Bunch", from: "a tight three-man bunch", formation: "Shotgun", personnel: "11", at: { 8: pt(10.6, OFF), 9: pt(7.4, OFF), 10: pt(9, ON) } },
  stack: { name: "Stack", from: "one receiver stacked behind another", formation: "Shotgun", personnel: "10", at: { 8: pt(12.5, ON), 9: pt(12.5, -2.6), 7: pt(-12.5, ON), 10: pt(-12.5, -2.6) } },
  tight: { name: "Tight", from: "everyone squeezed in close", formation: "Singleback", personnel: "11", at: { 7: pt(-6.6, ON), 8: pt(9.2, OFF), 9: pt(7, OFF) } },
  wing: { name: "Wing", from: "the slot tucked in behind the tight end", formation: "Singleback", personnel: "11", at: { 9: pt(6.4, OFF) } },
  nub: { name: "Nub", from: "a tight end alone on the short side", formation: "Shotgun", personnel: "11", at: { 7: pt(-15.5, ON), 8: pt(-11.4, OFF), 9: pt(-7.4, OFF) } },
  spread: { name: "Spread", from: "four wide and nobody tight", formation: "Shotgun", personnel: "10", at: {} },
  quads: { name: "Quads", from: "four receivers to one side", formation: "Empty", personnel: "10", at: { 6: pt(5.6, OFF), 9: pt(8.6, OFF), 10: pt(11.8, OFF) } },
  empty: { name: "Empty", from: "an empty backfield", formation: "Empty", personnel: "11", at: {} },
  emptyBunch: { name: "Empty Bunch", from: "an empty backfield with a bunch", formation: "Empty", personnel: "10", at: { 6: pt(-8.5, OFF), 8: pt(9.4, ON), 9: pt(7.8, OFF), 10: pt(11, OFF) } },
  ace: { name: "Ace", from: "two tight ends, one on each side", formation: "Singleback", personnel: "12", at: {} },
  aceWing: { name: "Ace Wing", from: "two tight ends on the same side", formation: "Singleback", personnel: "12", at: { 7: pt(-15.5, ON), 10: pt(6.5, OFF) } },
  pistol: { name: "Pistol Doubles", from: "the pistol with two men to each side", formation: "Pistol", personnel: "11", at: { 9: pt(-8.5, OFF) } },
  pistolBunch: { name: "Pistol Bunch", from: "the pistol with a bunch", formation: "Pistol", personnel: "11", at: { 8: pt(10.6, OFF), 9: pt(7.4, OFF), 10: pt(9, ON) } },
  pistolWing: { name: "Pistol Wing", from: "the pistol with two tight ends to one side", formation: "Pistol", personnel: "12", at: { 7: pt(-15.5, ON), 10: pt(6.5, OFF) } },
  twins: { name: "Twins", from: "both receivers to the same side", formation: "I-Form", personnel: "21", at: { 8: pt(-10, OFF) } },
  offset: { name: "Strong I", from: "the fullback offset to the strong side", formation: "I-Form", personnel: "21", at: { 10: pt(1.9, -4.2) } },
  split: { name: "Split Backs", from: "two backs side by side", formation: "I-Form", personnel: "21", at: { 6: pt(-2.6, -5.4), 10: pt(2.6, -5.2) } },
  heavy: { name: "Jumbo", from: "two tight ends and a fullback", formation: "I-Form", personnel: "22", at: { 10: pt(1.6, -4.1) } },
  singleTrips: { name: "Trey", from: "three receivers right with the quarterback under center", formation: "Singleback", personnel: "11", at: { 8: pt(14, OFF), 9: pt(9.4, OFF) } },
};

// ---------------------------------------------------------------------------
// Routes, as [yards downfield, yards toward the middle] from where he lines up.

type Leg = [number, number];
const R = {
  slant: [[2, 0], [7, 5]], sluggo: [[2, 0], [5, 2.6], [10, 2], [30, 2]], out: [[7, 0], [7.4, -7]], speedOut: [[3.6, 0], [4.8, -6.5]], hitch: [[5, 0], [4.4, 0.6]],
  curl: [[9.6, 0], [8.6, 1.6]], comeback: [[12.4, 0], [10.8, -2.6]], dig: [[9.6, 0], [10.4, 13]], post: [[9.6, 0], [24, 8.5]], skinny: [[7, 0], [19, 4]], corner: [[9.4, 0], [20, -7.5]],
  go: [[8, -0.6], [32, -1]], seam: [[8, 0], [28, 0.4]], bend: [[8, 0], [18, 4.5], [28, 7]], flat: [[1.6, -2.4], [2.8, -8.5]], drag: [[2.4, 1.5], [4, 15]], under: [[4.4, 1], [5.4, 17]],
  over: [[6, 1], [13, 12], [16, 22]], cross: [[8, 1], [15, 20]], whip: [[3.4, 0], [3.8, 3], [3.6, -5]], postCorner: [[8.4, 0], [12, 2.4], [22, -6]], outUp: [[5.4, 0], [6, -3.4], [12, -4.4], [30, -4.6]],
  hitchGo: [[5, 0], [4.6, 0.4], [12, -1], [30, -1.4]], sit: [[4.6, 1], [4.8, 2.6]], stop: [[8, 0], [7.2, 0.4]], wheel: [[1.4, -3.6], [6, -6.6], [27, -7.4]], fade: [[3, -1.6], [16, -3.6], [28, -4]],
  bubble: [[-0.9, -2.6], [0.2, -6]], pivot: [[4.4, 0], [4.6, 2.6], [4.8, -4.6]], deepOut: [[11, 0], [11.6, -8]], middle: [[5.4, 0], [6.2, 5.4]], switchIn: [[3, 3], [10, 5], [28, 5]], switchOut: [[3, -3], [10, -5], [28, -5]],
  block: [], check: [[4, 0], [4, 3]], angle: [[2, -3], [7, 4]], swing: [[0.6, -5], [3.4, -9.5]], leak: [[0, 3], [9, 9], [24, 12]],
} satisfies Record<string, Leg[]>;
type Rt = keyof typeof R;
const SITTING: Rt[] = ["hitch", "curl", "comeback", "sit", "stop", "check", "middle"];

interface Concept {
  type: "short" | "medium" | "deep" | "screen" | "playaction";
  like: string;
  /** What the split end, flanker, slot, tight end (or fourth receiver) and back do. */
  r: [Rt, Rt, Rt, Rt, Rt];
  /** Who he looks at, best first, by the same five letters. */
  read: string;
  timing?: number;
  what: string;
  /** The back's route starts from the backfield; anything else is his from an empty set. */
  roll?: -1 | 1;
}
const MEN = "xzsyb";
const CONCEPTS: Record<string, Concept> = {
  "Slant Arrow": { type: "short", like: "slant-flat", r: ["slant", "slant", "flat", "sit", "flat"], read: "zsxyb", what: "A slant behind an arrow route puts the flat defender in between" },
  "Double Slants": { type: "short", like: "slant-flat", r: ["slant", "slant", "slant", "hitch", "swing"], read: "szxyb", what: "Two slants on one side, one clearing for the other" },
  "Hoss": { type: "short", like: "hitch-seam", r: ["hitch", "hitch", "seam", "middle", "check"], read: "xzysb", what: "Hitches outside, seams inside, and a man sitting in the middle" },
  "Whip": { type: "short", like: "quick-outs", r: ["slant", "slant", "whip", "drag", "check"], read: "syzxb", what: "The slot sells the inside route, then spins back out" },
  "Lookie": { type: "short", like: "stick", r: ["fade", "fade", "middle", "sit", "swing"], read: "sybxz", timing: 1, what: "One quick look over the middle and get it out" },
  "Stick Nod": { type: "medium", like: "smash", r: ["go", "speedOut", "flat", "postCorner", "check"], read: "yzsbx", what: "It starts like the stick route, then the same man bends deep" },
  "Drive": { type: "short", like: "mesh", r: ["dig", "under", "dig", "drag", "swing"], read: "zysxb", timing: 1.5, what: "A shallow crosser with a square-in right behind him" },
  "Mesh Rail": { type: "short", like: "mesh", r: ["drag", "corner", "drag", "sit", "wheel"], read: "xsybz", timing: 1.5, what: "Two crossers rub underneath while the back runs up the rail" },
  "Texas": { type: "short", like: "stick", r: ["go", "comeback", "seam", "out", "angle"], read: "byzsx", timing: 1.6, what: "The back starts wide and cuts back across a linebacker's face" },
  "Slot Fade": { type: "short", like: "quick-outs", r: ["hitch", "hitch", "fade", "check", "swing"], read: "szxyb", timing: 1.6, what: "The outside man stops and the slot fades behind him" },
  "Dagger": { type: "medium", like: "dig", r: ["dig", "dig", "seam", "drag", "check"], read: "zxysb", what: "The slot runs the safety off and the square-in comes in behind" },
  "Drag Follow": { type: "medium", like: "dig", r: ["cross", "drag", "dig", "drag", "check"], read: "szyxb", what: "Two men follow each other across at different depths" },
  "China": { type: "medium", like: "smash", r: ["hitch", "speedOut", "postCorner", "corner", "check"], read: "syzxb", what: "In-breaking stem, corner finish, with a quick out underneath" },
  "Post-Dig": { type: "medium", like: "dig", r: ["post", "dig", "post", "drag", "check"], read: "zsyxb", what: "The post lifts the safety and the dig settles under him" },
  "Comebacks": { type: "medium", like: "curl-flat", r: ["comeback", "comeback", "seam", "middle", "check"], read: "zxysb", timing: 2.3, what: "Drive the corners deep and come back to the sideline" },
  "Deep Outs": { type: "medium", like: "smash", r: ["deepOut", "deepOut", "seam", "sit", "check"], read: "zxysb", timing: 2.2, what: "Out-breakers past the sticks on both sides" },
  "Pivot": { type: "medium", like: "curl-flat", r: ["dig", "curl", "pivot", "over", "check"], read: "szxyb", what: "The slot turns back out as the crowd chases him in" },
  "Hi-Lo": { type: "medium", like: "y-cross", r: ["curl", "dig", "under", "over", "swing"], read: "szyxb", what: "One in front of the linebacker and one behind him" },
  "Mills": { type: "deep", like: "post-wheel", r: ["post", "post", "dig", "drag", "check"], read: "zsxyb", what: "Dig in front of the safety, post over his head" },
  "Switch Verts": { type: "deep", like: "four-verticals", r: ["go", "switchIn", "switchOut", "bend", "check"], read: "szyxb", what: "The two outside men trade lanes at the start and run by everyone" },
  "Sluggo Seam": { type: "deep", like: "post-wheel", r: ["sluggo", "sluggo", "seam", "sit", "check"], read: "zsxyb", timing: 2.8, what: "Show the slant, then turn it upfield" },
  "Out and Up": { type: "deep", like: "four-verticals", r: ["post", "outUp", "skinny", "sit", "check"], read: "zsxyb", timing: 2.8, what: "Get the corner to jump the out, then go over the top" },
  "Divide": { type: "deep", like: "deep-cross", r: ["go", "post", "bend", "over", "check"], read: "szyxb", what: "Two men split one deep safety down the middle" },
  "Hitch and Go": { type: "deep", like: "four-verticals", r: ["hitchGo", "hitchGo", "corner", "sit", "check"], read: "zsxyb", timing: 2.9, what: "Freeze the corner with a stop, then leave him" },
  "Rail Shot": { type: "deep", like: "post-wheel", r: ["post", "post", "dig", "drag", "wheel"], read: "zbsxy", timing: 2.8, what: "Everyone clears one side and the back runs up it" },
  "PA Leak": { type: "playaction", like: "pa-shot", r: ["go", "post", "over", "leak", "flat"], read: "ysxbz", timing: 2.9, what: "Everybody runs right and the tight end leaks out behind them" },
  "PA Over": { type: "playaction", like: "pa-cross", r: ["post", "go", "cross", "over", "flat"], read: "ysxzb", what: "Run fake with crossers coming from both sides" },
  "PA Post Shot": { type: "playaction", like: "pa-shot", r: ["post", "corner", "seam", "drag", "flat"], read: "xzsyb", timing: 2.9, what: "Suck the safety in with the run and throw it over him" },
  "PA Slide": { type: "playaction", like: "pa-boot", r: ["go", "comeback", "deepOut", "flat", "check"], read: "yszxb", timing: 2, roll: 1, what: "The quarterback rolls out with a man sliding into the flat" },
  "PA Dagger": { type: "playaction", like: "pa-cross", r: ["dig", "dig", "seam", "drag", "flat"], read: "zxysb", what: "Freeze the linebackers and hit the square-in behind them" },
  "Snag": { type: "short", like: "stick", r: ["dig", "corner", "flat", "middle", "swing"], read: "yszxb", what: "One man settles, one goes to the flat and one goes over their heads: a triangle on two defenders" },
  "Tosser": { type: "short", like: "slant-flat", r: ["slant", "under", "slant", "sit", "check"], read: "sxzyb", timing: 1.3, what: "Slants at three depths for a passer who likes to get rid of it" },
  "Bench": { type: "medium", like: "smash", r: ["dig", "deepOut", "out", "seam", "check"], read: "szxyb", what: "Two outs stacked on the same corner" },
  "Levels": { type: "medium", like: "dig", r: ["under", "dig", "middle", "seam", "check"], read: "xszyb", what: "In-breakers at three heights, so somebody is always behind the linebackers" },
  "Sail": { type: "medium", like: "y-cross", r: ["post", "go", "deepOut", "flat", "swing"], read: "syzxb", what: "Clear it out, throw the deep out, and keep one man in the flat" },
  "Scissors Post": { type: "deep", like: "post-wheel", r: ["dig", "post", "corner", "drag", "check"], read: "szxyb", timing: 2.7, what: "The slot crosses under the outside man on his way to the corner" },
  "Yankee": { type: "deep", like: "deep-cross", r: ["over", "post", "sit", "check", "swing"], read: "xzsyb", timing: 2.9, what: "A deep post with a crosser running underneath it, and nothing else to think about" },
  "Dino": { type: "deep", like: "post-wheel", r: ["postCorner", "post", "dig", "sit", "check"], read: "zxsyb", timing: 2.8, what: "Show the corner before breaking back to the post" },
  "PA Sail": { type: "playaction", like: "pa-boot", r: ["post", "go", "deepOut", "flat", "check"], read: "syzxb", timing: 2.4, roll: 1, what: "Boot away from the run with three men on the same sideline" },
  "PA Yankee": { type: "playaction", like: "pa-shot", r: ["over", "post", "block", "block", "check"], read: "zxb", timing: 3, what: "Two men out, everybody else protects, and it goes for all of it" },
  "Tunnel": { type: "screen", like: "wr-bubble", r: ["hitch", "block", "block", "block", "check"], read: "x", timing: 0.9, what: "Bring him back inside behind the men who are coming out" },
  "Swing Screen": { type: "screen", like: "rb-screen", r: ["block", "block", "block", "block", "swing"], read: "b", timing: 0.9, what: "Straight to the back in space with receivers blocking" },
  "Now Screen": { type: "screen", like: "wr-bubble", r: ["block", "hitch", "block", "block", "check"], read: "z", timing: 0.6, what: "One step and throw it outside with two men out in front" },
  "Bubble Pass": { type: "screen", like: "wr-bubble", r: ["block", "block", "bubble", "block", "check"], read: "s", timing: 0.7, what: "The slot bows out behind two blockers" },
  // The second volume.
  "Spacing": { type: "short", like: "hitch-seam", r: ["hitch", "sit", "check", "middle", "swing"], read: "yzsxb", timing: 1.3, what: "Four men sit down in a row, so one zone defender always has two of them" },
  "Ohio": { type: "short", like: "quick-outs", r: ["fade", "fade", "speedOut", "speedOut", "check"], read: "syzxb", timing: 1.4, what: "The outside men take the top off and the inside men break out under them" },
  "Fin": { type: "short", like: "mesh", r: ["under", "under", "flat", "seam", "check"], read: "xzsyb", timing: 1.4, what: "Both outside men come in short while somebody clears the middle" },
  "Arches": { type: "short", like: "stick", r: ["comeback", "hitch", "middle", "corner", "angle"], read: "bszyx", timing: 1.6, what: "The back breaks in behind a man who sat down in front of the linebacker" },
  "Spot": { type: "short", like: "stick", r: ["go", "middle", "corner", "flat", "check"], read: "zysxb", timing: 1.4, what: "The outside man settles inside, with a corner over him and a flat under him" },
  "Y Stop": { type: "short", like: "hitch-seam", r: ["slant", "fade", "drag", "stop", "swing"], read: "ysxzb", timing: 1.6, what: "The big man runs up, stops, and turns his back on whoever has him" },
  "Choice": { type: "short", like: "stick", r: ["skinny", "curl", "pivot", "seam", "flat"], read: "sbzyx", timing: 1.6, what: "The slot decides on the way: whichever side is free" },
  "Shallow": { type: "medium", like: "mesh", r: ["dig", "under", "post", "sit", "swing"], read: "zxsyb", what: "A shallow man drags everybody with him and the square-in arrives where they were" },
  "Tare": { type: "medium", like: "quick-outs", r: ["post", "go", "out", "flat", "check"], read: "syzxb", what: "One man clears, one breaks out at the marker and one sits under him" },
  "Smash Divide": { type: "medium", like: "smash", r: ["hitch", "hitch", "corner", "bend", "check"], read: "syzxb", what: "Smash to one side while the other seam splits the safeties" },
  "Flood": { type: "medium", like: "y-cross", r: ["over", "comeback", "out", "flat", "swing"], read: "szyxb", timing: 2.2, what: "Four men at four depths on the same side of the field" },
  "Cable": { type: "medium", like: "curl-flat", r: ["curl", "curl", "corner", "sit", "wheel"], read: "zsxyb", timing: 2.1, what: "Curls outside, and the back up the sideline behind them" },
  "Portland": { type: "medium", like: "dig", r: ["dig", "skinny", "deepOut", "drag", "check"], read: "sxzyb", timing: 2.2, what: "A deep out under a skinny post, with a square-in coming the other way" },
  "Fork": { type: "medium", like: "dig", r: ["cross", "dig", "wheel", "middle", "check"], read: "zxsyb", timing: 2.2, what: "Two crossing at two depths and the slot up the sideline where nobody is left" },
  "Triple Go": { type: "deep", like: "four-verticals", r: ["go", "go", "fade", "seam", "check"], read: "yszxb", timing: 2.7, what: "Everybody runs. Somebody will be alone with his man" },
  "Double Post": { type: "deep", like: "post-wheel", r: ["dig", "post", "skinny", "drag", "swing"], read: "szxyb", timing: 2.7, what: "Two posts at two depths against one safety" },
  "Slot Wheel": { type: "deep", like: "post-wheel", r: ["dig", "post", "wheel", "sit", "check"], read: "szxyb", timing: 2.8, what: "The slot starts for the flat and turns up behind the post" },
  "Double Move": { type: "deep", like: "four-verticals", r: ["sluggo", "outUp", "hitch", "seam", "check"], read: "zxysb", timing: 2.9, what: "Both outside men show one thing and do another" },
  "Burner": { type: "deep", like: "deep-cross", r: ["cross", "go", "postCorner", "sit", "check"], read: "szxyb", timing: 2.8, what: "Clear the sideline, then send the slot to it from the inside" },
  "PA Flood": { type: "playaction", like: "pa-boot", r: ["over", "comeback", "corner", "flat", "check"], read: "yszxb", timing: 2.3, roll: 1, what: "Boot with a man at every depth on the way" },
  "PA Double Post": { type: "playaction", like: "pa-shot", r: ["post", "skinny", "dig", "drag", "flat"], read: "xszyb", timing: 2.9, what: "The run holds the safety and two posts go by him" },
  "PA Wheel": { type: "playaction", like: "pa-cross", r: ["dig", "post", "wheel", "sit", "flat"], read: "szxyb", timing: 2.8, what: "Everybody looks at the run and the slot is gone up the sideline" },
  "PA Seam": { type: "playaction", like: "pa-cross", r: ["comeback", "comeback", "drag", "seam", "flat"], read: "yzxsb", timing: 2.2, what: "Pull the linebackers up and throw it right over their heads" },
  "PA Glance": { type: "playaction", like: "pa-cross", r: ["skinny", "stop", "bubble", "block", "check"], read: "xsz", timing: 1.6, what: "One look at the safety: if he came up, it goes in behind him" },
  "Tight End Screen": { type: "screen", like: "wr-bubble", r: ["block", "block", "block", "hitch", "check"], read: "y", timing: 0.9, what: "The big man blocks for a moment, lets him go and turns round" },
  "Slot Tunnel": { type: "screen", like: "wr-bubble", r: ["block", "block", "sit", "block", "check"], read: "s", timing: 0.8, what: "The slot comes back to the ball behind two linemen" },
};

const lined = (at: Pt, legs: readonly Leg[], out: -1 | 1): Pt[] => {
  const side = Math.abs(at.x) > 2.5 ? (at.x > 0 ? 1 : -1) : out;
  const back = at.y < -3;
  return legs.map(([f, inside]) => pt(Math.max(-25, Math.min(25, at.x - side * inside)), back ? Math.max(f, at.y + 1.5) : f));
};

function place(call: OffCall, look: Look, id: string, name: string): PlayPlan {
  const plan = buildPlan({ ...call, playId: id, label: name });
  const players = plan.players.map((p, i): PlanPlayer => {
    const to = look.at[i];
    if (!to) return p;
    const by = to.x - p.at.x;
    const slide = (q: Pt) => pt(q.x + by, q.y);
    const j = p.job;
    const job: OffJob = j.do === "block" && p.role === "TE" ? { ...j, ...(j.to ? { to: slide(j.to) } : {}) } : j;
    return { ...p, at: to, job };
  });
  return { ...plan, players };
}

function passPlay(lookId: LookId, concept: string, id: string, name: string): BookPlay {
  const look = LOOKS[lookId];
  const c = CONCEPTS[concept];
  const call: OffCall = { formation: look.formation, personnel: look.personnel, type: c.type, concept, side: 1 };
  const plan = place(call, look, id, name);
  const ps = plan.players.map((p) => ({ ...p }));
  const caught: Record<string, number> = {};
  const men = [7, 8, 9, 10, 6];
  men.forEach((i, n) => {
    const p = ps[i];
    const rt = c.r[n];
    if (p.role === "FB") { p.job = { do: "block", style: "pass" }; return; }
    if (rt === "block") { p.job = p.role === "TE" ? { do: "block", style: c.type === "screen" ? "stalk" : "pass" } : { do: "block", style: "stalk" }; return; }
    const behind = i === 6 && p.at.y < -3;
    const legs: readonly Leg[] = i === 6 && !behind && rt === "check" ? R.hitch : R[rt];
    const opposite: -1 | 1 = p.at.x > 0.5 ? 1 : p.at.x < -0.5 ? -1 : -1;
    const job: OffJob = { do: "route", pts: lined(p.at, legs, opposite), ...(SITTING.includes(rt) ? { sit: true } : {}) };
    if (i === 6) Object.assign(job, c.type === "screen" ? (c.read === "b" ? { role: "screen" } : {}) : { role: c.read[0] === "b" ? "primary" : "checkdown", delay: behind && rt === "check" ? 0.9 : 0 });
    else if (c.type === "screen") Object.assign(job, { role: "screen" });
    if (i === 6 && c.type === "playaction" && behind) p.next = job;
    else { p.job = job; delete p.next; }
    caught[MEN[n]] = i;
  });
  if (c.type === "screen" && c.read !== "b") { ps[6].job = { do: "block", style: "pass" }; delete caught.b; }
  if (c.roll && ps[0].job.do === "pass") ps[0].job = { ...ps[0].job, roll: c.roll };
  const reads = [...c.read].map((k) => caught[k]).filter((i) => i !== undefined);
  // A man covered up by another on the line may not catch it: he steps back.
  return { id, like: c.like, name, tagline: `${c.what}, from ${look.from}.`, call: { ...call, plan: { ...plan, players: ps, reads, ...(c.timing ? { timing: c.timing } : {}) } } };
}

// ---------------------------------------------------------------------------
// Runs

type Twist = "jet" | "orbit" | "wham" | "crack";
interface Run { concept: string; gap: "A" | "B" | "C" | "D"; like: string; what: string }
const RUNS: Record<string, Run> = {
  "Inside Zone": { concept: "Inside Zone", gap: "A", like: "inside-zone", what: "The line steps together and the back picks his crease" },
  "Zone Weak": { concept: "Inside Zone", gap: "B", like: "inside-zone", what: "Zone aimed a gap wider, with the cutback open" },
  Stretch: { concept: "Outside Zone", gap: "C", like: "outside-zone", what: "Everyone reaches and the back runs until he sees daylight" },
  Power: { concept: "Power", gap: "B", like: "power-o", what: "Down blocks and a guard coming around to lead" },
  Counter: { concept: "Counter", gap: "C", like: "counter", what: "A false step, then a guard and a second man pulling the other way" },
  Duo: { concept: "Duo", gap: "A", like: "power-o", what: "Two double teams with no pullers" },
  Trap: { concept: "Trap", gap: "A", like: "trap", what: "Let one tackle through and hit him from the side" },
  Toss: { concept: "Toss", gap: "D", like: "toss-sweep", what: "Pitch it and race for the corner" },
  Draw: { concept: "Draw", gap: "A", like: "draw", what: "Pass sets up front, then the handoff underneath" },
  "Split Zone": { concept: "Split Zone", gap: "B", like: "inside-zone", what: "Zone one way with a tight end slicing back the other" },
  "Pin-Pull": { concept: "Pin and Pull", gap: "C", like: "outside-zone", what: "Pin the front inside and lead around it with two linemen" },
};
const TWIST: Record<Twist, string> = { jet: "with a receiver flying across in motion first", orbit: "with a receiver circling behind the backfield", wham: "with a tight end hitting the tackle nobody blocked", crack: "with the receivers cracking down inside" };

function runPlayOf(lookId: LookId, run: string, id: string, name: string, twist?: Twist): BookPlay {
  const look = LOOKS[lookId];
  const r = RUNS[run];
  const call: OffCall = { formation: look.formation, personnel: look.personnel, type: "run", concept: r.concept, gap: r.gap, side: 1 };
  const plan = place(call, look, id, name);
  const ps = plan.players.map((p) => ({ ...p }));
  if (look.at[6] && ps[6].job.do === "carry") {
    // The back starts somewhere else, so his first steps move with him and the exchange stays where the quarterback is.
    ps[6].job = { ...ps[6].job, pts: ps[6].job.pts.filter((q) => q.y > ps[6].at.y - 0.2) };
  }
  if (twist === "jet" || twist === "orbit") {
    const who = [9, 8].find((i) => ps[i].role === "WR") ?? 8;
    const s = Math.sign(ps[who].at.x) || 1;
    const deep = twist === "jet" ? -2.6 : -8.2;
    ps[who].motion = { kind: twist, live: true, path: twist === "jet" ? [pt(s * 4, deep), pt(-s * 1, deep)] : [pt(s * 4, -6.6), pt(0, deep), pt(-s * 2, deep)] };
    ps[who].job = { do: "fake", pts: [pt(-s * 7, twist === "jet" ? -2.4 : -6.4), pt(-s * 14, -1)] };
  }
  if (twist === "wham") {
    const te = [10, 9].find((i) => ps[i].role === "TE")!;
    ps[te].job = { do: "block", style: "pull", to: pt(Math.sign(ps[te].at.x) * 1.8, -1.3), then: [pt(0, 1)] };
  }
  if (twist === "crack") for (const i of [7, 8, 9]) if (ps[i].role === "WR") ps[i].job = { do: "block", style: "run", to: pt(ps[i].at.x * 0.55, 3.4) };
  return { id, like: r.like, name, tagline: `${r.what}, ${twist ? TWIST[twist] : `from ${look.from}`}.`, call: { ...call, plan: { ...plan, players: ps, exchanges: plan.exchanges as Exchange[] } } };
}

// ---------------------------------------------------------------------------
// The list

const PASSES: Array<[LookId, string]> = [
  ["doubles", "Slant Arrow Double Slants Hoss Whip Drive Stick Nod Dagger Comebacks Deep Outs Mills Switch Verts Sluggo Seam Divide Hitch and Go"], ["trips", "Slant Arrow Double Slants Lookie Slot Fade Drive Dagger Drag Follow China Post-Dig Hi-Lo Mills Switch Verts Out and Up Rail Shot Now Screen Bubble Pass Swing Screen"],
  ["bunch", "Slant Arrow Whip Mesh Rail Drive Texas China Pivot Stick Nod Post-Dig Switch Verts Rail Shot PA Leak Bubble Pass"], ["stack", "Double Slants Whip Slot Fade Mesh Rail Drag Follow Deep Outs Switch Verts Out and Up Hitch and Go Now Screen"],
  ["tight", "Drive Mesh Rail Dagger Hi-Lo Post-Dig PA Over PA Dagger PA Slide"], ["wing", "Stick Nod Texas Hi-Lo Comebacks PA Leak PA Over PA Post Shot"], ["nub", "Hoss Dagger Pivot China Mills Sluggo Seam Swing Screen"],
  ["spread", "Hoss Slot Fade Lookie Deep Outs Comebacks Divide Hitch and Go"], ["quads", "Slant Arrow Mesh Rail Drag Follow Switch Verts Now Screen"], ["empty", "Hoss Whip Drive Lookie Stick Nod Dagger Divide"], ["emptyBunch", "Whip Pivot China Mills"],
  ["ace", "Slant Arrow Drag Follow Hi-Lo Comebacks PA Over PA Post Shot PA Slide"], ["aceWing", "Stick Nod Pivot PA Leak PA Dagger PA Post Shot"], ["pistol", "Slant Arrow Dagger Deep Outs Sluggo Seam PA Over PA Dagger"],
  ["pistolBunch", "Whip China PA Leak PA Slide"], ["pistolWing", "Hi-Lo PA Over PA Post Shot"], ["twins", "Slant Arrow Comebacks PA Dagger PA Post Shot"], ["offset", "Drive PA Over PA Slide"], ["split", "Texas Mesh Rail Deep Outs"], ["doubles", "Snag Tosser Bench Levels Sail Yankee Dino PA Sail Tunnel"], ["trips", "Snag Bench Levels Sail Scissors Post PA Sail"], ["bunch", "Snag Bench Sail Scissors Post Levels"], ["tight", "Snag Yankee PA Yankee Scissors Post"], ["wing", "Sail Levels PA Yankee PA Sail"], ["ace", "Yankee PA Yankee Levels"], ["pistol", "Sail Yankee PA Sail Tunnel"], ["empty", "Tosser Snag Levels Bench"], ["spread", "Tosser Bench Sail Dino"], ["nub", "Yankee Sail Dino"], ["twins", "PA Yankee Sail"], ["quads", "Snag Sail Tosser"], ["singleTrips", "Dagger Post-Dig Hi-Lo Mills PA Over"],
  // More from every look, so that no two clubs have to share a book.
  ["doubles", "Post-Dig Mesh Rail Drag Follow PA Over Pivot PA Yankee Hi-Lo Texas"],
  ["trips", "Yankee Stick Nod Dino Tosser Hoss PA Leak Mesh Rail Sluggo Seam"],
  ["bunch", "Slot Fade Divide PA Slide Swing Screen Now Screen Dagger Drag Follow PA Dagger"],
  ["stack", "PA Over Sluggo Seam China Comebacks Snag Levels Hoss PA Post Shot"],
  ["tight", "Rail Shot Bubble Pass Mills China Dino Tosser Sail PA Leak"],
  ["wing", "Swing Screen Pivot Scissors Post Dagger PA Dagger Hitch and Go China Lookie"],
  ["nub", "Comebacks Levels Texas PA Post Shot Out and Up Drive Deep Outs"],
  ["spread", "Drive Slant Arrow PA Leak Switch Verts PA Sail Post-Dig Double Slants"],
  ["quads", "Lookie Hitch and Go Hi-Lo Rail Shot Yankee Stick Nod Bubble Pass Mills"],
  ["empty", "Out and Up Tunnel Deep Outs Sail Slot Fade Pivot PA Slide Scissors Post"],
  ["emptyBunch", "PA Sail PA Yankee Post-Dig Bench Mesh Rail Sluggo Seam PA Over Comebacks"],
  ["ace", "Snag Dino Stick Nod Bubble Pass Rail Shot Mills China Tosser"],
  ["aceWing", "PA Slide Whip Divide Lookie Swing Screen Scissors Post Dagger Hitch and Go"],
  ["pistol", "Double Slants PA Post Shot PA Yankee Levels Comebacks Texas Hoss Out and Up"],
  ["pistolBunch", "Mills Tosser Drive PA Sail Slant Arrow Switch Verts Dino Bench"],
  ["pistolWing", "Scissors Post Dagger PA Dagger Hitch and Go Lookie Now Screen Yankee Drag Follow"],
  ["twins", "Texas Hoss Out and Up Tunnel Deep Outs Whip Slot Fade Divide"],
  ["offset", "PA Leak Switch Verts Slant Arrow Double Slants Post-Dig Bench PA Sail Levels"],
  ["split", "Now Screen Hi-Lo Yankee Drag Follow Snag Bubble Pass Stick Nod Rail Shot"],
  ["heavy", "Deep Outs Sail Slot Fade Whip PA Slide Divide Swing Screen Pivot"],
  ["singleTrips", "Bench PA Dagger Mesh Rail Sluggo Seam Double Slants PA Post Shot PA Yankee Tunnel"],
];
/** The second volume, dealt out so that every look gets most of it and no two get the same. */
const VOLUME_TWO = ["Spacing", "Ohio", "Fin", "Arches", "Spot", "Y Stop", "Choice", "Shallow", "Tare", "Smash Divide", "Flood", "Cable", "Portland", "Fork", "Triple Go", "Double Post", "Slot Wheel", "Double Move", "Burner", "PA Flood", "PA Double Post", "PA Wheel", "PA Seam", "PA Glance", "Tight End Screen", "Slot Tunnel"];
const BACKED = new Set<LookId>(["quads", "empty", "emptyBunch"]);
const SECOND: Array<[LookId, string]> = (Object.keys(LOOKS) as LookId[]).flatMap((look, i) => VOLUME_TWO.filter((c, k) => (i * 7 + k * 5) % 26 < 16 && !(BACKED.has(look) && c.startsWith("PA")) && !(look === "split" && c === "PA Glance") && !(LOOKS[look].formation === "I-Form" && CONCEPTS[c].type === "screen")).map((c): [LookId, string] => [look, c]));
const GROUND: Array<[LookId, string, Twist?]> = [
  ["doubles", "Inside Zone"], ["doubles", "Counter"], ["doubles", "Draw"], ["doubles", "Inside Zone", "jet"], ["doubles", "Power", "jet"], ["trips", "Inside Zone"], ["trips", "Draw"], ["trips", "Stretch"], ["trips", "Trap"], ["bunch", "Stretch"], ["bunch", "Toss", "crack"], ["bunch", "Power"], ["bunch", "Counter", "orbit"],
  ["tight", "Duo"], ["tight", "Toss", "crack"], ["tight", "Pin-Pull"], ["tight", "Stretch", "jet"], ["wing", "Power"], ["wing", "Split Zone"], ["wing", "Trap", "wham"], ["wing", "Counter"], ["ace", "Zone Weak"], ["ace", "Trap", "wham"], ["ace", "Power", "jet"], ["aceWing", "Power"], ["aceWing", "Pin-Pull"], ["aceWing", "Toss"], ["aceWing", "Split Zone"],
  ["pistol", "Power"], ["pistol", "Zone Weak", "orbit"], ["pistol", "Trap"], ["pistolBunch", "Stretch"], ["pistolBunch", "Pin-Pull"], ["pistolWing", "Duo"], ["pistolWing", "Counter"], ["pistolWing", "Split Zone"], ["twins", "Inside Zone"], ["twins", "Toss"], ["twins", "Counter"], ["offset", "Power"], ["offset", "Stretch"], ["offset", "Duo"],
  ["heavy", "Power"], ["heavy", "Duo"], ["heavy", "Stretch"], ["heavy", "Trap"], ["singleTrips", "Inside Zone"], ["singleTrips", "Toss"], ["spread", "Inside Zone"], ["spread", "Trap"], ["stack", "Draw"],
  ["doubles", "Zone Weak"], ["doubles", "Duo"], ["trips", "Power"], ["trips", "Split Zone"], ["bunch", "Trap"], ["bunch", "Inside Zone"], ["stack", "Split Zone"], ["stack", "Power"], ["tight", "Zone Weak"], ["tight", "Trap"], ["wing", "Duo"], ["wing", "Pin-Pull"], ["nub", "Toss"], ["nub", "Zone Weak"], ["spread", "Pin-Pull"], ["spread", "Counter"], ["quads", "Stretch"], ["quads", "Toss"], ["empty", "Draw"], ["empty", "Pin-Pull"], ["emptyBunch", "Draw"], ["emptyBunch", "Stretch"], ["ace", "Inside Zone"], ["ace", "Duo"], ["aceWing", "Counter"], ["aceWing", "Draw"], ["pistol", "Toss"], ["pistol", "Inside Zone"], ["pistolBunch", "Split Zone"], ["pistolBunch", "Power"], ["pistolWing", "Zone Weak"], ["pistolWing", "Trap"], ["twins", "Duo"], ["twins", "Split Zone"], ["offset", "Toss"], ["offset", "Zone Weak"], ["split", "Pin-Pull"], ["split", "Counter"], ["heavy", "Counter"], ["heavy", "Toss"], ["singleTrips", "Duo"], ["singleTrips", "Pin-Pull"],
];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const names = Object.keys(CONCEPTS).sort((a, b) => b.length - a.length);
/** Splits a run of concept names; the longest name that fits wins. */
function split(list: string): string[] {
  const out: string[] = [];
  let rest = list;
  while (rest) {
    const hit = names.find((n) => rest === n || rest.startsWith(`${n} `));
    if (!hit) throw new Error(`No concept in "${rest}"`);
    out.push(hit);
    rest = rest.slice(hit.length + 1);
  }
  return out;
}
const TWISTED: Record<Twist, string> = { jet: "Jet ", orbit: "Orbit ", wham: "Wham ", crack: "Crack " };

export const BOOK: readonly BookPlay[] = [
  ...PASSES.flatMap(([look, list]) => split(list).map((c) => { const name = `${LOOKS[look].name} ${c}`; return passPlay(look, c, `bk-${slug(name)}`, name); })),
  ...SECOND.map(([look, c]) => { const name = `${LOOKS[look].name} ${c}`; return passPlay(look, c, `bk-${slug(name)}`, name); }),
  ...GROUND.map(([look, run, twist]) => { const name = `${LOOKS[look].name} ${twist ? TWISTED[twist] : ""}${run}`; return runPlayOf(look, run, `bk-${slug(name)}`, name, twist); }),
];
