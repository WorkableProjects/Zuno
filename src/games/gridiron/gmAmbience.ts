/**
 * The stadium around the game: a crowd that never stops and never audibly repeats, the weather, and the building.
 *
 * - `crowdMood` decides how loud and how keen the stands are. Pure.
 * - `StadiumBed` is the sound itself: loops of noise shaped like many voices, whose lengths share no common multiple
 *   worth hearing, drifting slowly against each other. Now and then a stomp, a drumline, an organ or the PA.
 * - `StadiumSound` owns all of it for one game. It starts when there is something to hear and takes everything down
 *   when there is not: leaving, a hidden tab, mute, sfx off, or the option set to off. It also fires the field cues
 *   from the playback time it is told, so a skip or a scrub never plays what was jumped over.
 */
import { getVolume, isMuted, subscribeMuted } from "../../lib/audio";
import { getSfxContext, isSfxEnabled, openSfxBed, subscribeSfx, type SfxBed } from "../../lib/sfx";
import { burst, heard, isCrowd, placed, playCue, Rack, shout, thump, type CrowdCue, type Cue, type CueName, type FieldCue, type View } from "./gmFieldSfx";
import { horn, whistle } from "./gmSfx";
import type { Team, Weather } from "./gmTypes";

// ---------------------------------------------------------------------------
// The option, kept on this device like the broadcast settings

export type SoundLevel = "off" | "low" | "full";
export const SOUND_KEY = "gridiron.sound";
export const parseSoundLevel = (raw: string | null): SoundLevel => (raw === "off" || raw === "low" ? raw : "full");
export function loadSoundLevel(): SoundLevel {
  try {
    return parseSoundLevel(window.localStorage.getItem(SOUND_KEY));
  } catch {
    return "full";
  }
}
export function saveSoundLevel(v: SoundLevel) {
  try {
    window.localStorage.setItem(SOUND_KEY, v);
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}

// ---------------------------------------------------------------------------
// Mood

export interface Scene {
  /** pregame, waiting for the snap, the ball in play, after a play, a break, or the game over. */
  phase: "pregame" | "presnap" | "live" | "between" | "break" | "final";
  /** The next snap is a kickoff or a try, not a scrimmage down. */
  kick: boolean;
  poss: 0 | 1;
  down: number;
  ballOn: number;
  quarter: number;
  clock: number;
  score: [number, number];
  market: Team["market"];
  playoff: boolean;
  neutral: boolean;
}
export interface Mood {
  /** 0 empty to 1 deafening. */
  level: number;
  /** How open the voices are: 0 a murmur, 1 shouting. */
  bright: number;
  /** How much the moment hangs on the next snap. Brings the stomping. */
  tension: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** How the stands feel. The home crowd is loud on defense, loudest on third down, and hushes for its own offense at the line. */
export function crowdMood(s: Scene): Mood {
  const lead = s.score[0] - s.score[1];
  let level = { Small: 0.4, Medium: 0.47, Large: 0.54 }[s.market] + (s.playoff ? 0.1 : 0);
  let tension = s.playoff ? 0.15 : 0;
  if (s.phase === "break") return { level: level * 0.6, bright: 0.15, tension: 0 };
  if (s.phase === "pregame") return { level: level * 0.9, bright: 0.3, tension: 0.1 };
  if (s.phase === "final") {
    const happy = s.neutral || lead > 0;
    return { level: happy ? level + 0.25 : level * 0.4, bright: happy ? 0.8 : 0.05, tension: 0 };
  }
  const close = s.quarter >= 4 && s.clock <= 300 && Math.abs(lead) <= 8;
  if (close) {
    level += 0.13;
    tension += 0.35;
  }
  // Out of reach, people sit down, and then they go home.
  if (s.quarter >= 3 && lead <= -17) level *= s.quarter >= 4 ? 0.5 : 0.65;
  else if (s.quarter >= 3 && lead >= 21) level *= 0.85;

  if (s.kick) level += 0.08;
  else {
    const defending = s.neutral ? 0.5 : s.poss === 1 ? 1 : 0;
    if (defending) {
      level += defending * (0.06 + (s.down === 3 ? 0.24 : s.down >= 4 ? 0.28 : 0) + (s.ballOn >= 80 ? 0.1 : 0));
      tension += defending * ((s.down >= 3 ? 0.5 : 0) + (s.ballOn >= 80 ? 0.2 : 0));
    } else {
      if (s.ballOn >= 80) level += 0.06;
      if (s.phase === "presnap") level *= 0.42;
    }
  }
  if (s.phase === "live") level += 0.07;
  if (s.phase === "between") level *= 0.9;
  level = clamp01(level);
  tension = clamp01(tension);
  return { level, bright: clamp01(level * 0.75 + tension * 0.35 - 0.1), tension };
}

// ---------------------------------------------------------------------------
// The bed

/** Seconds of each loop. Together they line up again only after hours. */
const LOOPS = [7.31, 11.93, 5.87];
const babbles = new WeakMap<BaseAudioContext, AudioBuffer[]>();
/** Noise that rises and falls like many people talking at once, its ends blended so the loop has no seam. */
function babble(ac: BaseAudioContext): AudioBuffer[] {
  const have = babbles.get(ac);
  if (have) return have;
  const made = LOOPS.map((secs) => {
    const n = Math.floor(ac.sampleRate * secs);
    const over = Math.floor(ac.sampleRate * 0.4);
    const raw = new Float32Array(n + over);
    // Syllables: a new loudness a few times a second, eased towards.
    let [lp, amp, aim] = [0, 0.7, 0.7];
    const syllable = Math.floor(ac.sampleRate * 0.17);
    const ease = 1 - Math.exp(-1 / (ac.sampleRate * 0.06));
    for (let i = 0; i < raw.length; i++) {
      if (i % syllable === 0) aim = 0.45 + Math.random() * 0.75;
      amp += (aim - amp) * ease;
      const w = Math.random() * 2 - 1;
      lp += (w - lp) * 0.16;
      raw[i] = (lp * 1.5 + w * 0.16) * amp;
    }
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = raw[i];
    for (let i = 0; i < over; i++) {
      const u = i / over;
      d[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u);
    }
    return buf;
  });
  babbles.set(ac, made);
  return made;
}

const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
/** The inside of a dome: two seconds of tail, darker as it goes. */
function roof(ac: BaseAudioContext): AudioBuffer {
  const have = rooms.get(ac);
  if (have) return have;
  const n = Math.floor(ac.sampleRate * 1.9);
  const buf = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * k);
      d[i] = lp * (1 - k) ** 2.6 * 0.5;
    }
  }
  rooms.set(ac, buf);
  return buf;
}

