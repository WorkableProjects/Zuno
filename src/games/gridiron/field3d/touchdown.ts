/**
 * After a touchdown: what the side that scored does about it, then a cut to the side it was scored on, with the party still going on
 * behind them. Which of each it is goes round in turn, so no two in a row are the same.
 */
import { clamp, mix, smooth, type V3 } from "../sim/math";
import type { Shot } from "./cameras";
import type { Body } from "./life";

export const JOYS = ["bump", "dance", "spike", "lift", "photo", "sky", "tap", "boat", "strike", "plane", "salute", "lights", "band"] as const;
export const RAGES = ["blame", "pound", "kick", "coach", "ref", "alone"] as const;
export type Joy = (typeof JOYS)[number];
export type Rage = (typeof RAGES)[number];
/** Seconds of the party, and of both together. */
export const CUT = 4.6, WHOLE = 8.6;

/** The how-manieth touchdown of this game it is, and a number of the game's own, decide. */
export const pickJoy = (n: number, seed: number): Joy => JOYS[(seed + n * 3) % JOYS.length];
export const pickRage = (n: number, seed: number): Rage => RAGES[((seed >> 3) + n * 5) % RAGES.length];

export const JOY_WORDS: Record<Joy, string[]> = {
  bump: ["Up he goes, and somebody is there to meet him.", "Chest to chest in the end zone."],
  dance: ["He has been working on that one.", "They have all learned the steps."],
  spike: ["Straight into the grass, as hard as he can.", "That ball did nothing to deserve this."],
  lift: ["Up on their shoulders he goes.", "The big men get to carry him."],
  photo: ["Hold still, everybody. Smile.", "One for the team photo."],
  sky: ["A quiet moment, and a finger to the sky.", "He takes a knee, and they gather round."],
  tap: ["He is waiting for them on the sideline.", "Helmet taps all round."],
  boat: ["Everybody in the boat. Pull!", "Five men, no oars, no water."],
  strike: ["Down they all go. That is a strike.", "He keeps his form and watches it roll."],
  plane: ["Cleared for landing in the end zone.", "Arms out, and round they go."],
  salute: ["Heels together. Hand to the brow.", "He stands still for this one, and so do they."],
  lights: ["Good night, everybody.", "Hands under the ear. He has put them to sleep."],
  band: ["The whole band is here tonight.", "Air guitar, and he knows every note."],
};
export const RAGE_WORDS: Record<Rage, string[]> = {
  blame: ["And over there they are still arguing about whose man he was.", "Somebody was supposed to be there."],
  pound: ["He knows he had him.", "That one hurts."],
  kick: ["The grass takes the blame.", "Nobody wants to look up at the scoreboard."],
  coach: ["Their coach has seen enough.", "That headset has had a hard life."],
  ref: ["They want a flag. They are not getting one.", "He says he was held. Nobody saw it."],
  alone: ["A hand on the shoulder. There is a lot of football left.", "He will want that one back."],
};

export interface Cast { hero: Body; joy: Body[]; sad: Body[]; coach: Body | null; ref: Body | null }
interface Place { x: number; z: number }
/** Toward the middle of the field: that is where the camera is. */
type Way = 1 | -1;
const face = (from: Place, to: Place) => Math.atan2(to.z - from.z, to.x - from.x);

