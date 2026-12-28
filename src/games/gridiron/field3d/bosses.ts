/**
 * The two head coaches on their sidelines, all game long: the men from the coach creator, on the players' skeleton. What they do
 * with their hands comes from how each of them is (calm, loud, stern or a joker) and from what has just happened to his team.
 */
import type * as THREE from "three";
import type { CoachLook, Manner } from "../gmCoachLook";
import { atan2, clamp } from "../sim/math";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { YARD } from "../sim/physics/units";
import { coachWear } from "./coachBody";
import { bearing } from "./bearing";
import { Body, type Act } from "./life";
import { FIELD, type StadiumTeam } from "./look";
import { PlayerView } from "./playerView";
import type { News } from "./sideline";

/** What each kind of man does with himself while he waits, and how he takes good and bad news. Weighted by how often it is there. */
const WAY: Record<Manner, { idle: Act[]; call: Act[]; glad: Act[]; joy: Act[]; sad: Act[]; mad: Act[] }> = {
  calm: { idle: ["fold", "hips", "card", "ear", "stand", "card"], call: ["ear", "card", "sign"], glad: ["nod", "clap"], joy: ["clap", "fist"], sad: ["chin", "card"], mad: ["shrug", "chin"] },
  loud: { idle: ["hips", "clap", "yell", "ear", "sign"], call: ["sign", "yell", "ear"], glad: ["fist", "clap"], joy: ["score", "fist", "cheer"], sad: ["palms", "storm"], mad: ["storm", "yell"] },
  stern: { idle: ["fold", "chin", "fold", "ear", "hips"], call: ["ear", "sign", "card"], glad: ["nod", "nod"], joy: ["fist", "clap"], sad: ["fold", "palms"], mad: ["yell", "argue"] },
  joker: { idle: ["hips", "clap", "shrug", "card", "stand"], call: ["sign", "ear", "clap"], glad: ["clap", "fist"], joy: ["dance", "score", "cheer"], sad: ["shrug", "palms"], mad: ["shrug", "palms"] },
};
const SIZE = PART_COUNT * 7;
const GOOD = new Set<News["kind"]>(["td", "big", "turnover", "good", "nogood", "gain", "stop"]);

interface Boss { side: 0 | 1; manner: Manner; body: Body; view: PlayerView; look: CoachLook; at: number; act: Act; until: number; mood: "joy" | "glad" | "sad" | "mad" | null }
export class Bosses {
  readonly men: Boss[] = [];
  private t = 0;
  constructor(model: THREE.Object3D, group: THREE.Group, looks: readonly [CoachLook, CoachLook], teams: readonly [StadiumTeam, StadiumTeam]) {
    looks.forEach((l, i) => {
      const side = i as 0 | 1, w = coachWear(l, teams[i]), view = new PlayerView(model, { team: side, num: 0, heightIn: w.heightIn, weightLb: w.weightLb }, w.look, w.key, w.wear);
      const body = new Body(w.key, side, scaleOf({ heightIn: w.heightIn, weightLb: w.weightLb, speed: 0, strength: 0, agility: 0 }), "coach");
      group.add(view.group);
      this.men.push({ side, manner: l.manner, look: l, body, view, at: 0, act: "hips", until: 0, mood: null });
    });
  }
  /** Something happened, and it was good for `side`. */
  hear(n: News) {
    const long = n.kind === "td" || n.kind === "turnover" ? 7 : n.kind === "gain" || n.kind === "stop" ? 2.6 : 4;
    for (const m of this.men) {
      const bad = n.kind === "injury" || n.kind === "badcall", mine = n.side === m.side;
      if (bad && !mine) continue;
      m.mood = bad ? (n.kind === "badcall" ? "mad" : "sad") : GOOD.has(n.kind) && mine ? (n.kind === "gain" || n.kind === "stop" ? "glad" : "joy") : n.kind === "gain" || n.kind === "stop" ? null : "sad";
      m.until = this.t + long;
      this.pick(m);
    }
  }
  private pick(m: Boss, calling = false) {
    const w = WAY[m.manner], list = m.mood ? w[m.mood] : calling ? w.call : w.idle, n = Math.abs(Math.sin((this.t + 1) * 91.7 + m.side * 37.1) * 9973) % 1;
    // What he does when nobody is looking, about half the time.
    const own = !m.mood && m.look.habit !== "own" && (n * 97) % 1 < 0.5 ? m.look.habit : null, next = own === "card" && !m.look.card ? "fold" : own ?? list[Math.floor(n * list.length)];
    if (next !== m.act) m.body.clock = 0;
    m.act = next;
    m.at = this.t + 2.6 + n * 3.4;
  }
  /** `calling` between plays, when there is a play to send in. Whoever is far from the camera costs nothing. */
  update(dt: number, ball: THREE.Vector3, camera: THREE.Vector3, calling: boolean, away: ReadonlySet<Body>) {
    this.t += dt;
    for (const m of this.men) {
      if (away.has(m.body)) continue;
      if (m.mood && this.t > m.until) { m.mood = null; this.pick(m, calling); }
      else if (this.t > m.at) this.pick(m, calling);
      const { body, view } = m, z = m.side === 0 ? -1.75 : FIELD.wide + 1.75, x = clamp(ball.x + (m.side ? 5.2 : -5.2), 34 * YARD, 86 * YARD);
      if (body.x === 0 || Math.hypot(body.x - x, body.z - z) > 30) body.put(x, z, m.side === 0 ? Math.PI / 2 : -Math.PI / 2, "hips");
      // He walks with the play, and gets out of the way of one that comes over the line.
      const over = m.side === 0 ? 1.5 - ball.z : ball.z - (FIELD.wide - 1.5), close = over > 0 && Math.abs(ball.x - body.x) < 6;
      const go = Math.abs(body.x - x) > [9, 5, 2.6, 1.6, 0.9][m.look.roam] || body.speed > 0.3;
      body.go({ x: close ? body.x + (body.x < ball.x ? -3 : 3) : go ? x : body.x, z: close ? z + (m.side ? 2.4 : -2.4) : z, yaw: atan2(ball.z - body.z, ball.x - body.x), act: m.act, pace: close || Math.abs(body.z - z) > 3 ? 5.2 : 1.7, watch: true }, 0);
      body.update(dt, []);
      const near = Math.hypot(camera.x - body.x, camera.z - body.z) < 62;
      view.group.visible = near;
      if (near) this.draw(m, ball);
    }
  }
  draw(m: Boss, ball: { x: number; y: number; z: number }) {
    const { out } = m.body;
    out[SIZE] = ball.x; out[SIZE + 1] = ball.y; out[SIZE + 2] = ball.z;
    m.view.speaking = m.act === "yell" || m.act === "argue" || m.act === "ear" || m.act === "sign";
    m.view.pose(out, out, 0, 0, m.look.posture === 2 ? undefined : (parts) => bearing(parts, m.look.posture));
  }
  show(on: boolean) { if (!on) for (const m of this.men) m.view.group.visible = false; }
  dispose() { for (const m of this.men) m.view.dispose(); }
}
