/**
 * What the 32 clubs wear, set by set: home, road, then alternates and throwbacks, drawn after the uniform sheets in
 * docs/gridiron/v9 NFL. Every set is a whole look, helmet included.
 */
import { hashSeed } from "../gmRandom";
import { closetOf } from "../field3d/uniforms";
import type { Ink, Kit, Uniform } from "../field3d/uniforms";

export interface NflSet extends Uniform {
  name: string;
  /** The picture on the helmet: left out, the club's logo; null, nothing but paint; a word, another picture in /nfl. */
  crest?: string | null;
  /** Everything on it that is the color of the jersey is polished metal. */
  metal?: true;
}
type Look = [shell: string, paint: Uniform["paint"], finish: Uniform["finish"], mask: string, crest?: string | null];
type Cut = [body: Uniform["body"], sleeve: Uniform["sleeve"], leg: Uniform["leg"], digits: Uniform["digits"]];
/** Colours by letter for one club. w and k are white and black everywhere. */
type Inks = Record<string, `#${string}`>;
const BASE: Inks = { w: "#F6F7F5", k: "#0C0D0F", s: "#B9BEC3" };
const club = (inks: Inks) => {
  const p: Inks = { ...BASE, ...inks }, three = (t: string) => [...t].map((c) => p[c]) as unknown as [Ink, Ink, Ink];
  /** jersey, two trims, number, its edge / trousers, outer stripe, middle stripe / socks */
  return (name: string, [shell, paint, finish, mask, crest]: Look, [body, sleeve, leg, digits]: Cut, wear: string): NflSet => {
    const [j, t, s] = wear.split(" ");
    const kit: Kit = { jersey: three(j.slice(0, 3)), number: p[j[3]], edge: p[j[4]], pants: three(t), socks: p[s] };
    return { name, shell: three(shell), paint, finish, mask: p[mask], body, sleeve, leg, digits, home: kit, away: kit, ...(crest !== undefined ? { crest } : {}) };
  };
};
type Cutter = ReturnType<typeof club>;
const of = (inks: Inks, build: (x: Cutter) => NflSet[]) => build(club(inks));