/** Puts everybody in his place for the party (`at`) and for the other side (`low`), which the picture cuts to later. */
export function gather(c: Cast, joy: Joy, rage: Rage, at: Place, low: Place, way: Way) {
  const eye = way > 0 ? 0 : Math.PI;
  const put = (b: Body, x: number, z: number, yaw: number, act: Body["goal"]["act"]) => { b.put(x, z, yaw, act); b.clock = b.seed * 2; };
  const { hero } = c, mates = c.joy.filter((b) => b !== hero);
  /** The rest make a ring that is open toward the camera. */
  const ring = (list: Body[], r: number, acts: Array<Body["goal"]["act"]>) => list.forEach((b, i) => {
    const a = eye + Math.PI + (i / Math.max(1, list.length - 1) - 0.5) * Math.PI * 1.25, far = r + (i % 3) * 0.45, x = at.x + Math.cos(a) * far, z = at.z + Math.sin(a) * far;
    put(b, x, z, face({ x, z }, at), acts[i % acts.length]);
  });
  if (joy === "bump") {
    const two = mates[0];
    put(hero, at.x, at.z - 1.5, Math.PI / 2, "stand");
    if (two) { put(two, at.x, at.z + 1.5, -Math.PI / 2, "stand"); two.clock = 0; }
    hero.clock = 0;
    ring(mates.slice(1), 2.6, ["cheer", "clap", "cheer"]);
  } else if (joy === "dance") {
    put(hero, at.x + way * 0.5, at.z, eye, "dance");
    mates.slice(0, 4).forEach((b, i) => { put(b, at.x - way * (0.6 + (i % 2) * 0.5), at.z + (i - 1.5) * 1.1, eye, "dance"); });
    // In step, more or less.
    [hero, ...mates.slice(0, 4)].forEach((b, i) => { b.clock = i * 0.05; });
    ring(mates.slice(4), 3.1, ["clap", "cheer"]);
  } else if (joy === "spike") {
    put(hero, at.x, at.z, eye, "spike");
    hero.clock = 0;
    ring(mates, 2.9, ["cheer", "flex", "clap"]);
  } else if (joy === "lift") {
    put(hero, at.x, at.z, eye, "cheer");
    mates.slice(-2).forEach((b, i) => put(b, at.x - way * 0.06, at.z + (i ? 0.36 : -0.36), eye, "bear"));
    ring(mates.slice(0, -2), 2.5, ["cheer", "clap", "cheer"]);
  } else if (joy === "photo") {
    put(hero, at.x + way * 0.4, at.z, eye, "sit");
    mates.forEach((b, i) => { const back = i >= 5, n = back ? i - 5 : i; put(b, at.x - way * (back ? 1.1 : 0.1), at.z + (back ? (n - 2) * 0.95 : (n < 2 ? n - 2.1 : n - 1.9 + 0.95) * 0.9), eye, back ? (["fold", "flex", "point", "flex", "hips"] as const)[n % 5] : "kneel"); });
  } else if (joy === "sky") {
    put(hero, at.x, at.z, eye, "sky");
    ring(mates, 1.7, ["kneel", "clap", "kneel"]);
    mates.slice(0, 2).forEach((b, i) => { const s = i ? 1 : -1; put(b, at.x - way * 0.35, at.z + s * 0.72, face({ x: 0, z: s }, { x: 0.4 * way, z: 0 }), "comfort"); });
  } else if (joy === "boat") {
    // One behind the other, across the picture.
    [hero, ...mates.slice(0, 4)].forEach((b, i) => { put(b, at.x, at.z + 1.9 - i * 0.95, Math.PI / 2, "row"); b.clock = i * 0.03; });
    ring(mates.slice(4), 3.3, ["clap", "cheer", "point"]);
  } else if (joy === "strike") {
    put(hero, at.x, at.z - 2.6, Math.PI / 2, "bowl");
    hero.clock = 0;
    const pins = [[0.7, 0], [1.35, -0.45], [1.35, 0.45], [2, -0.9], [2, 0], [2, 0.9]];
    mates.forEach((b, i) => { const [z, x] = pins[i] ?? [3, (i - 7) * 0.8]; put(b, at.x + x, at.z + z, -Math.PI / 2, i < pins.length ? "stand" : "cheer"); });
  } else if (joy === "plane") {
    put(hero, at.x, at.z, eye, "wing");
    mates.slice(0, 2).forEach((b, i) => put(b, at.x - way * 1.2, at.z + (i ? 1.5 : -1.5), eye, "wing"));
    ring(mates.slice(2), 3.5, ["cheer", "clap", "point"]);
  } else if (joy === "salute") {
    put(hero, at.x + way * 0.5, at.z, eye, "salute");
    mates.slice(0, 6).forEach((b, i) => put(b, at.x - way * 0.6, at.z + (i - 2.5) * 0.85, eye, "salute"));
    [hero, ...mates.slice(0, 6)].forEach((b, i) => { b.clock = i ? -0.35 : 0; });
    ring(mates.slice(6), 3.3, ["clap"]);
  } else if (joy === "lights") {
    put(hero, at.x + way * 0.5, at.z, eye, "nap");
    mates.slice(0, 4).forEach((b, i) => put(b, at.x - way * (0.5 + (i % 2) * 0.5), at.z + (i - 1.5) * 1.05, eye, "nap"));
    [hero, ...mates.slice(0, 4)].forEach((b, i) => { b.clock = -i * 0.12; });
    ring(mates.slice(4), 3.1, ["clap", "cheer"]);
  } else if (joy === "band") {
    put(hero, at.x + way * 0.6, at.z, eye, "strum");
    mates.slice(0, 2).forEach((b, i) => put(b, at.x - way * 0.3, at.z + (i ? 1.35 : -1.35), eye + (i ? -0.35 : 0.35), "strum"));
    if (mates[2]) put(mates[2], at.x - way * 1.35, at.z, eye, "roll");
    ring(mates.slice(3), 3.1, ["cheer", "hop", "clap"]);
  }
  // The other side. They stand between the camera and the party.
  const [a, b, ...rest] = c.sad;
  const back = (list: Body[], acts: Array<Body["goal"]["act"]>, r = 2.9) => list.forEach((m, i) => {
    const q = eye + Math.PI + (i / Math.max(1, list.length - 1) - 0.5) * Math.PI * 1.1, far = r + (i % 3) * 0.9, x = low.x + Math.cos(q) * far, z = low.z + Math.sin(q) * far;
    put(m, x, z, i % 2 ? eye + (m.seed - 0.5) : face({ x, z }, low), acts[i % acts.length]);
  });
  if (!a || !b) return;
  if (rage === "blame") {
    put(a, low.x, low.z - 0.62, Math.PI / 2, "yell");
    put(b, low.x, low.z + 0.62, -Math.PI / 2, "blame");
    back(rest, ["slump", "hips", "crown"]);
  } else if (rage === "pound") {
    put(a, low.x, low.z, eye + 0.5, "pound");
    put(b, low.x - way * 0.4, low.z + 1.15, eye - 0.7, "comfort");
    back(rest, ["crown", "slump", "hips"]);
  } else if (rage === "kick") {
    put(a, low.x, low.z, eye + 0.9, "scuff");
    put(b, low.x - way * 0.8, low.z - 1.6, eye - 0.4, "crown");
    back(rest, ["slump", "hips", "slump"]);
  } else if (rage === "coach" && c.coach) {
    put(c.coach, low.x, low.z, eye + 0.35, "storm");
    c.coach.clock = 0;
    // They come off past him, and he has something for each of them.
    [a, b, ...rest].forEach((m, i) => { m.put(low.x - way * (2.2 + i * 1.5), low.z + 1.15 + (i % 2) * 0.35, eye, "slump"); m.speed = 1.1; });
  } else if (rage === "ref" && c.ref) {
    put(c.ref, low.x, low.z + 0.7, -Math.PI / 2, "listen");
    put(a, low.x, low.z - 0.45, Math.PI / 2, "argue");
    put(b, low.x - way * 0.95, low.z + 0.1, eye + 0.4, "yell");
    back(rest, ["hips", "crown", "slump"]);
  } else {
    put(a, low.x, low.z, eye + 0.2, "sulk");
    put(b, low.x - way * 1.6, low.z + 0.75, eye, "stand");
    back(rest, ["slump", "hips", "slump"], 3.8);
  }
}

