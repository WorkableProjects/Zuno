import { again } from "../../../lib/again";
import { openSfxBed, openSfxVoice } from "../../../lib/sfx";
import type { Pulse, SimEvent, View } from "../sim/api";
import type { EraId, ScaleId } from "../types";
import { eventCue, layerGains, roomFile, winningSources, type HandSound, type MachineSound, type SourcePlan, type UiSound } from "./plan";

const BASE = `${import.meta.env.BASE_URL}sounds/coldaisle/`;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const HAND_FILES: Record<HandSound, string[]> = {
  lift: ["hand-lift-a", "hand-lift-b"], seat: ["hand-seat-a", "hand-seat-b"], lever: ["hand-lever-a", "hand-lever-b"],
  cooler: ["hand-cooler-a", "hand-cooler-b"], screw: ["hand-screw"], plug: ["hand-plug-a", "hand-plug-b"], unplug: ["hand-unplug"],
  panel: ["hand-panel-a", "hand-panel-b", "hand-panel-c"], refused: ["hand-refused"], button: ["hand-button-a", "hand-button-b"],
  box: ["hand-box"], cash: ["hand-cash"], tile: ["hand-tile"], wall: ["hand-wall-a", "hand-wall-b"], doorOpen: ["door-open"], doorClose: ["door-close"],
};
const MACHINE_FILES: Record<MachineSound, string[]> = {
  "fan-small": ["fan-small-a", "fan-small-b"], "fan-case": ["fan-case"], "fan-server-low": ["fan-server-low"], "fan-server-high": ["fan-server-high"],
  "drive-seek": ["drive-seek"], "power-switch": ["power-switch"], "boot-check": ["boot-check"], relay: ["relay-a", "relay-b"], "breaker-trip": ["breaker-trip"], "coil-whine": ["coil-whine"],
};
const UI_NOTES: Record<UiSound, number[]> = {
  hover: [587.33], press: [293.66], open: [293.66, 440], close: [440, 293.66], buy: [293.66, 369.99, 440], cannot: [293.66, 220],
  stamp: [440, 587.33], tile: [369.99, 440], seam: [293.66, 369.99, 440], era: [293.66, 369.99, 440, 587.33], trophy: [293.66, 440, 587.33],
};
export const CA_SOUND_FILES = [...new Set([
  ...Object.values(HAND_FILES).flat(), ...Object.values(MACHINE_FILES).flat(), "room-desk", "room-garage", "room-closet", "hum-small", "hum-rack", "hum-ac",
  "step-vinyl-a", "step-vinyl-b", "step-vinyl-c", "step-concrete-a", "step-concrete-b", "step-concrete-c", "step-grating-a", "step-grating-b", "step-grating-c",
  "door-open", "door-close", "burn-pop", "burn-fizz", "thermal-warning", "blackout", "power-back",
])];
type Voice = { source: AudioBufferSourceNode; gain: GainNode };

export interface CaSound {
  place(scale: ScaleId, era: EraId): void;
  view(v: View): void;
  pulse(p: Pulse): void;
  event(e: SimEvent): void;
  step(surface: "vinyl" | "concrete" | "grating" | "dust", running: boolean): void;
  hand(name: HandSound): void;
  ui(name: UiSound): void;
  listener(x: number, z: number, yaw: number): void;
  sources(list: readonly SourcePlan[]): void;
  pause(on: boolean): void;
  dispose(): void;
}

