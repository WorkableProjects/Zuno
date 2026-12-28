/**
 * The 3D package: a scorebug, an opening and a touchdown of its own. Two walls run back to the middle of the picture, and the words on
 * them never stop moving: they pass behind whatever stands in the middle. Every letter that is metal is cut, facet by facet.
 */
import { useMemo, type CSSProperties, type ReactNode } from "react";
import type { Player, Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import "./deep.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
export type Man = Pick<Player, "id" | "first" | "last" | "pos" | "num" | "age" | "look">;
type P = [number, number];

/** A cut letter: strokes with a ridge along the middle, each side lit by the way it faces. Points are the middle of the stroke. */
function cut(points: P[], w: number, closed = false): Array<{ d: string; lit: number }> {
  const n = points.length, at = (i: number) => points[(i + n) % n], segs = closed ? n : n - 1;
  const dir = (i: number): P => { const [a, b] = [at(i), at(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const edge = (i: number, s: 1 | -1): P => {
    const a = closed || i > 0 ? dir(closed ? (i - 1 + n) % n : i - 1) : dir(0), b = closed || i < n - 1 ? dir(closed ? i % n : i) : dir(n - 2);
    const m: P = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(m[0], m[1]) || 1, u: P = [m[0] / l, m[1] / l], k = (w / 2) / Math.max(0.35, u[0] * -b[1] + u[1] * b[0]);
    return [at(i)[0] + u[0] * k * s, at(i)[1] + u[1] * k * s];
  };
  const inner = (i: number): P => { if (closed || (i > 0 && i < n - 1)) return at(i); const d = i === 0 ? dir(0) : dir(n - 2), k = i === 0 ? w / 2 : -w / 2; return [at(i)[0] + d[0] * k, at(i)[1] + d[1] * k]; };
  const lit = (x: number, y: number) => Math.max(0, Math.min(1, 0.45 + 0.42 * (-x * 0.86 - y * 0.5))), path = (...q: P[]) => `M${q.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}z`, out: Array<{ d: string; lit: number }> = [];
  for (let i = 0; i < segs; i++) { const [x, y] = dir(i); for (const s of [1, -1] as const) out.push({ d: path(inner(i), inner(i + 1), edge(i + 1, s), edge(i, s)), lit: lit(-y * s, x * s) }); }
  if (!closed) { const a = dir(0), b = dir(n - 2); out.push({ d: path(edge(0, 1), edge(0, -1), inner(0)), lit: lit(-a[0], -a[1]) }, { d: path(edge(n - 1, 1), edge(n - 1, -1), inner(n - 1)), lit: lit(b[0], b[1]) }); }
  return out;
}
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
const Cut = ({ parts, dark, light, line }: { parts: Array<{ d: string; lit: number }>; dark: number[]; light: number[]; line: string }) => <g strokeLinejoin="round">{parts.map((p, i) => <path key={i} d={p.d} fill={mix(dark, light, p.lit)} stroke={line} strokeWidth=".7" />)}</g>;

const STAR = Array.from({ length: 10 }, (_, i): P => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 13.5 : 34; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** The league's shield, in relief. Drawn in the space of a picture 2,000 wide, 480 to 1,040 across. */
export function LeagueShield({ flat = false }: { flat?: boolean }) {
  const outer = "M985 165C955 210 905 262 740 247C742 380 708 520 708 640C708 790 880 730 990 874C1100 730 1268 790 1268 640C1268 520 1226 380 1228 247C1065 262 1015 210 985 165z";
  const letters = useMemo(() => ({
    n: [...cut([[806, 668], [806, 452]], 44), ...cut([[813, 456], [888, 692]], 44), ...cut([[894, 694], [894, 452]], 44), ...cut([[780, 458], [834, 458]], 26), ...cut([[866, 458], [924, 458]], 26), ...cut([[766, 660], [838, 672]], 30)],
    f: [...cut([[974, 716], [974, 450]], 50), ...cut([[944, 455], [1062, 455], [1052, 490]], 36), ...cut([[985, 550], [1050, 550]], 44), ...cut([[940, 702], [1016, 722]], 34)],
    l: [...cut([[1118, 672], [1118, 452]], 48), ...cut([[1082, 458], [1148, 458]], 30), ...cut([[1088, 684], [1196, 660], [1196, 596]], 40)],
  }), []);
  if (flat) return <svg className="dp-nfl" viewBox="700 160 576 720" aria-hidden="true"><path d={outer} /></svg>;
  return (
    <svg className="dp-nfl" viewBox="690 150 596 740" aria-hidden="true">
      <defs>
        <linearGradient id="nf-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#dfe5ee" /><stop offset="1" stopColor="#9aa4b3" /></linearGradient>
        <linearGradient id="nf-blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#274d92" /><stop offset=".5" stopColor="#123a78" /><stop offset="1" stopColor="#0b2450" /></linearGradient>
        <linearGradient id="nf-face" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#cfd6de" /><stop offset=".45" stopColor="#eef1f5" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <pattern id="nf-mesh" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.500" cy="3.500" r="1.300" fill="#9aa5b4" opacity=".5" /></pattern>
      </defs>
      <path d={outer} fill="url(#nf-rim)" stroke="#7f8a9b" strokeWidth="2" />
      <path d="M985 190C955 232 905 278 754 268C754 392 725 520 725 636C725 768 890 718 990 846C1090 718 1251 768 1251 636C1251 520 1214 392 1214 268C1065 278 1015 232 985 190z" fill="url(#nf-blue)" stroke="#0a1f45" strokeWidth="3" />
      <path d="M760 424H1210C1217 500 1222 560 1222 630C1222 732 1085 690 989 792C893 690 754 732 754 630C754 560 756 500 760 424z" fill="url(#nf-face)" stroke="#3b4350" strokeWidth="6" /><path d="M760 424H1210C1217 500 1222 560 1222 630C1222 732 1085 690 989 792C893 690 754 732 754 630C754 560 756 500 760 424z" fill="url(#nf-mesh)" />
      {([[790, 305], [874, 299], [783, 374], [872, 367], [1096, 299], [1181, 305], [1099, 367], [1185, 374]] as P[]).map(([x, y], k) => <g key={k} transform={`translate(${x} ${y})`}>{STAR.map((p, i) => { const q = STAR[(i + 1) % 10], a = Math.atan2(p[1] + q[1], p[0] + q[0]); return <path key={i} d={`M0 0L${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}z`} fill={mix([150, 164, 186], [255, 255, 255], 0.5 - 0.5 * (Math.cos(a) * 0.8 + Math.sin(a) * 0.4))} />; })}</g>)}
      <path d="M1048 248C985 242 918 290 920 356Q921 380 930 390C1000 384 1050 340 1052 282Q1052 262 1048 248z" fill="url(#nf-face)" stroke="#8d99aa" strokeWidth="2" /><path d="M932 386C940 352 966 316 1036 258M952 318l28 22M966 304l27 21M980 291l27 20M995 279l25 18" fill="none" stroke="#123a78" strokeWidth="7" strokeLinecap="round" />
      <g stroke="#3a0d12" strokeWidth="5" paintOrder="stroke">{Object.entries(letters).map(([k, parts]) => <Cut key={k} parts={parts} dark={[112, 14, 24]} light={[232, 66, 70]} line="#7d1420" />)}</g>
    </svg>
  );
}

/** The package's own shield: brushed steel, a white face, and 3D cut into it. */
export function Plate({ small = false }: { small?: boolean }) {
  const parts = useMemo(() => [
    ...cut([[786, 396], [936, 396], [970, 430], [970, 538], [940, 568], [970, 598], [970, 708], [936, 742], [786, 742]], 58), ...cut([[838, 568], [918, 568]], 50),
    ...cut([[1052, 396], [1168, 396], [1214, 442], [1214, 696], [1168, 742], [1052, 742]], 58, true),
  ], []);
  return (
    <svg className="dp-plate" viewBox="684 222 632 672" aria-hidden="true">
      <defs>
        <linearGradient id="pl-rim" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="#eef0f3" /><stop offset=".18" stopColor="#8f979f" /><stop offset=".5" stopColor="#d9dde1" /><stop offset=".8" stopColor="#79818a" /><stop offset="1" stopColor="#e6e9ec" /></linearGradient>
        <linearGradient id="pl-face" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#d5d8dc" /><stop offset=".3" stopColor="#f1f2f4" /><stop offset=".75" stopColor="#dfe2e6" /><stop offset="1" stopColor="#f6f7f8" /></linearGradient>
      </defs>
      <path d="M1000 226L1312 266 1262 802 1000 890 738 802 688 266z" fill="url(#pl-rim)" /><path d="M1000 236L1301 274 1253 795 1000 880 747 795 699 274z" fill="#3a4048" /><path d="M1000 243L1294 280 1247 790 1000 873 753 790 706 280z" fill="url(#pl-face)" stroke="#fff" strokeWidth="2" />
      {!small && <><text x="968" y="331" textAnchor="middle" textLength="214" lengthAdjust="spacingAndGlyphs">GRIDIRON GM</text><g transform="translate(1088 288) scale(.074)"><g transform="translate(-690 -150)"><LeagueInline /></g></g></>}
      <Cut parts={parts} dark={[10, 12, 15]} light={[150, 158, 168]} line="#0b0d10" />
    </svg>
  );
}
/** The league's shield, small enough that only its colors count. */
export const LeagueInline = () => <><path d="M985 165C955 210 905 262 740 247C742 380 708 520 708 640C708 790 880 730 990 874C1100 730 1268 790 1268 640C1268 520 1226 380 1228 247C1065 262 1015 210 985 165z" fill="#123a78" /><path d="M752 424H1218C1226 560 1230 600 1226 640C1222 740 1085 690 989 800C893 690 756 740 752 640z" fill="#fff" /><path d="M775 668V450h40l55 130V450h42v218h-42l-55-128v128zM945 668V450h118v44h-74v44h66v44h-66v86zM1090 668V450h46v174h72v44z" fill="#c8202f" /><g fill="#fff">{[790, 880, 1095, 1180].flatMap((x) => [305, 372].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="22" />))}<ellipse cx="987" cy="322" rx="72" ry="44" transform="rotate(-42 987 322)" /></g></>;

/** One line of words on both walls, always moving. `n` is how many it takes to fill a wall. */
function Walls({ text, className, sec, n = Math.ceil(24 / text.length) + 1, back = false }: { text: string; className: string; n?: number; sec: number; back?: boolean }) {
  const line = <span className="dp-run">{[0, 1].map((k) => <span key={k}>{Array.from({ length: n }, (_, i) => <b key={i}>{text}</b>)}</span>)}</span>;
  return <span className={`dp-walls ${className}`} data-back={back || undefined} style={v({ "--sec": `${sec}s` })}><i className="is-l">{line}</i><i className="is-r">{line}</i></span>;
}

/** A score. First the word behind the club's mark, then the name behind whoever did it. */
export function Wall({ title, team, man }: { title: string; team: Team; man?: Man }) {
  const club = `${team.city} ${team.name}`.toUpperCase();
  return (
    <div className="dp-wall" data-man={man ? "" : undefined}>
      <i className="dp-shade" />
      <Walls className="is-line" text={title} sec={30} back />
      <span className="dp-one"><Walls className="is-word" text={title} sec={26} /><span className="dp-club is-l">{club}</span><span className="dp-club is-r">{club}</span><span className="dp-mark"><TeamLogo team={team} size={300} /></span></span>
      {man && <span className="dp-two"><Walls className="is-name" text={man.last} sec={34} /><Walls className="is-tag" text={`${man.pos} #${man.num} ${man.first} ${man.last}`} n={7} sec={30} />
        <span className="dp-frame"><span><TeamLogo team={team} size={330} /></span><img src={portraitUrl(man, team.colors)} alt="" /></span></span>}
      <Lights />
    </div>
  );
}
/** Light on a cut edge, for marks that are pictures and cannot be cut one by one. */
const Lights = () => <svg className="dp-defs" width="0" height="0" aria-hidden="true"><defs><filter id="dp-bevel" x="-4%" y="-4%" width="108%" height="112%" colorInterpolationFilters="sRGB">
  <feMorphology in="SourceAlpha" operator="erode" radius="1" result="e" /><feGaussianBlur in="e" stdDeviation="3" result="b" /><feDiffuseLighting in="b" surfaceScale="7" diffuseConstant="1.25" lightingColor="#fff" result="d"><feDistantLight azimuth="225" elevation="52" /></feDiffuseLighting>
  <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.08" k2=".06" k3="0" k4="0" result="m" /><feSpecularLighting in="b" surfaceScale="7" specularConstant=".7" specularExponent="22" lightingColor="#fff" result="s"><feDistantLight azimuth="225" elevation="40" /></feSpecularLighting>
  <feComposite in="m" in2="s" operator="arithmetic" k1="0" k2="1" k3=".5" k4="0" result="o" /><feComposite in="o" in2="SourceAlpha" operator="in" /></filter>
  <filter id="dp-deep" x="-4%" y="-4%" width="108%" height="112%" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation=".6" result="g" /><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 .5 .3 .55 -.35" result="h0" /><feGaussianBlur in="h0" stdDeviation="6" result="h" /><feDiffuseLighting in="h" surfaceScale="26" diffuseConstant="1.3" lightingColor="#fff" result="d"><feDistantLight azimuth="235" elevation="50" /></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1=".72" k2=".36" k3="0" k4="0" result="m" /><feSpecularLighting in="h" surfaceScale="20" specularConstant=".55" specularExponent="26" lightingColor="#fff" result="s"><feDistantLight azimuth="235" elevation="42" /></feSpecularLighting><feComposite in="m" in2="s" operator="arithmetic" k1="0" k2="1" k3=".5" k4="0" result="o" /><feComposite in="o" in2="SourceAlpha" operator="in" /></filter></defs></svg>;

/** The opening: a tunnel of the night's own words with the league's shield in it, then the hall with the package's. */
export function Tunnel({ day, round, part }: { day: string; round: string | null; /** Only one half of it, inside the longer opening. */ part?: "tunnel" | "hall" }) {
  const words = round ? round.split(" ") : [day, "NIGHT", "PRIMETIME"], small = `${round ?? `${day} NIGHT PRIMETIME`}`;
  return (
    <div className="dp-open" data-part={part} aria-hidden="true">
      <span className="dp-tunnel"><span>{Array.from({ length: 14 }, (_, r) => <span key={r} className="dp-hoop" style={v({ "--r": r })}>{[0, 1, 2, 3].map((k) => <i key={k} style={v({ "--k": k })}><b style={v({ "--n": (r + k) % 3 })}>{`${words.slice((r + k) % words.length).concat(words, words, words).slice(0, 7).join(" ")}`}</b></i>)}</span>)}</span></span>
      <span className="dp-league"><LeagueShield /></span>
      <span className="dp-hall">
        <Walls className="is-hall is-a" text="3D" n={6} sec={8} /><Walls className="is-hall is-b" text="3D" n={6} sec={9} back /><Walls className="is-hall is-c" text="3D" n={6} sec={8} />
        <svg viewBox="0 0 2000 1125" preserveAspectRatio="xMidYMid slice">{[1.19, 1.5, 1.95, 2.55].map((s, i) => <path key={s} pathLength={1} style={v({ "--i": i })} d="M688 266L1000 226 1312 266 1262 802 1000 890 738 802z" transform={`translate(1000 562) scale(${s}) translate(-1000 -562)`} />)}</svg>
        <em className="is-l">{small}</em><em className="is-r">{small}</em>{[0, 1, 2, 3].map((k) => <span key={k} className="dp-tiny" data-k={k}><LeagueShield flat /></span>)}
        <span className="dp-shield"><Plate /></span>
      </span>
      <i className="dp-white" />
    </div>
  );
}

/** Its scorebug. */
export function DeepBug({ wing, foot }: { wing: (x: 0 | 1) => ReactNode; foot: ReactNode }) {
  return <><Lights />{wing(1)}{wing(0)}<span className="d3-shield"><Plate small /></span><div className="d3-foot">{foot}</div></>;
}
export { Lights as Bevel };