export type Detail = "stomp" | "claps" | "organ" | "drums" | "pa";
/** What might be heard next, if anything. Stomping belongs to a tense defense, music to the gaps between plays. */
export function detailFor(m: Mood, phase: Scene["phase"], roll: number): Detail | null {
  if (phase === "live" || phase === "final") return null;
  if (m.tension >= 0.5) return roll < 0.7 ? "stomp" : roll < 0.9 ? "claps" : null;
  // The home offense is at the line: leave it quiet.
  if (phase === "presnap" && m.level < 0.35) return roll < 0.15 ? "pa" : null;
  return roll < 0.2 ? "organ" : roll < 0.38 ? "drums" : roll < 0.6 ? "pa" : roll < 0.75 ? "claps" : null;
}

export class StadiumBed {
  private readonly rack: Rack;
  private readonly crowd: GainNode;
  private readonly bright: GainNode;
  private readonly react: GainNode;
  private readonly presence: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly nodes: AudioNode[] = [];
  private readonly drift: AudioParam[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private mood: Mood = { level: 0.4, bright: 0.2, tension: 0 };
  private phase: Scene["phase"] = "pregame";
  private near = 1;

  constructor(private readonly ac: BaseAudioContext, out: AudioNode, weather: Weather, fade = 1.4) {
    const dome = weather === "Dome";
    const t = ac.currentTime;
    this.presence = this.gain(0);
    this.presence.gain.setValueAtTime(0, t);
    this.presence.gain.linearRampToValueAtTime(1, t + fade);
    this.presence.connect(out);
    this.react = this.gain(1);
    // Snow in the air and on every surface takes the edge off; a roof keeps the low end in.
    const air = this.filter("lowpass", weather === "Snow" ? 1700 : dome ? 4200 : 6500, 0.5);
    this.react.connect(air).connect(this.presence);
    if (dome) {
      const room = this.keep(ac.createConvolver());
      room.buffer = roof(ac);
      air.connect(room).connect(this.gain(0.75)).connect(this.presence);
    } else {
      // The far stand answers a moment later.
      const far = this.keep(ac.createDelay(1));
      far.delayTime.value = 0.27;
      air.connect(far).connect(this.filter("lowpass", 1100, 0.5)).connect(this.gain(0.28)).connect(this.presence);
    }
    this.crowd = this.gain(0.1);
    this.crowd.connect(this.react);
    this.bright = this.gain(0.1);
    this.bright.connect(this.crowd);
    const [a, b, c] = babble(ac);
    // The bowl's low rumble, two stands of voices left and right, and the shouting on top.
    this.layer(a, this.filter("lowpass", dome ? 420 : 330, 0.6), dome ? 0.95 : 0.7, 0, this.crowd);
    this.layer(b, this.filter("bandpass", 560, 0.8), 0.8, -0.55, this.crowd);
    this.layer(c, this.filter("bandpass", 940, 0.9), 0.6, 0.55, this.crowd);
    this.layer(b, this.filter("bandpass", 2300, 0.7), 0.9, 0.2, this.bright, 1.13);

    if (weather === "Wind" || weather === "Snow") {
      const w = this.filter("bandpass", 420, 1.1);
      const g = this.layer(a, w, weather === "Wind" ? 0.02 : 0.01, -0.2, this.presence, 0.61);
      this.sway(g.gain, 0.09, weather === "Wind" ? 0.01 : 0.004);
      this.sway(w.frequency, 0.13, 170);
    }
    if (weather === "Rain") {
      this.layer(c, this.filter("highpass", 2600, 0.4), 0.05, 0.3, this.presence, 1.7);
      this.layer(b, this.filter("bandpass", 1300, 0.5), 0.02, -0.3, this.presence, 1.4);
    }
    this.rack = new Rack(ac, this.react);
    this.next();
  }

  private keep<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }
  private gain(v: number): GainNode {
    const g = this.keep(this.ac.createGain());
    g.gain.value = v;
    return g;
  }
  private filter(type: BiquadFilterType, f: number, q: number): BiquadFilterNode {
    const b = this.keep(this.ac.createBiquadFilter());
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }
  private layer(buf: AudioBuffer, shape: AudioNode, level: number, pan: number, to: AudioNode, rate = 1): GainNode {
    const s = this.ac.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = this.gain(level);
    s.connect(shape).connect(g);
    // Slow drift, set again with every detail.
    const wander = this.gain(1);
    g.connect(wander);
    this.drift.push(wander.gain);
    let tail: AudioNode = wander;
    if (this.ac.createStereoPanner) {
      const p = this.keep(this.ac.createStereoPanner());
      p.pan.value = pan;
      wander.connect(p);
      tail = p;
    }
    tail.connect(to);
    s.start(this.ac.currentTime, Math.random() * buf.duration);
    this.sources.push(s);
    return g;
  }
  private sway(p: AudioParam, hz: number, depth: number) {
    const o = this.ac.createOscillator();
    o.frequency.value = hz * (0.8 + Math.random() * 0.4);
    o.connect(this.gain(depth)).connect(p);
    o.start();
    this.sources.push(o);
  }