export function createCaSound(): CaSound {
  let disposed = false, paused = false, scale: ScaleId = "bench", era: EraId = 1, viewNow: View | null = null, pulseNow: Pulse | null = null;
  let listenerAt = { x: 0, z: 0, yaw: 0 }, sourcesNow: readonly SourcePlan[] = [];
  let currentRoom = "";
  let bed: ReturnType<typeof openSfxBed> = null;
  let context: BaseAudioContext | null = null;
  const buffers = new Map<string, AudioBuffer>(), beds = new Map<string, Voice>(), machines = new Map<string, Voice>();
  const seenSources = new Set<string>();
  const cooldown = new Map<string, number>();
  const variant = new Map<string, number>();
  let loading: Promise<void> | null = null;
  const now = () => context?.currentTime ?? 0;

  const load = async () => {
    if (!context) return;
    if (!loading) loading = Promise.all(CA_SOUND_FILES.map(async (name) => {
      if (buffers.has(name)) return;
      try {
        const bytes = await again(async () => {
          const response = await fetch(`${BASE}${name}.mp3`);
          if (!response.ok) throw new Error(`Missing sound ${name}`);
          return response.arrayBuffer();
        });
        if (!disposed && context) buffers.set(name, await context.decodeAudioData(bytes));
      } catch { /* An absent recording is silence. */ }
    })).then(() => { loading = null; });
    await loading;
  };
  const startBuffer = (name: string, output: AudioNode, gain = 1, loop = false, rate = 1, pan?: number, muffled = false): Voice | null => {
    if (!context) return null;
    const buffer = buffers.get(name);
    if (!buffer) return null;
    try {
      const source = context.createBufferSource(), level = context.createGain();
      source.buffer = buffer; source.loop = loop; source.playbackRate.value = rate; level.gain.value = gain;
      source.connect(level);
      let outputNode: AudioNode = level;
      if (muffled) { const lowpass = context.createBiquadFilter(); lowpass.type = "lowpass"; lowpass.frequency.value = 1400; outputNode.connect(lowpass); outputNode = lowpass; }
      if (pan !== undefined && "createStereoPanner" in context) {
        const panner = context.createStereoPanner(); panner.pan.value = pan; outputNode.connect(panner).connect(output);
      } else outputNode.connect(output);
      source.start();
      return { source, gain: level };
    } catch { return null; }
  };
  const stopVoice = (voice: Voice, seconds = 0.3) => {
    try {
      voice.gain.gain.setTargetAtTime(0, now(), Math.max(0.01, seconds / 3));
      voice.source.stop(now() + seconds + 0.05);
      voice.source.onended = () => { try { voice.source.disconnect(); voice.gain.disconnect(); } catch { /* already disconnected */ } };
    } catch { /* already stopped */ }
  };
  const getBed = (): BaseAudioContext | null => {
    if (!bed) bed = openSfxBed(0.72);
    if (bed) context = bed.ac;
    return context;
  };
  const ensureLoaded = () => { if (!disposed && getBed()) void load(); };
  const setBed = (name: string, target: number) => {
    const found = beds.get(name);
    if (!target || paused) {
      if (found) { beds.delete(name); stopVoice(found, 1); }
      return;
    }
    if (!found && bed) {
      const voice = startBuffer(name, bed.out, 0.0001, true);
      if (voice) { beds.set(name, voice); voice.gain.gain.setTargetAtTime(target, now(), 0.35); }
    } else if (found) found.gain.gain.setTargetAtTime(target, now(), 0.5);
  };
  const setRooms = () => {
    if (!context || !bed || paused) return;
    const gains = layerGains(pulseNow, viewNow);
    const nextRoom = roomFile(scale, era);
    if (currentRoom && currentRoom !== nextRoom) setBed(currentRoom, 0);
    currentRoom = nextRoom;
    setBed(nextRoom, gains.room);
    setBed("hum-small", gains.hum * (scale === "bench" ? 0.65 : 0.35));
    setBed("hum-rack", gains.hum * (scale === "rack" || era >= 2 ? 0.7 : 0));
    setBed("hum-ac", gains.ac);
    setBed(era >= 2 ? "fan-server-low" : "fan-small-a", gains.fan);
  };
  const play = (name: string, gain = 0.6, rate = 1, busName = "hands", gap = 0) => {
    if (disposed || paused) return;
    const t = performance.now(), key = `${busName}:${name}`;
    if (t - (cooldown.get(key) ?? -Infinity) < gap) return;
    const ac = getBed(); if (!ac || !bed) return;
    cooldown.set(key, t);
    const voice = startBuffer(name, bed.out, gain, false, rate);
    if (voice) window.setTimeout(() => { try { voice.source.disconnect(); voice.gain.disconnect(); } catch { /* ended */ } }, 2500);
  };
  const pick = (key: string, files: readonly string[]) => {
    const i = variant.get(key) ?? 0; variant.set(key, (i + 1) % files.length); return files[i];
  };

  return {
    place(nextScale, nextEra) { scale = nextScale; era = nextEra; ensureLoaded(); setRooms(); },
    view(v) { viewNow = v; scale = v.layout.scale; era = v.era; ensureLoaded(); setRooms(); },
    pulse(p) { pulseNow = p; setRooms(); },
    event(e) {
      const c = eventCue(e); if (!c) return;
      if (e.type === "blackout" && e.on) { machines.forEach((voice) => stopVoice(voice, 4)); machines.clear(); }
      play(c.file, c.gain, c.rate, c.bus, 50);
      if (e.type === "burned") window.setTimeout(() => play("burn-fizz", 0.35, 1, "machines", 50), 90);
      if (e.type === "blackout" && e.onBackup) play("relay-b", 0.18, 0.98, "machines", 50);
    },
    step(surface, running) {
      const kind = surface === "dust" ? "concrete" : surface;
      const n = (variant.get(`step-${kind}`) ?? 0) % 3; variant.set(`step-${kind}`, n + 1);
      play(`step-${kind}-${String.fromCharCode(97 + n)}`, running ? 0.46 : 0.32, running ? 1.04 : 0.98, "hands", 100);
    },
    hand(name) { const file = pick(`hand-${name}`, HAND_FILES[name]); play(file, 0.62, 0.99 + ((variant.get(`hand-${name}`) ?? 0) % 3) * 0.01, "hands", 50); },
    ui(name) {
      const ac = getBed(); if (!ac || !bed || paused || disposed) return;
      const v = openSfxVoice(0.3, 650); if (!v) return;
      const t = v.ac.currentTime + 0.005, frequencies = UI_NOTES[name];
      frequencies.forEach((frequency, i) => {
        const osc = v.ac.createOscillator(), amp = v.ac.createGain(); osc.type = "sine"; osc.frequency.value = frequency;
        const start = t + i * 0.055; amp.gain.setValueAtTime(0.0001, start); amp.gain.exponentialRampToValueAtTime(0.1 / (i + 1), start + 0.008); amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
        osc.connect(amp).connect(v.out); osc.start(start); osc.stop(start + 0.15);
      });
    },
    listener(x, z, yaw) { listenerAt = { x, z, yaw }; },
    sources(list) {
      sourcesNow = winningSources(list, listenerAt.x, listenerAt.z);
      const wanted = new Set(sourcesNow.map((s) => s.id));
      for (const id of seenSources) if (!wanted.has(id)) seenSources.delete(id);
      machines.forEach((voice, id) => { if (!wanted.has(id)) { machines.delete(id); stopVoice(voice); } });
      if (!bed || paused) return;
      for (const source of sourcesNow) {
        const file = pick(`machine-${source.kind}`, MACHINE_FILES[source.kind]);
        const gain = clamp(source.load) * (source.muffled ? 0.22 : 0.45);
        const continuous = source.kind.startsWith("fan-") || source.kind === "coil-whine";
        const current = machines.get(source.id);
        if (current) { current.gain.gain.setTargetAtTime(gain, now(), 0.4); continue; }
        if (!continuous) {
          if (!seenSources.has(source.id)) play(file, gain, 1, "machines", 50);
          seenSources.add(source.id);
          continue;
        }
        const dx = source.x - listenerAt.x, dz = source.z - listenerAt.z;
        const side = clamp(dx * Math.cos(listenerAt.yaw) - dz * Math.sin(listenerAt.yaw), -1, 1);
        const voice = startBuffer(file, bed.out, gain, true, 0.98 + (source.load % 0.04), side, source.muffled);
        if (voice) machines.set(source.id, voice);
        seenSources.add(source.id);
      }
      void sourcesNow;
    },
    pause(on) {
      paused = on;
      if (on) { beds.forEach((voice) => stopVoice(voice, 0.25)); beds.clear(); machines.forEach((voice) => stopVoice(voice, 0.25)); machines.clear(); }
      else { ensureLoaded(); setRooms(); this.sources(sourcesNow); }
    },
    dispose() {
      disposed = true; beds.forEach((voice) => stopVoice(voice, 0.08)); machines.forEach((voice) => stopVoice(voice, 0.08)); beds.clear(); machines.clear();
      bed?.stop(); bed = null; buffers.clear(); context = null; seenSources.clear();
    },
  };
}

