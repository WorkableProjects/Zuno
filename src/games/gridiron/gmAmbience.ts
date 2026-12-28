/**
 * The stadium around the game: a crowd that never stops and never audibly repeats, the weather, and the building.
 *
 * - `crowdMood` decides how loud and how keen the stands are. Pure.
 * - `StadiumBed` is the sound itself: recorded crowd and weather loops of different lengths, drifting slowly against
 *   each other, with a drumline now and then. The recordings are in gmSamples.ts.
 * - `StadiumSound` owns all of it for one game. It starts when there is something to hear and takes everything down
 *   when there is not: leaving, a hidden tab, mute, sfx off, or the option set to off. It also fires the field cues
 *   from the playback time it is told, so a skip or a scrub never plays what was jumped over.
 */
import { lasts, type Impact } from "./sim/log/impacts";
import { Bag, heckler, perform, type ChantId } from "./gmVoices";
import { ritualOf } from "./nfl/rituals";
import { getVolume, isMuted, subscribeMuted } from "../../lib/audio";
import { getSfxContext, isSfxEnabled, openSfxBed, subscribeSfx, type SfxBed } from "../../lib/sfx";
import { heard, isCrowd, placed, playCue, Rack, shout, type CrowdCue, type Cue, type CueName, type FieldCue, type View } from "./gmFieldSfx";
import type { SkySound } from "./gmSky";
import { clip, loadClips, loadLater, type Clip } from "./gmSamples";
import { EASY, ground, TENSE } from "./gmGround";
import { yell } from "./gmShouts";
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
  // A good day: they are up, and they stay up.
  if (!s.neutral && lead > 0) level += lead >= 10 ? 0.13 : 0.08;
  // Out of reach, people sit down, and then they go home.
  if (s.quarter >= 3 && lead <= -17) level *= s.quarter >= 4 ? 0.5 : 0.65;
  else if (s.quarter >= 3 && lead >= 21) level *= 0.85;

  if (s.kick) level += 0.08;
  else {
    const defending = s.neutral ? 0.5 : s.poss === 1 ? 1 : 0;
    if (defending) {
      level += defending * (0.06 + (s.down === 3 ? 0.36 : s.down >= 4 ? 0.4 : 0) + (s.ballOn >= 80 ? 0.1 : 0));
      tension += defending * ((s.down >= 3 ? 0.5 : 0) + (s.ballOn >= 80 ? 0.2 : 0));
    } else {
      if (s.ballOn >= 80) level += 0.06;
      if (s.phase === "presnap") level *= 0.55;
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

export type Detail = "drums" | "cheer" | "voice" | "beat" | "tense" | "easy" | "vendor" | "fan";
/** What might be heard next, if anything: a drumline in the gaps, voices rising behind a tense defense. */
export function detailFor(m: Mood, phase: Scene["phase"], roll: number): Detail | null {
  if (phase === "live" || phase === "final") return null;
  if (m.tension >= 0.5) return roll < 0.3 ? "cheer" : roll < 0.78 ? "tense" : roll < 0.9 ? "fan" : "voice";
  // The home offense is at the line: leave it quiet.
  if (phase === "presnap" && m.level < 0.35) return null;
  return roll < 0.1 ? "drums" : roll < 0.2 ? "voice" : roll < 0.3 ? "fan" : roll < 0.38 ? "vendor" : roll < 0.5 && m.level > 0.4 ? "beat" : roll < 0.72 ? "easy" : null;
}

/** How much of the wall of noise is up: nothing on an ordinary down, all of it when seventy thousand people want a stop. */
export const wallOf = (m: Mood): number => clamp01((m.level - 0.62) / 0.34) * (0.3 + 0.55 * m.tension);
/** How loud each kind stands beside the crowd at its hardest. The recordings are all equally loud. */
const SKY_LEVEL: Record<SkySound, number> = { drizzle: 0.1, rain: 0.17, downpour: 0.3, storm: 0.27, flurries: 0.08, snow: 0.1, blizzard: 0.3, breezy: 0.15, gale: 0.28, dust: 0.25 };
const SKY_LOOP = 20, STRIKES = ["thunder1", "thunder2", "thunder3"] as const;
export class StadiumBed {
  private readonly beats = new Bag<ChantId>(["stomp", "letsgo", "bigdrum", "noise"]);
  private readonly rack: Rack;
  private readonly crowd: GainNode;
  private readonly bright: GainNode;
  private readonly react: GainNode;
  /** Everybody at once: only there when a down matters. */
  private readonly wall: GainNode;
  private readonly presence: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly nodes: AudioNode[] = [];
  private readonly drift: AudioParam[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private mood: Mood = { level: 0.4, bright: 0.2, tension: 0 };
  private phase: Scene["phase"] = "pregame";
  private near = 1;
  private air: { sky: SkySound; source: AudioBufferSourceNode; level: GainNode } | null = null;
  private want: SkySound | null = null;
  private strikes = Math.floor(Math.random() * 3);
  private over = false;

  constructor(private readonly ac: BaseAudioContext, out: AudioNode, weather: Weather, fade = 1.4) {
    const dome = weather === "Dome";
    const t = ac.currentTime;
    this.presence = this.gain(0);
    this.presence.gain.setValueAtTime(0, t);
    this.presence.gain.linearRampToValueAtTime(1, t + fade);
    this.side = this.gain(1);
    this.presence.connect(this.side).connect(out);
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
    this.crowd = this.gain(0.05);
    this.crowd.connect(this.react);
    this.bright = this.gain(0.05);
    this.bright.connect(this.react);
    // People talking underneath, and the full stands over them as the moment grows.
    this.layer("murmur", 0.5, -0.2, this.crowd);
    this.layer("crowd", 1, 0.1, this.bright);
    this.wall = this.gain(0);
    this.wall.connect(this.react);
    this.layer("wall", 1, 0, this.wall);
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
  private layer(name: Clip, level: number, pan: number, to: AudioNode) {
    const buf = clip(this.ac, name);
    if (!buf) return;
    const s = this.ac.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const g = this.gain(level);
    // Slow drift, set again with every detail.
    const wander = this.gain(1);
    s.connect(g).connect(wander);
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
  }

  /**
   * The weather as it is now: one recording of just that kind, coming up while the last one goes. It stands in front of the crowd,
   * where the microphones are, and swells and drops with the wind.
   */
  sky(now: { sky: SkySound; much: number } | null) {
    const t = this.ac.currentTime, had = this.air;
    if (now && had?.sky === now.sky) { had.level.gain.setTargetAtTime(SKY_LEVEL[now.sky] * (0.45 + 0.55 * now.much), t, 2.5); return; }
    this.want = now?.sky ?? null;
    if (had) {
      had.level.gain.setTargetAtTime(0, t, 1.6);
      had.source.stop(t + 9);
      this.air = null;
    }
    if (!now) return;
    if (now.sky === "storm") for (const x of STRIKES) void loadLater(this.ac, x);
    void loadLater(this.ac, `sky-${now.sky}`).then((ok) => {
      const buffer = ok && !this.over && this.want === now.sky && !this.air ? clip(this.ac, `sky-${now.sky}`) : null;
      if (!buffer) return;
      const at = this.ac.currentTime, source = this.ac.createBufferSource(), level = this.gain(0), wander = this.gain(1);
      source.buffer = buffer;
      source.loop = true;
      // Inside the file, clear of the silence an encoder leaves at the ends (scripts/gridiron/weather.py).
      source.loopStart = 0.12;
      source.loopEnd = 0.12 + SKY_LOOP;
      source.connect(level).connect(wander).connect(this.presence);
      this.drift.push(wander.gain);
      level.gain.setTargetAtTime(SKY_LEVEL[now.sky] * (0.45 + 0.55 * now.much), at, 1.8);
      source.start(at, 0.12 + Math.random() * SKY_LOOP);
      this.sources.push(source);
      this.air = { sky: now.sky, source, level };
    });
  }
  /** A gust: the wind that is on already swells and dies away again. */
  gust(power: number) {
    if (!this.air) return;
    const { gain } = this.air.level, t = this.ac.currentTime, had = gain.value;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(had * (1 + 0.9 * power), t, 0.3);
    gain.setTargetAtTime(had, t + 1.3, 1.2);
  }
  /** Real thunder, some seconds after the flash. The longer it takes the farther off it was: quieter, and only its low end. */
  thunder(after: number) {
    const ac = this.ac, name = STRIKES[this.strikes++ % STRIKES.length], near = clamp01(1 - after / 9);
    void loadLater(ac, name).then((ok) => {
      const buffer = ok && !this.over ? clip(ac, name) : null;
      if (!buffer) return;
      const s = ac.createBufferSource(), g = ac.createGain(), far = ac.createBiquadFilter();
      s.buffer = buffer;
      far.type = "lowpass";
      far.frequency.value = 260 + 5200 * near ** 2;
      g.gain.value = 0.3 + 0.45 * near;
      s.connect(far).connect(g).connect(this.presence);
      s.start(ac.currentTime + after);
      s.onended = () => g.disconnect();
    });
  }
  set(mood: Mood, phase: Scene["phase"]) {
    // The home side hushes faster than it warms up.
    const slow = mood.level < this.mood.level ? 0.35 : 0.8;
    this.mood = mood;
    this.phase = phase;
    const t = this.ac.currentTime;
    this.crowd.gain.setTargetAtTime(0.27 + 0.36 * mood.level, t, slow);
    this.bright.gain.setTargetAtTime(0.12 + 0.6 * mood.level ** 1.3, t, slow);
    this.wall.gain.setTargetAtTime(wallOf(mood), t, slow * 1.3);
  }
  private readonly side: GainNode;
  /** The stands make room for a sharp sound on the field, and are back a fifth of a second later. */
  dip(much: number, wait = 0) {
    const { gain } = this.side, t = this.ac.currentTime + wait;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(1 - much, t, 0.014);
    gain.setTargetAtTime(1, t + 0.13, 0.17);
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
    // Another part of the ground joins in, never the same one twice running.
    const joins = { roar: "pop", cheer: "pop", swell: "rise", groan: "moan", gasp: "wow", ohh: "wow", boo: "boo", hush: "" }[name];
    if (joins && power > 0.3) ground(this.rack, joins, 0.35 + 0.65 * power, wait + 0.05 + Math.random() * 0.2);
    if (name === "roar" && power >= 0.9) { ground(this.rack, "deep", 1, wait + 0.4, 0); if (Math.random() < 0.5) ground(this.rack, Math.random() < 0.5 ? "firework" : Math.random() < 0.5 ? "cannon" : "foghorn", 1, wait + 1 + Math.random(), 0); }
    const { gain } = this.react;
    const t = this.ac.currentTime + wait;
    gain.cancelScheduledValues(t);
    if (name === "hush") {
      gain.setTargetAtTime(1 - 0.8 * power, t, 0.25);
      gain.setTargetAtTime(1, t + 2.5 + 3 * power, 2.2);
    } else {
      const up = { roar: 0.85, cheer: 0.55, swell: 0.45, boo: 0.25, gasp: -0.2, groan: -0.3, ohh: 0.4 }[name];
      gain.setTargetAtTime(1 + up * power, t, 0.2);
      gain.setTargetAtTime(1, t + (name === "roar" ? 5.5 : name === "cheer" ? 2.6 : 1.2), 1.4);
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
    }, (this.mood.tension >= 0.5 ? 900 : 1300) + Math.random() * (this.mood.tension >= 0.5 ? 1600 : 2600));
  }
  /** The stands sing. Returns how many seconds it takes them. */
  chant(id: ChantId, power: number, wait = 0): number {
    const secs = perform(this.rack, id, power, wait);
    const t = this.ac.currentTime + wait, { gain } = this.react;
    gain.setTargetAtTime(0.82, t, 0.3);
    gain.setTargetAtTime(1, t + secs, 0.8);
    return secs;
  }
  /** The man with the microphone, out of the loudspeakers. */
  speak(line: string, wait = 0) { yell(this.rack, "announcer", { say: line, near: 0.8, pan: 0, wait }); }
  detail(d: Detail) {
    if (d === "voice") return heckler(this.rack, 0.8);
    if (d === "tense") { ground(this.rack, TENSE[Math.floor(Math.random() * TENSE.length)], 1); return; }
    if (d === "easy") { ground(this.rack, EASY[Math.floor(Math.random() * EASY.length)], 0.8); return; }
    if (d === "fan" || d === "vendor") { yell(this.rack, d, { near: 0.35 + Math.random() * 0.3, pan: (Math.random() - 0.5) * 1.5 }); return; }
    if (d === "beat") { perform(this.rack, this.beats.next(), 0.42); return; }
    if (d === "drums") this.rack.sample("drums", 0.045, -0.45);
    else shout(this.rack, "swell", 0.4);
  }

  /** Fades out, then lets go of every node and calls `done`. A stopped clock would never end the fade, so then it is at once. */
  stop(fade: number, done: () => void) {
    this.over = true;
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
    if (at > t && this.sources[0]) this.sources[0].onended = gone;
    this.rack.stop(at);
    for (const s of this.sources) s.stop(at);
    if (at <= t || !this.sources[0]) gone();
  }
}

// ---------------------------------------------------------------------------
// The owner

/** Script seconds in one tick beyond which the playhead was moved, not played. */
const JUMP = 0.8;
/** Real seconds between two of the same cue. */
/** How far the crowd steps back for it. */
const DIP: Partial<Record<CueName, number>> = { whistle: 0.34, hit: 0.3, snap: 0.16, kick: 0.24, catch: 0.14, horn: 0.3 };
const GAP: Partial<Record<CueName, number>> = { pads: 0.05, hit: 0.09, turf: 0.1, step: 0.12, whistle: 0.6, cheer: 0.7, groan: 0.7, roar: 2, boo: 1.5, gasp: 0.6, ohh: 0.8, boom: 0.25 };

interface GroundNoise { what: "steps" | "dive"; ground: "water" | "snow" | "dust"; power: number; pan: number }
/** How far apart the sounds in each file are, and how many there are (scripts/gridiron/steps.py). */
export const GROUND = { "steps-snow": [0.5, 12], "steps-wet": [0.5, 8], "steps-dust": [0.5, 6], "dive-snow": [1, 3], "dive-wet": [1.6, 2] } as const;
export class StadiumSound {
  private voice: SfxBed | null = null;
  private field: { voice: SfxBed; rack: Rack } | null = null;
  private bed: StadiumBed | null = null;
  private weather: Weather | null = null;
  private skyNow: { sky: SkySound; much: number } | null = null;
  /** The context whose recordings have arrived. */
  private loaded: BaseAudioContext | null = null;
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
  private held: Impact[] = [];
  private view: View = "behind";
  private readonly ball: [number, number] = [60, 26.7];
  private readonly lastAt = new Map<CueName, number>();
  /** Whose ground it is, and how often its people have been heard. */
  private home: { nfl?: boolean; abbr: string; name: string } | null = null;
  private turns = 0;
  private quiet = 0;
  private stood = "";

  /** Entering the ground. Every enter is paired with a leave, however often React repeats them. */
  enter(weather: Weather, level: SoundLevel) {
    this.leave();
    this.weather = weather;
    this.level = level;
    const sync = () => this.sync();
    const ac = getSfxContext();
    ac?.addEventListener?.("statechange", sync);
    document.addEventListener("visibilitychange", sync);
    const thunder = (e: Event) => this.bed?.thunder((e as CustomEvent<number>).detail);
    window.addEventListener?.("gridiron:thunder", thunder);
    const ground = (e: Event) => this.ground((e as CustomEvent<GroundNoise>).detail), gust = (e: Event) => this.bed?.gust((e as CustomEvent<number>).detail);
    window.addEventListener?.("gridiron:ground", ground);
    window.addEventListener?.("gridiron:gust", gust);
    this.off = [subscribeSfx(sync), subscribeMuted(sync), () => ac?.removeEventListener?.("statechange", sync), () => document.removeEventListener("visibilitychange", sync), () => { window.removeEventListener?.("gridiron:ground", ground); window.removeEventListener?.("gridiron:gust", gust); }, () => window.removeEventListener?.("gridiron:thunder", thunder)];
    this.sync();
  }
  leave() {
    this.off.forEach((f) => f());
    this.off = [];
    this.weather = null;
    this.sync();
  }
  private readonly trod = { steps: 0, dive: 0, last: -1 };
  /** A shoe or a body in the snow, the wet or the dust, as it is seen: never the same recording twice running, and never a rattle of them. */
  private ground({ what, ground, power, pan }: GroundNoise) {
    const rack = this.field?.rack;
    if (!rack || this.weather === "Dome" || this.near < 0.5 || (what === "steps" && this.speed > 2)) return;
    const name = what === "steps" ? (`steps-${ground === "water" ? "wet" : ground}` as const) : ground === "snow" ? "dive-snow" : ground === "water" ? "dive-wet" : "steps-dust", now = rack.ac.currentTime;
    if (now - this.trod[what] < (what === "steps" ? 0.075 : 0.25) || power < 0.06 || rack.voices > 11) return;
    this.trod[what] = now;
    void loadLater(rack.ac, name);
    const slot = GROUND[name][0];
    let n = Math.floor(Math.random() * GROUND[name][1]);
    if (n === this.trod.last) n = (n + 1) % GROUND[name][1];
    this.trod.last = n;
    rack.sample(name, (what === "steps" ? 0.3 : 0.62) * Math.min(1, power) * this.near, pan, 0, 0.92 + 0.18 * Math.random(), n * slot + 0.02, slot - 0.05);
  }
  /** What is coming down or blowing right now. Under a roof there is none of it. */
  setSky(now: { sky: SkySound; much: number } | null) {
    this.skyNow = now;
    if (this.weather !== "Dome") this.bed?.sky(now);
  }
  /** Whose people these are: they bring their own songs. */
  setHome(t: { nfl?: boolean; abbr: string; name: string }) {
    this.home = t;
  }
  /** The ground takes up its own chant, unless it is still busy with the last. */
  private sing(when: "score" | "stand", wait: number, power: number) {
    if (!this.bed || !this.home || !this.voice) return;
    const now = this.voice.ac.currentTime;
    if (now + wait < this.quiet) return;
    const mine = ritualOf(this.home, this.turns++), odd = when === "stand" && this.turns % 3 === 0;
    this.quiet = now + wait + this.bed.chant(odd ? "defense" : mine[when].chant, power, wait) + (when === "stand" ? 9 : 2);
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
    const ac = getSfxContext();
    if (ac && this.loaded !== ac) {
      // The recordings first; whoever is still in the ground when they arrive hears them.
      void loadClips(ac).then(() => {
        this.loaded = ac;
        this.sync();
      });
      return;
    }
    // Null until the browser has unlocked audio; the context's own event brings us back here.
    const k = this.level === "low" ? 0.45 : 1;
    const voice = openSfxBed(k);
    if (!voice) return;
    const field = openSfxBed(this.level === "low" ? 0.6 : 1);
    if (!field) return voice.stop();
    this.voice = voice;
    this.field = { voice: field, rack: new Rack(field.ac, field.out) };
    this.bed = new StadiumBed(voice.ac, voice.out, this.weather!);
    if (this.weather !== "Dome") this.bed.sky(this.skyNow);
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
    // They get up for a down that matters, once, before the snap.
    const down = `${s.quarter}-${s.down}-${s.ballOn}-${s.score}`;
    if (s.phase === "presnap" && !s.neutral && !s.kick && s.poss === 1 && s.down >= 3 && down !== this.stood && s.score[0] - s.score[1] > -17) { this.stood = down; this.bed?.answer("swell", 0.9, 0.1); this.bed?.speak(s.down === 4 ? "Fourth" : Math.random() < 0.5 ? "Third" : "Make", 0.2); this.sing("stand", 1.4, s.down === 4 || s.quarter >= 4 ? 1 : 0.8); }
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
  /** The hits the picture catches on, or none of them: the sounds that follow one wait for it. */
  catches(list: Impact[]) {
    this.held = list;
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
      this.fire(c, lasts(this.held, t, c.t, Math.max(0.1, this.speed)));
    }
  }
  /** Something that has just happened in a play nobody has seen the end of. */
  now(cues: Cue[]) {
    for (const c of cues) this.fire(c, c.t);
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
    const level = this.level === "low" ? 0.6 : 1, dip = DIP[c.name];
    if (dip && c.power > 0.35) this.bed.dip(dip * Math.min(1, 0.5 + 0.5 * c.power), wait);
    // Never more at once than anybody could tell apart: small things are the first to be left out.
    if (this.field.rack.voices > 26 && (c.name === "step" || c.name === "turf" || c.name === "pads")) return;
    if (c.name === "whistle") return whistle(c.power < 0.8 ? 0.3 : 0.42, wait, level);
    if (c.name === "horn") return horn(wait, level);
    if (isCrowd(c.name)) { if (c.name === "roar" && c.power >= 1 && this.live) this.sing("score", wait + 2.4, 1); return this.bed.answer(c.name, c.power, wait); }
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
