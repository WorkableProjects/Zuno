import type { Pulse, SimEvent, View } from "../sim/api";
import type { EraId, ScaleId } from "../types";

export type MachineSound = "fan-small" | "fan-case" | "fan-server-low" | "fan-server-high" | "drive-seek" | "power-switch" | "boot-check" | "relay" | "breaker-trip" | "coil-whine";
export type HandSound = "lift" | "seat" | "lever" | "cooler" | "screw" | "plug" | "unplug" | "panel" | "refused" | "button" | "box" | "cash" | "tile" | "wall" | "doorOpen" | "doorClose";
export type UiSound = "hover" | "press" | "open" | "close" | "buy" | "cannot" | "stamp" | "tile" | "seam" | "era" | "trophy";
export type SoundCue = { file: string; bus: "hands" | "machines" | "room"; gain: number; rate: number };

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : 0));
const cue = (file: string, bus: SoundCue["bus"], gain = 0.65, rate = 1): SoundCue => ({ file, bus, gain: clamp(gain), rate: clamp(rate, 0.8, 1.2) });

/** One quiet, deterministic sound decision for each simulation event. */
export function eventCue(event: SimEvent): SoundCue | null {
  switch (event.type) {
    case "partFitted": return cue("hand-seat-a", "hands", 0.62, 0.99 + (event.index % 3) * 0.01);
    case "partRemoved": return cue("hand-lift-a", "hands", 0.52);
    case "refused": return cue("hand-refused", "hands", 0.58);
    case "boot": return cue("boot-check", "machines", 0.48);
    case "throttle": return event.on ? cue("thermal-warning", "machines", 0.4) : cue("relay-a", "machines", 0.3);
    case "burned": return cue("burn-pop", "machines", 0.62);
    case "bought": return cue(event.what === "hardware" ? "hand-cash" : "hand-seat-b", "hands", 0.6);
    case "unpacked": return cue("hand-box", "hands", 0.66);
    case "token": return cue("relay-b", "machines", 0.25);
    case "predicted": return cue("boot-check", "machines", 0.24);
    case "plot": return cue("hand-wall-a", "hands", 0.68);
    case "campus": return cue("door-open", "hands", 0.5);
    case "era": return cue("relay-b", "machines", 0.48);
    case "feature": return cue("hand-seat-b", "hands", 0.48);
    case "trainingDone": return cue("relay-a", "machines", 0.38);
    case "trainingCrashed": return cue("breaker-trip", "machines", 0.55);
    case "benchmark": return cue("boot-check", "machines", 0.3);
    case "skill": return cue("relay-b", "machines", 0.38);
    case "blackout": return event.on ? cue("blackout", "machines", 0.75) : cue("power-back", "machines", 0.58);
    case "incident": return event.fixed ? cue("relay-a", "machines", 0.35) : cue("thermal-warning", "machines", 0.36);
    case "surge": return event.phase === "start" ? cue("relay-b", "machines", 0.42) : event.phase === "won" ? cue("boot-check", "machines", 0.36) : cue("breaker-trip", "machines", 0.42);
    case "forecast": return cue(event.won ? "relay-a" : "hand-refused", event.won ? "machines" : "hands", 0.34);
    case "contract": return cue("hand-cash", "hands", 0.42);
    case "answer": case "reply": return null;
    case "fact": case "missable": case "offline": return null;
    case "reset": return cue("relay-b", "machines", 0.5);
  }
}

export function layerGains(pulse: Pulse | null, view: View | null): { room: number; hum: number; ac: number; fan: number; music: number } {
  const racks = view?.layout.hardware.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const heat = clamp((pulse?.heatShare ?? 0) * 0.7 + (view?.bench?.fanLoad ?? 0) * 0.3);
  const flow = pulse ? clamp((pulse.flow.bench + pulse.flow.fleet + pulse.flow.fibre + pulse.flow.model) / 4) : 0;
  const scale = view?.layout.scale;
  const roomBase = scale === "bench" ? 0.25 : scale === "rack" ? 0.31 : 0.34;
  return { room: roomBase, hum: clamp(0.12 + Math.sqrt(Math.max(0, racks)) * 0.045), ac: clamp(0.08 + heat * 0.12), fan: clamp(0.08 + Math.sqrt(flow) * 0.14), music: 0.17 };
}

export interface SourcePlan { id: string; kind: MachineSound; x: number; z: number; load: number; muffled: boolean }
/** Nearest loaded machines win; stable id tie-break keeps the result deterministic. */
export function winningSources(sources: readonly SourcePlan[], x: number, z: number, limit = 12): SourcePlan[] {
  return [...sources].sort((a, b) => {
    const da = (a.x - x) * (a.x - x) + (a.z - z) * (a.z - z), db = (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z);
    return da - db || b.load - a.load || a.id.localeCompare(b.id);
  }).filter((s) => s.load > 0).slice(0, Math.max(0, limit));
}

export function roomFile(scale: ScaleId, era: EraId): string {
  if (era <= 1 || scale === "bench") return "room-desk";
  if (era === 2 || scale === "rack") return "room-garage";
  return "room-closet";
}

export interface MusicTrackMeta {
  readonly id: "bubbles" | "midnight_meridian";
  readonly file: string;
  readonly durationS: number;
  readonly integratedLufs: number;
  readonly truePeakDbfs: number;
  /** Playback gain trim to match Cold Aisle.mp3 (-25.5 LUFS) without clipping. */
  readonly gainTrim: number;
}

export const MUSIC_TRACKS: readonly MusicTrackMeta[] = [
  { id: "bubbles", file: "music/Cold Aisle.mp3", durationS: 147.62, integratedLufs: -25.5, truePeakDbfs: -9.3, gainTrim: 1.0 },
  { id: "midnight_meridian", file: "music/coldaisle/Midnight_Meridian.mp3", durationS: 173.27, integratedLufs: -12.4, truePeakDbfs: 0.4, gainTrim: 0.22 },
];

/** Returns the safe linear playback gain for a Cold Aisle music track (bounded 0..1). */
export function musicTrackGain(id: MusicTrackMeta["id"], baseLevel = 0.45): number {
  const track = MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0];
  return clamp(baseLevel * track.gainTrim, 0, 1);
}

