/**
 * Generated portraits. Every player id maps to one invented face: skin tone, head shape, features, hair and facial hair.
 * Age adds lines and grey, position adds bulk, and the jersey takes the club's colours. In NFL mode the skin, hair and beard
 * follow the player; the features are still invented.
 */
import { mulberry32, hashSeed } from "../gmRandom";
import type { Player, Pos } from "../gmTypes";
import { mix } from "./theme";

export type Expression = "neutral" | "pleased" | "annoyed";
const HAIR = ["bald", "buzz", "fade", "crop", "waves", "afro", "locs", "long", "swept", "curls", "rows", "bun", "flat"] as const;
const BEARD = ["none", "none", "stubble", "stubble", "goatee", "full", "boxed", "moustache", "strap", "heavy"] as const;
export type HairStyle = (typeof HAIR)[number];
export type BeardStyle = (typeof BEARD)[number];

export interface Face {
  skin: number;
  hair: HairStyle;
  beard: BeardStyle;
  hairColor: string;
  eye: string;
  cheek: number;
  jaw: number;
  chin: number;
  neck: number;
  brow: number;
  browTilt: number;
  nose: number;
  noseLen: number;
  lip: number;
  mouth: number;
  eyeSize: number;
  eyeGap: number;
  ear: number;
  eyeBlack: boolean;
  headband: boolean;
  scar: boolean;
}

// base, shade, deep shade, light, lips
const SKIN: Array<[string, string, string, string, string]> = [
  ["#f0c9a8", "#d49c78", "#a8694b", "#ffe3c9", "#c47f6c"],
  ["#e3b48c", "#c08a62", "#93603f", "#f7d3b0", "#b5705a"],
  ["#cf9a6e", "#a87248", "#7c4d2d", "#e8bb90", "#a0604a"],
  ["#b57e53", "#8d5a36", "#643b21", "#d2a075", "#8a4c3b"],
  ["#96623f", "#714527", "#4d2c17", "#b58059", "#74402f"],
  ["#784a2e", "#58321c", "#3a1f10", "#966443", "#5e3024"],
  ["#5d3822", "#432515", "#2b160b", "#7c5036", "#4a251b"],
  ["#47291a", "#321b10", "#1f0f08", "#654130", "#3b1c15"],
];
const HAIR_DARK = ["#16110e", "#1f1712", "#2b1d14"];
const HAIR_ANY = ["#16110e", "#2b1d14", "#4a2f1c", "#6d4626", "#9a6a35", "#c29a5b", "#7c3b1c"];
/** Hair colors to choose from: the ones people are born with, and a few they are not. */
export const TINTS = ["#16110e", "#2b1d14", "#4a2f1c", "#6d4626", "#9a6a35", "#c29a5b", "#7c3b1c", "#d9d4cc", "#b3262e", "#2458b8", "#e0b400"] as const;
const EYES_ANY = ["#3b2415", "#4a2d18", "#5c6b3a", "#4d6f86", "#6d5a3a"];

const BULK: Partial<Record<Pos, number>> = { OT: 1, OG: 1, C: 1, DT: 1, DE: 0.7, FB: 0.65, TE: 0.5, MLB: 0.6, OLB: 0.5, LS: 0.6, RB: 0.4, SS: 0.35, QB: 0.3, FS: 0.2, CB: 0.1, WR: 0.1, K: 0, P: 0 };

