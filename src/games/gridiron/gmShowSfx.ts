/**
 * Everything around the football that makes a noise: the clap that breaks a huddle, the stomp-stomp-clap before a third down, the
 * organ, the referee's microphone, the cart and the ambulance, and each network's own way of playing its signature. All of it is
 * synthesized on the shared effects bus, so the sound switch, mute and volume apply. The plans are plain data and tested as such.
 */
import { openSfxVoice } from "../../lib/sfx";
import type { NetworkId } from "./broadcast/networks/networks";
import type { Station } from "./broadcast/networks/stations";
import { loadSoundLevel } from "./gmAmbience";
import { noiseSrc, sting, type StingSpec } from "./gmSfx";

const last = new Map<string, number>();
const gate = (name: string, ms: number) => { const now = performance.now(); if (now - (last.get(name) ?? -1e9) < ms) return false; last.set(name, now); return true; };
const level = () => ({ off: 0, low: 0.45, full: 1 })[loadSoundLevel()];

/** A note or a noise in a plan: when, how long, how loud. */
export interface Hit { at: number; len: number; gain: number; /** Hz, and where it slides to. Noise is filtered around it. */ f: number; to?: number; wave: OscillatorType | "noise"; q?: number }

function play(name: string, wait: number, plan: Hit[], vol: number) {
  const k = level();
  if (!k || !gate(name, wait)) return;
  const end = Math.max(...plan.map((h) => h.at + h.len));
  const v = openSfxVoice(vol * k, (end + 1) * 1000);
  if (!v) return;
  const { ac, out } = v;
  const t0 = ac.currentTime + 0.02;
  for (const h of plan) {
    const env = ac.createGain();
    const t = t0 + h.at;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(h.gain, t + Math.min(0.012, h.len * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0008, t + h.len);
    env.connect(out);
    if (h.wave === "noise") {
      const n = noiseSrc(ac);
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(h.f, t);
      if (h.to) bp.frequency.exponentialRampToValueAtTime(h.to, t + h.len);
      bp.Q.value = h.q ?? 1;
      n.connect(bp).connect(env);
      n.start(t);
      n.stop(t + h.len + 0.05);
    } else {
      const o = ac.createOscillator();
      o.type = h.wave;
      o.frequency.setValueAtTime(h.f, t);
      if (h.to) o.frequency.exponentialRampToValueAtTime(h.to, t + h.len);
      o.connect(env);
      o.start(t);
      o.stop(t + h.len + 0.05);
    }
  }
}

/** Eleven pairs of hands, not quite together. */
export const breakPlan = (r: () => number = Math.random): Hit[] => Array.from({ length: 11 }, () => ({ at: r() * 0.035, len: 0.07 + r() * 0.05, gain: 0.5 + r() * 0.5, f: 1300 + r() * 1500, wave: "noise", q: 1.6 }));
/** Two stomps and a clap, by a whole stand. */
export const stompPlan = (bars: number, r: () => number = Math.random): Hit[] => Array.from({ length: bars }, (_, b) => [0, 0.36, 0.72].flatMap((at, i): Hit[] => (i < 2
  ? [{ at: b * 1.44 + at, len: 0.3, gain: 1, f: 92, to: 44, wave: "sine" }, { at: b * 1.44 + at + r() * 0.02, len: 0.16, gain: 0.7, f: 180, wave: "noise", q: 0.8 }]
  : Array.from({ length: 7 }, () => ({ at: b * 1.44 + at + r() * 0.05, len: 0.12, gain: 0.55, f: 1100 + r() * 1300, wave: "noise" as const, q: 1.1 }))))).flat();
/** The organist, and the answer everybody knows. */
export const organPlan = (key = 0): Hit[] => [[0, 0.16], [5, 0.16], [9, 0.16], [12, 0.3], [9, 0.16], [12, 0.75]].reduce<{ t: number; out: Hit[] }>((s, [n, long]) => {
  const f = 261.6 * 2 ** ((n + key) / 12);
  for (const [m, g] of [[1, 0.5], [2, 0.3], [3, 0.14], [4, 0.1], [0.5, 0.3]]) s.out.push({ at: s.t, len: long + 0.12, gain: g, f: f * m, wave: "sine" });
  s.t += long + 0.03;
  return s;
}, { t: 0, out: [] }).out;
const micPlan: Hit[] = [{ at: 0, len: 0.05, gain: 1, f: 140, wave: "sine" }, { at: 0.01, len: 0.09, gain: 0.5, f: 2600, wave: "noise", q: 0.7 }, { at: 0.16, len: 0.5, gain: 0.05, f: 1180, to: 1240, wave: "sine" }];
export const sirenPlan = (secs: number): Hit[] => Array.from({ length: Math.floor(secs / 0.9) }, (_, i): Hit[] => [{ at: i * 0.9, len: 0.44, gain: 0.35, f: 960, wave: "triangle" }, { at: i * 0.9 + 0.45, len: 0.44, gain: 0.35, f: 720, wave: "triangle" }]).flat();
const enginePlan = (secs: number, f: number): Hit[] => Array.from({ length: Math.ceil(secs / 0.4) }, (_, i): Hit[] => [{ at: i * 0.4, len: 0.46, gain: 0.4, f: f * (1 + 0.1 * Math.sin(i)), wave: "sawtooth" }, { at: i * 0.4, len: 0.46, gain: 0.2, f: 300, wave: "noise", q: 0.6 }]).flat();
/** People getting to their feet to clap a man off. */
export const applausePlan = (secs: number, r: () => number = Math.random): Hit[] => Array.from({ length: Math.round(secs * 46) }, () => { const at = r() * secs; return { at, len: 0.05 + r() * 0.05, gain: 0.35 * Math.sin((at / secs) * Math.PI) + 0.03, f: 900 + r() * 1900, wave: "noise" as const, q: 1.4 }; });
const joggingPlan = (secs: number, r: () => number = Math.random): Hit[] => Array.from({ length: Math.round(secs * 26) }, () => ({ at: r() * secs, len: 0.06, gain: 0.25 + r() * 0.3, f: 240 + r() * 420, wave: "noise" as const, q: 0.9 }));

export const breakHuddle = () => { play("break", 1500, breakPlan(), 0.2); play("jog", 1500, joggingPlan(1.8), 0.1); };
export const stompClap = (bars = 3) => play("stomp", 9000, stompPlan(bars), 0.2);
export const organ = (key = 0) => play("organ", 20000, organPlan(key), 0.11);
export const micOn = () => play("mic", 1500, micPlan, 0.2);
export const siren = (secs: number) => play("siren", 6000, sirenPlan(secs), 0.045);
export const engine = (secs: number, truck: boolean) => play("engine", 5000, enginePlan(secs, truck ? 58 : 96), 0.05);
export const applause = (secs = 3.2) => play("applause", 4000, applausePlan(secs), 0.2);
/** Time winds down for the slow part of a replay, and back up after it. */
export const slowDown = () => play("slow", 900, [{ at: 0, len: 0.7, gain: 0.7, f: 900, to: 90, wave: "noise", q: 1.4 }, { at: 0, len: 0.8, gain: 0.8, f: 130, to: 38, wave: "sine" }], 0.24);
export const speedUp = () => play("fast", 900, [{ at: 0, len: 0.4, gain: 0.7, f: 160, to: 2200, wave: "noise", q: 1.4 }], 0.16);

const TILE: Record<NetworkId | Station, Hit[]> = {
  cbs: [{ at: 0, len: 0.22, gain: 0.6, f: 740, wave: "sine" }, { at: 0.07, len: 0.3, gain: 0.4, f: 1110, wave: "sine" }],
  fox: [{ at: 0, len: 0.16, gain: 0.9, f: 180, to: 70, wave: "triangle" }, { at: 0, len: 0.05, gain: 0.7, f: 2600, wave: "noise", q: 1 }],
  nbc: [0, 0.09, 0.18].map((at, i) => ({ at, len: 0.5, gain: 0.4, f: [784, 988, 1175][i], wave: "sine" as const })),
  // Metal: a low blow, and the ring that stays.
  d3: [{ at: 0, len: 0.5, gain: 0.6, f: 70, to: 38, wave: "sine" }, { at: 0, len: 0.9, gain: 0.16, f: 1310, wave: "triangle" }, { at: 0.02, len: 0.7, gain: 0.1, f: 1973, wave: "sine" }],
  tnf: [{ at: 0, len: 0.14, gain: 0.5, f: 420, to: 2400, wave: "sine" }, { at: 0.1, len: 0.2, gain: 0.3, f: 2400, wave: "triangle" }],
  espn: [{ at: 0, len: 0.05, gain: 0.5, f: 1760, wave: "square" }, { at: 0.06, len: 0.05, gain: 0.35, f: 1760, wave: "square" }],
  nfln: [{ at: 0, len: 0.09, gain: 0.7, f: 330, wave: "triangle" }, { at: 0.1, len: 0.18, gain: 0.6, f: 495, wave: "triangle" }],
  netflix: [{ at: 0, len: 0.5, gain: 0.9, f: 110, to: 72, wave: "sine" }],
  yt: [{ at: 0, len: 0.07, gain: 0.8, f: 520, to: 1100, wave: "sine" }],
  // A relay clicks behind the board; a stick on the rim of a snare drum.
  hs: [{ at: 0, len: 0.03, gain: 0.8, f: 1300, wave: "noise", q: 2 }, { at: 0.03, len: 0.12, gain: 0.3, f: 120, wave: "square" }],
  college: [0, 0.06, 0.12].map((at, i) => ({ at, len: 0.05, gain: 0.5 + i * 0.15, f: 1900, wave: "noise" as const, q: 1.4 })),
  zuno: [{ at: 0, len: 0.12, gain: 0.6, f: 1180, wave: "triangle" }],
  prime: [{ at: 0, len: 0.5, gain: 0.5, f: 1568, wave: "sine" }, { at: 0.05, len: 0.6, gain: 0.3, f: 2349, wave: "sine" }],
  classic: [{ at: 0, len: 0.07, gain: 0.5, f: 520, wave: "square" }, { at: 0.08, len: 0.1, gain: 0.5, f: 1040, wave: "square" }],
  one: [{ at: 0, len: 0.16, gain: 0.8, f: 620, to: 980, wave: "sine" }],
  press: [{ at: 0, len: 0.04, gain: 0.8, f: 2100, wave: "noise", q: 1.2 }, { at: 0.07, len: 0.05, gain: 0.8, f: 1500, wave: "noise", q: 1.2 }, { at: 0.16, len: 0.4, gain: 0.35, f: 1976, wave: "sine" }],
  arcade: [{ at: 0, len: 0.07, gain: 0.4, f: 988, wave: "square" }, { at: 0.07, len: 0.26, gain: 0.4, f: 1319, wave: "square" }],
  chalk: [{ at: 0, len: 0.13, gain: 0.8, f: 3600, to: 2600, wave: "noise", q: 2.6 }, { at: 0.17, len: 0.09, gain: 0.8, f: 3200, to: 3900, wave: "noise", q: 2.6 }],
  varsity: [{ at: 0, len: 0.08, gain: 0.9, f: 240, wave: "noise", q: 0.8 }, { at: 0.1, len: 0.2, gain: 0.5, f: 392, wave: "triangle" }],
  gala: [{ at: 0, len: 0.7, gain: 0.4, f: 1047, wave: "sine" }, { at: 0.03, len: 0.7, gain: 0.3, f: 1319, wave: "sine" }, { at: 0.06, len: 0.8, gain: 0.25, f: 1976, wave: "sine" }],
  vision: [0, 0.05, 0.1].map((at, i) => ({ at, len: 0.045, gain: 0.45, f: 1500 + i * 340, wave: "square" as const })),
};
/** One of the measured numbers lands. */
export const tile = (net: NetworkId | Station) => play("tile", 90, TILE[net], 0.09);

/** A season's tune in a network's own arrangement: the same notes, another band. */
export function arrange(s: StingSpec, net: NetworkId | Station): StingSpec {
  if (net === "zuno") return s;
  const end = Math.max(...s.notes.map(([, at, len]) => at + len));
  const top = Math.max(...s.notes.map(([n]) => n));
  if (net === "prime") return { voice: "glass", root: s.root / 2, notes: [[0, 0, end + 1.4], [7, 0, end + 1.4], ...s.notes.map(([n, at, len]): [number, number, number] => [n + 12, at * 1.7, len * 1.8 + 0.4]), [top + 24, end * 1.7, 1.5]] };
  if (net === "classic") return { voice: "arcade", root: s.root, notes: [...s.notes.flatMap(([n, at, len]): Array<[number, number, number]> => [[n, at, len * 0.7], [n + 4, at, len * 0.7], [n + 7, at, len * 0.7]]), [0, end + 0.05, 0.12], [0, end + 0.2, 0.12], [12, end + 0.35, 0.5]] };
  if (net === "one") return { voice: "mallet", root: s.root * 2, notes: [...s.notes.map(([n, at]): [number, number, number] => [n, at * 0.8, 0.3]), ...s.notes.map(([n, at]): [number, number, number] => [n + 12, at * 0.8 + 0.09, 0.3]), [top + 12, end * 0.8 + 0.1, 0.6]] };
  type N = [number, number, number];
  // The stations of NFL mode. The tunes are the game's own; only the band changes.
  if (net === "cbs") return { voice: "brass", root: s.root, notes: [[-12, 0, end * 1.1], ...s.notes.flatMap(([n, at, len]): N[] => [[n, at * 1.1, len], [n + 7, at * 1.1, len]]), [top + 12, end * 1.1 + 0.06, 0.8]] };
  if (net === "fox") return { voice: "march", root: s.root * 0.75, notes: [...Array.from({ length: Math.ceil(end / 0.2) }, (_, i): N => [-12, i * 0.2, 0.09]), ...s.notes.flatMap(([n, at, len]): N[] => [[n, at, len * 0.8], [n + 12, at, len * 0.5]]), [0, end + 0.05, 0.1], [0, end + 0.2, 0.1], [12, end + 0.35, 0.7]] };
  if (net === "nbc") return { voice: "strings", root: s.root, notes: [...s.notes.flatMap(([n, at, len]): N[] => [[n, at * 1.3, len * 1.5], [n + 4, at * 1.3 + 0.03, len * 1.5]]), [top + 5, end * 1.3, 0.3], [top + 12, end * 1.3 + 0.25, 1.1]] };
  if (net === "tnf") return { voice: "arcade", root: s.root / 2, notes: [...Array.from({ length: Math.ceil(end / 0.12) }, (_, i): N => [i % 2 ? 7 : 0, i * 0.12, 0.08]), ...s.notes.map(([n, at, len]): N => [n + 24, at, len]), [24, end + 0.04, 0.9]] };
  if (net === "espn") return { voice: "brass", root: s.root * 1.12, notes: [...s.notes.flatMap(([n, at, len]): N[] => [[n, at * 0.85, len * 0.45], [n, at * 0.85 + 0.09, len * 0.35], [n - 12, at * 0.85, len * 0.8]]), [top + 5, end * 0.85 + 0.04, 0.5]] };
  if (net === "nfln") return { voice: "band", root: s.root * 0.9, notes: [[0, 0, 0.1], [0, 0.12, 0.1], ...s.notes.flatMap(([n, at, len]): N[] => [[n, at + 0.26, len], [n - 5, at + 0.26, len]]), [top + 7, end + 0.32, 0.8]] };
  if (net === "netflix") return { voice: "organ", root: Math.max(46, s.root / 4), notes: [[0, 0, 0.32], [0, 0.42, 1.8], ...s.notes.map(([n, at, len]): N => [n + 24, 0.62 + at * 1.2, len * 1.2]), [12, 0.42, 1.8]] };
  if (net === "yt") return { voice: "mallet", root: s.root * 1.5, notes: [...s.notes.map(([n, at]): N => [n, at * 0.7, 0.18]), [top + 4, end * 0.7 + 0.05, 0.14], [top + 9, end * 0.7 + 0.16, 0.14], [top + 16, end * 0.7 + 0.27, 0.4]] };
  // Nine kids and a tuba, a little slower than they meant to be. Then the real thing: the whole band, drums and all.
  if (net === "hs") return { voice: "band", root: s.root * 0.94, notes: [...s.notes.map(([n, at, len]): N => [n, at * 1.25, len]), ...s.notes.filter((_, i) => i % 2 === 0).map(([n, at]): N => [n - 12, at * 1.25 + 0.03, 0.12]), [top, end * 1.25 + 0.12, 0.6]] };
  if (net === "college") return { voice: "band", root: s.root * 1.06, notes: [...Array.from({ length: Math.ceil(end / 0.15) }, (_, i): N => [i % 4 ? -12 : -19, i * 0.15, 0.06]), ...s.notes.flatMap(([n, at, len]): N[] => [[n, at, len], [n + 7, at, len * 0.9], [n + 12, at, len * 0.8]]), [top + 5, end + 0.06, 0.16], [top + 7, end + 0.24, 0.16], [top + 12, end + 0.42, 1.1], [0, end + 0.42, 1.1]] };
  // A newsreel march, tapped out underneath.
  if (net === "press") return { voice: "march", root: s.root, notes: [...s.notes.flatMap(([n, at, len]): N[] => [[n, at, len * 0.8], [n - 5, at, len * 0.8]]), ...Array.from({ length: Math.ceil(end / 0.16) }, (_, i): N => [i % 4 ? -12 : -17, i * 0.16, 0.05]), [top + 5, end + 0.06, 0.6]] };
  // One channel of a very small computer, playing chords by running up them.
  if (net === "arcade") return { voice: "chip", root: s.root * 2, notes: [...s.notes.flatMap(([n, at, len]): N[] => Array.from({ length: Math.max(3, Math.round(len / 0.05)) }, (_, i): N => [n + [0, 4, 7, 12][i % 4], at + i * 0.05, 0.045])), [top + 12, end + 0.04, 0.08], [top + 16, end + 0.12, 0.08], [top + 19, end + 0.2, 0.4]] };
  // Somebody whistling the fight song in an empty classroom.
  if (net === "chalk") return { voice: "flute", root: s.root * 2, notes: [...s.notes.map(([n, at, len]): N => [n + 12, at * 1.15, len * 1.1]), [top + 7, end * 1.15 + 0.04, 0.14], [top + 12, end * 1.15 + 0.2, 0.55]] };
  // The marching band: melody, the low brass a fifth down, and the bass drum's own notes.
  if (net === "varsity") return { voice: "band", root: s.root, notes: [...s.notes.flatMap(([n, at, len]): N[] => [[n, at, len], [n + 12, at, len], [n - 12, at, len * 0.6]]), [top, end + 0.08, 0.14], [top + 5, end + 0.24, 0.14], [top + 12, end + 0.4, 0.8], [0, end + 0.4, 0.8]] };
  // After dinner: a vibraphone, unhurried, with a rich last chord.
  if (net === "gala") return { voice: "vibes", root: s.root, notes: [...s.notes.map(([n, at, len]): N => [n + 12, at * 1.5, len + 0.5]), ...[0, 4, 11, 14, 18].map((n, i): N => [n, end * 1.5 + i * 0.07, 1.6])] };
  return { voice: "scoreboard", root: s.root * 2, notes: s.notes.flatMap(([n, at, len]): Array<[number, number, number]> => Array.from({ length: Math.max(2, Math.round(len / 0.075)) }, (_, i) => [n + (i % 2 ? 12 : 0), at + i * 0.075, 0.05])) };
}
export const signature = (s: StingSpec, net: NetworkId | Station, vol = 1) => sting(arrange(s, net), vol);
