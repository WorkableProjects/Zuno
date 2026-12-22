/** The stadium behind the menus. Changing tab moves one camera through the building. It only draws while something moves. */
import { blendShots, type Shot } from "./cameras";
import { FIELD, type StadiumTeam, type V3 } from "./look";
import type { Plate } from "./rooms";
import { FieldStage, type StageOptions } from "./stage";

export type Spot = "midfield" | "tunnel" | "locker" | "high" | "press";
export const MOVE_MS = 700;
const FLIGHT_MS = 1900;

/** Seven numbers: eye, target, angle. */
type State = number[];
const flat = (s: Shot): State => [...s.eye, ...s.target, s.fov];
const shot = (s: State): Shot => ({ eye: [s[0], s[1], s[2]], target: [s[3], s[4], s[5]], fov: s[6] });

/**
 * A move from wherever the camera is, at whatever speed it has, to a standstill at the goal. Interrupting one move with
 * another therefore never jerks. `via` bends the path (through the tunnel mouth, for instance).
 */
export class Move {
  constructor(readonly from: State, readonly speed: State, readonly to: State, readonly seconds: number, readonly via: State | null = null) {}
  private base(u: number): State {
    const t = this.seconds;
    return this.from.map((a, i) => {
      const b = this.to[i];
      const v = this.speed[i] * t;
      const d = b - a;
      // Quintic: starts with speed v, ends still.
      const c3 = 10 * d - 6 * v;
      const c4 = -15 * d + 8 * v;
      const c5 = 6 * d - 3 * v;
      let x = a + v * u + c3 * u ** 3 + c4 * u ** 4 + c5 * u ** 5;
      if (this.via) x += (this.via[i] - (a + b) / 2) * 64 * u ** 3 * (1 - u) ** 3;
      return x;
    });
  }
  at(seconds: number): State {
    return seconds >= this.seconds ? this.to : this.base(Math.max(0, seconds) / this.seconds);
  }
  speedAt(seconds: number): State {
    if (seconds >= this.seconds) return this.to.map(() => 0);
    const h = 0.002;
    const a = this.at(Math.max(0, seconds - h));
    const b = this.at(seconds + h);
    const dt = seconds + h - Math.max(0, seconds - h);
    return a.map((v, i) => (b[i] - v) / dt);
  }
}

export interface MenuOptions extends StageOptions {
  spot?: Spot;
  names?: Plate[];
  /** Cuts instead of moving. Follows the device setting when left out. */
  still?: boolean;
  /** Keeps flags, crowd and rain moving while the camera rests. Off saves battery. */
  alive?: boolean;
}

export class StadiumStage {
  readonly field: FieldStage;
  private move: Move | null = null;
  private began = 0;
  private now: State;
  private frame = 0;
  private last = 0;
  private spot: Spot;
  private done: (() => void) | null = null;
  private settle = 0;
  private still: boolean;
  /** Pictures drawn so far. An idle menu must not raise it. */
  drawn = 0;

  constructor(canvas: HTMLCanvasElement, private o: MenuOptions) {
    this.field = new FieldStage(canvas, o);
    this.still = o.still ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.spot = o.spot ?? "midfield";
    if (o.names) this.field.stadium.setNames(o.names);
    this.now = flat(this.shotOf(this.spot));
    this.field.onResize = () => {
      if (!this.move) this.now = flat(this.shotOf(this.spot));
      this.invalidate();
    };
    document.addEventListener("visibilitychange", this.wake);
    // Lettering and textures arrive a moment later.
    this.invalidate(1.2);
  }

  /** The resting shot for a spot in this stadium. */
  shotOf(spot: Spot): Shot {
    const s = this.field.stadium;
    const narrow = this.field.aspect < 1 ? 1.25 : 1;
    const wide = (x: Shot): Shot => ({ ...x, fov: Math.min(80, x.fov * narrow) });
    if (spot === "tunnel" || spot === "locker" || spot === "press") return wide(s.rooms.spots[spot]);
    if (spot === "midfield") return wide({ eye: [FIELD.midX - 17.5, 2.1, FIELD.midZ + 7.5], target: [FIELD.midX + 12, 5.2, FIELD.midZ - 1.5], fov: 46 });
    if (s.dome) return wide({ eye: [FIELD.midX - 58, s.rim + 1, FIELD.midZ + 34], target: [FIELD.midX + 8, 3, FIELD.midZ - 6], fov: 56 });
    return wide({ eye: [FIELD.midX - 138, s.rim + 47, FIELD.midZ + 13], target: [FIELD.midX + 14, 6, FIELD.midZ - 3], fov: 42 });
  }
  get where(): Spot {
    return this.spot;
  }