/** What happens while it goes on. `past` is true for the one frame in which a moment goes by. */
export function carryOn(c: Cast, joy: Joy, rage: Rage, at: Place, low: Place, way: Way, t: number, past: (at: number) => boolean) {
  const { hero } = c, eye = way > 0 ? 0 : Math.PI, mates = c.joy.filter((b) => b !== hero);
  if (joy === "bump" && mates[0]) {
    // Three times: a run at each other, up, chest on chest, and down again.
    const every = 1.5, u = t % every, up = clamp((u - 0.5) / 0.62, 0, 1);
    [hero, mates[0]].forEach((b, i) => {
      const s = i ? 1 : -1, off = u < 0.7 ? mix(1.25, 0.24, smooth(u / 0.7)) : mix(0.24, 1.25, smooth((u - 0.8) / 0.65));
      b.x = b.goal.x = at.x; b.z = b.goal.z = at.z + s * off;
      b.yaw = b.goal.yaw = (-s * Math.PI) / 2;
      b.goal.act = up > 0 && up < 1 ? "leap" : "hop";
      b.lift = 0.62 * 4 * up * (1 - up);
    });
  }
  if (joy === "lift") {
    const u = smooth((t - 0.25) / 0.9);
    hero.held = true;
    hero.x = at.x; hero.z = at.z;
    hero.lift = (1.02 + 0.05 * Math.sin(t * 5)) * u;
    if (past(0.7)) hero.goal.act = "perch";
  }
  if (joy === "spike" && past(1.5)) { hero.goal.act = "flex"; hero.clock = 0; }
  if (joy === "photo" && past(3)) for (const b of c.joy) b.goal.act = b.seed > 0.5 ? "cheer" : "clap";
  if (joy === "sky" && past(2.8)) { hero.go({ act: "cheer" }, 0); mates.forEach((b) => b.go({ act: b.seed > 0.4 ? "clap" : "cheer" }, b.seed * 0.4)); }
  if (joy === "strike") {
    // The front one first, then what he knocks over.
    for (const [i, when] of [1.72, 1.86, 1.92, 2.02, 2.06, 2.12].entries()) if (past(when) && mates[i]) { mates[i].go({ act: "lie" }, 0); }
    if (past(2.7)) hero.goal.act = "fist";
  }
  if (joy === "plane") {
    // Round in a circle, the other two on his wings.
    const a = t * 1.15;
    [hero, ...mates.slice(0, 2)].forEach((b, i) => { const q = a - (i ? 0.62 : 0), r = i === 1 ? 1.15 : i === 2 ? 2.15 : 1.6; b.x = b.goal.x = at.x + Math.cos(q) * r; b.z = b.goal.z = at.z + Math.sin(q) * r; b.yaw = b.goal.yaw = q + Math.PI / 2; });
  }
  if (joy === "lights" && past(3)) { mates.slice(0, 4).forEach((b) => b.go({ act: "cheer" }, b.seed * 0.3)); hero.goal.act = "shrug"; }
  if (joy === "salute" && past(3.7)) { hero.goal.act = "point"; mates.forEach((b) => b.go({ act: "clap" }, b.seed * 0.3)); }
  if (rage === "blame") {
    if (past(CUT + 1.5)) { c.sad[0]?.go({ act: "blame" }, 0); c.sad[1]?.go({ act: "yell" }, 0); }
    // A third man steps in.
    if (past(CUT + 1.9)) c.sad[2]?.go({ x: low.x - way * 0.55, z: low.z, yaw: eye, act: "wide", pace: 2.6 }, 0);
  }
  if (rage === "coach" && past(CUT)) { c.sad.forEach((b, i) => b.go({ x: low.x + way * (7 - i * 0.3), z: b.z, yaw: eye, act: "slump", pace: 1.25 }, 0)); if (c.coach) c.coach.clock = 0; }
  if (rage === "coach" && past(CUT + 1.9)) c.coach?.go({ act: "yell", yaw: Math.PI / 2 }, 0);
  if (rage === "ref") {
    if (past(CUT + 1.6)) c.ref?.go({ act: "wave" }, 0);
    if (past(CUT + 2.7)) { c.sad[0]?.go({ act: "crown", yaw: eye }, 0); c.ref?.go({ act: "fold" }, 0); }
  }
  if (rage === "alone" && past(CUT + 0.5)) c.sad[1]?.go({ x: low.x - way * 0.35, z: low.z + 0.66, yaw: eye - 0.5, act: "comfort", pace: 1.7 }, 0);
  if (rage === "kick" && past(CUT + 2.6)) c.sad[0]?.go({ act: "slump" }, 0);
}

