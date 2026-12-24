/**
 * The place behind the menus: one stadium seen from five spots. It is drawn in SVG first, and the live 3D stadium takes
 * over once it is loaded, where the device and the player's settings allow it.
 */
import { memo, useEffect, useRef, useState } from "react";
import type { Team } from "../gmTypes";
import type { StadiumTeam } from "../field3d/look";
import type { LiveBackdrop } from "./liveBackdrop";
import { deviceNow, liveAllowed } from "./stillness";
import { INK, mix, tonesOf } from "./theme";

export type Spot = "midfield" | "tunnel" | "locker" | "high" | "press";
export interface BackdropProps {
  spot: Spot;
  team: Pick<Team, "colors" | "name" | "city" | "abbr">;
  /** Washes the place in another club's colour, for the matchup. */
  against?: { team: Pick<Team, "colors">; side: "left" | "right" } | null;
  /** Championship years. Their banners stay up. */
  banners?: number[];
  /** Names on the lockers. */
  names?: Array<{ name: string; num: number }>;
  /** Allows the live stadium. `team` must then be the whole club. */
  live?: boolean;
  /** Who is on the big screen beside the home club. */
  away?: Team;
  /** Filled in while the live stadium shows: flies the camera down to the kickoff. */
  flight?: { current: (() => Promise<void>) | null };
}

type P = { team: BackdropProps["team"]; deep: string; raise: string; trim: string; solid: string; banners: number[]; names: Array<{ name: string; num: number }> };
const W = 1600, H = 900;

