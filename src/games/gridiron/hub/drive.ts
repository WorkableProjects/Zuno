/** The little game on the page: one drive, by hand. Plain rules, so that they can be tested without a picture. */
export type Pt = readonly [x: number, y: number];
export interface Runner { key: "square" | "triangle" | "circle" | "cross" | "r1"; name: string; /** Where he goes, in yards: across from the ball, and up the field. */ path: readonly Pt[]; /** Seconds until he comes open, and until he is covered again. */ open: readonly [number, number] }
export interface Play { name: string; men: readonly Runner[] }
export const PLAYS: readonly Play[] = [
  { name: "Four verticals", men: [{ key: "square", name: "Split end", path: [[-22, 0], [-22, 12], [-21, 30]], open: [1.9, 2.7] }, { key: "triangle", name: "Slot", path: [[-11, -1], [-10, 9], [-6, 28]], open: [1.6, 2.3] }, { key: "circle", name: "Flanker", path: [[22, 0], [22, 14], [20, 31]], open: [2.2, 3] }, { key: "r1", name: "Tight end", path: [[8, 0], [8, 7], [9, 17]], open: [1, 1.8] }, { key: "cross", name: "Back", path: [[4, -6], [10, -4], [15, 1]], open: [0.7, 1.7] }] },
  { name: "Mesh", men: [{ key: "square", name: "Split end", path: [[-22, 0], [-14, 4], [12, 6]], open: [1.2, 2] }, { key: "triangle", name: "Slot", path: [[-11, -1], [-11, 13], [-20, 17]], open: [1.8, 2.5] }, { key: "circle", name: "Flanker", path: [[22, 0], [21, 13], [8, 15]], open: [2, 2.7] }, { key: "r1", name: "Tight end", path: [[8, 0], [2, 5], [-16, 7]], open: [1, 1.7] }, { key: "cross", name: "Back", path: [[-4, -6], [-10, -2], [-16, 0]], open: [0.8, 1.6] }] },
  { name: "Smash and go", men: [{ key: "square", name: "Split end", path: [[-22, 0], [-22, 6], [-21, 5]], open: [0.9, 1.6] }, { key: "triangle", name: "Slot", path: [[-12, -1], [-12, 11], [-23, 21]], open: [1.7, 2.5] }, { key: "circle", name: "Flanker", path: [[22, 0], [21, 8], [22, 27]], open: [2, 2.8] }, { key: "r1", name: "Tight end", path: [[8, 0], [8, 9], [0, 11]], open: [1.4, 2.1] }, { key: "cross", name: "Back", path: [[4, -6], [3, 0], [4, 4]], open: [1, 1.9] }] },
];
export interface Drive { ball: number; down: number; toGo: number; play: number; over: "touchdown" | "ball over" | null; said: string }
export const START: Drive = { ball: 25, down: 1, toGo: 10, play: 0, over: null, said: "First and ten, your own 25. Snap it." };
/** Longest anybody can hold it. */
export const SACK = 3.3;
const len = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Where he is after so many seconds, running at seven and a half yards a second once he has got going. */
export function placeAt(path: readonly Pt[], t: number): Pt {
  let left = Math.max(0, t < 0.5 ? 7.5 * t * t : 7.5 * (t - 0.25));
  for (let i = 1; i < path.length; i++) { const d = len(path[i - 1], path[i]); if (left <= d) { const u = d ? left / d : 0; return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u]; } left -= d; }
  return path[path.length - 1];
}
/** 0 covered, 1 as open as he gets. */
export const openness = (m: Runner, t: number): number => { const [a, b] = m.open, mid = (a + b) / 2, half = (b - a) / 2 + 0.25; return Math.max(0, 1 - Math.abs(t - mid) / half); };
const ORD = ["", "First", "Second", "Third", "Fourth"], spot = (y: number) => (y === 50 ? "midfield" : y < 50 ? `your own ${y}` : `their ${100 - y}`);
/** What a throw to one of them at that moment makes of the drive. `luck` is 0 to 1; `who` null is nobody: he went down with it. */
export function after(d: Drive, who: number | null, t: number, luck: number): Drive {
  const play = PLAYS[d.play], m = who === null ? null : play.men[who], next = (d.play + 1 + Math.floor(luck * 2)) % PLAYS.length;
  let gain = 0, said: string;
  if (!m) { gain = -6; said = "Too long. Down he goes, six yards back."; }
  else {
    const o = openness(m, t), deep = placeAt(m.path, t)[1];
    if (o < 0.18) said = `${m.name}: covered, and batted away.`;
    else if (luck > 0.35 + o * 0.65) said = `${m.name}: off his fingers.`;
    else { gain = Math.max(-2, Math.round(deep + o * 6 * luck + (o > 0.75 && luck < 0.2 ? 25 : 1))); said = `${m.name} has it. ${gain} ${Math.abs(gain) === 1 ? "yard" : "yards"}.`; }
  }
  const ball = Math.max(1, d.ball + gain);
  if (ball >= 100) return { ...d, ball: 100, over: "touchdown", said: `${m!.name} is in. Touchdown!`, play: next };
  if (gain >= d.toGo) return { ball, down: 1, toGo: Math.min(10, 100 - ball), play: next, over: null, said: `${said} First down at ${spot(ball)}.` };
  if (d.down === 4) return { ...d, ball, over: "ball over", said: `${said} That was fourth down.`, play: next };
  const toGo = d.toGo - (ball - d.ball);
  return { ball, down: d.down + 1, toGo, play: next, over: null, said: `${said} ${ORD[d.down + 1]} and ${toGo} at ${spot(ball)}.` };
}