/** The ball while it is being spiked: in his hand, into the grass, and up again. Null when it is nobody's business. */
export function spikedBall(t: number, at: Place, way: Way, k: number): V3 | null {
  if (t < 0.62) { const u = smooth(t / 0.45); return [at.x + way * mix(0.25, 0.05, u), mix(1.2, 2.15, u) * k, at.z + way * 0.3]; }
  const fall = 0.09, v = t - 0.62;
  if (v < fall) return [at.x + way * mix(0.35, 0.75, v / fall), mix(1.9, 0.12, v / fall), at.z + way * 0.25];
  const w = v - fall, high = 0.12 + 7.6 * w - 4.9 * w * w;
  return w < 1.55 ? [at.x + way * (0.75 + 1.1 * w), Math.max(0.12, high), at.z + way * (0.25 + 0.5 * w)] : [at.x + way * 2.45, 0.12, at.z + way * 1.02];
}

/** The ball when it is bowled: out of his hand, along the grass and in among them. */
export function bowledBall(t: number, at: Place, k: number): V3 | null {
  const from = at.z - 2.6;
  if (t < 1.02) { const back = smooth(clamp((t - 0.25) / 0.5, 0, 1)), go = smooth(clamp((t - 0.85) / 0.2, 0, 1)); return [at.x - 0.28, mix(mix(0.95, 1.0, back), 0.16, go) * k, from + mix(mix(0.25, -0.5, back), 0.55, go)]; }
  return [at.x - 0.28 * (1 - clamp((t - 1.02) / 0.6, 0, 1)), 0.12, from + 0.55 + Math.min(3.7, 4.2 * (t - 1.02))];
}