/** Rows of heads in the stands, thinned toward the back. */
function Crowd({ y, h, id, tone }: { y: number; h: number; id: string; tone: string }) {
  return (
    <>
      <defs>
        <pattern id={id} width="46" height="15" patternUnits="userSpaceOnUse">
          {[[4, 6, 0.5], [15, 4, 0.25], [26, 7, 0.6], [37, 5, 0.35], [10, 13, 0.3], [21, 12, 0.5], [32, 13, 0.2], [43, 12, 0.45]].map(([x, cy, o], i) => <circle key={i} cx={x} cy={cy} r="2.5" fill={i % 3 === 0 ? tone : "#8b948f"} opacity={o * 0.55} />)}
        </pattern>
      </defs>
      <rect x="-40" y={y} width={W + 80} height={h} fill={`url(#${id})`} />
    </>
  );
}
function Lights({ y, n = 4, s = 1 }: { y: number; n?: number; s?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = 130 + (i * (W - 260)) / (n - 1);
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <circle r="190" fill="url(#bd-flare)" />
            <rect x="-62" y="-26" width="124" height="44" rx="3" fill="#0a0c0b" stroke="#2c332f" />
            {Array.from({ length: 12 }, (_, k) => <circle key={k} cx={-51 + (k % 6) * 20.4} cy={k < 6 ? -14 : 6} r="7" fill="#f3f7f2" />)}
            <rect x="-4" y="18" width="8" height="190" fill="#121614" />
          </g>
        );
      })}
    </g>
  );
}
const Defs = ({ deep, raise }: { deep: string; raise: string }) => (
  <defs>
    <radialGradient id="bd-flare"><stop offset="0" stopColor="#eef5ee" stopOpacity=".34" /><stop offset=".35" stopColor="#dfe9e2" stopOpacity=".09" /><stop offset="1" stopColor="#dfe9e2" stopOpacity="0" /></radialGradient>
    <linearGradient id="bd-sky" x2="0" y2="1"><stop offset="0" stopColor="#060807" /><stop offset="1" stopColor={deep} /></linearGradient>
    <linearGradient id="bd-turf" x2="0" y2="1"><stop offset="0" stopColor={mix("#2F6B3A", INK, 0.45)} /><stop offset="1" stopColor={mix("#2F6B3A", INK, 0.74)} /></linearGradient>
    <linearGradient id="bd-wall" x2="1"><stop offset="0" stopColor="#0a0d0b" /><stop offset="1" stopColor={raise} /></linearGradient>
  </defs>
);
const Banner = ({ x, y, year, solid, trim }: { x: number; y: number; year: number; solid: string; trim: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0 H92 V146 L46 124 L0 146 Z" fill={solid} stroke={trim} strokeWidth="3" />
    <text x="46" y="50" textAnchor="middle" className="gx-bd-t" fontSize="22" fill="#F2F4F1">Champions</text>
    <text x="46" y="94" textAnchor="middle" className="gx-bd-t" fontSize="44" fill="#F2F4F1">{year}</text>
  </g>
);
/** Newest banners hang nearest the middle, clear of anything drawn on top of them. */
const HANG = [560, 948, 448, 1060, 20, 1488];
const Banners = ({ p, y }: { p: P; y: number }) => <>{p.banners.slice(-6).reverse().map((b, i) => <Banner key={b} year={b} x={HANG[i]} y={y} solid={p.solid} trim={p.trim} />)}</>;

function Midfield(p: P) {
  const vy = 330;
  return (
    <>
      <rect width={W} height={H} fill="url(#bd-sky)" />
      <path d={`M-40 210 Q800 120 1640 210 V${vy + 20} H-40Z`} fill="#0b0e0c" />
      <Crowd y={196} h={vy - 196} id="bd-c1" tone={p.trim} />
      <path d={`M-40 262 Q800 236 1640 262 V276 Q800 250 -40 276Z`} fill={p.solid} />
      <Lights y={88} />
      <Banners p={p} y={206} />
      <rect y={vy} width={W} height={H - vy} fill="url(#bd-turf)" />
      <g stroke="#dfe9e2" opacity=".2">
        {Array.from({ length: 15 }, (_, i) => { const k = i - 7; return <line key={i} x1={800 + k * 74} y1={vy} x2={800 + k * 420} y2={H} strokeWidth={k === 0 ? 7 : 3.4} />; })}
        <line x1="0" y1={vy + 6} x2={W} y2={vy + 6} strokeWidth="6" />
      </g>
      <g transform={`translate(800 ${vy + 300}) scale(1 .4)`}>
        <text textAnchor="middle" className="gx-bd-t" fontSize="430" textLength={Math.min(1500, p.team.name.length * 190)} lengthAdjust="spacingAndGlyphs" fill={p.solid} stroke={p.trim} strokeWidth="9" opacity=".16">{p.team.name}</text>
      </g>
    </>
  );
}
function Tunnel(p: P) {
  return (
    <>
      <rect width={W} height={H} fill="#070908" />
      <g>
        <rect x="610" y="300" width="380" height="250" fill={mix(p.deep, "#dfe9e2", 0.2)} />
        <Crowd y={318} h={92} id="bd-c2" tone={p.trim} />
        <rect x="610" y="430" width="380" height="124" fill={mix("#2F6B3A", INK, 0.18)} />
        {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={700 + i * 50} y1="430" x2={640 + i * 80} y2="554" stroke="#e8efe9" strokeWidth="2.5" opacity=".55" />)}
        <circle cx="800" cy="350" r="330" fill="url(#bd-flare)" />
      </g>
      <path d="M-20 -20 H620 V560 L-20 960Z" fill={mix(p.deep, "#000", 0.35)} />
      <path d="M1620 -20 H980 V560 L1620 960Z" fill={mix(p.deep, "#000", 0.2)} />
      <path d="M-20 -20 H1620 L980 306 H620Z" fill="#0a0c0b" />
      <path d="M620 552 H980 L1620 960 H-20Z" fill="#101412" />
      <path d="M668 552 H932 L1290 960 H310Z" fill={p.solid} opacity=".34" />
      {[0, 1, 2, 3].map((i) => { const k = [0.12, 0.3, 0.52, 0.8][i]; const x1 = 620 - k * 640, x2 = 980 + k * 640, y1 = 306 - k * 326, y2 = 552 + k * 408; return <g key={i} stroke={p.trim} strokeWidth={2 + k * 9} opacity={0.16 + k * 0.1} fill="none"><path d={`M${x1} ${y2} V${y1} H${x2} V${y2}`} /></g>; })}
      <path d="M-20 520 L620 470 V486 L-20 580Z M1620 520 L980 470 V486 L1620 580Z" fill={p.solid} />
      {[430, 1170].map((x, i) => <text key={i} x={x} y={i ? 400 : 400} textAnchor="middle" className="gx-bd-t" fontSize="120" fill={p.trim} opacity=".2" transform={`rotate(${i ? 7 : -7} ${x} 400)`}>{p.team.abbr}</text>)}
      <path d="M760 552 v-74 q0 -22 16 -24 a13 13 0 1 1 14 0 q16 2 16 24 v74Z M822 552 v-66 q0 -20 14 -22 a12 12 0 1 1 13 0 q14 2 14 22 v66Z M708 556 v-80 q0 -22 17 -25 a14 14 0 1 1 15 0 q15 3 15 25 v80Z" fill="#060807" />
    </>
  );
}
function Locker(p: P) {
  const list = p.names.length ? p.names : Array.from({ length: 6 }, () => ({ name: p.team.abbr, num: 0 }));
  const w = 232;
  return (
    <>
      <rect width={W} height={H} fill="url(#bd-sky)" />
      {Array.from({ length: 7 }, (_, i) => {
        const x = i * w - 12, n = list[i % list.length];
        return (
          <g key={i} transform={`translate(${x} 0)`}>
            <rect x="0" y="96" width={w} height="600" fill="#0a0d0b" />
            <rect x="0" y="96" width="14" height="600" fill={p.raise} /><rect x={w - 6} y="96" width="6" height="600" fill={mix(p.raise, "#000", 0.4)} />
            <rect x="14" y="96" width={w - 20} height="64" fill={p.solid} />
            <text x={w / 2 + 4} y="141" textAnchor="middle" className="gx-bd-t" fontSize="36" fill="#F2F4F1">{n.name.slice(0, 13)}</text>
            <path d={`M${w / 2 + 4} 164 L20 420 H${w - 10}Z`} fill="#f2f4f1" opacity=".05" />
            <line x1="14" x2={w - 6} y1="212" y2="212" stroke="#343c37" strokeWidth="6" />
            <path d={`M${w / 2 - 22} 226 Q${w / 2 + 4} 250 ${w / 2 + 30} 226 L${w / 2 + 76} 246 L${w / 2 + 66} 308 L${w / 2 + 50} 304 V470 H${w / 2 - 42} V304 L${w / 2 - 58} 308 L${w / 2 - 68} 246Z`} fill={p.solid} stroke={p.trim} strokeWidth="3" />
            {n.num > 0 && <text x={w / 2 + 4} y="398" textAnchor="middle" className="gx-bd-t" fontSize="98" fill="#F2F4F1" opacity=".85">{n.num}</text>}
            <rect x="14" y="560" width={w - 20} height="12" fill={p.raise} />
          </g>
        );
      })}
      <rect y="0" width={W} height="96" fill="#070908" /><rect y="88" width={W} height="8" fill={p.trim} opacity=".5" />
      <rect y="690" width={W} height="210" fill="#0c100e" />
      <rect x="120" y="640" width="1360" height="26" rx="4" fill="#3b3329" /><rect x="200" y="666" width="20" height="90" fill="#1c1813" /><rect x="1380" y="666" width="20" height="90" fill="#1c1813" />
      <path d="M0 690 H1600 V740 H0Z" fill={p.solid} opacity=".12" />
    </>
  );
}
function High(p: P) {
  const cx = 800, cy = 500;
  return (
    <>
      <rect width={W} height={H} fill="#070908" />
      <ellipse cx={cx} cy={cy} rx="830" ry="430" fill={mix(p.deep, "#000", 0.2)} />
      {[790, 716, 642, 568].map((r, i) => <ellipse key={r} cx={cx} cy={cy} rx={r} ry={r * 0.5} fill={i % 2 ? "#0d110f" : "#131815"} stroke={i === 1 ? p.solid : "#1f2723"} strokeWidth={i === 1 ? 15 : 3} />)}
      <clipPath id="bd-bowl"><path clipRule="evenodd" d={`M${cx - 780} ${cy} a780 390 0 1 0 1560 0 a780 390 0 1 0 -1560 0 M${cx - 550} ${cy} a550 275 0 1 1 1100 0 a550 275 0 1 1 -1100 0`} /></clipPath>
      <g clipPath="url(#bd-bowl)"><Crowd y={100} h={790} id="bd-c3" tone={p.trim} /></g>
      <path d="M440 400 H1160 L1250 610 H350Z" fill={mix("#2F6B3A", INK, 0.4)} />
      <path d="M440 400 H520 L450 610 H350Z M1080 400 H1160 L1250 610 H1150Z" fill={p.solid} />
      <g stroke="#e8efe9" opacity=".5">{Array.from({ length: 9 }, (_, i) => <line key={i} x1={520 + i * 70} y1="400" x2={450 + i * 87.5} y2="610" strokeWidth="2.4" />)}</g>
      <g transform="translate(800 505) scale(1 .52)"><circle r="62" fill={p.solid} stroke={p.trim} strokeWidth="6" /><text textAnchor="middle" y="24" className="gx-bd-t" fontSize="68" fill="#F2F4F1">{p.team.abbr}</text></g>
      <g transform="translate(560 86)"><rect width="480" height="150" fill="#050706" stroke="#38423c" strokeWidth="5" /><rect x="12" y="12" width="456" height="126" fill={p.solid} opacity=".55" /><text x="240" y="98" textAnchor="middle" className="gx-bd-t" fontSize="74" fill="#F2F4F1" opacity=".8">{p.team.name}</text></g>
      {[[150, 250], [1450, 250], [110, 700], [1490, 700]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><circle r="240" fill="url(#bd-flare)" />{[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={-34 + k * 17} r="6.5" fill="#f3f7f2" />)}</g>)}
      <Banners p={p} y={250} />
    </>
  );
}
function Press(p: P) {
  return (
    <>
      <rect width={W} height={H} fill="#0a0d0b" />
      <path d="M0 130 H1600 V520 H0Z" fill={mix(p.deep, "#000", 0.25)} />
      <Crowd y={134} h={220} id="bd-c4" tone={p.trim} />
      <rect y="250" width={W} height="12" fill={p.solid} />
      <path d="M300 356 H1300 L1560 620 H40Z" fill={mix("#2F6B3A", INK, 0.42)} />
      <g stroke="#e8efe9" opacity=".42">{Array.from({ length: 11 }, (_, i) => <line key={i} x1={300 + i * 100} y1="356" x2={40 + i * 152} y2="620" strokeWidth="2.6" />)}</g>
      <path d="M300 356 H400 L192 620 H40Z M1200 356 H1300 L1560 620 H1408Z" fill={p.solid} />
      <Lights y={176} n={3} s={0.62} />
      <rect width={W} height="110" fill="#060807" /><rect y="106" width={W} height="10" fill="#262e2a" />
      {[-6, 392, 794, 1196, 1592].map((x) => <rect key={x} x={x} y="110" width="16" height="520" fill="#101513" stroke="#2a322e" />)}
      <path d="M0 610 H1600 V900 H0Z" fill="#0d110f" /><path d="M0 604 H1600 V626 H0Z" fill={mix(p.raise, "#000", 0.2)} />
      {[230, 700, 1130].map((x, i) => <g key={x} transform={`translate(${x} 520)`}><rect width="230" height="128" rx="6" fill="#050706" stroke="#333c37" strokeWidth="4" /><rect x="10" y="10" width="210" height="102" fill={i === 1 ? mix("#2F6B3A", INK, 0.5) : p.solid} opacity=".5" />{i === 1 ? <path d="M60 90 L90 60 L130 74 L176 34" stroke="#FAD63C" strokeWidth="4" fill="none" opacity=".7" /> : [0, 1, 2, 3].map((k) => <rect key={k} x="24" y={26 + k * 20} width={150 - k * 22} height="7" fill="#F2F4F1" opacity=".3" />)}<rect x="96" y="128" width="38" height="20" fill="#0a0d0b" /></g>)}
    </>
  );
}
const VIEW: Record<Spot, (p: P) => React.JSX.Element> = { midfield: Midfield, tunnel: Tunnel, locker: Locker, high: High, press: Press };