  /** Moves the camera. Calling it again mid-move turns smoothly toward the new place. Resolves on arrival, or when replaced. */
  goTo(spot: Spot, instant = false): Promise<void> {
    const from = this.spot;
    this.spot = spot;
    const goal = flat(this.shotOf(spot));
    if (instant || this.still) {
      this.finish();
      this.now = goal;
      this.move = null;
      this.invalidate();
      return Promise.resolve();
    }
    return this.start(goal, MOVE_MS / 1000, this.through(from, spot));
  }
  private through(a: Spot, b: Spot): State | null {
    const indoors = (s: Spot) => s === "locker" || s === "tunnel";
    if (indoors(a) === indoors(b)) return null;
    // In and out of the building through the mouth of the tunnel, never through a wall.
    const t = this.field.stadium.rooms.spots.tunnel;
    const m: V3 = [t.eye[0] + 16, 2.6, t.eye[2]];
    return [...m, ...(blendShots(this.shotOf(a), this.shotOf(b), 0.5).target as number[]), 52];
  }
  private start(goal: State, seconds: number, via: State | null = null): Promise<void> {
    const t = (performance.now() - this.began) / 1000;
    const speed = this.move ? this.move.speedAt(t) : goal.map(() => 0);
    this.finish();
    this.move = new Move(this.now, speed, goal, seconds, via);
    this.began = performance.now();
    this.invalidate();
    return new Promise((r) => (this.done = r));
  }
  private finish() {
    this.done?.();
    this.done = null;
  }

  /** From the menu down to the kicking team: rises over the field, then settles behind the ball. Ends on the `kickoff` camera's first picture if you pass it. */
  flyToKickoff(end?: Shot): Promise<void> {
    const goal = end ?? { eye: [35 * 0.9144 - 15, 5.5, FIELD.midZ], target: [35 * 0.9144 + 7, 1, FIELD.midZ], fov: this.field.aspect < 1 ? 58 : 38 };
    this.field.stadium.cheer(1);
    if (this.still) {
      this.now = flat(goal);
      this.move = null;
      this.invalidate();
      return Promise.resolve();
    }
    const indoors = this.spot === "locker" || this.spot === "tunnel";
    const via: State = indoors ? [...this.field.stadium.rooms.spots.tunnel.eye.map((v, i) => v + [15, 1.4, 0][i]), FIELD.midX, 3, FIELD.midZ, 54] : [FIELD.midX - 34, 17, FIELD.midZ + 16, FIELD.midX, 0, FIELD.midZ, 54];
    return this.start(flat(goal), FLIGHT_MS / 1000, via);
  }

  /** The next opponent, or a new team after a job change. */
  setTeams(home: StadiumTeam, away?: StadiumTeam, more?: { dome?: boolean; seed?: number }) {
    this.field.setTeams(home, away, more);
    if (this.o.names) this.field.stadium.setNames(this.o.names);
    this.now = flat(this.shotOf(this.spot));
    this.move = null;
    this.finish();
    this.invalidate(1.2);
  }
  setNames(names: Plate[]) {
    this.o.names = names;
    this.field.stadium.setNames(names);
    this.invalidate();
  }
  /** Asks for a new picture, and keeps drawing for `seconds` more. */
  invalidate(seconds = 0) {
    this.settle = Math.max(this.settle, performance.now() + seconds * 1000);
    if (!this.frame && !document.hidden) this.frame = requestAnimationFrame(this.tick);
  }
  private wake = () => this.invalidate();
  private tick = (ms: number) => {
    this.frame = 0;
    const dt = this.last ? Math.min(0.1, (ms - this.last) / 1000) : 0;
    this.last = ms;
    if (this.move) {
      const t = (performance.now() - this.began) / 1000;
      this.now = this.move.at(t);
      if (t >= this.move.seconds) {
        this.move = null;
        this.finish();
      }
    }
    this.field.render(shot(this.now), dt);
    this.drawn++;
    const again = this.move || this.o.alive || this.field.stadium.lively || performance.now() < this.settle;
    if (again && !document.hidden) this.frame = requestAnimationFrame(this.tick);
    else this.last = 0;
  };
  dispose() {
    cancelAnimationFrame(this.frame);
    this.finish();
    document.removeEventListener("visibilitychange", this.wake);
    this.field.dispose();
  }
}
