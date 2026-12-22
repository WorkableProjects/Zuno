/**
 * Defensive calls that name their front, coverage, pressure and stunt. All eleven get a spot and a job from those fields.
 * Deterministic. Positions are in the offense's frame: x + is the offense's right, y downfield from the line.
 */
import type { DefCallFull } from "../../gmTypes";
import type { DefPlan, DefPlanPlayer, DefRole, PlayPlan, Pt } from "./types";

const pt = (x: number, y: number): Pt => ({ x, y });
const ELIGIBLE = [6, 7, 8, 9, 10];

export function namedDefense(call: DefCallFull, off: PlayPlan, roles: string[]): DefPlan {
  const cover = call.cover ?? "3";
  const at = off.players.map((p) => (p.motion?.path.length ? p.motion.path[p.motion.path.length - 1] : p.at));
  const elig = ELIGIBLE.filter((i) => i < off.players.length);
  const wide = elig.filter((i) => Math.abs(at[i].x) > 6).sort((a, b) => Math.abs(at[b].x) - Math.abs(at[a].x));
  const tight = elig.filter((i) => Math.abs(at[i].x) <= 6 && at[i].y > -2.2);
  const s = (Math.sign(tight.reduce((n, i) => n + at[i].x, 0) || wide.reduce((n, i) => n + Math.sign(at[i].x), 0) || 1)) as -1 | 1; // strong side

  const idx = (...r: string[]) => roles.map((x, i) => (r.includes(x) ? i : -1)).filter((i) => i >= 0);
  const dl = idx("DL");
  const front7 = [...dl, ...idx("EDGE"), ...idx("LB")];
  const cbs = idx("CB");
  const nbs = idx("NB");
  const fs = idx("FS")[0];
  const ss = idx("SS")[0];

  // ---- The front. `line` is where men stand on the line, strong side positive, ordered inside out after the tackles.
  const front = call.front ?? (roles.includes("EDGE") && dl.length === 3 ? "3-4" : "4-3");
  const LINE: Record<string, number[]> = {
    "4-3": [-1.0, 2.3, -4.3, 4.8], "3-4": [0, -2.9, 2.9, 5.2, -5.2], Bear: [0, -1.7, 1.7, -4.6, 4.8], "46": [-1.0, -3.0, 0.9, -5.0],
    Tite: [0, -2.4, 2.4, 6, -6], Quarter: [0, -3.4, 3.4],
  };
  const onLine = Math.min(LINE[front].length, front7.length);
  const xs = LINE[front].slice(0, onLine);
  const men: DefPlanPlayer[] = roles.map((r) => ({ role: (r === "DL" ? "DT" : r) as DefRole, at: pt(0, 6), job: { do: "zone", at: pt(0, 9), w: 9, h: 8 } }));
  const outer = Math.max(...xs.map(Math.abs));
  xs.forEach((x, n) => {
    const i = front7[n];
    const edge = Math.abs(x) >= 3.9;
    const role: DefRole = roles[i] === "EDGE" || roles[i] === "LB" ? "EDGE" : edge || (front === "3-4" && x !== 0) ? "DE" : x === 0 ? "NT" : "DT";
    men[i] = { role, at: pt(s * x, 0.85), job: { do: "rush", lane: pt(s * x * 0.8, -2), contain: Math.abs(x) === outer || edge } };
  });
  const backers = front7.slice(onLine);
  const lbY = call.blitz === "run" || call.call === "Run D" ? 3.6 : cover === "Prevent" ? 9 : front === "Quarter" ? 6.5 : 4.6;
  const lbX = backers.length >= 4 ? [-6, -2.2, 2.2, 6] : backers.length === 3 ? [-4.4, 0, 4.4] : backers.length === 2 ? [-2.4, 2.4] : [0.8];
  backers.forEach((i, n) => (men[i] = { role: "LB", at: pt(s * (lbX[n] ?? 0), lbY), job: { do: "zone", at: pt(0, 9), w: 9, h: 8 } }));
  // The 46 walks the strong safety into the box.
  const walked = front === "46" && ss !== undefined;

  // ---- Who rushes. Four of the men up front unless the front or the call says otherwise.
  const rush = new Set<number>(front7.slice(0, onLine));
  const count = cover === "Prevent" || front === "Quarter" ? 3 : front === "Bear" || front === "46" ? onLine : 4;
  const spare = front7.slice(count, onLine);
  for (const i of spare) rush.delete(i);
  const weakEnd = [...rush].sort((a, b) => s * men[a].at.x - s * men[b].at.x)[0];
  const free = () => [...backers, ...spare].filter((i) => !rush.has(i));
  const send = (i: number | undefined, x: number, contain = false) => {
    if (i === undefined) return;
    rush.add(i);
    const edge = Math.abs(x) > 3;
    men[i] = { ...men[i], show: undefined, at: pt(x * (edge ? 1.08 : 1), edge ? 1.4 : 2.6), job: { do: "rush", lane: pt(x * 0.75, -2), ...(contain ? { contain: true } : {}) } };
  };
  const inside = () => free().sort((a, b) => Math.abs(men[a].at.x) - Math.abs(men[b].at.x));
  const strongest = () => free().sort((a, b) => s * men[b].at.x - s * men[a].at.x)[0];
  const weakest = () => free().sort((a, b) => s * men[a].at.x - s * men[b].at.x)[0];
  const extra = nbs[0] ?? ss;
  const drop = (i: number | undefined) => i !== undefined && rush.delete(i);
  switch (call.blitz) {
    case "a-gap": send(inside()[0], s * 0.8); break;
    case "double-a": { const [a, b] = inside(); send(a, -0.9); send(b, 0.9); break; }
    case "sam": send(strongest(), s * 5.8, true); break;
    case "edge": send(weakest(), -s * 5.8, true); break;
    case "corner": {
      // Corners are listed left then right.
      send((s > 0 ? cbs[0] : cbs[1]) ?? cbs[0], -s * 7, true);
      break;
    }
    case "nickel": send(extra, -s * 6, true); break;
    case "safety": send(ss, s * 2.6); break;
    case "overload": drop(weakEnd); send(strongest(), s * 4); send(extra, s * 6.4, true); break;
    case "fire": drop(weakEnd); send(inside()[0], -s * 2.4); send(extra, s * 6, true); break;
    case "sim": drop(weakEnd); send(inside()[0], -s * 0.9); break;
    case "run": { const [a, b] = inside(); send(a, -2.6); send(b, 2.6); break; }
  }
  // Cover 0 means everyone who has nobody to cover comes.

  // ---- Stunts: the lanes cross, and the looping man waits a beat.
  const line = front7.slice(0, onLine).filter((i) => rush.has(i)).sort((a, b) => men[a].at.x - men[b].at.x);
  const lane = (i: number, x: number, delay?: number) => (men[i] = { ...men[i], job: { do: "rush", lane: pt(x, -2), ...(delay ? { delay } : {}) } });
  if (call.stunt && line.length >= 3) {
    const pairs = [[line[0], line[1]], [line[line.length - 1], line[line.length - 2]]];
    if (call.stunt === "tex") for (const [e, t] of pairs) { lane(t, men[e].at.x * 1.15); lane(e, men[t].at.x * 0.5, 0.4); }
    else if (call.stunt === "et") for (const [e, t] of pairs) { lane(e, men[t].at.x * 0.6); lane(t, men[e].at.x * 1.2, 0.4); }
    else if (call.stunt === "twist") {
      const mid = line.length >= 4 ? [line[1], line[2]] : [line[0], line[1]];
      lane(mid[0], men[mid[1]].at.x + 0.8);
      lane(mid[1], men[mid[0]].at.x - 0.8, 0.45);
    } else for (const i of line) {
      const x = men[i].at.x;
      lane(i, call.stunt === "pinch" ? x * 0.3 : x * 0.8 + s * (call.stunt === "slant-strong" ? 2 : -2));
    }
  }

  // ---- Coverage.
  if (walked) men[ss] = { role: "SS", at: pt(s * 3.4, 3.4), job: { do: "zone", at: pt(s * 8, 7), w: 10, h: 8 } };
  const spy = call.spy ? inside()[0] : undefined;
  if (spy !== undefined) men[spy] = { ...men[spy], job: { do: "spy", on: 0 } };
  const open = () => roles.map((_, i) => i).filter((i) => !rush.has(i) && i !== spy);
  const taken = new Set<number>();
  const zone = (i: number | undefined, x: number, y: number, w: number, h: number, start: Pt, deep = false) => {
    if (i === undefined || rush.has(i) || i === spy || taken.has(i)) return;
    taken.add(i);
    men[i] = { ...men[i], at: start, job: { do: "zone", at: pt(x, y), w, h, ...(deep ? { deep: true } : {}) } };
  };
  const manUp = (i: number | undefined, r: number, y: number) => {
    if (i === undefined) return;
    taken.add(i);
    const press = !!call.press && y < 5;
    men[i] = { ...men[i], at: pt(at[r].x - Math.sign(at[r].x) * 0.5, press ? 1.5 : y), job: { do: "man", on: r, ...(press ? { press: true } : {}) } };
  };
  const role = (i: number, r: DefRole) => (men[i] = { ...men[i], role: r });
  if (ss !== undefined) role(ss, "SS");
  if (fs !== undefined) role(fs, "FS");
  for (const i of cbs) role(i, "CB");
  for (const i of nbs) role(i, "NB");
  const isMan = cover === "0" || cover === "1" || cover === "1 Robber" || cover === "2 Man";
  // Corners in the order they stand: weak first.
  const corners = [...cbs, ...nbs].filter((i) => !rush.has(i));

  if (isMan) {
    if (cover === "2 Man") {
      zone(fs, -s * 12, 18, 24, 18, pt(-s * 10, 13), true);
      zone(ss, s * 12, 18, 24, 18, pt(s * 10, 13), true);
    } else if (cover !== "0") zone(fs, 0, 17, 30, 16, pt(0, 13), true);
    if (cover === "1 Robber") zone(rush.has(ss!) || walked ? inside()[0] : ss, 0, 9, 16, 8, pt(s * 6, 9));
    const need = [...wide, ...tight, ...elig.filter((i) => !wide.includes(i) && !tight.includes(i))];
    const pool = () => open().filter((i) => !taken.has(i) && (roles[i] !== "DL"));
    for (const r of need) {
      const wantCorner = wide.includes(r);
      const rank = (i: number) => (roles[i] === "CB" ? (wantCorner ? 0 : 5) : roles[i] === "NB" ? 1 : i === ss ? 2 : i === fs ? 4 : 3);
      const best = pool().sort((a, b) => rank(a) - rank(b) || Math.abs(men[a].at.x - at[r].x) - Math.abs(men[b].at.x - at[r].x))[0];
      manUp(best, r, cover === "2 Man" ? 2.4 : cover === "0" ? 4 : wantCorner ? 5 : at[r].y < -2.2 ? Math.max(lbY, 4.6) : 6);
    }
    for (const i of pool()) {
      if (cover === "0") send(i, men[i].at.x >= 0 ? 4.6 : -4.6);
      else zone(i, men[i].at.x * 0.6, 7.5, 9, 6, men[i].at);
    }
  } else {
    // Which corner is on which side, by where the receivers are.
    const right = corners[1] ?? corners[0];
    const left = corners[0] === right ? undefined : corners[0];
    const strongC = s > 0 ? right : left;
    const weakC = s > 0 ? left : right;
    const cbAt = (x: number, y: number) => {
      const r = wide.find((i) => Math.sign(at[i].x) === Math.sign(x));
      return pt(r === undefined ? x * 0.55 : at[r].x - Math.sign(x), y);
    };
    const deepC = (i: number | undefined, side: number, x: number, w: number) => zone(i, side * x, 17, w, 18, cbAt(side, call.press ? 1.6 : 7), true);
    const flatC = (i: number | undefined, side: number) => zone(i, side * 18, 5, 10, 9, cbAt(side, call.press ? 1.6 : 4.5));
    if (cover === "2" || cover === "Tampa 2") {
      flatC(strongC, s); flatC(weakC, -s);
      zone(fs, -s * 12, 19, 24, 18, pt(-s * 10, 13), true);
      zone(ss, s * 12, 19, 24, 18, pt(s * 10, 13), true);
      if (cover === "Tampa 2") zone(inside()[0], 0, 17, 12, 14, pt(0, 4.8), true);
    } else if (cover === "3" || cover === "3 Match") {
      deepC(strongC, s, 17, 16); deepC(weakC, -s, 17, 16);
      zone(fs, 0, 20, 18, 18, pt(0, 13), true);
      zone(ss, s * 12, 7, 11, 8, pt(s * 8, 7));
    } else if (cover === "4") {
      deepC(strongC, s, 18, 12); deepC(weakC, -s, 18, 12);
      zone(fs, -s * 6, 16, 13, 14, pt(-s * 7, 10), true);
      zone(ss, s * 6, 16, 13, 14, pt(s * 7, 10), true);
    } else if (cover === "6" || cover === "8") {
      // Quarters to one side, a half to the other. 6 sends the quarters strong, 8 sends them weak.
      const q = cover === "6" ? s : -s;
      deepC(q === s ? strongC : weakC, q, 18, 12);
      flatC(q === s ? weakC : strongC, -q);
      zone(q === s ? ss : fs, q * 6, 16, 13, 14, pt(q * 7, 10), true);
      zone(q === s ? fs : ss, -q * 12, 19, 22, 18, pt(-q * 10, 13), true);
    } else {
      // Prevent: nothing gets behind, everything short is given up.
      deepC(strongC, s, 19, 13); deepC(weakC, -s, 19, 13);
      zone(fs, -s * 6, 28, 14, 18, pt(-s * 7, 17), true);
      zone(ss, s * 6, 28, 14, 18, pt(s * 7, 17), true);
    }
    // Everyone left underneath, spread across the field.
    const under = open().filter((i) => !taken.has(i)).sort((a, b) => men[a].at.x - men[b].at.x);
    const depth = cover === "Prevent" ? 15 : 9.5;
    const span = under.length > 3 ? 14 : under.length === 3 ? 10 : 6;
    under.forEach((i, n) => {
      const x = under.length === 1 ? 0 : -span + (2 * span * n) / (under.length - 1);
      const lone = i === nbs[0] || roles[i] === "CB";
      zone(i, x, Math.abs(x) < 3 ? depth + 1.5 : depth, 10, 9, lone ? pt(x * 0.8, 5.5) : men[i].at);
    });
    if (cover === "3 Match") {
      // Match: the underneath men take the inside receivers man to man once they come.
      const need = [...tight, ...elig.filter((i) => !wide.includes(i) && !tight.includes(i))];
      const inner = under.filter((i) => roles[i] !== "DL");
      for (const r of need) {
        const best = inner.sort((a, b) => Math.abs(men[a].at.x - at[r].x) - Math.abs(men[b].at.x - at[r].x)).shift();
        if (best !== undefined) men[best] = { ...men[best], job: { do: "man", on: r } };
      }
    }
  }
  // Nobody starts over the ball.
  for (const m of men) if (m.at.y < 0.85) m.at = pt(m.at.x, 0.85);
  return { name: `${call.pkg} ${coverName(call)}`, pkg: call.pkg, call: call.call, shell: call.shell, players: men };
}

/** What the coverage is called on a card. */
export function coverName(call: Pick<DefCallFull, "cover" | "shell">): string {
  const c = call.cover;
  if (!c) return call.shell === "Man Blitz" ? "Cover 0" : call.shell;
  return c === "Tampa 2" || c === "Prevent" ? c : `Cover ${c}`;
}