  set(mood: Mood, phase: Scene["phase"]) {
    // The home side hushes faster than it warms up.
    const slow = mood.level < this.mood.level ? 0.35 : 0.8;
    this.mood = mood;
    this.phase = phase;
    const t = this.ac.currentTime;
    this.crowd.gain.setTargetAtTime(0.05 + 0.42 * mood.level ** 1.5, t, slow);
    this.bright.gain.setTargetAtTime(0.05 + 0.75 * mood.bright, t, slow);
  }
  /** Steps back behind a pause, a halftime sheet or a card on air. 1 is in the seats. */
  duck(near: number) {
    if (near === this.near) return;
    this.near = near;
    const { gain } = this.presence;
    const t = this.ac.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(near, t, 0.25);
  }
  /** The whole bowl moves with a reaction, and takes its time to settle. A visiting score takes the air out of it. */
  answer(name: CrowdCue, power: number, wait = 0) {
    shout(this.rack, name, power, wait);
    const { gain } = this.react;
    const t = this.ac.currentTime + wait;
    gain.cancelScheduledValues(t);
    if (name === "hush") {
      gain.setTargetAtTime(1 - 0.8 * power, t, 0.25);
      gain.setTargetAtTime(1, t + 2.5 + 3 * power, 2.2);
    } else {
      const up = { roar: 0.7, cheer: 0.4, swell: 0.4, boo: 0.15, gasp: -0.25, groan: -0.35 }[name];
      gain.setTargetAtTime(1 + up * power, t, 0.2);
      gain.setTargetAtTime(1, t + (name === "roar" ? 4 : 1.2), 1.4);
    }
  }

