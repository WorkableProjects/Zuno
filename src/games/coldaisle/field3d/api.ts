/** What React knows of the 3D stage. No three.js type may appear here. */
import type { Pulse, SimEvent, View } from "../sim/api";
import type { CableRunId, CampusId, HardwareId, NoteId, PlotId, ScaleId, SlotKind } from "../types";

export type PickTarget =
  | { kind: "slot"; serverUid: number; slot: SlotKind; index: number }
  | { kind: "cable"; serverUid: number; run: CableRunId }
  | { kind: "server"; serverUid: number }
  | { kind: "powerButton"; serverUid: number }
  | { kind: "part"; partUid: number }
  | { kind: "hardware"; hardwareId: HardwareId }
  | { kind: "plot"; plotId: PlotId }
  | { kind: "campus"; campusId: CampusId }
  | { kind: "floorCell"; campusId: CampusId; row: number; cell: number }
  | { kind: "lamp"; campusId: CampusId; index: number }
  | { kind: "model" }
  | { kind: "note"; noteId: NoteId }
  | { kind: "secret"; secret: "window" | "cat" | "duck" | "basement" | "hauntedRack" | "rivalCampus" | "oldLaptop" | "thermostat" | "orbitSignal" };

/** Steps from keys and pad; pointer and touch use orbit, pan and zoom. */
export type CameraMove = "left" | "right" | "up" | "down" | "in" | "out" | "home";

export interface StageStats {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface CaStage {
  mount(host: HTMLElement): void;
  /** CSS pixels. */
  resize(width: number, height: number): void;
  setView(view: View): void;
  pulse(pulse: Pulse): void;
  event(event: SimEvent): void;
  setScale(scale: ScaleId): void;
  /** Bring a thing into frame; null returns to the whole scale. */
  focus(target: PickTarget | null): void;
  /** x and y in CSS pixels from the host's top left. */
  pick(x: number, y: number): PickTarget | null;
  /** Drag distances in CSS pixels. */
  orbit(dx: number, dy: number): void;
  pan(dx: number, dy: number): void;
  /** Above 1 comes closer (pinch ratio or wheel). */
  zoom(factor: number): void;
  move(move: CameraMove): void;
  setReducedMotion(on: boolean): void;
  stats(): StageStats;
  dispose(): void;
}
