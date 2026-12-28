/** The same film for the flat 2D view: positions of 22 men and the ball ten times a second. Nothing here changes a result. */
import { impactsOf } from "./impacts";
import type { BallState, PlayScript, PlaySpec } from "../../gmTypes";
import { YARD } from "../physics/units";
import type { DefPlan, PlayPlan, Pt } from "../plan/types";
import { frameSize, PART_FLOATS, type MoveName, type PlayLog, type PlayLogEvent } from "./playlog";

const PARTS = 14;
const KIND: Partial<Record<PlayLogEvent["kind"], PlayScript["events"][number]["kind"]>> = {
  snap: "snap", handoff: "handoff", pitch: "handoff", throw: "throw", catch: "catch", interception: "interception", fumble: "fumble", recovery: "recovery", sack: "sack",
  touchdown: "touchdown", incomplete: "incomplete", kick: "kick", pancake: "pancake", whistle: "whistle", down: "tackle", flag: "flag", move: "move",
};
/** Moves worth calling out while they happen. The rest are left for the replay. */
export const CALLOUT: Partial<Record<MoveName, string>> = {
  flip: "Flips in", helicopter: "Helicopter", nolook: "No-look throw", leap: "Over the top", pylon: "Dives for the pylon", lateral: "Lateral!", batdown: "Batted at the line", jumproute: "Jumped the route", fallon: "Falls on it", scoop: "Scoops it up", giveup: "Goes down to end it", tushpush: "Push from behind", helmetoff: "Knocked his helmet off", vault: "Hurdles the man down",
  blowup: "Blew up the block", impactblock: "Impact block", showboat: "Showing off", cutstick: "Cut down low", footfire: "Foot fire", hopstep: "Hop step",
  onehand: "One-handed catch", jumpcut: "Jump cut", pancakeblock: "Pancake block", cutblock: "Cut block", bull: "Bull rush", punchout: "Punch-out", sidearm: "Sidearm", jumpthrow: "Jump throw", divethrow: "Diving throw", pumpfake: "Pump fake", scramble: "Scramble", extend: "Out of the pocket", keep: "Keeps it", slide: "Slide", stepout: "Out of bounds", juke: "Juke", spin: "Spin move", stiffarm: "Stiff-arm", hurdle: "Hurdle",
  truck: "Truck", bighit: "Big hit", decleat: "Off his feet", shoestring: "Shoestring catch", backshoulder: "Back-shoulder catch", leapswat: "Leaping breakup", jarred: "Jarred loose", blindside: "Blindside", slip: "Lost his footing", gangtackle: "Gang tackle", laststand: "Touchdown-saving tackle", hesitate: "Hesitation", divecatch: "Diving catch", jumpcatch: "High-point catch", toetap: "Toe tap", swat: "Pass breakup",
};

export function toScript(log: PlayLog, spec: PlaySpec, plan: PlayPlan | null, def: DefPlan | null, spot: { x: number; y: number }): PlayScript {
  const step = Math.round(log.hz / 10);
  const n = log.players.length;
  const size = frameSize(n);
  const count = Math.floor((log.frames - 1) / step) + 1;
  const frames: Float32Array[] = [];
  const ballHeight: number[] = [];
  const ball: BallState[] = [];
  const carrier: number[] = [];
  const whistle = log.events.find((e) => e.kind === "whistle")?.t ?? 1e9;
  const loose = log.events.filter((e) => e.kind === "fumble").map((e) => e.t);
  for (let k = 0; k < count; k++) {
    const o = k * step * size;
    const f = new Float32Array((n + 1) * 2);
    for (let p = 0; p < n; p++) {
      f[p * 2] = log.data[o + p * PARTS * PART_FLOATS] / YARD;
      f[p * 2 + 1] = log.data[o + p * PARTS * PART_FLOATS + 2] / YARD;
    }
    const b = o + size - PART_FLOATS;
    f[n * 2] = log.data[b] / YARD;
    f[n * 2 + 1] = log.data[b + 2] / YARD;
    frames.push(f);
    ballHeight.push(log.data[b + 1] / YARD);
    const t = k / 10;
    const h = log.holder[k * step];
    carrier.push(h >= 0 ? h : (carrier[k - 1] ?? -1));
    ball.push(h >= 0 ? "held" : t > whistle ? "dead" : loose.some((x) => t >= x) ? "loose" : "air");
  }
  const flip = spec.dir < 0;
  const los = 10 + spec.los;
  const y0 = spec.ballY ?? 26.67;
  const at = (p: Pt): [number, number] => (flip ? [120 - los - p.y, 160 / 3 - y0 - p.x] : [los + p.y, y0 + p.x]);
  const all = [...spec.offPlayers, ...spec.defPlayers];
  const nameOf = (i?: number) => (i === undefined ? "" : (all[i]?.name ?? ""));
  const say = (e: PlayLogEvent): string => {
    switch (e.kind) {
      case "snap": return "Snap";
      case "handoff": return `Handoff to ${nameOf(e.who)}`;
      case "pitch": return `Pitch to ${nameOf(e.who)}`;
      case "throw": return `${nameOf(e.who)} throws`;
      case "catch": return `${nameOf(e.who)} has it`;
      case "interception": return `Intercepted by ${nameOf(e.who)}`;
      case "fumble": return `${nameOf(e.who)} loses the ball`;
      case "recovery": return `${nameOf(e.who)} recovers`;
      case "sack": return `${nameOf(e.by)} gets him`;
      case "touchdown": return "Touchdown";
      case "incomplete": return "Incomplete";
      case "kick": return `${nameOf(e.who)} kicks`;
      case "down": return `${nameOf(e.who)} is down`;
      case "pancake": return `${nameOf(e.by)} puts his man on the ground`;
      case "move": return `${nameOf(e.who)}: ${CALLOUT[e.move!]!.toLowerCase()}`;
      case "flag": return "Flag on the play";
      default: return "Whistle";
    }
  };
  const sacked = log.events.some((e) => e.kind === "sack");
  return {
    dt: step / log.hz, frames, ballHeight, ball, carrier,
    events: log.events.filter((e) => KIND[e.kind] && (e.kind !== "move" || (CALLOUT[e.move!] !== undefined && (e.clean === 1 || e.move === "pumpfake"))) && !(e.kind === "down" && sacked)).map((e) => ({ t: e.t, kind: KIND[e.kind]!, text: say(e), ...(e.kind === "move" ? { move: e.move, who: e.who } : {}) })),
    impacts: impactsOf(log),
    reads: plan?.reads ?? [],
    routes: plan ? plan.players.flatMap((p, idx) => (p.job.do === "route" || p.job.do === "carry" ? [{ idx, points: [p.at, ...p.job.pts].map(at) }] : [])) : [],
    blocks: [],
    zones: def ? def.players.flatMap((p, i) => (p.job.do === "zone" ? [{ idx: 11 + i, at: at(p.job.at) }] : [])) : [],
    labels: all.map((p) => String(p.num)), names: all.map((p) => p.name), positions: all.map((p) => p.pos),
    finalX: spot.x, spotY: spot.y,
  };
}
