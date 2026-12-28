import { useEffect, useState, type ReactNode } from "react";
import "./tidewaterVista.css";

/**
 * The Tidewater backdrop: five painted waters in the Flat Ink style that crossfade one into the next with a
 * slow push-in. Used behind the game page in the launcher and behind the save-slot screen. Every scene is a
 * 1600x900 SVG drawn with `slice`, so it always covers the full screen with no bars on any aspect ratio.
 * Only transform and opacity animate. Reduced motion shows the first scene, still.
 */
const INK = "#14202e";
const SW = 5;
const HOLD_MS = 9000;

interface Vista {
  id: string;
  name: string;
  draw: () => ReactNode;
}

const fishPath = (x: number, y: number, s: number, body: string, fin: string, flip = false) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={INK} strokeWidth={SW / s} strokeLinejoin="round">
    <path d="M-30 0 L-46 -14 L-42 0 L-46 14 Z" fill={fin} />
    <ellipse cx="0" cy="0" rx="32" ry="17" fill={body} />
    <path d="M-20 8 Q0 18 24 8" fill="none" strokeWidth={2 / s} opacity=".5" />
    <circle cx="18" cy="-4" r="4.5" fill="#fff" />
    <circle cx="19" cy="-4" r="2.2" fill={INK} stroke="none" />
  </g>
);

