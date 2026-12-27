/**
 * The marks of the 32 default clubs, drawn once here and used everywhere: menus, broadcast, big screen, carpet and midfield.
 * Everything is path data on a 100 x 100 grid. A layer names a role, not a colour, so a mark follows its club's colours.
 * Clubs with another nickname or their own letters have no mark here and keep the generated crest.
 */
import { buildCrest } from "./gmCrestDesign";
import type { LogoSpec } from "./gmTypes";

export type CrestRole = "primary" | "secondary" | "dark" | "light";
/** One step of the drawing, bottom to top: stroke `d` in `line` (if any), then fill it. */
export interface CrestStep {
  d: string;
  fill: CrestRole;
  line?: CrestRole;
  width?: number;
}
export interface Crest {
  /** The outside shape, without its outline. */
  body: string;
  steps: CrestStep[];
}

// ---------------------------------------------------------------------------
// Path helpers. Paths use only absolute M, L, H, V, Q, C and Z.

type Cmd = [string, ...number[]];
function parse(d: string): Cmd[] {
  const out: Cmd[] = [];
  const size: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 };
  let x = 0, y = 0;
  for (const [, c, rest] of d.matchAll(/([MLHVQCZ])([^A-Za-z]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (c === "Z") out.push(["Z"]);
    for (let i = 0; i + size[c] <= n.length && size[c]; i += size[c]) {
      const a = n.slice(i, i + size[c]);
      if (c === "H") out.push(["L", (x = a[0]), y]);
      else if (c === "V") out.push(["L", x, (y = a[0])]);
      else {
        out.push([c, ...a]);
        [x, y] = a.slice(-2);
      }
    }
  }
  return out;
}
const num = (v: number) => String(Math.round(v * 100) / 100);
const write = (cs: Cmd[]) => cs.map(([c, ...n]) => c + n.map(num).join(" ")).join("");
const map = (d: string, f: (x: number, y: number) => [number, number]) =>
  write(parse(d).map(([c, ...n]) => [c, ...n.flatMap((v, i) => (i % 2 ? [] : f(v, n[i + 1])))] as Cmd));
const flip = (d: string) => map(d, (x, y) => [100 - x, y]);
const turn = (d: string, deg: number, cx = 50, cy = 50) => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return map(d, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
/** A shape and its mirror image. */
const both = (d: string) => d + flip(d);
/** Closes the right half of a shape, given top to bottom along the middle, with its own mirror image. */
function sym(half: string): string {
  const cs = parse(half);
  const ends = cs.map((c) => c.slice(-2) as number[]);
  const back: Cmd[] = [];
  for (let i = cs.length - 1; i > 0; i--) {
    const [c, ...n] = cs[i];
    const mid: number[] = [];
    for (let k = n.length - 4; k >= 0; k -= 2) mid.push(100 - n[k], n[k + 1]);
    back.push([c, ...mid, 100 - ends[i - 1][0], ends[i - 1][1]] as Cmd);
  }
  const [bx, by] = ends[ends.length - 1];
  return write([...cs, ...(bx === 50 ? [] : [["L", 100 - bx, by] as Cmd]), ...back, ["Z"]]);
}
const K = 0.5523;
function dot(x: number, y: number, r: number, ry = r): string {
  const a = r * K, b = ry * K;
  return `M${x} ${y - ry}C${x + a} ${y - ry} ${x + r} ${y - b} ${x + r} ${y}C${x + r} ${y + b} ${x + a} ${y + ry} ${x} ${y + ry}C${x - a} ${y + ry} ${x - r} ${y + b} ${x - r} ${y}C${x - r} ${y - b} ${x - a} ${y - ry} ${x} ${y - ry}Z`;
}
const poly = (p: Array<[number, number]>) => `M${p.map((q) => q.map(num).join(" ")).join("L")}Z`;
/** A line of even width through the points, with sharp corners. */
function ribbon(p: Array<[number, number]>, width: number): string {
  const side = p.map((_, i): [number, number] => {
    const at = (a: [number, number], b: [number, number]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; };
    const u = at(p[Math.max(0, i - 1)], p[Math.max(1, i)]), v = at(p[Math.min(p.length - 2, i)], p[Math.min(p.length - 1, i + 1)]);
    const k = width / Math.max(0.6, 1 + u[0] * v[0] + u[1] * v[1]);
    return [(u[0] + v[0]) * k * 0.5, (u[1] + v[1]) * k * 0.5];
  });
  return poly([...p.map(([x, y], i): [number, number] => [x + side[i][0], y + side[i][1]]), ...p.map(([x, y], i): [number, number] => [x - side[i][0], y - side[i][1]]).reverse()]);
}
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const spokes = (d: string, n: number, cx: number, cy: number) => Array.from({ length: n }, (_, i) => turn(d, (360 / n) * i, cx, cy)).join("");
const starPoints = (n: number, R: number, r: number, cx: number, cy: number, rot = 0) =>
  Array.from({ length: n * 2 }, (_, i): [number, number] => {
    const a = ((i * 180) / n - 90 + rot) * (Math.PI / 180), k = i % 2 ? r : R;
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
  });
/** The lit half of every point of a star. */
const facets = (p: Array<[number, number]>, cx: number, cy: number) => p.filter((_, i) => i % 2 === 0).map((q, i) => poly([[cx, cy], p[(i * 2 + p.length - 1) % p.length], q])).join("");

// ---------------------------------------------------------------------------
// The drawings

/** Fill, path, and the width of a dark line around it when it needs one. */
type Part = [CrestRole, string, number?];
interface Drawing {
  body: string;
  fill: CrestRole;
  parts: Part[];
}

function die(cx: number, cy: number, r: number, rot: number) {
  const w = r * 0.866;
  const face = (o: [number, number], u: [number, number], v: [number, number]) => (d: string) => turn(map(d, (x, y) => [cx + o[0] + u[0] * x + v[0] * y, cy + o[1] + u[1] * x + v[1] * y]), rot, cx, cy);
  const top = face([0, -r], [w, r / 2], [-w, r / 2]);
  const left = face([-w, -r / 2], [w, r / 2], [0, r]);
  const right = face([0, 0], [w, -r / 2], [0, r]);
  const all = box(0, 0, 1, 1), pip = (x: number, y: number) => dot(x, y, 0.125);
  return {
    body: turn(poly([[cx, cy - r], [cx + w, cy - r / 2], [cx + w, cy + r / 2], [cx, cy + r], [cx - w, cy + r / 2], [cx - w, cy - r / 2]]), rot, cx, cy),
    top: top(all), left: left(all), right: right(all),
    topPips: top(pip(0.25, 0.25) + pip(0.5, 0.5) + pip(0.75, 0.75)),
    leftPips: left(pip(0.27, 0.27) + pip(0.73, 0.27) + pip(0.5, 0.5) + pip(0.27, 0.73) + pip(0.73, 0.73)),
    rightPips: right(pip(0.3, 0.3) + pip(0.7, 0.7)),
  };
}

function draw(): Record<string, Drawing> {
  const flakeArm = "M45 52L45 37L38 31L40 25L45 28L45 18L50 8L55 18L55 28L60 25L62 31L55 37L55 52Z";
  const gusts = "M4 22Q24 20 44 30L38 40Q20 28 4 22ZM2 50Q18 44 38 45V56Q18 57 2 50ZM8 80Q22 74 36 60L46 68Q28 80 8 80Z";
  const flake = map(spokes(flakeArm, 6, 50, 50), (x, y) => [x + 10, y]);
  const d1 = die(35, 37, 31, -14), d2 = die(68, 68, 27, 12);
  const shoot = starPoints(5, 37, 16, 61, 40, 14);
  const north = "M50 2L58 37L88 46L58 55L50 98L42 55L12 46L42 37Z";
  const bell = (d: string) => turn(d, 14);
  const fist = (d: string) => turn(d, -20);
  const cuda = (d: string) => turn(d, -30);
  const mast = "M47 10H64Q74 19 69 29H45Q52 20 47 10ZM43 33H71Q82 46 76 60H40Q50 47 43 33Z";
  const aft = "M20 18H36Q45 25 41 34H18Q24 27 20 18ZM15 38H36Q46 48 40 61H11Q21 49 15 38Z";
  const tail = [[50, 54, 9], [54, 43, 8], [58, 32, 7.5], [56, 21, 7]].map(([x, y, r]) => dot(x, y, r, r * 0.85));
  return {
    Blizzard: {
      body: gusts + flake, fill: "light",
      parts: [["primary", gusts], ["secondary", flake], ["primary", map(spokes("M50 50L50 14L53 20V46Z", 6, 50, 50), (x, y) => [x + 10, y])], ["light", poly(starPoints(6, 15, 9, 60, 50)), 3.5], ["primary", dot(60, 50, 4.5)]],
    },
    Barracudas: {
      body: cuda("M146 34L114 25C96 19 72 21 56 25L40 10L37 29L22 36L0 18L8 43L-2 68L24 50L40 56L44 72L60 60C76 65 92 68 106 68L132 70L152 55L146 47L148 38Z"), fill: "primary",
      parts: [
        ["secondary", cuda("M22 45C50 50 80 50 104 54L130 62L150 56L132 70L106 68C92 68 76 65 60 60L44 72L40 56L24 50Z")],
        ["dark", cuda("M147 37L104 44L98 49L106 55L130 61L148 53Z")],
        ["light", cuda("M143 38L135 39L138 52ZM132 39.5L124 41L127 54ZM121 41L113 43L116 53ZM142 55L136 58L134 45ZM130 61L123 59L123 48ZM118 58L111 56L112 48Z")],
        ["dark", cuda("M94 21L86 40L82 21ZM76 22L69 39L64 23ZM57 25L52 40L47 27ZM39 28L37 42L30 32Z")],
        ["primary", cuda("M92 47L70 49L60 66L74 62L82 66Z"), 3],
        ["light", cuda(dot(112, 34, 6.2))], ["dark", cuda(dot(114, 34.5, 3.2))], ["dark", cuda("M100 24L125 31L122 35L101 30Z")],
      ],
    },
    Clippers: {
      body: `${mast}${aft}M80 24L95 58H83Q87 42 80 24ZM4 64H80L97 58L87 82Q84 90 74 90H22Q12 90 10 80Z`, fill: "light",
      parts: [
        ["secondary", "M58 10H64Q74 19 69 29H60Q66 19 58 10ZM62 33H71Q82 46 76 60H64Q72 46 62 33ZM30 18H36Q45 25 41 34H33Q38 26 30 18ZM29 38H36Q46 48 40 61H29Q37 49 29 38Z"],
        ["primary", "M4 64H80L97 58L87 82Q84 90 74 90H22Q12 90 10 80Z", 4],
        ["light", "M9 71H82L88 69L86 75H11Z"],
        ["secondary", "M10 84Q20 76 30 84Q40 76 50 84Q60 76 70 84Q78 78 88 82Q84 92 74 92H22Q12 92 10 84Z", 3],
      ],
    },
    Empire: {
      body: sym("M50 2L52 14H55V24H60V38H66V95H50") + both("M62 56L97 20V42L62 72ZM62 68L91 50V66L62 84ZM62 81L85 72V86L62 95Z"), fill: "primary",
      parts: [
        ["primary", both("M62 81L85 72V86L62 95Z"), 4], ["light", both("M62 90L85 82V86L62 95Z")],
        ["primary", both("M62 68L91 50V66L62 84Z"), 4], ["light", both("M62 78L91 60V66L62 84Z")],
        ["primary", both("M62 56L97 20V42L62 72Z"), 4], ["light", both("M62 66L97 35V42L62 72Z")],
        ["light", sym("M50 2L52 14H55V24H60V38H66V95H50"), 4],
        ["primary", box(47.7, 28, 4.6, 58) + both(box(55.5, 42, 4.4, 44)) + sym("M50 16H52V21H50")],
        ["dark", sym("M50 88H55V95H50")],
      ],
    },
    Admirals: {
      body: sym("M50 7C66 7 77 18 84 29C88 35 92 36 97 33C97 46 88 53 74 53L73 70L78 76L95 80L98 95H50"), fill: "primary",
      parts: [
        ["light", sym("M50 46L72 50L71 66C69 78 60 86 50 88")],
        ["secondary", both("M75 78L95 80L98 95H80Z"), 3], ["secondary", sym("M50 86L62 82L58 95H50"), 3],
        ["primary", sym("M50 7C66 7 77 18 84 29C88 35 92 36 97 33C97 46 88 53 74 53C66 48 58 46 50 46"), 4],
        ["secondary", sym("M50 37C62 37 76 43 85 41C91 40 95 37 97 33C97 46 88 53 74 53C66 48 58 46 50 46")],
        ["secondary", dot(50, 23, 9), 3], ["primary", dot(50, 23, 4)],
        ["dark", both("M54 57L69 53V56L66 62L57 62Z")],
        ["dark", sym("M50 70C57 68 64 72 68 79C60 81 54 79 50 76")],
      ],
    },
    Rivermen: {
      body: `${dot(23, 60, 21)}M36 44H44V32H48V14L45 6H57L54 14V32H62V14L59 6H71L68 14V32H80V44H88V68H97L88 90H12L6 74L36 70Z`, fill: "light",
      parts: [
        ["primary", "M48 14L45 6H57L54 14V34H48ZM62 14L59 6H71L68 14V34H62Z", 3],
        ["primary", "M40 30H84V36H40ZM32 43H92V49H32Z", 2],
        ["dark", "M48 38H53V43H48ZM57 38H62V43H57ZM66 38H71V43H66ZM48 54H55V66H48ZM60 54H67V66H60ZM72 54H79V66H72Z"],
        ["primary", dot(23, 60, 21), 5], ["light", dot(23, 60, 15.5)], ["primary", spokes("M21 60V44H25V60Z", 8, 23, 60)], ["dark", dot(23, 60, 5)],
        ["primary", "M4 70H97L88 90H12Z", 4], ["light", "M9 77H92L90 82H11Z"],
      ],
    },
    Hounds: {
      body: "M60 7L75 3L83 9L74 33L89 22L97 27L94 38L77 58C72 66 73 80 80 96H26C22 82 22 70 24 62L6 82C2 62 14 40 34 30Z", fill: "primary",
      parts: [
        ["secondary", "M83 9L74 33L89 22L97 27L94 38L77 58C72 66 73 80 80 96H62C58 76 60 56 70 42L68 30Z"],
        ["dark", "M80 14L70 36L66 44L72 42L88 26Z"], ["light", "M79 17L77 26L74 26ZM84 26L83 31L79 30Z"],
        ["dark", "M71 4L75 3L83 9L81 16L73 12Z"],
        ["light", "M52 25L64 19L62 27L55 30Z"], ["dark", "M57 24L63 21L62 27L58 28Z"],
        ["dark", "M26 78Q50 86 74 74L76 85Q50 96 25 88Z"], ["light", dot(66, 86, 5), 3],
        ["primary", "M46 30C28 32 6 50 4 84C16 92 30 88 38 76C46 64 52 52 54 40Z", 5], ["secondary", "M36 42C24 48 13 62 11 80C20 82 28 78 33 69C38 60 40 50 36 42Z"],
      ],
    },
    Ironmen: {
      body: fist(`${box(10, 37, 82, 12)}M8 18H30V70H8L2 62V26ZM34 32Q34 26 40 26H76Q82 26 82 32V64L74 78L80 100H38L42 78L34 68Z`), fill: "secondary",
      parts: [
        ["light", fist(box(28, 38, 64, 10)), 4],
        ["light", fist("M8 18H30V70H8L2 62V26Z"), 4], ["primary", fist("M8 18H30V28H5L2 26ZM5 60H30V70H8L2 62Z")],
        ["secondary", fist("M42 70H74L80 100H38Z"), 4], ["primary", fist("M38 86H79V94H37Z")],
        ["secondary", fist("M34 48H82V64L74 78H42L34 68Z"), 4],
        ["secondary", fist([34, 46, 58, 70].map((x) => `M${x} 32Q${x} 25 ${x + 6} 25Q${x + 12} 25 ${x + 12} 32V52H${x}Z`).join("")), 4],
        ["secondary", fist("M32 54H60Q68 56 66 63Q64 68 58 68H38Z"), 4],
      ],
    },
    Wildcatters: {
      body: sym("M50 25L62 24L81 2L82 26L83 38L98 58L87 60L91 75L78 76L75 87L64 86L57 97L50 97"), fill: "primary",
      parts: [
        ["secondary", both("M68 27L78 12V34Z")], ["dark", both("M75 21L78 12V26Z")],
        ["secondary", both("M82 42L95 57L83 56ZM81 60L88 73L77 70Z")],
        ["dark", sym("M50 25L56 25L53 40L50 46") + both("M60 27L64 28L61 38Z")],
        ["light", sym("M50 52L58 57L72 64L71 77L62 84L56 93L50 93"), 3],
        ["dark", sym("M50 70L65 70L60 86L50 89")], ["light", both("M56 70L64 70L60 81Z") + sym("M50 85L55 82L54 88L50 89")],
        ["dark", sym("M50 55L60 56L55 65L50 67")],
        ["light", both("M56 49L76 39L73 50L63 54Z"), 3], ["dark", both("M63 46L70 42L69 51L65 52Z")],
      ],
    },
    Speedsters: {
      body: "M91 50C90 22 72 8 50 8C36 8 26 13 20 20L2 16L13 32L0 36L12 48L-2 55L14 64L4 74L22 76C28 86 36 91 44 92H74L94 80C96 70 93 60 91 50Z", fill: "primary",
      parts: [
        ["secondary", "M2 16L20 20L56 14C68 14 78 20 84 30L60 25L24 32L13 32ZM0 36L12 37L40 34L38 46L12 48ZM-2 55L14 54L40 54L44 64L14 64Z"],
        ["dark", "M46 30L87 36C90 42 92 52 92 60L56 60C46 54 42 40 46 30Z"],
        ["light", "M52 35L82 39L85 45L55 41Z"],
        ["light", "M62 72L94 70L94 78L64 80Z"], ["dark", "M70 74H75L73 79H68ZM80 73H85L83 78H78Z"],
        ["secondary", "M30 76L50 70L58 92H44C38 90 33 84 30 76Z"],
      ],
    },
    Sharks: {
      body: sym("M50 5C66 5 82 9 98 14V29C86 30 76 31 68 37L69 45C82 49 91 58 96 72C86 67 76 65 67 65C64 72 61 77 58 80L76 97C64 95 57 95 50 91"), fill: "primary",
      parts: [
        ["secondary", sym("M50 13C64 13 78 17 91 22C78 24 66 28 60 36C64 50 60 68 50 84")],
        ["dark", sym("M50 24C60 24 65 32 65 43C60 39 55 38 50 38")], ["light", both("M50 25L56 26L53 33ZM57 27L62 33L56 35Z") + both("M50 38L54 38L52 33ZM56 39L61 41L60 36Z")],
        ["light", both(dot(90, 20, 5.5)), 2], ["dark", both(dot(90, 20, 2.6))],
        ["dark", both("M58 50L64 47V50L58 53ZM57 56L63 53V56L57 59ZM56 62L61 59V62L56 65Z")],
      ],
    },
    Outlaws: {
      body: sym("M50 9L59 3C70 4 74 16 75 32C86 33 93 29 99 22C100 40 88 49 74 50V62L80 72L50 104"), fill: "primary",
      parts: [
        ["dark", sym("M50 44H74V68H50")],
        ["light", both("M54 60L72 52V57L67 62L57 64Z")], ["dark", both(dot(64, 58.5, 2.4))],
        ["secondary", sym("M50 69L74 63L80 72L50 104"), 3.5],
        ["light", both(dot(67, 74, 2.8) + dot(58, 80, 2.8)) + dot(50, 90, 2.8) + dot(50, 74, 2.8)],
        ["primary", sym("M50 9L59 3C70 4 74 16 75 32C86 33 93 29 99 22C100 40 88 49 73 49L50 47"), 3.5],
        ["secondary", sym("M50 27H75L76 36C66 39 58 39 50 39")],
      ],
    },
    Mountaineers: {
      body: sym("M50 0C68 4 90 18 92 44C93 60 90 70 86 77L100 98H50"), fill: "primary",
      parts: [
        ["dark", sym("M50 86H53V98H50") + both("M82 78L68 98H64L78 78Z")],
        ["light", sym("M50 9L57 16L66 12L69 22L79 24L77 34L87 41L80 49L86 59L77 64L78 75L68 76L65 87L56 83L50 91"), 3.5],
        ["primary", sym("M50 22C65 22 74 34 74 50C74 66 63 78 50 78"), 3.5],
        ["dark", sym("M50 65L68 60L65 66L50 72")],
        ["light", sym("M50 33L74 30C85 33 86 59 76 63L59 62L50 55"), 3.5],
        ["secondary", sym("M50 37L73 34C81 37 81 56 74 59L61 58L50 50")],
        ["light", "M23 57L36 40L44 50L41 55L38 58H26ZM56 50L66 38L77 55L74 59L61 58Z"],
        ["primary", "M36 40L44 50L41 55L37 50L34 52ZM66 38L77 55L74 59L68 51L64 53Z"],
      ],
    },
    Monarchs: {
      body: sym("M50 1L58 14L73 5V27L87 31L85 41L98 52L87 60L93 75L79 78L76 90L63 88L50 99"), fill: "primary",
      parts: [
        ["secondary", sym("M50 36L68 34L76 46L70 62L66 78L57 88L50 90"), 3.5],
        ["dark", both("M54 53L71 45L69 55L58 58Z")], ["light", both("M59 53L67 49L66 54Z")],
        ["light", sym("M50 62L56 62L67 71L64 80L55 84L50 82"), 2.5],
        ["dark", sym("M50 60L61 60L56 69L52 71V75L60 77L55 80L50 79")],
        ["secondary", sym("M50 1L58 14L73 5V31C64 28 57 27 50 27"), 4],
        ["light", dot(50, 18, 4) + both(dot(65, 20, 3))],
        ["secondary", both("M80 38L91 51L80 53ZM78 62L88 72L76 72Z")],
      ],
    },
    "High Rollers": {
      body: d1.body + d2.body, fill: "secondary",
      parts: [
        ["light", d1.top, 3.5], ["secondary", d1.left, 3.5], ["primary", d1.right, 3.5], ["dark", d1.topPips + d1.leftPips], ["secondary", d1.rightPips],
        ["dark", d2.body, 7],
        ["light", d2.top, 3.5], ["secondary", d2.left, 3.5], ["primary", d2.right, 3.5], ["dark", d2.topPips + d2.leftPips], ["secondary", d2.rightPips],
      ],
    },
    Stars: {
      body: `${poly(shoot)}M42 22L2 60L38 48ZM36 44L2 86L48 62ZM46 58L22 98L72 68Z`, fill: "primary",
      parts: [["light", "M40 38L2 60L38 48ZM42 52L2 86L48 62ZM56 66L22 98L70 70Z"], ["secondary", poly(shoot), 5], ["light", facets(shoot, 61, 40)]],
    },
    Wranglers: {
      body: `M30 3L48 12L67 3L66 44C68 54 78 60 90 64C99 68 99 80 95 88H56L49 80L46 96H27V74L18 72L30 62C33 46 33 24 30 3Z${poly(starPoints(8, 15, 9, 13, 68))}`, fill: "primary",
      parts: [
        ["light", "M30 3L48 12L67 3V13L48 22L31 13Z"],
        ["light", "M48 27L54 36L50 42L56 48L48 58L40 48L46 42L42 36Z"],
        ["light", "M74 65C82 72 88 74 98 76L97 80C86 79 78 76 70 68Z"],
        ["secondary", "M26 80H48L56 82H97L95 88H56L49 84L46 96H27Z"], ["dark", "M27 79H50L56 82H97V84H55L49 82H27Z"],
        ["secondary", "M13 65L66 58L70 64L64 66L13 71Z", 3], ["secondary", poly(starPoints(8, 15, 9, 13, 68)), 3], ["dark", dot(13, 68, 4)],
      ],
    },
    Knights: {
      body: "M62 18C52 0 26 0 12 14C2 26 6 44 0 60C10 58 18 52 22 46C22 58 18 68 10 78C22 78 30 72 35 66L34 88L58 98L80 90L84 74L98 57L88 44C85 30 76 20 62 18Z", fill: "light",
      parts: [
        ["secondary", "M62 18C52 0 26 0 12 14C2 26 6 44 0 60C10 58 18 52 22 46C22 58 18 68 10 78C26 78 36 66 40 44C42 32 50 22 62 18Z", 4],
        ["dark", "M50 14C34 12 22 22 18 38C28 28 38 22 50 14ZM42 28C34 36 30 46 28 58C36 48 38 38 42 28Z"],
        ["primary", "M35 70L58 78L82 74L80 90L58 98L34 88Z", 3.5],
        ["light", "M56 32L88 44L98 57L84 74L60 70L48 50Z", 3.5],
        ["dark", "M60 43L91 51L93 55L60 51Z"], ["dark", dot(74, 61, 2) + dot(81, 62, 2) + dot(72, 67, 2) + dot(79, 68, 2)],
        ["secondary", dot(53, 44, 5), 3],
      ],
    },
    Liberty: {
      body: bell(`${sym("M50 3H72V16H60V20C71 26 72 46 76 62C78 70 87 74 90 84H50")}${dot(50, 88, 9)}`), fill: "secondary",
      parts: [
        ["primary", bell(dot(50, 88, 9))],
        ["secondary", bell(sym("M50 18H60C71 26 72 46 76 62C78 70 87 74 90 84H50")), 3.5],
        ["primary", bell(sym("M50 3H72V16H50")), 3.5],
        ["primary", bell(sym("M50 30H69L71 37H50") + sym("M50 65H77L82 72H50"))],
        ["light", bell("M34 24H40C36 36 36 48 33 62H26C31 50 30 34 34 24Z")],
        ["dark", bell("M57 84L52 72L60 66L53 55L59 46L62 48L59 55L67 66L60 73L65 84Z")],
      ],
    },
    Sentinels: {
      body: sym("M50 2C78 2 99 23 99 50L80 52L82 78L66 97L58 88H50"), fill: "primary",
      parts: [
        ["primary", sym("M50 2C78 2 99 23 99 50H50")],
        ["secondary", both("M56 26L62 4L70 7L60 28ZM64 30L79 12L86 18L68 34ZM72 38L92 27L96 36L74 44Z")],
        ["dark", sym("M50 40H76V84H50")],
        ["secondary", sym("M50 20C68 20 79 32 80 50L82 78L66 97L60 84L64 66L56 58L54 74L50 76"), 4.5],
        ["light", both("M56 60L69 55L66 63L59 64Z")],
        ["light", sym("M50 20C68 20 79 32 80 50L70 46C62 43 56 43 50 43"), 3], ["primary", sym("M50 20L54 21L53 43H50") + both(dot(68, 38, 3))],
        ["dark", both("M70 72L76 70L75 78L69 84Z")],
      ],
    },
    Gales: {
      body: "M56 14L64 27L66 34L75 45L69 49L77 53C88 50 95 52 102 43C107 36 118 37 120 46C115 43 110 45 108 50C118 48 128 51 131 61C122 56 114 62 105 61C112 64 116 70 114 79C106 70 92 69 76 63L70 65L67 76L50 80C40 82 30 88 22 98C22 88 23 82 26 76C18 80 8 80 0 76C10 70 14 64 16 57C10 58 4 55 -1 50C8 48 14 42 17 35C11 33 7 28 5 20C18 22 26 8 40 7C48 7 52 9 56 14Z", fill: "primary",
      parts: [
        ["secondary", "M75 53C88 50 95 52 102 43C107 36 118 37 120 46C115 43 110 45 108 50C118 48 128 51 131 61C122 56 114 62 105 61C112 64 116 70 114 79C106 70 92 69 75 63Z", 4],
        ["light", "M82 56C92 55 100 55 106 53C100 59 92 60 82 59Z"],
        ["light", "M56 14L64 27L66 34L75 45L69 49L78 54V62L70 65L67 76L50 80C42 74 42 66 46 60C40 56 40 48 46 43C40 36 44 22 56 14Z", 3.5],
        ["dark", "M50 27L64 31L66 35L50 32Z"], ["dark", "M53 36L66 38L62 43L56 42Z"],
        ["dark", "M52 52C47 62 54 74 66 71C58 70 54 62 57 54Z"],
        ["light", "M34 14C28 24 20 26 12 24C20 32 32 28 34 14ZM36 32C28 44 18 48 8 50C20 56 34 48 36 32ZM40 56C32 66 24 72 12 76C28 80 40 70 40 56Z"],
      ],
    },
    Motormen: {
      body: `${sym("M50 20L68 22L75 40L70 80L50 86")}${sym("M50 2H68L74 22H50")}${both(dot(82, 43, 13))}${box(12, 68, 76, 11)}${both("M80 58H94Q99 58 99 63V92Q99 97 94 97H80Q76 97 76 92V63Q76 58 80 58Z")}`, fill: "primary",
      parts: [
        ["light", box(12, 69, 76, 8), 3],
        ["primary", both("M80 58H94Q99 58 99 63V92Q99 97 94 97H80Q76 97 76 92V63Q76 58 80 58Z"), 3.5], ["dark", both("M81 64H94V68H81ZM81 73H94V77H81ZM81 82H94V86H81Z")],
        ["light", sym("M50 2H68L74 22H50"), 3.5], ["dark", sym("M50 7H64L66 14H50")],
        ["secondary", sym("M50 20L68 22L75 40L70 80L50 86"), 4],
        ["dark", sym("M50 28L63 30L67 42L63 73L50 77")], ["light", box(48.3, 28, 3.4, 48) + both("M55 30H58V74L55 75ZM61.5 34L64 40L62 71H60.5Z")],
        ["secondary", both(dot(82, 43, 13)), 3.5], ["light", both(dot(82, 43, 8.5))],
      ],
    },
    Lumberjacks: {
      body: `${sym("M50 5C68 5 78 16 78 33H82V48L78 50L86 70L76 74L74 86L62 86L50 99")}M70 12L92 2Q104 16 98 36L82 28L14 98L5 90Z`, fill: "primary",
      parts: [
        ["primary", "M76 16L86 24L14 98L5 90Z", 4], ["light", "M68 12L92 2Q104 16 98 36L78 26Z", 4], ["secondary", "M88 4L92 2Q104 16 98 36L93 33Q97 18 88 4Z"],
        ["dark", sym("M50 5C68 5 78 16 78 33H82V48L78 50L86 70L76 74L74 86L62 86L50 99"), 5],
        ["secondary", sym("M50 40H76V66H50")],
        ["primary", sym("M50 62L66 62L74 48L78 50L86 70L76 74L74 86L62 86L50 99"), 3],
        ["primary", sym("M50 5C68 5 78 16 78 34H50"), 3], ["light", sym("M50 31H82V46H50"), 3],
        ["primary", box(47.5, 32, 5, 13) + both(box(58, 32, 5, 13) + box(69, 32, 5, 13))],
        ["dark", both("M54 50L70 48V52L66 57H57Z")],
        ["light", sym("M50 75L62 74L58 82L50 83"), 2.5], ["primary", sym("M50 62C58 60 68 65 74 75C64 78 56 77 50 72"), 3],
      ],
    },
    Northstars: {
      body: `${dot(50, 46, 34)}${north}${spokes("M50 46L56 40L74 22L54 38Z", 1, 50, 46)}`, fill: "primary",
      parts: [
        ["secondary", dot(50, 46, 34)], ["primary", dot(50, 46, 28)],
        ["light", poly(starPoints(4, 24, 9, 50, 46, 45)), 3],
        ["secondary", north, 5],
        ["light", "M50 2L42 37L50 46ZM12 46L42 55L50 46ZM50 98L58 55L50 46ZM88 46L58 37L50 46Z"],
      ],
    },
    Firebirds: {
      body: "M60 26C76 23 90 30 97 46C99 55 96 63 91 69C87 62 82 59 76 60L81 70L68 73C64 80 67 88 74 97H34C20 92 10 80 10 64L-1 38L17 47L10 16L30 32L31 1L46 20L58 3Z", fill: "primary",
      parts: [
        ["light", "M20 62L12 46L26 54L22 30L38 44L38 16L50 32L56 16L58 32C48 38 44 48 46 60C48 74 44 86 34 92C24 86 18 76 20 62Z"],
        ["primary", "M28 66L26 56L36 62L36 46L46 54C46 72 42 82 34 88C28 82 26 74 28 66Z"],
        ["light", "M70 33C82 32 91 38 97 46C99 55 96 63 91 69C87 62 82 59 76 60L66 52Z", 3], ["dark", "M66 51L90 53L93 57L76 59Z"],
        ["dark", "M52 38L74 40L70 47L60 47Z"], ["light", "M60 41L70 42L67 45L62 45Z"],
        ["dark", "M52 62L64 66L54 70L60 76L52 78L58 86L50 86L44 97H58L74 97C67 88 64 80 68 73L81 70L76 62Z"],
      ],
    },
    Copperheads: {
      body: "M22 32C28 10 50 -2 70 4L96 13L101 23L95 30L68 36L62 41L82 46L98 39L93 48L102 55L84 52L66 50L86 61L85 70L72 74L56 71L54 80H88C101 80 101 100 88 100H20C0 100 0 80 14 76C24 72 26 66 22 60C16 50 18 42 22 32Z", fill: "primary",
      parts: [
        ["dark", "M94 29L58 36L47 44L56 56L84 66L86 61L66 50L62 41L68 36Z"],
        ["light", "M30 44C38 40 44 46 48 54C52 62 58 68 66 73L56 71L54 80C44 82 34 78 34 72C38 66 36 54 30 44Z"],
        ["dark", "M35 50L46 52L49 57L38 57ZM39 63L53 63L58 68L39 69ZM36 73L55 74L54 79L40 79Z"],
        ["secondary", "M20 38L32 40L36 50L18 50ZM22 60L36 62L34 72L18 74ZM28 83L42 83L46 100H24ZM62 80H76L80 100H58Z"],
        ["secondary", "M34 13L52 3L62 9L46 19Z"],
        ["light", "M94 28L83 30L82 56ZM77 32L67 34L70 54Z", 3], ["light", "M80 63L73 60L77 50Z"],
        ["light", "M54 43L82 46L98 39L93 48L102 55L84 52L54 49Z", 3],
        ["light", "M58 12L82 18L74 26L62 24Z", 3], ["dark", "M69 14.5H73V26H69Z"], ["dark", "M90 16L95 19L91 21Z"],
      ],
    },
    Krewe: {
      body: `${dot(50, 7, 7)}${both(dot(91, 56, 8))}${sym("M50 8C60 14 64 26 63 36C72 18 88 20 94 36C97 44 95 52 91 56C86 46 80 48 77 58L75 66C75 82 64 94 50 99")}`, fill: "primary",
      parts: [
        ["primary", sym("M50 40L63 36C72 18 88 20 94 36C97 44 95 52 91 56C86 46 80 48 77 58L74 64H50"), 3.5],
        ["secondary", both("M80 25C88 27 94 34 95 42L87 40C84 36 80 34 76 35Z")],
        ["secondary", sym("M50 8C60 14 64 26 63 36L56 56H50"), 3.5],
        ["secondary", dot(50, 7, 7) + both(dot(91, 56, 8)), 3],
        ["light", sym("M50 46C60 46 68 50 75 58V66C75 82 64 94 50 99"), 3.5],
        ["primary", "M50 46C60 46 68 50 75 58V66C75 82 64 94 50 99Z"],
        ["dark", both("M55 64Q63 55 72 62Q65 71 55 64Z")],
        ["light", "M58 71L63 71L61 80Z"], ["secondary", "M42 71L37 71L39 80Z"],
        ["secondary", sym("M50 82C57 82 62 80 66 77C63 87 57 92 50 92"), 2.5],
      ],
    },
    Storm: {
      body: "M22 60C2 60 -2 38 13 32C11 15 31 8 42 17C52 1 77 5 79 24C97 22 103 46 91 54C86 60 80 60 76 60L72 66H78L38 100L47 78H28Z M12 66L22 66L10 86ZM84 66L94 66L82 86Z", fill: "secondary",
      parts: [
        ["light", "M22 44C10 44 8 38 13 32C11 15 31 8 42 17C52 1 77 5 79 24C90 23 96 31 95 40C88 32 78 34 74 38C68 30 54 32 50 38C42 32 30 36 28 44Z"],
        ["primary", "M12 66L22 66L10 86ZM84 66L94 66L82 86Z"],
        ["dark", "M24 40L46 48L42 56L30 54ZM76 40L54 48L58 56L70 54Z"], ["light", "M31 48L41 51L38 54L33 52ZM69 48L59 51L62 54L67 52Z"],
        ["primary", "M46 57H66L57 70H76L38 100L48 78H31Z", 4.5], ["light", "M50 60H58L46 75H40Z"],
      ],
    },
    Scorpions: {
      body: `${tail.join("")}M63 18C62 1 44 -5 33 7C27 14 26 26 29 37C32 23 40 14 49 19L52 27ZM50 50L64 55L68 70L62 86L50 97L38 86L32 70L36 55Z${both("M58 58L84 54L87 42L98 42L96 63L64 72ZM85 44C73 32 79 12 93 4L91 24L97 26L104 6C114 22 111 40 98 47ZM62 68L84 67L99 78L96 83L82 75L62 77ZM60 77L78 80L88 95L83 98L73 88L58 86Z")}`, fill: "primary",
      parts: [
        ["primary", both("M62 68L84 67L99 78L96 83L82 75L62 77ZM60 77L78 80L88 95L83 98L73 88L58 86Z"), 3],
        ["secondary", both("M58 58L84 54L87 42L98 42L96 63L64 72Z"), 3],
        ["primary", both("M85 44C73 32 79 12 93 4L91 24L97 26L104 6C114 22 111 40 98 47Z"), 3.5], ["secondary", both("M85 38C79 28 82 18 88 12L87 28L95 33L91 41Z")],
        ["primary", sym("M50 50L64 55L68 70L62 86L50 97"), 3.5],
        ["secondary", sym("M50 74L64 72L63 77L50 80") + sym("M50 84L61 82L58 87L50 90")],
        ["light", both("M53 64L62 59V65L56 68Z")],
        ["secondary", tail[0], 3], ["primary", tail[1], 3], ["secondary", tail[2], 3], ["primary", tail[3], 3],
        ["light", "M63 18C62 1 44 -5 33 7C27 14 26 26 29 37C32 23 40 14 49 19L52 27Z", 3.5],
      ],
    },
    Tremors: {
      body: "M2 28L36 12L55 18L46 38L58 52L43 70L50 90L8 84ZM64 30L98 40L94 98L60 94L54 72L69 53L57 40Z", fill: "primary",
      parts: [
        ["light", "M2 28L36 12L55 18L51 27L36 22L3 38ZM64 30L98 40L97 50L61 38Z"],
        ["secondary", "M4 50L48 42L58 52L50 60L5 68ZM66 57L96 64L95 80L57 72.5L56 70Z"],
        ["light", ribbon([[6, 62], [12, 62], [18, 52], [26, 74], [35, 42], [44, 88], [54, 20], [64, 92], [73, 42], [81, 76], [87, 62], [93, 62]], 6.5), 4],
      ],
    },
    Goldmen: {
      body: `${sym("M50 2H57V9C76 10 91 22 99 42C84 30 70 27 57 28V60H50")}M14 68L27 48L46 41L70 46L87 64L85 84L66 98L32 98L12 84Z`, fill: "primary",
      parts: [
        ["light", sym("M50 2H57V60H50"), 3], ["secondary", sym("M50 9C74 8 91 22 99 42C84 30 68 27 50 28"), 3], ["light", sym("M50 12C70 12 82 20 90 30C76 20 64 18 50 18")],
        ["primary", "M14 68L27 48L46 41L70 46L87 64L85 84L66 98L32 98L12 84Z", 5],
        ["light", "M27 48L46 41L42 60L20 72L14 68ZM70 46L60 62L42 60L46 41Z"],
        ["primary", "M46 41L70 46L60 62L42 60Z"],
        ["secondary", "M87 64L85 84L66 98L54 80L74 74ZM12 84L36 78L54 80L66 98H32Z"], ["primary", "M54 80L74 74L85 84L66 98Z"],
      ],
    },
    Sasquatch: {
      body: sym("M50 1L60 6L67 19L77 31L75 35L87 46L82 50L95 65L88 69L98 86L85 84L81 96L70 90L63 100L50 94"), fill: "primary",
      parts: [
        ["secondary", sym("M50 36L63 32L73 44L70 58L74 72L64 84L50 87"), 3],
        ["primary", sym("M50 40L54 42L74 34L73 45L58 52L50 50"), 3],
        ["light", both("M56 54L69 49L67 57L59 58Z")], ["dark", both("M61 52.5L66 50.5L65 57L61 57.5Z")],
        ["dark", sym("M50 60L58 64L56 69H50")],
        ["dark", sym("M50 73L68 70L62 81L50 82")], ["light", sym("M50 74L64 72L61 76L50 77")],
        ["dark", both("M56 14L61 18L60 28ZM80 62L88 80L78 74Z") + sym("M50 8L53 12L50 28")],
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Ready to use

/** Room left around the shape for its dark and light outlines. */
const PAD = 6.2;
function finish({ body, fill, parts }: Drawing): Crest {
  const n = parse(body).flatMap((c) => c.slice(1) as number[]);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = (100 - 2 * PAD) / Math.max(x1 - x0, y1 - y0);
  const fit = (d: string) => map(d, (x, y) => [50 + (x - (x0 + x1) / 2) * k, 50 + (y - (y0 + y1) / 2) * k]);
  const b = fit(body);
  return {
    body: b,
    steps: [
      { d: b, fill: "light", line: "light", width: 12 },
      { d: b, fill, line: "dark", width: 7 },
      ...parts.map(([role, d, width]): CrestStep => ({ d: fit(d), fill: role, ...(width ? { line: "dark" as const, width: width * k } : {}) })),
    ],
  };
}

let made: Map<string, Crest> | null = null;
const lettersOf = (name: string) => {
  const w = name.split(" ");
  return (w.length > 1 ? w.map((x) => x[0]).join("") : name.slice(0, 1)).slice(0, 2).toUpperCase();
};
const marks = () => (made ??= new Map(Object.entries(draw()).map(([k, v]) => [k, finish(v)])));
/** The names of the clubs with a drawn mark, for picking one. */
export const markNames = () => [...marks().keys()];
const PICTURE: Crest = { body: "M8 8H92V92H8Z", steps: [] };
const designs = new WeakMap<object, Crest | null>();
/** The club's drawn mark: one made by hand first, then its built-in one. Null when it should get the generated crest. */
export function crestOf(team: { name?: string; level?: string; logo: LogoSpec }): Crest | null {
  // A picture stands in for the whole drawing. Whoever draws it looks for the picture first.
  if (team.logo.image) return PICTURE;
  const own = team.logo.design;
  if (own) {
    let c = designs.get(own);
    if (c === undefined) designs.set(own, (c = buildCrest(own, (n) => marks().get(n) ?? null)));
    if (c) return c;
  }
  // A school may be called what a club is called. It never wears the club's mark.
  if (!team.name || team.level || team.logo.glyph.toUpperCase() !== lettersOf(team.name)) return null;
  return marks().get(team.name) ?? null;
}

const LIGHT = "#F7F6F1";
/** The four inks of a mark. A logo made by hand can bring its own. */
export function crestColors([primary, secondary]: [string, string], logo?: LogoSpec): Record<CrestRole, string> {
  const part = (i: number, ink: number) => Math.round(parseInt(primary.slice(i, i + 2), 16) * 0.2 + ink * 0.8).toString(16).padStart(2, "0");
  return { primary, secondary, light: LIGHT, dark: `#${part(1, 9)}${part(3, 11)}${part(5, 15)}`, ...logo?.design?.inks };
}