export const NFL_SETS: Record<string, NflSet[]> = {
  BUF: of({ b: "#00338D", r: "#C8102E", g: "#8E9296" }, (x) => { const hat: Look = ["wrb", "wide", "gloss", "w"], red: Look = ["rww", "plain", "gloss", "w"], c: Cut = ["plain", "five", "three", "block"]; return [
    x("Home", hat, c, "bwrwb wbr b"), x("Road", hat, c, "wbrbr brw w"), x("Home, red helmet", red, c, "bwrwb wbr r"), x("Road, red helmet", red, c, "wbrbr wbr r"),
    x("Rivalries", ["wss", "plain", "matte", "w"], ["plain", "plain", "plain", "block"], "wsssb wss w"), x("Red", hat, c, "rwbwb wbr r"), x("Gray throwback", ["brw", "plain", "gloss", "w"], ["plain", "two", "one", "block"], "gbrbr gbr b")]; }),
  MIA: of({ a: "#008E97", o: "#FC4C02", n: "#0D1220", t: "#007377" }, (x) => { const hat: Look = ["wao", "triple", "gloss", "w"]; return [
    x("Home", hat, ["plain", "cuff", "one", "round"], "awowo woa a"), x("Road", hat, ["plain", "cuff", "two", "round"], "waoao awo a"), x("Rivalries", ["nao", "stripe", "matte", "n"], ["plain", "two", "three", "round"], "naoan nao n"),
    x("Aqua throwback", ["wto", "triple", "gloss", "w"], ["plain", "five", "three", "block"], "twowo woa t"), x("White throwback", ["wto", "triple", "gloss", "w"], ["plain", "five", "three", "block"], "wtoto woa w")]; }),
  NE: of({ n: "#0A1F44", r: "#C60C30", b: "#0C47A1", l: "#4C6380", v: "#C4C8CC" }, (x) => { const hat: Look = ["vnr", "plain", "metal", "r"]; return [
    x("Home", hat, ["plain", "ucla", "three", "slab"], "nrwwr vnr n"), x("Road", hat, ["plain", "ucla", "three", "slab"], "wrnnr vnr w"), x("Rivalries", ["wln", "plain", "matte", "w"], ["plain", "ucla", "one", "slab"], "lwnwn wnr l"),
    x("Red throwback", ["wrb", "triple", "gloss", "w"], ["plain", "ucla", "three", "block"], "rwbwb wrb w")]; }),
  NYJ: of({ g: "#115740", l: "#1E8A4C", c: "#2A2D2B" }, (x) => { const c: Cut = ["plain", "two", "one", "block"]; return [
    x("Home", ["gww", "plain", "metal", "w"], c, "gwwwg gwg g"), x("Road", ["wgg", "plain", "gloss", "w", "NYJ2"], c, "wgggw wgw w"), x("Black", ["kgg", "plain", "matte", "g", "NYJ2"], c, "kggwg kgk k"),
    x("Throwback", ["wll", "triple", "gloss", "w", "NYJ2"], ["plain", "ucla", "two", "block"], "wlwlw wlw w"), x("Rivalries", ["css", "plain", "matte", "c"], ["plain", "ucla", "one", "block"], "cscsk ckc c")]; }),
  BAL: of({ p: "#29126F", g: "#C9A227" }, (x) => { const hat: Look = ["kpp", "plain", "metal", "k"]; return [
    x("Home", hat, ["plain", "cuff", "one", "sharp"], "pkgwk wpw w"), x("Road", hat, ["plain", "cuff", "one", "sharp"], "wpkpk pkp w"), x("Purple", ["pgg", "tapered", "metal", "g"], ["plain", "plain", "one", "sharp"], "pggpg pgp p"), x("Black", ["kpp", "plain", "matte", "k"], ["plain", "cuff", "one", "sharp"], "kpwwp kpk k")]; }),
  CIN: of({ o: "#FB4F14" }, (x) => { const hat: Look = ["okk", "tiger", "gloss", "k", null], c: Cut = ["plain", "tiger", "tiger", "round"]; return [
    x("Home", hat, c, "kokwo wok o"), x("Road", hat, c, "wkoko kok w"), x("Orange", hat, c, "okkwk oko k"), x("White tiger", ["wkk", "tiger", "gloss", "k", null], c, "wkkko wkw w")]; }),
  CLE: of({ b: "#311D00", o: "#FF3C00" }, (x) => { const hat: Look = ["owb", "triple", "gloss", "w", null], c: Cut = ["plain", "five", "three", "block"]; return [
    x("Home", hat, c, "bowwb obw b"), x("Road", hat, c, "wobbw obw w"), x("Brown", ["bob", "stripe", "gloss", "b", null], ["plain", "plain", "plain", "block"], "bboob bbb b"), x("Throwback", ["wbo", "triple", "gloss", "b", null], c, "wobbo wob w")]; }),
  PIT: of({ y: "#FFB612", t: "#C6B27A" }, (x) => { const hat: Look = ["kyy", "stripe", "gloss", "k"], c: Cut = ["plain", "five", "one", "slant"]; return [
    x("Home", hat, c, "kywwk yky k"), x("Road", hat, c, "wykkw yky k"), x("Block numbers", hat, ["plain", "five", "one", "block"], "kywyk kyk k"), x("Throwback", ["ykk", "plain", "gloss", "s"], ["pinstripe", "plain", "plain", "block"], "ykkwk ttt y")]; }),
  HOU: of({ n: "#03142B", r: "#E4002B", l: "#0091D5" }, (x) => { const hat: Look = ["nrw", "plain", "metal", "n"]; return [
    x("Home", hat, ["plain", "plain", "one", "sharp"], "nrwwr wrn n"), x("Road", hat, ["plain", "horn", "one", "sharp"], "wnrnr nrw w"), x("Red", ["rnn", "ramhorn", "matte", "r", null], ["plain", "horn", "one", "sharp"], "rnnnw rnr r"), x("H-Town", ["nrl", "plain", "matte", "n"], ["plain", "plain", "one", "sharp"], "nrlrl nrn n"),
    x("Rivalries", ["wlr", "plain", "gloss", "l"], ["plain", "three", "three", "sharp"], "wrllr wrl w")]; }),
  IND: of({ b: "#002C5F", c: "#3E4145" }, (x) => { const hat: Look = ["wbb", "plain", "gloss", "w"], c: Cut = ["plain", "ucla", "two", "block"]; return [
    x("Home", hat, c, "bwbwb wbw b"), x("Road", hat, c, "wbwbw wbw w"), x("Indiana Nights", ["kbb", "plain", "matte", "k"], ["yoke", "plain", "two", "block"], "bkkwk bwb b"), x("Rivalries", ["bkk", "plain", "matte", "k"], c, "cbcbw cbk c")]; }),
  JAX: of({ t: "#006778", g: "#D7A22A", c: "#EFE4CB" }, (x) => { const hat: Look = ["ktg", "plain", "metal", "k"]; return [
    x("Home", hat, ["plain", "cuff", "plain", "round"], "tkkwk www t"), x("Road", hat, ["plain", "cuff", "plain", "round"], "wktkw ttt k"), x("Black", ["wtg", "plain", "gloss", "k"], ["plain", "cuff", "plain", "round"], "kttwk kkk k"), x("Throwback", hat, ["plain", "cuff", "three", "slab"], "tkgwg wtk k"), x("Prowler", ["tgg", "plain", "metal", "g"], ["plain", "cuff", "two", "slab"], "ctkkt kgt c")]; }),
  TEN: of({ b: "#4B92DB", r: "#C8102E", n: "#0A1D37" }, (x) => { const hat: Look = ["wrb", "triple", "gloss", "w"], c: Cut = ["plain", "three", "three", "block"]; return [
    x("Home", hat, c, "bwrwr wnb b"), x("Road", hat, c, "wbrbr brw w"), x("Music City", ["bnw", "stripe", "matte", "n"], c, "nbwwb nbw b")]; }),
  DEN: of({ o: "#FB4F14", n: "#0A1F44", b: "#1D37C4" }, (x) => { const hat: Look = ["noo", "plain", "metal", "n"], c: Cut = ["plain", "peak", "two", "sharp"]; return [
    x("Home", hat, c, "onwwn won o"), x("Road", hat, c, "wnono onw w"), x("Navy", ["wno", "plain", "gloss", "w"], c, "nowwo now n"), x("Throwback", ["bow", "triple", "gloss", "w"], ["plain", "five", "three", "block"], "obwwb wbo w")]; }),
  KC: of({ r: "#E31837", y: "#FFB81C" }, (x) => { const hat: Look = ["rww", "plain", "gloss", "w"], c: Cut = ["plain", "three", "three", "block"]; return [
    x("Home", hat, c, "rwywy wry r"), x("Road", hat, c, "wryry ryw w"), x("All red", hat, c, "rwywy ryw r"), x("All white", hat, c, "wryry wry w")]; }),
  LV: of({ v: "#B4B9BD" }, (x) => { const hat: Look = ["vkk", "stripe", "metal", "s"], c: Cut = ["plain", "plain", "one", "block"]; return [x("Home", hat, c, "kkkvk vkv k"), x("Road", hat, c, "wwwkw vkv k"), x("Silver numbers", hat, c, "wwwvk vkv k")]; }),
  LAC: of({ b: "#0080C6", y: "#FFC20E", n: "#0A1A3C" }, (x) => { const hat: Look = ["wby", "plain", "gloss", "y"], c: Cut = ["plain", "bolt", "bolt", "slant"]; return [
    x("Home", hat, c, "bywwy wyb b"), x("Road", hat, c, "wyyby byw w"), x("Gold", hat, c, "ywbwb ywb y"), x("Super Chargers", ["nwy", "plain", "matte", "n"], c, "nwywy nwy n")]; }),
  DAL: of({ n: "#041E42", b: "#0A2A8C", g: "#BFD0CE", v: "#B3B9BD" }, (x) => { const hat: Look = ["vbw", "triple", "metal", "s"]; return [
    x("Home", hat, ["plain", "two", "one", "block"], "wbbbw gbw b"), x("Road", hat, ["plain", "two", "three", "block"], "nwvwn vnw n"), x("White alternate", ["wnv", "triple", "gloss", "w"], ["yoke", "plain", "one", "block"], "wnnnw wnw w"), x("Throwback", ["wnn", "triple", "gloss", "w"], ["yoke", "plain", "one", "block"], "nwwwn wnw n")]; }),
  NYG: of({ b: "#0B2F83", r: "#B8001F", y: "#1746B0", n: "#0B1540" }, (x) => { const hat: Look = ["brr", "stripe", "metal", "s"]; return [
    x("Home", hat, ["plain", "plain", "three", "block"], "bwrwb wrb b"), x("Road", hat, ["plain", "five", "three", "block"], "wrwrw wrw r"), x("White alternate", ["nrw", "stripe", "gloss", "w"], ["plain", "cuff", "three", "block"], "wyryr wyr w"), x("Throwback", ["nrw", "stripe", "gloss", "w"], ["plain", "cuff", "three", "block"], "ywrwr wyr y")]; }),
  PHI: of({ g: "#004C54", v: "#A9B2B7", l: "#2A9A54" }, (x) => { const hat: Look = ["gvw", "wing", "metal", "k", null], c: Cut = ["plain", "cuff", "two", "sharp"]; return [
    x("Home", hat, c, "gkvwk wkg w"), x("Road", hat, c, "wkvgk gkw w"), x("Black", ["kvw", "wing", "matte", "k", null], c, "kgvwg kvk k"), x("Kelly green", ["lvw", "wing", "metal", "s", null], ["plain", "plain", "two", "block"], "lkwwk vlw w")]; }),
  WAS: of({ b: "#5A1414", y: "#FFB612" }, (x) => { const hat: Look = ["byw", "triple", "metal", "y"], c: Cut = ["plain", "three", "three", "block"]; return [
    x("Home", hat, c, "bywwy wyb b"), x("Road", hat, c, "wybby byw w"), x("Black", ["kyy", "plain", "matte", "k"], ["plain", "cuff", "one", "block"], "kyyby kyk k")]; }),
  CHI: of({ n: "#0B162A", o: "#E64100" }, (x) => { const hat: Look = ["noo", "plain", "gloss", "n", "CHI2"], c: Cut = ["plain", "three", "three", "round"]; return [
    x("Home", hat, c, "nowwo wno n"), x("Road", hat, c, "wonno now w"), x("Orange", ["onn", "plain", "gloss", "n", "CHI2"], c, "onwwn won o"), x("1936", ["noo", "triple", "gloss", "n", null], ["plain", "five", "plain", "block"], "wonnw nnn o"), x("Rivalry", ["onn", "plain", "gloss", "n", "CHI2"], ["plain", "three", "one", "block"], "nowow onw n")]; }),
  DET: of({ b: "#0076B6", v: "#B7BEC3", l: "#5AA5DB" }, (x) => { const hat: Look = ["vbw", "triple", "metal", "b"], c: Cut = ["plain", "five", "plain", "block"]; return [
    x("Home", hat, c, "bvwwb bbb b"), x("Road", hat, c, "wbvbv www w"), x("Black", ["bkk", "stripe", "matte", "k"], c, "kbbkb kkk k"), x("Throwback", ["vvv", "plain", "metal", "v", null], ["plain", "plain", "plain", "block"], "bbbvb vvv b"), x("Rivalry", ["lkk", "stripe", "matte", "k"], ["plain", "peak", "one", "slant"], "sklkb skl k")]; }),
  GB: of({ g: "#203731", y: "#FFB612", c: "#EADFCB", n: "#1C2340", t: "#B5693A", h: "#7A3E24" }, (x) => { const hat: Look = ["ygw", "triple", "gloss", "g"], c: Cut = ["plain", "five", "three", "block"]; return [
    x("Home", hat, c, "gywwg ygw g"), x("Road", hat, c, "wygyg ygw w"), x("1923", ["hhh", "plain", "matte", "h", null], ["plain", "two", "plain", "block"], "nyyyn ttt n"), x("Rivalry", ["cgy", "triple", "gloss", "c"], c, "gyccy cyg g")].map((s, i) => (i === 1 ? { ...s, home: { ...s.home, number: "#203731" as Ink, edge: "#F6F7F5" as Ink }, away: { ...s.away, number: "#203731" as Ink, edge: "#F6F7F5" as Ink } } : s)); }),
  MIN: of({ p: "#4F2683", y: "#FFC62F", d: "#33125E", m: "#3A2752", t: "#B79A62" }, (x) => { const c: Cut = ["plain", "two", "two", "sharp"]; return [
    x("Home", ["pwy", "vikhorn", "matte", "k", null], c, "pywwp wpy p"), x("Road", ["pwy", "vikhorn", "matte", "k", null], c, "wypyp pyw w"), x("Winter Warrior", ["wpp", "vikhorn", "matte", "s", null], c, "wpsps wps w"), x("Classic", ["dwy", "vikhorn", "gloss", "s", null], ["plain", "five", "three", "block"], "dwywy wdy d"), x("Rivalry", ["mwt", "vikhorn", "matte", "t", null], ["plain", "two", "two", "sharp"], "mtwwt mwm m")].map((s, i) => (i === 1 ? { ...s, home: { ...s.home, number: "#4F2683" as Ink }, away: { ...s.away, number: "#4F2683" as Ink } } : s)); }),
  ATL: of({ r: "#A71930" }, (x) => { const hat: Look = ["krs", "plain", "matte", "s"]; return [
    x("Home", hat, ["plain", "cuff", "two", "sharp"], "rkwwk wks r"), x("Road", hat, ["plain", "cuff", "two", "sharp"], "wkrrk kwk w"), x("Throwback", ["rkw", "triple", "gloss", "s"], ["plain", "plain", "three", "block"], "krrwr wrk k")]; }),
  CAR: of({ b: "#0085CA", v: "#BFC4C8" }, (x) => { const hat: Look = ["vkb", "tapered", "metal", "k"], c: Cut = ["plain", "ucla", "three", "block"]; return [
    x("Home", hat, c, "kbwwb wbk k"), x("Road", hat, c, "wbkkb vbk w"), x("Panther blue", hat, c, "bkwwk bkw b"), x("Black", ["kbb", "plain", "matte", "k"], c, "kbwwb kbv k")]; }),
  NO: of({ g: "#D3BC8D", y: "#B8961E" }, (x) => { const hat: Look = ["gkw", "triple", "metal", "k"], c: Cut = ["plain", "plain", "one", "block"]; return [
    x("Home", hat, c, "kgggw kgk k"), x("Road", hat, c, "wkgkg gkg k"), x("Gold", ["kgg", "triple", "matte", "k"], c, "gkkkg kgk k"), x("White and old gold", ["wky", "triple", "gloss", "y"], ["plain", "five", "three", "block"], "wykyk wky w")]; }),
  TB: of({ r: "#A71930", p: "#34302B", o: "#FF7900", e: "#D50A0A" }, (x) => { const hat: Look = ["pre", "plain", "metal", "k"]; return [
    x("Home", hat, ["plain", "cuff", "three", "sharp"], "rkpwk wke k"), x("Road", hat, ["plain", "cuff", "three", "sharp"], "wkrrk pke k"), x("Pewter", hat, ["plain", "cuff", "three", "sharp"], "prwwr pwr p"), x("Creamsicle", ["wor", "triple", "gloss", "o"], ["plain", "cuff", "three", "round"], "woror wor w")]; }),
  ARI: of({ r: "#A4123F", c: "#EBDCC8", y: "#F0A04B" }, (x) => { const hat: Look = ["wrr", "plain", "metal", "s"]; return [
    x("Home", hat, ["plain", "plain", "plain", "slab"], "rrrwr rrr r"), x("Road", hat, ["plain", "three", "two", "slab"], "wrsrk wrs w"), x("Rivalries", ["crr", "plain", "matte", "r"], ["plain", "cuff", "one", "slab"], "cryry cry r"), x("Black", ["krr", "plain", "matte", "k"], ["plain", "three", "two", "slab"], "krwrw krw k")]; }),
  LAR: of({ b: "#003594", y: "#FFD100" }, (x) => { const hat: Look = ["byy", "ramhorn", "metal", "b", null]; return [
    x("Home", hat, ["plain", "horn", "three", "round"], "bywyw ybw b"), x("Road", hat, ["plain", "horn", "three", "round"], "wybby wyb w"), x("Rivalry", ["kyb", "ramhorn", "matte", "k", null], ["plain", "horn", "three", "round"], "kybwb kby k"), x("Throwback white", ["bww", "ramhorn", "gloss", "w", null], ["plain", "horn", "one", "block"], "wbbbw wbw w"), x("Throwback gold", hat, ["plain", "five", "two", "block"], "ybwby wby b")]; }),
  SF: of({ r: "#AA0000", g: "#B3995D" }, (x) => { const hat: Look = ["grw", "triple", "metal", "s"], c: Cut = ["plain", "five", "three", "slab"]; return [
    x("Home", hat, c, "rwrwr gwr r"), x("Road", hat, c, "wrwrw gwr r"), x("Rivalries", ["krg", "stripe", "matte", "g"], ["plain", "three", "one", "slab"], "krgrg krk r"), x("1994 red", hat, c, "rwrwk wkr r"), x("1994 white", hat, c, "wrwrk wkr w")]; }),
  SEA: of({ n: "#002244", l: "#69BE28", v: "#A5ACAF", a: "#4FC31C", b: "#1B3FB5", e: "#0C3040" }, (x) => { const hat: Look = ["nvl", "plain", "matte", "n"], c: Cut = ["plain", "raglan", "two", "sharp"]; return [
    x("Home", hat, c, "nvlvl nln n"), x("Road", hat, c, "wnlnl nln w"), x("Rivalries", ["env", "plain", "matte", "e"], c, "vwnln vnl n"), x("Action green", hat, c, "annnw ana a"), x("Throwback", ["vbl", "plain", "metal", "b"], ["plain", "three", "three", "block"], "bvlwb vbl b")]; }),
};
/** Every club has one in gold, cut like its home uniform with its own colors on it. */
const GOLD = "#F3BE45", DEEP = "#8F6412", lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
for (const sets of Object.values(NFL_SETS)) {
  const { home, body, sleeve, leg, digits, paint, crest } = sets[0], own = [home.jersey[0], home.jersey[1], home.jersey[2], home.number, home.pants[0]].filter((x): x is `#${string}` => typeof x === "string" && x.startsWith("#"));
  // The darkest of its colors carries the number: gold needs something dark on it. The liveliest one is the trim.
  const dark = own.filter((x) => lum(x) < 0.42).sort((x, y) => lum(x) - lum(y)), main = (dark.find((x) => x !== "#0C0D0F") ?? dark[0] ?? "#0C0D0F") as Ink, trim = (own.find((x) => x !== main && lum(x) < 0.7 && x !== "#0C0D0F") ?? DEEP) as Ink;
  const kit: Kit = { jersey: [GOLD, main, trim], number: main, edge: "#FFF3CF", pants: [GOLD, main, trim], socks: main };
  sets.push({ name: "Gold", metal: true, shell: [GOLD, main, trim], paint, finish: "metal", mask: main, body, sleeve, leg, digits, home: kit, away: kit, ...(crest !== undefined ? { crest } : {}) });
}
/** The set a club has on: what the coach laid out, or home whites and road colours by where it plays. */
export const setsOf = (abbr: string): NflSet[] => NFL_SETS[abbr] ?? NFL_SETS.KC;
/**
 * What both clubs put on for one game. A coach's own choice stands. Everybody else wears home or road, and now and then, at
 * home at night or against a rival, something out of the back of the closet. The gold one, last in every closet, only when somebody picks it.
 */