  /** One timer at a time: drift the layers, maybe add a detail, and set the next. */
  private next() {
    this.timer = setTimeout(() => {
      const t = this.ac.currentTime;
      for (const p of this.drift) p.setTargetAtTime(0.8 + Math.random() * 0.4, t, 2.5);
      const d = this.near >= 0.7 ? detailFor(this.mood, this.phase, Math.random()) : null;
      if (d) this.detail(d);
      this.next();
    }, 5000 + Math.random() * 6000);
  }
  detail(d: Detail) {
    const t = this.ac.currentTime + 0.05;
    if (d === "stomp" || d === "claps") {
      // Thousands of feet are never quite together: a few smeared beats, quickening a little.
      const v = this.rack.voice(d === "stomp" ? 0.3 : 0.16);
      let at = t;
      for (let i = 0; i < 12; i++) {
        const level = Math.min(1, 0.35 + i * 0.08);
        if (d === "stomp") {
          thump(v, at, 82, 48, 0.2, 0.8 * level);
          burst(v, at, { f: 240, type: "lowpass", q: 0.6, peak: 0.6 * level, attack: 0.02, len: 0.16 });
        } else burst(v, at, { f: 1500, q: 0.8, peak: 0.8 * level, attack: 0.012, len: 0.09 });
        at += 0.52 - i * 0.012;
      }
    } else if (d === "drums") {
      // A drumline somewhere behind the end zone, playing a figure made up on the spot.
      const v = this.rack.voice(0.13, -0.45);
      const bar = Array.from({ length: 16 }, (_, i) => (i % 8 === 0 ? 1 : i % 4 === 0 ? 0.7 : Math.random() < 0.45 ? 0.4 : 0));
      for (let i = 0; i < 48; i++) {
        const hit = i > 44 ? 0 : bar[i % 16];
        if (!hit) continue;
        const at = t + i * 0.125;
        burst(v, at, { f: 1900, q: 0.7, peak: hit * 0.6, len: 0.07 });
        if (i % 8 === 0) thump(v, at, 95, 60, 0.2, 0.8);
      }
    } else if (d === "organ") {
      // A short climb through a pentatonic scale, a different one each time.
      const v = this.rack.voice(0.075, 0.35);
      const scale = [0, 2, 4, 7, 9, 12, 14, 16];
      const root = 233 * 2 ** (Math.floor(Math.random() * 5) / 12);
      let step = Math.floor(Math.random() * 3);
      let at = t;
      for (let i = 0; i < 7; i++) {
        const len = i === 6 ? 0.8 : Math.random() < 0.35 ? 0.3 : 0.16;
        this.pipe(v, root * 2 ** (scale[step] / 12), at, len);
        if (i === 6) this.pipe(v, (root * 2 ** (scale[step] / 12)) / 2, at, len);
        at += len + 0.03;
        step = Math.max(0, Math.min(scale.length - 1, step + (Math.random() < 0.7 ? 1 : -1)));
      }
    } else {
      // The announcer, too far off to make out: a voice reduced to its rhythm and vowels.
      const v = this.rack.voice(0.11, 0.15);
      const o = this.ac.createOscillator();
      o.type = "sawtooth";
      const mouth = this.ac.createBiquadFilter();
      mouth.type = "bandpass";
      mouth.Q.value = 2.2;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      let at = t;
      const words = 8 + Math.floor(Math.random() * 6);
      for (let i = 0; i < words; i++) {
        const len = 0.13 + Math.random() * 0.14;
        o.frequency.setTargetAtTime(118 + Math.random() * 34 - i * 2, at, 0.04);
        mouth.frequency.setTargetAtTime(420 + Math.random() * 800, at, 0.03);
        g.gain.setTargetAtTime(0.9, at, 0.02);
        g.gain.setTargetAtTime(0.03, at + len * 0.7, 0.04);
        at += len + (Math.random() < 0.2 ? 0.22 : 0.02);
      }
      g.gain.setTargetAtTime(0.0001, at, 0.05);
      o.connect(mouth).connect(g).connect(v.out);
      v.run(o, t, at + 0.3);
    }
  }
  private pipe(v: ReturnType<Rack["voice"]>, f: number, at: number, len: number) {
    for (const [ratio, level] of [[1, 0.5], [2, 0.25], [3, 0.12]] as const) {
      const o = this.ac.createOscillator();
      o.frequency.value = f * ratio;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + 0.02);
      g.gain.setValueAtTime(level, at + len);
      g.gain.linearRampToValueAtTime(0, at + len + 0.05);
      o.connect(g).connect(v.out);
      v.run(o, at, at + len + 0.07);
    }
  }

  /** Fades out, then lets go of every node and calls `done`. A stopped clock would never end the fade, so then it is at once. */
  stop(fade: number, done: () => void) {
    clearTimeout(this.timer);
    const t = this.ac.currentTime;
    const { gain } = this.presence;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0, t, fade / 4);
    const gone = () => {
      for (const s of this.sources) s.disconnect();
      for (const n of this.nodes) n.disconnect();
      done();
    };
    const at = fade > 0 && this.ac.state === "running" ? t + fade : t;
    if (at > t) this.sources[0].onended = gone;
    this.rack.stop(at);
    for (const s of this.sources) s.stop(at);
    if (at <= t) gone();
  }
}