export function faceOf(p: Pick<Player, "id" | "pos" | "look">): Face {
  const r = mulberry32(hashSeed("face", p.id));
  const pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const range = (a: number, b: number) => a + r() * (b - a);
  const bulk = BULK[p.pos] ?? 0.3;
  const rolled = Math.floor(r() * SKIN.length), known = p.look?.skin;
  const skin = typeof known === "number" && known >= 0 && known < SKIN.length ? Math.floor(known) : rolled;
  const dark = skin >= 4;
  let hair: HairStyle = pick(HAIR);
  if (dark && (hair === "swept" || hair === "long" || hair === "flat")) hair = pick(["fade", "waves", "locs"] as const);
  if (!dark && skin < 3 && (hair === "waves" || hair === "locs" || hair === "rows")) hair = pick(["crop", "swept", "buzz"] as const);
  if (p.look?.hair && (HAIR as readonly string[]).includes(p.look.hair)) hair = p.look.hair as HairStyle;
  const beardFor = (b: BeardStyle): BeardStyle => (p.look?.beard && (BEARD as readonly string[]).includes(p.look.beard) ? (p.look.beard as BeardStyle) : b);
  const made: Face = {
    skin, hair, beard: beardFor(pick(BEARD)),
    hairColor: dark ? pick(HAIR_DARK) : pick(HAIR_ANY), eye: dark ? pick(EYES_ANY.slice(0, 2)) : pick(EYES_ANY),
    cheek: range(41, 47) + bulk * 7, jaw: range(26, 36) + bulk * 9, chin: range(181, 191) + bulk * 2, neck: range(27, 32) + bulk * 14,
    brow: range(3.6, 6.4), browTilt: range(-2.5, 3), nose: range(10, 16) + bulk * 2, noseLen: range(27, 34),
    lip: range(0.75, 1.3) + (dark ? 0.2 : 0), mouth: range(15, 20) + bulk * 2, eyeSize: range(0.88, 1.1), eyeGap: range(18.5, 22) + bulk * 1.5,
    ear: range(0.85, 1.15), eyeBlack: r() < 0.16, headband: r() < 0.07, scar: r() < 0.08,
  };
  const l = p.look, by = (n: number | undefined, lo: number, hi: number, had: number) => (n === undefined ? had : lo + ((hi - lo) * Math.max(0, Math.min(4, n))) / 4);
  // The two who call the game (ids from 900,000) have come from the studio, not the field.
  if (p.id >= 900_000 && p.id < 901_000) return { ...made, eyeBlack: false, headband: false };
  if (!l) return made;
  return { ...made, jaw: by(l.jaw, 26, 44, made.jaw), cheek: by(l.cheek, 40, 54, made.cheek), nose: by(l.nose, 9, 19, made.nose), brow: by(l.brow, 3.2, 7, made.brow), lip: by(l.lips, 0.7, 1.6, made.lip), ear: by(l.ears, 0.8, 1.25, made.ear), ...(l.dye && /^#[0-9a-f]{6}$/i.test(l.dye) ? { hairColor: l.dye } : l.tint !== undefined && TINTS[l.tint] ? { hairColor: TINTS[l.tint] } : {}), ...(l.scar !== undefined ? { scar: l.scar } : {}) };
}

/** His skin tone, for the field: the same as in the portrait. */
export const skinOf = (p: Pick<Player, "id" | "pos" | "look">): string => SKIN[faceOf(p).skin][0];

const n = (v: number) => Math.round(v * 10) / 10;

/** The whole portrait as an SVG string. Same player, same age, same club: same string. */
export function portraitSvg(p: Pick<Player, "id" | "pos" | "age" | "look">, colors: readonly [string, string] | null, mood: Expression = "neutral"): string {
  const f = faceOf(p);
  const [base, shade, deep, light, lipC] = SKIN[f.skin];
  const grey = p.age >= 34 ? Math.min(0.5, (p.age - 33) * 0.08) : 0;
  const hc = grey ? mix(f.hairColor, "#9b9791", grey) : f.hairColor;
  const hcLight = mix(hc, "#ffffff", 0.14);
  const X = 120, cw = f.cheek, jw = f.jaw, cy = f.chin;
  const eyeY = 121, noseY = eyeY + f.noseLen - 6, mouthY = Math.min(noseY + 17, cy - 21);
  const lines = p.age >= 28 ? Math.min(1, (p.age - 27) / 8) : 0;
  const [c1, c2] = colors ?? ["#3a403c", "#8d9691"];
  const c1d = mix(c1, "#000000", 0.38), c1l = mix(c1, "#ffffff", 0.1);
  const L = (x: number) => n(X - x), R = (x: number) => n(X + x);
  const head = `M${X} 57 C${L(cw * 0.7)} 57 ${L(cw)} 80 ${L(cw)} 112 C${L(cw)} 132 ${L(cw - 1)} 143 ${L(jw + 3)} ${n(cy - 24)} C${L(jw - 5)} ${n(cy - 7)} ${L(15)} ${n(cy)} ${X} ${n(cy)} C${R(15)} ${n(cy)} ${R(jw - 5)} ${n(cy - 7)} ${R(jw + 3)} ${n(cy - 24)} C${R(cw - 1)} 143 ${R(cw)} 132 ${R(cw)} 112 C${R(cw)} 80 ${R(cw * 0.7)} 57 ${X} 57Z`;
  const out: string[] = [];

  // Hair that falls behind the head.
  if (f.hair === "locs") {
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 2) {
      const x = X + i * (cw / 5.6), len = 168 + (Math.abs((p.id * 7 + i * 13) % 5)) * 6;
      out.push(`<path d="M${n(x * 0.98 + 2)} 82 Q${n(x + i * 1.6)} 130 ${n(x + i * 1.1)} ${len}" stroke="${i % 2 ? hc : hcLight}" stroke-width="8.5" stroke-linecap="round" fill="none"/>`);
    }
  }
  if (f.hair === "long") out.push(`<path d="M${L(cw + 3)} 92 C${L(cw + 16)} 130 ${L(cw + 12)} 170 ${L(cw + 6)} 196 L${L(20)} 200 L${R(20)} 200 L${R(cw + 6)} 196 C${R(cw + 12)} 170 ${R(cw + 16)} 130 ${R(cw + 3)} 92Z" fill="${mix(hc, "#000000", 0.25)}"/>`);
  if (f.hair === "bun") out.push(`<ellipse cx="${X}" cy="47" rx="15" ry="13" fill="${hc}"/><path d="M${L(9)} 42 Q${X} 34 ${R(8)} 43" stroke="${hcLight}" stroke-width="2" fill="none"/>`);

  // Neck and shoulders.
  const nw = f.neck;
  out.push(`<path d="M${L(nw)} 148 L${L(nw + 2)} 196 L${L(nw + 18)} 206 L${X} 242 L${R(nw + 18)} 206 L${R(nw + 2)} 196 L${R(nw)} 148Z" fill="${shade}"/>`);
  out.push(`<path d="M${L(nw + 2)} 192 L${L(nw + 14)} 204 L${X} 238 L${X} ${n(cy + 26)} Q${L(20)} ${n(cy + 22)} ${L(nw + 2)} 192Z" fill="${base}" opacity=".45"/>`);
  out.push(`<path d="M${L(nw)} 160 Q${X} ${n(cy + 22)} ${R(nw)} 160 L${R(nw + 2)} 186 Q${X} ${n(cy + 30)} ${L(nw + 1)} 180Z" fill="${deep}" opacity=".75"/>`);
  const sh = 98 + (BULK[p.pos] ?? 0.3) * 14;
  out.push(`<path d="M${L(sh + 26)} 262 C${L(sh + 22)} 226 ${L(sh - 8)} 212 ${L(nw + 16)} 199 C${L(nw + 4)} 214 ${L(18)} 230 ${X} 236 C${R(18)} 230 ${R(nw + 4)} 214 ${R(nw + 16)} 199 C${R(sh - 8)} 212 ${R(sh + 22)} 226 ${R(sh + 26)} 262Z" fill="${c1}"/>`);
  out.push(`<path d="M${R(6)} 262 L${R(14)} 232 C${R(26)} 226 ${R(nw + 8)} 212 ${R(nw + 16)} 199 C${R(sh - 8)} 212 ${R(sh + 22)} 226 ${R(sh + 26)} 262Z" fill="${c1d}" opacity=".6"/>`);
  out.push(`<path d="M${L(sh - 2)} 219 C${L(sh - 14)} 232 ${L(sh - 20)} 246 ${L(sh - 22)} 262 M${L(sh - 13)} 214 C${L(sh - 25)} 229 ${L(sh - 32)} 245 ${L(sh - 34)} 262" stroke="${c2}" stroke-width="5" fill="none"/><path d="M${R(sh - 2)} 219 C${R(sh - 14)} 232 ${R(sh - 20)} 246 ${R(sh - 22)} 262 M${R(sh - 13)} 214 C${R(sh - 25)} 229 ${R(sh - 32)} 245 ${R(sh - 34)} 262" stroke="${mix(c2, "#000000", 0.25)}" stroke-width="5" fill="none"/>`);
  out.push(`<path d="M${L(nw + 16)} 199 C${L(nw + 4)} 214 ${L(18)} 230 ${X} 236 C${R(18)} 230 ${R(nw + 4)} 214 ${R(nw + 16)} 199" stroke="${c2}" stroke-width="6" fill="none"/><path d="M${L(nw + 13)} 203 C${L(nw)} 215 ${L(16)} 227 ${X} 232" stroke="${c1l}" stroke-width="1.6" fill="none" opacity=".8"/>`);

  // Ears.
  const e = f.ear;
  const ear = (s: 1 | -1) => `<g transform="translate(${n(X + s * (cw - 1))} 124) scale(${n(s * e)} ${n(e)})"><path d="M-3 -13 C6 -19 12 -12 10 -2 C9 6 5 14 -2 14Z" fill="${s > 0 ? shade : base}"/><path d="M1 -9 C6 -11 8 -6 6 -1 C5 3 2 6 0 7" stroke="${deep}" stroke-width="1.7" fill="none" opacity=".7"/></g>`;
  out.push(ear(-1), ear(1));

  // Head with one light from the upper left.
  out.push(`<clipPath id="h"><path d="${head}"/></clipPath><path d="${head}" fill="${base}"/><g clip-path="url(#h)">`);
  out.push(`<path d="M${R(cw * 0.6)} 50 C${R(cw * 0.5)} 86 ${R(cw * 0.86)} 104 ${R(cw * 0.62)} 134 C${R(cw * 0.46)} 152 ${R(20)} ${n(cy - 18)} ${R(8)} ${n(cy + 4)} L200 210 L200 50Z" fill="${shade}" opacity=".85"/>`);
  out.push(`<path d="M${R(cw * 0.9)} 70 C${R(cw * 0.78)} 100 ${R(cw)} 120 ${R(cw * 0.84)} 142 C${R(cw * 0.7)} 162 ${R(jw * 0.7)} ${n(cy - 12)} ${R(20)} ${n(cy + 3)} L200 210 L200 70Z" fill="${deep}" opacity=".45"/>`);
  out.push(`<path d="M${L(cw)} 128 C${L(cw * 0.7)} 140 ${L(cw * 0.52)} 152 ${L(jw * 0.72)} ${n(cy - 12)} L${L(cw + 6)} ${n(cy)}Z" fill="${shade}" opacity=".45"/>`);
  out.push(`<ellipse cx="${L(12)}" cy="86" rx="24" ry="13" fill="${light}" opacity=".45"/><ellipse cx="${L(cw * 0.58)}" cy="${eyeY + 17}" rx="12" ry="6.5" transform="rotate(-18 ${L(cw * 0.58)} ${eyeY + 17})" fill="${light}" opacity=".5"/>`);
  // Under-brow and under-lip shadow.
  out.push(`<path d="M${L(f.eyeGap + 15)} ${eyeY - 9} Q${L(f.eyeGap)} ${eyeY - 14} ${L(6)} ${eyeY - 6} L${L(7)} ${eyeY + 5} Q${L(f.eyeGap)} ${eyeY + 9} ${L(f.eyeGap + 14)} ${eyeY + 3}Z M${R(f.eyeGap + 15)} ${eyeY - 9} Q${R(f.eyeGap)} ${eyeY - 14} ${R(6)} ${eyeY - 6} L${R(7)} ${eyeY + 5} Q${R(f.eyeGap)} ${eyeY + 9} ${R(f.eyeGap + 14)} ${eyeY + 3}Z" fill="${shade}" opacity=".7"/>`);
  out.push(`<path d="M${L(12)} ${n(mouthY + 11)} Q${X} ${n(mouthY + 17)} ${R(12)} ${n(mouthY + 10)} Q${X} ${n(mouthY + 13)} ${L(12)} ${n(mouthY + 11)}Z" fill="${deep}" opacity=".5"/>`);

  // Facial hair sits on the skin.
  const bo = f.beard === "stubble" ? 0.28 : 0.94;
  const mtop = n(mouthY - 7);
  const jawBeard = (inner: number, top: number) => `M${L(cw + 2)} ${top} C${L(cw)} 142 ${L(jw + 5)} ${n(cy - 24)} ${L(jw - 3)} ${n(cy - 8)} C${L(18)} ${n(cy + 7)} ${R(18)} ${n(cy + 7)} ${R(jw - 3)} ${n(cy - 8)} C${R(jw + 5)} ${n(cy - 24)} ${R(cw)} 142 ${R(cw + 2)} ${top} L${R(cw - 7)} ${top} C${R(cw - 9)} 138 ${R(inner + 10)} ${n(mouthY - 10)} ${R(inner)} ${mtop} Q${X} ${n(mouthY - 12)} ${L(inner)} ${mtop} C${L(inner + 10)} ${n(mouthY - 10)} ${L(cw - 9)} 138 ${L(cw - 7)} ${top}Z`;
  const lipHole = ` M${L(f.mouth + 1)} ${n(mouthY)} Q${X} ${n(mouthY + 12)} ${R(f.mouth + 1)} ${n(mouthY)} Q${X} ${n(mouthY - 8)} ${L(f.mouth + 1)} ${n(mouthY)}Z`;
  if (["stubble", "full", "boxed", "heavy"].includes(f.beard)) out.push(`<path fill-rule="evenodd" d="${jawBeard(f.beard === "boxed" ? 16 : 18, f.beard === "boxed" ? 124 : 118)}${lipHole}" fill="${hc}" opacity="${bo}"/>`);
  if (f.beard === "strap") out.push(`<path d="M${L(cw + 2)} 116 C${L(cw)} 142 ${L(jw + 5)} ${n(cy - 24)} ${L(jw - 3)} ${n(cy - 8)} C${L(18)} ${n(cy + 6)} ${R(18)} ${n(cy + 6)} ${R(jw - 3)} ${n(cy - 8)} C${R(jw + 5)} ${n(cy - 24)} ${R(cw)} 142 ${R(cw + 2)} 116" stroke="${hc}" stroke-width="13" fill="none" opacity=".92"/>`);
  if (f.beard === "goatee") out.push(`<path fill-rule="evenodd" d="M${L(f.mouth + 5)} ${mtop} Q${X} ${n(mouthY - 13)} ${R(f.mouth + 5)} ${mtop} L${R(f.mouth + 3)} ${n(cy - 12)} Q${X} ${n(cy + 6)} ${L(f.mouth + 3)} ${n(cy - 12)}Z${lipHole}" fill="${hc}" opacity=".92"/>`);
  if (f.beard === "moustache") out.push(`<path d="M${L(f.mouth + 4)} ${n(mouthY + 2)} Q${L(9)} ${n(mouthY - 11)} ${X} ${n(mouthY - 7)} Q${R(9)} ${n(mouthY - 11)} ${R(f.mouth + 4)} ${n(mouthY + 2)} Q${R(9)} ${n(mouthY - 3)} ${X} ${n(mouthY - 2)} Q${L(9)} ${n(mouthY - 3)} ${L(f.mouth + 4)} ${n(mouthY + 2)}Z" fill="${hc}"/>`);
  if (["full", "heavy", "goatee"].includes(f.beard)) out.push(`<path d="M${L(jw - 6)} ${n(cy - 20)} Q${L(16)} ${n(cy - 6)} ${L(4)} ${n(cy - 3)}" stroke="${hcLight}" stroke-width="2" fill="none" opacity=".5"/>`);
  if (f.eyeBlack) out.push(`<path d="M${L(f.eyeGap + 11)} ${eyeY + 12} L${L(f.eyeGap - 9)} ${eyeY + 14} L${L(f.eyeGap - 8)} ${eyeY + 20} L${L(f.eyeGap + 10)} ${eyeY + 18}Z M${R(f.eyeGap + 11)} ${eyeY + 12} L${R(f.eyeGap - 9)} ${eyeY + 14} L${R(f.eyeGap - 8)} ${eyeY + 20} L${R(f.eyeGap + 10)} ${eyeY + 18}Z" fill="#0d0d0d" opacity=".82"/>`);
  if (lines > 0) {
    const o = n(0.25 + lines * 0.5);
    out.push(`<g stroke="${deep}" fill="none" stroke-width="1.8" stroke-linecap="round" opacity="${o}"><path d="M${L(f.nose + 5)} ${n(noseY + 4)} Q${L(f.mouth + 8)} ${n(mouthY - 4)} ${L(f.mouth + 6)} ${n(mouthY + 6)} M${R(f.nose + 5)} ${n(noseY + 4)} Q${R(f.mouth + 8)} ${n(mouthY - 4)} ${R(f.mouth + 6)} ${n(mouthY + 6)}"/><path d="M${L(f.eyeGap + 8)} ${eyeY + 10} Q${L(f.eyeGap)} ${eyeY + 13} ${L(f.eyeGap - 8)} ${eyeY + 10} M${R(f.eyeGap + 8)} ${eyeY + 10} Q${R(f.eyeGap)} ${eyeY + 13} ${R(f.eyeGap - 8)} ${eyeY + 10}"/>${p.age >= 31 ? `<path d="M${L(20)} 95 Q${X} 91 ${R(20)} 95 M${L(15)} 87 Q${X} 83 ${R(16)} 87"/>` : ""}</g>`);
  }
  out.push("</g>");

  // Eyes.
  const tilt = f.browTilt + (mood === "annoyed" ? 9 : mood === "pleased" ? -5 : 0);
  const drop = mood === "annoyed" ? 3 : mood === "pleased" ? -2 : 0;
  const s = f.eyeSize;
  const eye = (d: 1 | -1) => {
    const x = X + d * f.eyeGap;
    const lid = mood === "annoyed" ? 5 : mood === "pleased" ? 6 : 7;
    return `<g transform="translate(${n(x)} ${eyeY}) scale(${n(d * s)} ${n(s)})"><path d="M-10.5 1.5 Q-1 -${lid} 11 -1.5 Q3 5 -10.5 1.5Z" fill="#ece7df"/><circle cx="${d * -0.5}" cy="-.6" r="4" fill="${f.eye}"/><circle cx="${d * -0.5}" cy="-.6" r="1.9" fill="#0a0706"/><circle cx="${d * -2}" cy="-2.2" r="1.1" fill="#fff"/><path d="M-11 2 Q-1 -${lid + 0.8} 12 -2" stroke="${mix(deep, "#000000", 0.55)}" stroke-width="2.3" fill="none" stroke-linecap="round"/><path d="M-9 -4.5 Q0 -${lid + 5} 11 -6.5" stroke="${deep}" stroke-width="1.2" fill="none" opacity=".7"/><path d="M-8 4 Q1 7 10 2" stroke="${deep}" stroke-width="1.1" fill="none" opacity=".5"/></g>`
      + `<g transform="translate(${n(x)} ${n(eyeY - 14 + drop)}) scale(${d} 1) rotate(${n(tilt)})"><path d="M-13 ${n(f.brow * 0.55)} C-6 ${n(-f.brow * 0.8)} 4 ${n(-f.brow)} 15 ${n(-f.brow * 0.1)} C6 ${n(f.brow * 0.1)} -4 ${n(f.brow * 0.45)} -12 ${n(f.brow)}Z" fill="${mix(hc, deep, 0.18)}"/></g>`;
  };
  out.push(eye(-1), eye(1));
  if (f.scar) out.push(`<path d="M${R(f.eyeGap + 6)} ${eyeY - 20} L${R(f.eyeGap + 2)} ${eyeY - 9}" stroke="${light}" stroke-width="2.2" opacity=".85"/>`);

  // Nose: a lit bridge, a shaded side plane and nostrils.
  const w = f.nose;
  out.push(`<path d="M${R(1)} ${eyeY - 6} C${R(5)} ${eyeY + 8} ${R(5)} ${n(noseY - 8)} ${R(w)} ${n(noseY + 1)} C${R(w)} ${n(noseY + 6)} ${R(5)} ${n(noseY + 6)} ${R(1)} ${n(noseY + 7)}Z" fill="${shade}"/><path d="M${L(3)} ${eyeY - 4} L${L(3.5)} ${n(noseY - 3)}" stroke="${light}" stroke-width="4" stroke-linecap="round" opacity=".55"/><path d="M${L(w)} ${n(noseY + 1)} C${L(w + 1)} ${n(noseY + 6)} ${L(6)} ${n(noseY + 5)} ${L(4)} ${n(noseY + 6)} Q${X} ${n(noseY + 9)} ${R(4)} ${n(noseY + 6)} C${R(6)} ${n(noseY + 5)} ${R(w + 1)} ${n(noseY + 6)} ${R(w)} ${n(noseY + 1)}" stroke="${deep}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M${L(w - 3)} ${n(noseY + 3.5)} Q${L(6)} ${n(noseY + 1)} ${L(4)} ${n(noseY + 5)} M${R(w - 3)} ${n(noseY + 3.5)} Q${R(6)} ${n(noseY + 1)} ${R(4)} ${n(noseY + 5)}" stroke="${mix(deep, "#000000", 0.5)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);

  // Mouth.
  const m = f.mouth, lp = f.lip, cv = mood === "pleased" ? -4 : mood === "annoyed" ? 3.4 : -0.4;
  out.push(`<path d="M${L(m)} ${n(mouthY + cv)} Q${L(6)} ${n(mouthY - 5 * lp)} ${X} ${n(mouthY - 3 * lp)} Q${R(6)} ${n(mouthY - 5 * lp)} ${R(m)} ${n(mouthY + cv)} Q${X} ${n(mouthY + 2.4 - cv * 0.2)} ${L(m)} ${n(mouthY + cv)}Z" fill="${mix(lipC, "#000000", 0.16)}"/><path d="M${L(m - 1)} ${n(mouthY + cv + 0.4)} Q${X} ${n(mouthY + 2 - cv * 0.2)} ${R(m - 1)} ${n(mouthY + cv + 0.4)} Q${R(7)} ${n(mouthY + 8.5 * lp)} ${X} ${n(mouthY + 8.6 * lp)} Q${L(7)} ${n(mouthY + 8.5 * lp)} ${L(m - 1)} ${n(mouthY + cv + 0.4)}Z" fill="${lipC}"/><path d="M${L(m + 1.5)} ${n(mouthY + cv)} Q${X} ${n(mouthY + 2.6 - cv * 0.2)} ${R(m + 1.5)} ${n(mouthY + cv)}" stroke="${mix(deep, "#000000", 0.6)}" stroke-width="2.1" fill="none" stroke-linecap="round"/><path d="M${L(7)} ${n(mouthY + 5 * lp)} Q${L(1)} ${n(mouthY + 6.4 * lp)} ${R(4)} ${n(mouthY + 5.2 * lp)}" stroke="${light}" stroke-width="1.8" fill="none" opacity=".35" stroke-linecap="round"/>`);

  // Hair on top.
  const cap = (top: number, side: number, line: number, ex = 2) => `M${L(cw + ex)} ${side} C${L(cw + ex + 3)} ${top + 20} ${L(cw * 0.72)} ${top} ${X} ${top} C${R(cw * 0.72)} ${top} ${R(cw + ex + 3)} ${top + 20} ${R(cw + ex)} ${side} L${R(cw - 5)} ${side - 2} C${R(cw - 5)} ${line + 12} ${R(cw - 9)} ${line + 3} ${R(cw * 0.6)} ${line} Q${X} ${line - 4} ${L(cw * 0.6)} ${line} C${L(cw - 9)} ${line + 3} ${L(cw - 5)} ${line + 12} ${L(cw - 5)} ${side - 2}Z`;
  const sheen = (y: number, o = 0.6) => `<path d="M${L(cw * 0.66)} ${y + 9} Q${L(cw * 0.3)} ${y} ${R(6)} ${y}" stroke="${hcLight}" stroke-width="4" stroke-linecap="round" fill="none" opacity="${o}"/>`;
  switch (f.hair) {
    case "bald": out.push(`<path d="M${L(cw * 0.5)} 70 Q${L(10)} 62 ${R(6)} 63" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".22"/>`); break;
    case "buzz": out.push(`<path d="${cap(54, 106, 79, 0)}" fill="${hc}" opacity=".62"/>`); break;
    case "fade": out.push(`<path d="${cap(53, 110, 78, 0)}" fill="${hc}" opacity=".45"/><path d="M${L(cw * 0.94)} 84 C${L(cw * 0.86)} 58 ${L(cw * 0.5)} 49 ${X} 49 C${R(cw * 0.5)} 49 ${R(cw * 0.86)} 58 ${R(cw * 0.94)} 84 Q${R(cw * 0.6)} 77 ${X} 77 Q${L(cw * 0.6)} 77 ${L(cw * 0.94)} 84Z" fill="${hc}"/>${sheen(57, 0.5)}`); break;
    case "waves": out.push(`<path d="${cap(52, 104, 78, 0)}" fill="${hc}"/><g stroke="${hcLight}" stroke-width="1.6" fill="none" opacity=".7">${[58, 64, 70].map((y) => `<path d="M${L(cw * 0.62)} ${y + 5} q6 -4 12 0 t12 0 t12 0 t12 0 t12 0"/>`).join("")}</g>`); break;
    case "crop": out.push(`<path d="${cap(47, 108, 78, 1)}" fill="${hc}"/><path d="M${L(cw * 0.7)} 79 L${L(cw * 0.5)} 86 L${L(cw * 0.36)} 77 L${L(cw * 0.14)} 85 L${R(cw * 0.1)} 76 L${R(cw * 0.3)} 84 L${R(cw * 0.52)} 76 L${R(cw * 0.7)} 82 L${R(cw * 0.6)} 66 L${L(cw * 0.6)} 66Z" fill="${hc}"/>${sheen(56)}`); break;
    case "swept": out.push(`<path d="${cap(45, 112, 80, 2)}" fill="${hc}"/><path d="M${L(cw * 0.94)} 94 C${L(cw * 0.7)} 62 ${R(cw * 0.2)} 52 ${R(cw + 1)} 88 C${R(cw * 0.7)} 38 ${L(cw * 0.6)} 28 ${L(cw + 2)} 72Z" fill="${hc}"/><path d="M${L(cw * 0.7)} 68 C${L(cw * 0.2)} 48 ${R(cw * 0.4)} 48 ${R(cw * 0.8)} 70 M${L(cw * 0.6)} 58 C${L(cw * 0.1)} 42 ${R(cw * 0.3)} 42 ${R(cw * 0.7)} 58" stroke="${hcLight}" stroke-width="2.2" fill="none" opacity=".7"/>`); break;
    case "flat": out.push(`<path d="M${L(cw + 1)} 108 L${L(cw + 2)} 52 Q${X} 40 ${R(cw + 2)} 52 L${R(cw + 1)} 108 L${R(cw - 5)} 104 L${R(cw - 7)} 82 Q${X} 74 ${L(cw - 7)} 82 L${L(cw - 5)} 104Z" fill="${hc}"/>${sheen(54)}`); break;
    case "long": out.push(`<path d="M${L(cw + 5)} 134 C${L(cw + 11)} 78 ${L(cw * 0.7)} 45 ${X} 46 C${R(cw * 0.7)} 45 ${R(cw + 11)} 78 ${R(cw + 5)} 134 C${R(cw - 2)} 110 ${R(cw - 8)} 90 ${R(4)} 70 C${L(cw * 0.6)} 84 ${L(cw - 2)} 104 ${L(cw + 5)} 134Z" fill="${hc}"/><path d="M${L(cw * 0.8)} 92 C${L(cw * 0.6)} 72 ${L(20)} 62 ${X} 57 M${R(cw * 0.86)} 94 C${R(cw * 0.7)} 74 ${R(24)} 64 ${R(8)} 58" stroke="${hcLight}" stroke-width="2.4" fill="none" opacity=".6"/>`); break;
    case "bun": case "rows": out.push(`<path d="${cap(51, 108, 79, 0)}" fill="${hc}"/><g stroke="${f.hair === "rows" ? base : hcLight}" stroke-width="${f.hair === "rows" ? 1.8 : 1.6}" fill="none" opacity="${f.hair === "rows" ? 0.6 : 0.55}">${[-0.66, -0.36, -0.1, 0.16, 0.42, 0.68].map((k) => `<path d="M${n(X + cw * k)} 78 Q${n(X + cw * k * 0.8)} 60 ${n(X + cw * k * 0.35)} 51"/>`).join("")}</g>`); break;
    case "afro": out.push(`<path d="M${L(cw + 9)} 112 C${L(cw + 27)} 84 ${L(cw + 6)} 28 ${X} 26 C${R(cw + 6)} 28 ${R(cw + 27)} 84 ${R(cw + 9)} 112 L${R(cw - 4)} 106 C${R(cw - 4)} 88 ${R(cw - 12)} 80 ${R(cw * 0.55)} 78 Q${X} 73 ${L(cw * 0.55)} 78 C${L(cw - 12)} 80 ${L(cw - 4)} 88 ${L(cw - 4)} 106Z" fill="${hc}"/><g fill="${hcLight}" opacity=".5">${Array.from({ length: 16 }, (_, i) => { const a = (i * 2.399 + p.id) % 6.283, q = 14 + (i * 11) % 34; return `<circle cx="${n(X - 12 + Math.cos(a) * q)}" cy="${n(52 + Math.sin(a) * q * 0.45)}" r="2.2"/>`; }).join("")}</g>`); break;
    case "curls": { const c: string[] = []; for (let i = 0; i < 26; i++) { const t = i / 25, a = Math.PI * (1.04 - t * 1.08); c.push(`<circle cx="${n(X + Math.cos(a) * (cw + 1))}" cy="${n(94 - Math.sin(a) * 41)}" r="${n(9 + (i * 5) % 4)}" fill="${i % 3 ? hc : hcLight}"/>`); } for (let i = 0; i < 9; i++) c.push(`<circle cx="${n(X - cw * 0.8 + (i * cw * 1.6) / 8)}" cy="${n(70 + (i % 2) * 5)}" r="${9 + (i % 3)}" fill="${i % 4 === 1 ? hcLight : hc}"/>`); out.push(`<path d="${cap(52, 104, 80, 1)}" fill="${hc}"/>${c.join("")}`); break; }
    case "locs": out.push(`<path d="${cap(47, 110, 78, 3)}" fill="${hc}"/>${[-0.86, -0.6, -0.34, -0.08, 0.18, 0.44, 0.7, 0.9].map((k, i) => `<path d="M${n(X + cw * k * 0.35)} 48 Q${n(X + cw * k * 0.9)} 56 ${n(X + cw * k * 1.04)} ${n(Math.abs(k) > 0.65 ? 118 : 84 + (i % 2) * 5)}" stroke="${i % 2 ? hc : hcLight}" stroke-width="8" stroke-linecap="round" fill="none"/>`).join("")}`); break;
  }
  if (f.headband && f.hair !== "afro") out.push(`<path d="M${L(cw + 1)} 100 Q${X} 80 ${R(cw + 1)} 100 L${R(cw)} 88 Q${X} 69 ${L(cw)} 88Z" fill="${c2}"/><path d="M${R(8)} 79 Q${R(cw * 0.6)} 82 ${R(cw)} 90 L${R(cw + 1)} 100 Q${R(cw * 0.6)} 91 ${R(8)} 89Z" fill="#000" opacity=".22"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 18 224 244">${out.join("")}</svg>`;
}

const cache = new Map<string, string>();
const LIMIT = 900;
/** Portrait as an image address, kept in memory. */
export function portraitUrl(p: Pick<Player, "id" | "pos" | "age">, colors: readonly [string, string] | null, mood: Expression = "neutral"): string {
  const look = (p as Pick<Player, "look">).look, k = `${p.id}|${p.age}|${p.pos}|${colors?.join() ?? ""}|${mood}|${look ? JSON.stringify(look) : ""}`;
  let v = cache.get(k);
  if (!v) {
    v = `data:image/svg+xml,${encodeURIComponent(portraitSvg(p, colors, mood))}`;
    if (cache.size >= LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(k, v);
  }
  return v;
}