const VISTAS: Vista[] = [
  {
    id: "harbour",
    name: "Saltbell Coast · dawn",
    draw: () => (
      <>
        <defs>
          <linearGradient id="v1s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fc3dc" /><stop offset="1" stopColor="#f6dcb4" /></linearGradient>
          <linearGradient id="v1w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f8fb5" /><stop offset="1" stopColor="#0e2f4c" /></linearGradient>
        </defs>
        <rect width="1600" height="560" fill="url(#v1s)" />
        <circle cx="1180" cy="430" r="70" fill="#ffd56b" stroke={INK} strokeWidth={SW} />
        <g className="twv-drift-slow"><path d="M200 180 h140 a30 30 0 0 0 -40 -40 a44 44 0 0 0 -80 10 a28 28 0 0 0 -20 30 Z M980 120 h120 a26 26 0 0 0 -34 -34 a38 38 0 0 0 -70 8 a24 24 0 0 0 -16 26 Z" fill="#fbf6ea" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /></g>
        <g className="twv-gulls" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M600 260 q14 -14 28 0 q14 -14 28 0" /><path d="M700 220 q10 -10 20 0 q10 -10 20 0" /></g>
        <path d="M0 560 Q140 470 300 540 Q420 450 600 530 Q760 480 900 545 Q1080 470 1240 540 Q1420 490 1600 530 V560 H0Z" fill="#35586b" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
          <path d="M1390 540 L1404 380 H1446 L1460 540Z" fill="#fbf6ea" />
          <path d="M1397 470 H1453 L1450 500 H1400Z" fill="#e0533d" />
          <rect x="1398" y="352" width="54" height="28" rx="4" fill="#ffd56b" />
          <path d="M1392 352 L1425 322 L1458 352Z" fill="#e0533d" />
        </g>
        <rect y="560" width="1600" height="340" fill="url(#v1w)" />
        <line x1="0" y1="560" x2="1600" y2="560" stroke={INK} strokeWidth={SW} />
        <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
          {[90, 230, 370].map((x) => <rect key={x} x={x} y="620" width="26" height="300" fill="#7a5a3a" />)}
          <rect x="-20" y="590" width="470" height="36" rx="4" fill="#a27a4b" />
          <rect x="300" y="548" width="44" height="42" rx="6" fill="#4b6aa0" />
          <path d="M330 548 Q520 380 760 470" fill="none" strokeWidth="6" />
        </g>
        <path d="M760 470 Q790 560 800 600" fill="none" stroke="#fbf6ea" strokeWidth="2" />
        <g className="twv-bob" stroke={INK} strokeWidth="4"><circle cx="800" cy="606" r="13" fill="#fbf6ea" /><path d="M787 606 A13 13 0 0 1 813 606Z" fill="#e0533d" /></g>
        <g className="twv-swim-r">{fishPath(-200, 760, 1.4, "#3cc3cf", "#f2c14e")}</g>
      </>
    ),
  },
  {
    id: "reef",
    name: "Sunglass Reef · noon",
    draw: () => (
      <>
        <defs>
          <linearGradient id="v2w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5fd6d8" /><stop offset="1" stopColor="#0f5f7d" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#v2w)" />
        <g className="twv-rays" fill="#ffffff" opacity=".12"><path d="M300 0 L420 0 L260 900 L120 900Z" /><path d="M820 0 L900 0 L760 900 L640 900Z" /><path d="M1260 0 L1360 0 L1240 900 L1100 900Z" /></g>
        <path d="M0 780 Q200 730 420 770 Q700 720 980 770 Q1260 730 1600 760 V900 H0Z" fill="#e6d3a3" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <g stroke={INK} strokeWidth={SW} strokeLinejoin="round" strokeLinecap="round">
          <path d="M160 790 V640 M160 700 Q120 680 110 620 M160 670 Q210 650 220 590" fill="none" stroke="#f27a8a" strokeWidth="22" />
          <path d="M160 790 V640 M160 700 Q120 680 110 620 M160 670 Q210 650 220 590" fill="none" stroke={INK} strokeWidth="2" opacity="0" />
          <ellipse cx="520" cy="770" rx="90" ry="50" fill="#ff9a6b" />
          <path d="M440 760 q80 -60 160 0" fill="none" />
          <path d="M1240 780 C1230 680 1200 640 1180 600 M1240 780 C1260 690 1300 650 1320 610 M1240 780 C1240 700 1250 660 1250 620" fill="none" stroke="#b07bff" strokeWidth="18" />
          <circle cx="1420" cy="760" r="46" fill="#4fc38a" />
        </g>
        <g className="twv-sway"><path d="M900 790 Q880 700 910 620 Q930 560 900 500" fill="none" stroke="#3f7a3a" strokeWidth="16" strokeLinecap="round" /><path d="M960 790 Q980 720 950 660" fill="none" stroke="#4f9a4a" strokeWidth="14" strokeLinecap="round" /></g>
        <g className="twv-swim-r">{fishPath(-200, 360, 1.6, "#f28a2e", "#ffffff")}{fishPath(-380, 420, 1.1, "#2f6fe0", "#f5d84a")}</g>
        <g className="twv-swim-l">{fishPath(1900, 560, 1.3, "#ff7ad9", "#6fd8ff", true)}{fishPath(2080, 500, 0.9, "#4fc3a1", "#f4a6c8", true)}</g>
        <g className="twv-bubbles" fill="none" stroke="#ffffff" strokeWidth="3" opacity=".7">{[300, 700, 1100, 1450].map((x, i) => <circle key={x} cx={x} cy={700 - i * 40} r={8 + (i % 2) * 5} />)}</g>
      </>
    ),
  },
  {
    id: "frost",
    name: "Hollowfrost Lake · aurora",
    draw: () => (
      <>
        <defs>
          <linearGradient id="v3s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d1433" /><stop offset="1" stopColor="#2a3b66" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#v3s)" />
        <g fill="#fff">{Array.from({ length: 50 }, (_, i) => <rect key={i} x={(i * 337) % 1600} y={(i * 131) % 420} width="3" height="3" opacity={0.4 + (i % 3) * 0.2} />)}</g>
        <g className="twv-aurora" fill="none" strokeLinecap="round">
          <path d="M-100 200 Q300 120 600 220 T1300 180 T1800 220" stroke="#59f2c2" strokeWidth="46" opacity=".35" />
          <path d="M-100 270 Q350 190 700 280 T1400 240 T1800 280" stroke="#b07bff" strokeWidth="30" opacity=".28" />
        </g>
        <circle cx="1260" cy="160" r="46" fill="#f4f1de" stroke={INK} strokeWidth={SW} />
        <path d="M0 560 L180 420 L300 520 L460 380 L640 540 L820 440 L1000 560 L1200 400 L1400 540 L1600 450 V600 H0Z" fill="#cfe3f5" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <rect y="590" width="1600" height="310" fill="#e9f2fb" />
        <line x1="0" y1="590" x2="1600" y2="590" stroke={INK} strokeWidth={SW} />
        <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
          <path d="M240 700 L340 560 L440 700 Z" fill="#e0533d" />
          <path d="M318 700 L340 640 L362 700Z" fill="#14202e" />
          <ellipse cx="760" cy="720" rx="90" ry="26" fill="#2b4f74" />
          <path d="M700 520 Q740 600 760 716" fill="none" stroke="#fbf6ea" strokeWidth="2" />
          <path d="M520 700 Q620 470 700 520" fill="none" strokeWidth="6" />
        </g>
        <g className="twv-snow" fill="#fff">{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 211) % 1600} cy={(i * 97) % 900} r={2 + (i % 3)} />)}</g>
      </>
    ),
  },
  {
    id: "abyss",
    name: "Lantern Abyss · no sun",
    draw: () => (
      <>
        <defs>
          <linearGradient id="v4w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24306b" /><stop offset="1" stopColor="#05071a" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#v4w)" />
        <g className="twv-motes" fill="#8affff">{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i * 389) % 1600} cy={(i * 173) % 900} r={i % 5 === 0 ? 4 : 2} opacity={0.3 + (i % 4) * 0.15} />)}</g>
        <path d="M0 820 Q260 760 520 810 Q860 740 1180 800 Q1400 770 1600 790 V900 H0Z" fill="#141a3a" stroke={INK} strokeWidth={SW} />
        <g className="twv-lurk">
          <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
            <path d="M1060 460 Q1120 330 1220 350" fill="none" />
            <circle cx="1226" cy="352" r="18" fill="#fff07a" />
            <path d="M880 520 L820 470 L830 520 L820 570Z" fill="#3a2f4f" />
            <ellipse cx="980" cy="520" rx="130" ry="100" fill="#3a2f4f" />
            <path d="M1010 560 Q1070 540 1100 550" fill="none" />
            <path d="M1020 556 l8 -18 l8 16 l8 -18 l8 16 l8 -18 l8 16" fill="#fff" strokeWidth="2" />
            <circle cx="1040" cy="480" r="16" fill="#fff" />
            <circle cx="1043" cy="480" r="8" fill={INK} stroke="none" />
          </g>
        </g>
        <g className="twv-swim-r">{fishPath(-200, 300, 0.9, "#2c3f7a", "#7ff5ff")}{fishPath(-320, 340, 0.7, "#2c3f7a", "#7ff5ff")}{fishPath(-260, 380, 0.8, "#2c3f7a", "#7ff5ff")}</g>
      </>
    ),
  },
  {
    id: "sky",
    name: "Cloudharbor · above the clouds",
    draw: () => (
      <>
        <defs>
          <linearGradient id="v5s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9d8ff" /><stop offset="1" stopColor="#fde7f3" /></linearGradient>
          <linearGradient id="v5w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9ec9f5" /><stop offset="1" stopColor="#5b6fc4" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#v5s)" />
        <g className="twv-drift-slow" fill="#ffffff" stroke={INK} strokeWidth={SW} strokeLinejoin="round">
          <path d="M80 760 h360 a60 60 0 0 0 -70 -80 a90 90 0 0 0 -170 10 a60 60 0 0 0 -120 70 Z" />
          <path d="M1150 820 h400 a60 60 0 0 0 -80 -80 a100 100 0 0 0 -180 0 a60 60 0 0 0 -140 80 Z" />
          <path d="M260 220 h200 a40 40 0 0 0 -50 -50 a60 60 0 0 0 -110 10 a40 40 0 0 0 -40 40 Z" />
        </g>
        <g className="twv-float">
          <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
            <path d="M520 470 Q800 420 1080 470 L960 640 Q800 720 640 640 Z" fill="#a27a4b" />
            <path d="M560 470 Q800 440 1040 470 L1010 500 Q800 540 590 500Z" fill="#4fc38a" />
            <ellipse cx="800" cy="478" rx="200" ry="24" fill="url(#v5w)" />
            <path d="M700 640 L690 700 M820 690 L812 760 M900 650 L896 700" fill="none" stroke="#7a5a3a" strokeWidth="8" />
          </g>
          {fishPath(820, 380, 1.2, "#ffffff", "#ffd56b")}
        </g>
        <g fill="#ffe27a" stroke={INK} strokeWidth="3">{[[300, 120], [1350, 200], [1100, 90], [700, 160]].map(([x, y], i) => <path key={i} className="twv-twinkle" d={`M${x} ${y - 14} L${x + 4} ${y - 4} L${x + 14} ${y} L${x + 4} ${y + 4} L${x} ${y + 14} L${x - 4} ${y + 4} L${x - 14} ${y} L${x - 4} ${y - 4}Z`} />)}</g>
      </>
    ),
  },
];

export function TidewaterVista({ caption = false, className = "", scene }: { caption?: boolean; className?: string; /** Pins one water; otherwise they take turns. */ scene?: string }) {
  const [turn, setI] = useState(0);
  const i = scene ? Math.max(0, VISTAS.findIndex((v) => v.id === scene)) : turn;
  useEffect(() => {
    if (scene || typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % VISTAS.length), HOLD_MS);
    return () => window.clearInterval(id);
  }, [scene]);
  return (
    <div className={`twv ${className}`} aria-hidden="true">
      {VISTAS.map((v, k) => (
        <svg key={v.id} className="twv-scene" data-on={k === i || undefined} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          {v.draw()}
        </svg>
      ))}
      {caption && (
        <div className="twv-caption">
          <span>{VISTAS[i].name}</span>
          <span className="twv-dots">{VISTAS.map((v, k) => <i key={v.id} data-on={k === i || undefined} />)}</span>
        </div>
      )}
    </div>
  );
}