/** `at` is wherever the picture is now: the party before the cut, the other side after it. */
export function scoreShot(joy: Joy, rage: Rage, t: number, at: Place, way: Way, open: number): Shot {
  if (t < CUT) {
    const u = smooth(t / CUT), tall = joy === "lift" || joy === "bump" ? 0.25 : joy === "photo" || joy === "sky" ? -0.35 : joy === "boat" ? -0.55 : joy === "strike" ? -0.3 : 0;
    // Somebody is holding this camera, low, and walking round him.
    const a = mix(-0.55, 0.3, u), far = (joy === "photo" ? mix(5.6, 4.7, u) : joy === "dance" || joy === "boat" || joy === "strike" || joy === "plane" ? 5.6 : mix(5, 4, u)) * open;
    return { eye: [at.x + way * Math.cos(a) * far, 1.25 + 0.02 * Math.sin(t * 9), at.z + Math.sin(a) * far], target: [at.x, 1.2 + tall, at.z], fov: 42 };
  }
  // The other side: from his height, moving in slowly. Nobody waves at this camera.
  const u = smooth((t - CUT) / (WHOLE - CUT)), low = rage === "pound" ? 0.7 : rage === "alone" ? 0.85 : 1.35, a = mix(0.42, 0.24, u), far = mix(4.2, 3, u) * open;
  return { eye: [at.x + way * Math.cos(a) * far, low + 0.25, at.z + Math.sin(a) * far], target: [at.x, low - 0.05, at.z], fov: 36 };
}