const Still = memo(function Still({ spot, p }: { spot: Spot; p: P }) {
  const View = VIEW[spot];
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Defs deep={p.deep} raise={p.raise} /><View {...p} /></svg>;
});

const ORDER: Spot[] = ["midfield", "tunnel", "locker", "high", "press"];

/**
 * Hangs the live stadium over the drawn one. The drawing stays until the first live picture is ready, and comes back
 * if the graphics card gives up. Returns the box to draw in and whether the live picture is showing.
 */
function useLive({ spot, team, live, away, banners, names, flight }: BackdropProps) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<LiveBackdrop | null>(null);
  const now = useRef({ spot, names, banners, away });
  now.current = { spot, names, banners, away };
  const [on, setOn] = useState(false);
  const club = live ? (team as StadiumTeam & { dome?: boolean }) : null;
  // A stadium that was redesigned is built again on the way to the next screen, not at every change.
  const plan = JSON.stringify([club?.arena, club?.dome]), latest = useRef(plan);
  latest.current = plan;
  const [built, setBuilt] = useState(plan);
  useEffect(() => { setBuilt(latest.current); }, [spot]);
  useEffect(() => {
    const host = box.current;
    if (!club || !host || !liveAllowed(deviceNow())) return;
    let gone = false;
    let made: LiveBackdrop | null = null;
    const drop = () => {
      if (!made) return;
      const x = made;
      made = null;
      stage.current = null;
      if (flight) flight.current = null;
      x.dispose();
      x.canvas.remove();
    };
    const start = async () => {
      try {
        const m = await import("./liveBackdrop");
        if (gone) return;
        const canvas = document.createElement("canvas");
        host.appendChild(canvas);
        const o = now.current;
        made = new m.LiveBackdrop(canvas, {
          home: club, away: o.away, spot: o.spot, names: o.names ?? [], banners: o.banners ?? [],
          onReady: () => { if (gone || !made) return; setOn(true); if (flight) flight.current = () => made?.fly() ?? Promise.resolve(); },
          onLost: () => { setOn(false); window.setTimeout(drop, 0); },
        });
        stage.current = made;
        made.goTo(now.current.spot);
      } catch { host.replaceChildren(); /* the drawn stadium is still there */ }
    };
    // After the screen itself has painted and settled.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => void start(), { timeout: 1500 }) : window.setTimeout(() => void start(), 400);
    return () => {
      gone = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
      drop();
      setOn(false);
    };
    // The stage lives as long as this club's menus do; everything else is passed on below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [club?.id, live, built]);
  useEffect(() => { stage.current?.goTo(spot); }, [spot]);
  const plates = names?.map((n) => n.name + n.num).join(), hung = banners?.join();
  useEffect(() => { stage.current?.setNames(now.current.names ?? []); }, [plates]);
  useEffect(() => { stage.current?.setBanners(now.current.banners ?? []); }, [hung]);
  return { box, on };
}

export function Backdrop(props: BackdropProps) {
  const { spot, team, against, banners = [], names = [] } = props;
  const { box, on } = useLive(props);
  const t = tonesOf(team);
  const p: P = { team, deep: t.deep, raise: t.raise, trim: t.trim, solid: t.solid, banners, names };
  const sig = `${team.abbr}${team.colors.join()}${banners.join()}${names.map((n) => n.name + n.num).join()}`;
  const kept = useRef<{ sig: string; p: P }>({ sig, p });
  if (kept.current.sig !== sig) kept.current = { sig, p };
  const [was, setWas] = useState<Spot | null>(null);
  const last = useRef(spot);
  const dir = Math.sign(ORDER.indexOf(spot) - ORDER.indexOf(last.current)) || 1;
  useEffect(() => {
    if (last.current === spot) return;
    setWas(last.current);
    last.current = spot;
    const id = window.setTimeout(() => setWas(null), 720);
    return () => window.clearTimeout(id);
  }, [spot]);
  return (
    <div className="gx-backdrop" data-spot={spot} data-live={on || undefined} aria-hidden="true">
      {was && was !== spot && !on && <div key={`${was}-out`} className="gx-bd is-out" style={{ "--dir": dir } as React.CSSProperties}><Still spot={was} p={kept.current.p} /></div>}
      <div key={spot} className={`gx-bd is-drawn${was && !on ? " is-in" : ""}`} style={{ "--dir": dir } as React.CSSProperties}><Still spot={spot} p={kept.current.p} /></div>
      <div className="gx-bd-live" ref={box} />
      <div className="gx-bd-wash" style={{ opacity: against ? 1 : 0, "--l": against ? (against.side === "left" ? tonesOf(against.team).solid : t.solid) : "transparent", "--r": against ? (against.side === "right" ? tonesOf(against.team).solid : t.solid) : "transparent" } as React.CSSProperties} />
      <div className="gx-bd-shade" />
    </div>
  );
}