// ---------------------------------------------------------------------------
// The owner

/** Script seconds in one tick beyond which the playhead was moved, not played. */
const JUMP = 0.8;
/** Real seconds between two of the same cue. */
const GAP: Partial<Record<CueName, number>> = { pads: 0.05, hit: 0.09, turf: 0.1, step: 0.12, whistle: 0.6, cheer: 0.7, groan: 0.7, roar: 2, boo: 1.5, gasp: 0.6 };

export class StadiumSound {
  private voice: SfxBed | null = null;
  private field: { voice: SfxBed; rack: Rack } | null = null;
  private bed: StadiumBed | null = null;
  private weather: Weather | null = null;
  private off: Array<() => void> = [];
  private scene: Scene | null = null;
  private near = 1;
  private level: SoundLevel = "full";
  // The play being shown.
  private cues: Cue[] = [];
  private at = 0;
  private next = 0;
  private dir: 1 | -1 = 1;
  private live = true;
  private speed = 1;
  private view: View = "behind";
  private readonly ball: [number, number] = [60, 26.7];
  private readonly lastAt = new Map<CueName, number>();

  /** Entering the ground. Every enter is paired with a leave, however often React repeats them. */
  enter(weather: Weather, level: SoundLevel) {
    this.leave();
    this.weather = weather;
    this.level = level;
    const sync = () => this.sync();
    const ac = getSfxContext();
    ac?.addEventListener?.("statechange", sync);
    document.addEventListener("visibilitychange", sync);
    this.off = [subscribeSfx(sync), subscribeMuted(sync), () => ac?.removeEventListener?.("statechange", sync), () => document.removeEventListener("visibilitychange", sync)];
    this.sync();
  }
  leave() {
    this.off.forEach((f) => f());
    this.off = [];
    this.weather = null;
    this.sync();
  }
  setLevel(v: SoundLevel) {
    if (v === this.level) return;
    this.level = v;
    // The level is built into the voices.
    this.silence(0.3);
    this.sync();
  }
  get playing() {
    return this.bed !== null;
  }

