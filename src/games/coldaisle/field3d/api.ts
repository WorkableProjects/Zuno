/** What React knows of the 3D stage. No three.js type may appear here. */
import type { Pulse, SimEvent, View } from "../sim/api";
import type { CableRunId, CampusId, HardwareId, NoteId, PartId, PlotId, ScaleId, SlotKind } from "../types";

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
  /** What was delivered and waits to be unpacked. */
  | { kind: "crates" }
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

/** The player is inside the room ("walk") or looks down on it to plan ("overview"). */
export type ViewMode = "walk" | "overview";

/** What the crosshair, or the nearest thing in front of the player, offers. The words live in the UI. */
export interface Reach {
  target: PickTarget;
  /** Metres from the eye. */
  distance: number;
}

export interface WalkState {
  mode: ViewMode;
  /** Metres on the floor, and heading in radians. */
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  running: boolean;
  /** A place the player stepped up to (bench, terminal, map table); null while free to walk. */
  station: PickTarget | null;
}

/** Walking about. The one action map (keys, mouse, touch, pad) feeds these; none of them touches the sim. */
export interface WalkControls {
  /** One unbroken camera move, skippable; reduced motion cuts. Overview returns to where the player stood. */
  setMode(mode: ViewMode): void;
  /** Wanted direction, each -1..1, held until changed. */
  setStride(right: number, forward: number, run: boolean): void;
  /** Look change in CSS pixels (mouse, drag) or stick units already scaled by time. */
  look(dx: number, dy: number): void;
  /** What a press of the use key would act on now. */
  reach(): Reach | null;
  /** Where the glass of the desk monitor lies on the page when somebody sits in front of it; null when it is too small to work on. */
  screenRect(): { left: number; top: number; width: number; height: number } | null;
  /** A copper arrow over the place the tutorial talks about. */
  mark(place: "bench" | "desk" | "crates" | null): void;
  /** Steps up to a thing and frames it for work; null steps back. */
  stepUp(target: PickTarget | null): void;
  /** Walks there by itself (tap on the floor, search, tutorial). */
  walkTo(target: PickTarget): void;
  walkState(): WalkState;
  onReach(listener: (reach: Reach | null) => void): () => void;
  /** Lets go of every held input: pad gone, tab hidden, panel open. */
  release(): void;
}

/** What can be carried to the machine: a part, or the stick with the system on it. */
export type Held = SlotKind | "usb";
/** Where the hands are needed next: a slot, or one of the things that are not a part. */
export type BenchSpot = SlotKind | "paste" | "plugs" | "lid" | "usb" | "button";
/** What lies under the pointer on the machine. */
export type BenchHit =
  | { kind: "part"; slot: SlotKind; index: number }
  | { kind: "plug"; run: CableRunId; plugged: boolean }
  | { kind: "paste" }
  | { kind: "lid" }
  | { kind: "button" };

/** The hands at the bench. The page owns the drag, the stage shows it, the sim decides. */
export interface BenchControls {
  /** x and y in CSS pixels from the host's top left, as everywhere here. */
  touch(x: number, y: number): BenchHit | null;
  /** The part of the picture that nothing covers, in pixels from the top: the whole machine is framed in it. */
  room(top: number, bottom: number): void;
  /** Lights up where the hands are needed. The view leans in for the paste. */
  need(spot: BenchSpot | null): void;
  /** Where that is on the page; null when it cannot be seen. For the plugs: the first loose one, or with its run the socket it belongs in. */
  spot(spot: BenchSpot, run?: CableRunId): { x: number; y: number } | null;
  /** Pulls a plug along. True when letting go here puts it in its socket. */
  pull(run: CableRunId, x: number, y: number): boolean;
  /** Lets go of the plug: in its socket, or back to the bench. */
  letGo(run: CableRunId, plugged: boolean): void;
  /** Rubs paste from the last point to this one; `start` begins a new stroke. Returns how much of the lid is covered, 0 to 1. */
  dab(x: number, y: number, start?: boolean): number;
  /** Paste without a pointer: the next part of the lid. */
  dabNext(): number;
  /**
   * Shows the part under the pointer (CSS pixels from the host's top left), pulled towards the guide edges of a slot of
   * its kind. Returns that slot when letting go here would try to fit it. Called on every move of the drag.
   */
  hold(part: { uid: number; partId: PartId; slot: Held }, x: number, y: number): PickTarget | null;
  /** Lets go. "fit": stay and wait for the sim's answer (partFitted seats it, refused pushes it back out). "back": return to the tray. */
  drop(how: "fit" | "back"): void;
}

/** The stage from release 0.1 on. */
export type CaWalkStage = CaStage & WalkControls & BenchControls;
