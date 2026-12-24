/**
 * The plays everybody knows by name, for every team in either league: the push, the heave at the gun, the runs a
 * quarterback keeps by design. Spiking and kneeling are here too, so a coach can call them like anything else.
 */
import type { OffCall } from "../../gmTypes";
import { LINE_X } from "./build";
import type { OptionDef } from "./options";
import { base } from "./tricks";
import type { OffJob, PlanPlayer, PlayPlan, Pt } from "./types";

const pt = (x: number, y: number): Pt => ({ x, y });
const route = (pts: Pt[], more: Partial<Extract<OffJob, { do: "route" }>> = {}): OffJob => ({ do: "route", pts, ...more });
const carry = (...pts: Pt[]): OffJob => ({ do: "carry", pts });
const fake = (...pts: Pt[]): OffJob => ({ do: "fake", pts });
const line = (p: PlanPlayer[], by: number, deep = 2.6) => { for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + by, deep) }; };
const lead = (...pts: Pt[]): OffJob => ({ do: "block", style: "lead", to: pts[0], then: pts.slice(1) });

function make(id: string, like: string, name: string, tagline: string, call: Pick<OffCall, "formation" | "personnel" | "type" | "concept" | "gap">, edit: Parameters<typeof base>[6]): OptionDef {
  const kind: PlayPlan["kind"] = call.type === "run" ? "run" : "pass";
  return { id, like, name, tagline, call: { ...call, side: 1 }, plan: base(id, name, call.formation, call.personnel, kind, 0, edit) };
}
const none = { exchanges: [], passer: null, reads: [], timing: 0 };

// With 22 personnel: 0 quarterback, 1-5 line, 6 back, then the fullback, two tight ends and one receiver.
export const LEAGUE_PLAYS: OptionDef[] = [
  make("tush-push", "qb-sneak", "Tush Push", "The quarterback sneaks behind the center and two men shove him from behind.", { formation: "Goal Line", personnel: "22", type: "run", concept: "Tush Push", gap: "A" }, (p) => {
    // Everybody low and straight ahead, and the two behind him arrive as he hits the pile.
    line(p, 0.1, 1.8);
    p[0].job = carry(pt(0.3, 0.6), pt(0.4, 3));
    let n = 0;
    for (let i = 6; i < 11; i++) {
      if (p[i].role === "RB" || p[i].role === "FB") { const s = n++ ? 0.75 : -0.65; p[i].at = pt(s * 1.7, -2.7); p[i].at = pt(s * 0.62, -2.35); p[i].job = { ...lead(pt(s, -0.9), pt(s * 0.6, 2.4)), shove: true } as OffJob; }
      if (p[i].role === "TE") p[i].job = { do: "block", style: "run", to: pt(p[i].at.x * 0.86, 1.8) };
    }
    return none;
  }),
  make("hail-mary", "four-verticals", "Hail Mary", "Everybody to the goal line, one high ball, and whoever comes down with it.", { formation: "Empty", personnel: "10", type: "deep", concept: "Hail Mary" }, (p) => {
    p[0].job = { do: "pass", depth: 9.5, roll: 1 };
    p[7].job = route([pt(-14, 14), pt(-4, 48)]);
    p[8].job = route([pt(15, 14), pt(9, 50)], { role: "primary" });
    p[9].job = route([pt(8.5, 14), pt(4.5, 50)]);
    p[10].job = route([pt(-7, 14), pt(1, 46)]);
    p[6].job = route([pt(-7, 8), pt(12, 44)]);
    return { exchanges: [], passer: 0, reads: [8, 9, 7, 10, 6], timing: 4.1 };
  }),
  make("qb-power", "power-o", "Quarterback Power", "The back leads, the guard pulls, and the quarterback runs it himself.", { formation: "Shotgun", personnel: "11", type: "run", concept: "QB Power", gap: "B" }, (p) => {
    line(p, -0.5);
    p[2].job = { do: "block", style: "pull", to: pt(2.6, -1.4), then: [pt(3, 3.2)] };
    p[6].job = lead(pt(3.6, -1.6), pt(4, 3));
    p[10].job = { do: "block", style: "run", to: pt(3.9, 2.4) };
    p[0].job = carry(pt(0.6, -4.7), pt(2.4, -2.2), pt(2.9, 1.5), pt(3.1, 8));
    return none;
  }),
  make("qb-counter", "counter", "Quarterback Counter", "One step the wrong way, then in behind the guard and the tight end coming across.", { formation: "Shotgun", personnel: "11", type: "run", concept: "QB Counter", gap: "C" }, (p) => {
    line(p, 0.5);
    p[4].job = { do: "block", style: "pull", to: pt(-4.4, -1.4), then: [pt(-5.4, 1)] };
    p[10].job = { do: "block", style: "pull", to: pt(-3.2, -2), then: [pt(-3.5, 4)] };
    p[6].job = fake(pt(1.6, -4.6), pt(4.6, -2));
    p[0].job = carry(pt(0.7, -5), pt(-1.6, -3.8), pt(-3.6, 0.6), pt(-4, 8));
    return none;
  }),
  make("counter-bash", "counter", "Counter Bash", "The back runs wide one way and the line pulls the other: the quarterback reads the end and picks.", { formation: "Shotgun", personnel: "11", type: "run", concept: "QB Counter", gap: "B" }, (p) => {
    line(p, 0.7);
    p[4].job = { do: "block", style: "pull", to: pt(-3.6, -1.5), then: [pt(-4.2, 2)] };
    p[5].job = { do: "block", style: "pull", to: pt(-2.6, -2), then: [pt(-2.8, 4)] };
    p[6].job = fake(pt(2.4, -5), pt(8.5, -3), pt(12, 3));
    p[0].job = carry(pt(0.5, -4.8), pt(-1.4, -3.6), pt(-3, 0.6), pt(-3.4, 8));
    return { exchanges: [{ kind: "fake", from: 0, to: 6, at: 0.4, read: "end" }], passer: null, reads: [], timing: 0 };
  }),
];
/** Runs that belong to the quarterback, whoever else is moving. */
export const KEEPERS: ReadonlySet<string> = new Set(["Sneak", "Tush Push", "QB Draw", "QB Power", "QB Counter"]);
/** Over in one push: nothing develops. */
export const PUSHES: ReadonlySet<string> = new Set(["Sneak", "Tush Push"]);

export interface ClockPlay { id: string; name: string; tagline: string; call: OffCall }
export const CLOCK_PLAYS: ClockPlay[] = [
  { id: "qb-spike", name: "Quarterback Spike", tagline: "Straight into the ground. It costs a down and stops the clock.", call: { formation: "Shotgun", personnel: "11", type: "spike", concept: "Spike", side: 1 } },
  { id: "qb-kneel", name: "Quarterback Kneel", tagline: "Take a knee. It loses a yard and the clock keeps running.", call: { formation: "Shotgun", personnel: "11", type: "kneel", concept: "Kneel", side: 1 } },
];