export function dressed<T extends { nfl?: boolean; abbr: string; div: number; conf: number; id: number; picksKit?: boolean; closet?: { home?: number; away?: number }; uniform?: Uniform }>(home: T, away: T, seed: number, big: boolean, playoffs = false): [T & { wear?: number }, T & { wear?: number }] {
  // A club with uniforms of its own making has the ones it laid out, or what its rules bring out today.
  if (!home.nfl || home.uniform || away.uniform) {
    const rivals = home.conf === away.conf && home.div === away.div;
    const on = (t: T, at: "home" | "away") => {
      const laid = t.picksKit === false ? undefined : t.closet?.[at], alts = laid !== undefined ? closetOf(t as unknown as Parameters<typeof closetOf>[0]) : t.uniform?.alts;
      if (!alts?.length) return t;
      const by = alts.findIndex((a) => (a.when === "playoffs" && playoffs) || (a.when === "rivals" && rivals) || (at === "home" && ((a.when === "night" && big && !playoffs) || a.when === "home")));
      const wear = laid !== undefined ? laid : by >= 0 ? by + 2 : undefined;
      return wear === undefined || wear < 2 || !alts[wear - 2] ? t : { ...t, wear };
    };
    if (!home.nfl || home.uniform) return [on(home, "home"), on(away, "away")];
  }
  const sets = setsOf(home.abbr), rival = home.conf === away.conf && home.div === away.div, roll = hashSeed(seed, "closet", home.id) % 100;
  const own = home.picksKit === false ? undefined : home.closet?.home, special = sets.length > 3 && roll < (big ? 45 : rival ? 30 : 12) ? 2 + (hashSeed(seed, "which set", home.id) % (sets.length - 3)) : undefined;
  const h = own ?? special, a = away.picksKit === false ? undefined : away.closet?.away;
  return [h === undefined ? home : { ...home, wear: Math.min(h, sets.length - 1) }, a === undefined ? away : { ...away, wear: Math.min(a, setsOf(away.abbr).length - 1) }];
}