  private sync() {
    const want = this.weather !== null && this.level !== "off" && !document.hidden && isSfxEnabled() && !isMuted() && getVolume() > 0;
    if (!want) return this.silence(document.hidden ? 0.15 : 0.6);
    if (this.bed) return;
    // Null until the browser has unlocked audio; the context's own event brings us back here.
    const k = this.level === "low" ? 0.45 : 1;
    const voice = openSfxBed(k);
    if (!voice) return;
    const field = openSfxBed(this.level === "low" ? 0.6 : 1);
    if (!field) return voice.stop();
    this.voice = voice;
    this.field = { voice: field, rack: new Rack(field.ac, field.out) };
    this.bed = new StadiumBed(voice.ac, voice.out, this.weather!);
    this.lastAt.clear();
    this.apply();
    this.bed.duck(this.near);
  }
  private silence(fade: number) {
    const { bed, voice, field } = this;
    if (!bed) return;
    this.bed = this.voice = this.field = null;
    field!.rack.stop(field!.voice.ac.currentTime);
    field!.voice.stop();
    bed.stop(fade, () => voice!.stop());
  }

  setScene(s: Scene) {
    this.scene = s;
    this.apply();
  }
  private apply() {
    if (this.scene) this.bed?.set(crowdMood(this.scene), this.scene.phase);
  }
  duck(near: number) {
    this.near = near;
    this.bed?.duck(near);
  }

  /** A play goes up on the field, from `from` seconds in. Nothing before that is ever played. */
  load(cues: Cue[], from: number, o: { live: boolean; dir: 1 | -1 }) {
    this.cues = cues;
    this.live = o.live;
    this.dir = o.dir;
    this.seek(from);
  }
  playback(speed: number, view: View) {
    this.speed = speed;
    this.view = view;
  }
  private seek(t: number) {
    this.at = t;
    this.next = 0;
    this.lastAt.clear();
    while (this.next < this.cues.length && this.cues[this.next].t < t - 0.001) this.next++;
  }
  /**
   * The playhead, as the field draws it. The 3D field reports ten times a second, so whatever is due before the
   * next report is scheduled now, for its exact moment. Called every frame: it allocates nothing unless a cue is due.
   */
  time(t: number) {
    if (t < this.at - 0.03 || t > this.at + JUMP) this.seek(t);
    else this.at = Math.max(this.at, t);
    const until = t + 0.13 + 0.03 * this.speed;
    while (this.next < this.cues.length && this.cues[this.next].t <= until) {
      const c = this.cues[this.next++];
      if (c.t < t - 0.03) continue;
      this.fire(c, Math.max(0, c.t - t) / Math.max(0.1, this.speed));
    }
  }
  private fire(c: Cue, wait: number) {
    // The hush at the line ends with the snap, whether or not anything can be heard yet.
    if (this.live && this.scene?.phase === "presnap" && (c.name === "snap" || c.name === "kick")) this.setScene({ ...this.scene, phase: "live" });
    if (c.at) {
      this.ball[0] = c.at[0] * 0.5 + this.ball[0] * 0.5;
      this.ball[1] = c.at[1] * 0.5 + this.ball[1] * 0.5;
    }
    if (!this.bed || !this.field || !heard(c, this.live, this.speed)) return;
    const now = this.field.voice.ac.currentTime + wait;
    if (now - (this.lastAt.get(c.name) ?? -1e9) < (GAP[c.name] ?? 0.05)) return;
    this.lastAt.set(c.name, now);
    const level = this.level === "low" ? 0.6 : 1;
    if (c.name === "whistle") return whistle(c.power < 0.8 ? 0.3 : 0.42, wait, level);
    if (c.name === "horn") return horn(wait, level);
    if (isCrowd(c.name)) return this.bed.answer(c.name, c.power, wait);
    const { pan, near } = placed(c.at, this.ball, this.view, this.dir);
    playCue(this.field.rack, c.name as FieldCue, c.power, { wait, pan, near, pitch: this.speed < 1 ? 0.55 + 0.45 * this.speed : 1, dur: c.dur && c.dur / this.speed });
  }
  /** The end of the game: the horn, and whatever the stands think of it. */
  finalHorn(homeWon: boolean) {
    if (!this.bed) return;
    horn(0, this.level === "low" ? 0.6 : 1);
    this.bed.answer(homeWon ? "roar" : "hush", 0.9, 0.3);
  }
}
