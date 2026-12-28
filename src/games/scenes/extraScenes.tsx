import type { ReactNode } from "react";

/** The two scenes that never had a drawing: UPCYCLE's yard and the builder's desk. Cut into parts by scripts/bake-scenes.mjs. */
const INK = "#120c09";

function Gear({ x, y, r, teeth, fill, hole, cls }: { x: number; y: number; r: number; teeth: number; fill: string; hole: string; cls: string }) {
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, w = Math.PI / teeth;
    for (const [da, k] of [[-0.95, 0.82], [-0.5, 1], [0.5, 1], [0.95, 0.82]] as const) pts.push(`${(x + Math.cos(a + da * w) * r * k).toFixed(1)},${(y + Math.sin(a + da * w) * r * k).toFixed(1)}`);
  }
  return (
    <g className={cls}>
      <polygon points={pts.join(" ")} fill={fill} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <circle cx={x} cy={y} r={r * 0.56} fill={hole} stroke={INK} strokeWidth="5" />
      {[0, 1, 2, 3].map((i) => <line key={i} x1={x + Math.cos((i * Math.PI) / 4) * r * 0.6} y1={y + Math.sin((i * Math.PI) / 4) * r * 0.6} x2={x - Math.cos((i * Math.PI) / 4) * r * 0.6} y2={y - Math.sin((i * Math.PI) / 4) * r * 0.6} stroke={fill} strokeWidth={r * 0.13} />)}
      <circle cx={x} cy={y} r={r * 0.2} fill={INK} />
    </g>
  );
}

/** A yard at night in the rain: the tower of floors going up, a crane, a belt of finds, one good lamp. */
export function UpcycleScene({ light }: { light: boolean }): ReactNode {
  const sky = light ? ["#a9bccb", "#e9d2b1"] : ["#0d1524", "#3a2b2c"], far = light ? "#7f93a4" : "#182236", mid = light ? "#5f6f7e" : "#1c2433";
  const floors = ["#c8955a", "#d8743f", "#5fae8f", "#5b8fd0", "#a070d0", "#e0b04a"];
  return (
    <>
      <svg className="gs-fill" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="uxs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
          <linearGradient id="uxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light ? "#8d6f52" : "#4a3423"} /><stop offset="1" stopColor={light ? "#6b4f37" : "#1c130d"} /></linearGradient>
          <radialGradient id="uxl"><stop offset="0" stopColor="#ffd88a" stopOpacity=".75" /><stop offset="1" stopColor="#ffd88a" stopOpacity="0" /></radialGradient>
          <pattern id="uxb" width="64" height="32" patternUnits="userSpaceOnUse"><path d="M0 0H64M0 16H64M0 32H64M16 0V16M48 16V32" stroke="#000" strokeOpacity=".22" strokeWidth="2.5" fill="none" /></pattern>
        </defs>
        <rect width="1600" height="900" fill="url(#uxs)" />
        {/* far: roofs and chimneys */}
        <path d="M0 520V360H90V300H130V360H250V420H330V250H372V420H470V340H610V400H700V280H742V400H860V330H1000V390H1110V350H1240V400H1380V310H1430V400H1600V640H0Z" fill={far} />
        {Array.from({ length: 34 }, (_, i) => <rect key={i} x={(i * 173) % 1560 + 14} y={430 + ((i * 47) % 130)} width="12" height="16" fill="#ffd27a" opacity={0.2 + ((i * 7) % 5) * 0.13} />)}
        <path d="M0 640V500H180V450H380V520H540V640Z" fill={mid} />
        <path d="M0 640V500H180V450H380V520H540V640Z" fill="url(#uxb)" />
        {/* the tower: one floor for each industry, and it is not finished */}
        <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
          {floors.map((c, i) => {
            const y = 640 - i * 88, x = 1010 + i * 9, w = 330 - i * 18;
            return (
              <g key={c}>
                <rect x={x} y={y} width={w} height="84" fill={`color-mix(in oklab, ${c} ${light ? 78 : 58}%, ${light ? "#d8cfc4" : "#0f131c"})`} />
                <rect x={x - 10} y={y - 6} width={w + 20} height="13" fill={mid} />
                {Array.from({ length: 4 }, (_, k) => <rect key={k} x={x + 24 + (k * (w - 48)) / 4} y={y + 26} width={(w - 48) / 4 - 14} height="38" fill={(i * 3 + k) % 4 ? "#ffdc8a" : "#2a2f3a"} strokeWidth="4" />)}
              </g>
            );
          })}
          <path d="M1075 194V130M1130 194V104M1185 194V104M1240 194V130M1075 130H1240M1075 194L1130 130M1130 194L1185 130M1185 194L1240 130" fill="none" stroke={mid} strokeWidth="9" />
        </g>
        <rect y="724" width="1600" height="176" fill="url(#uxg)" />
        <line x1="0" y1="724" x2="1600" y2="724" stroke={INK} strokeWidth="6" />
        <ellipse cx="520" cy="800" rx="430" ry="76" fill="url(#uxl)" />
        <ellipse cx="1240" cy="850" rx="170" ry="19" fill="#9fb6cc" opacity=".22" />
        <ellipse cx="760" cy="868" rx="120" ry="14" fill="#9fb6cc" opacity=".2" />
        {/* the belt */}
        <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
          {[640, 860, 1080, 1300, 1520].map((x) => <path key={x} d={`M${x} 762L${x - 22} 850M${x} 762L${x + 22} 850`} stroke={mid} strokeWidth="13" />)}
          <rect x="560" y="732" width="1100" height="40" rx="20" fill="#2c313c" />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={584 + i * 80} cy="752" r="11" fill="#8a93a3" strokeWidth="4" />)}
        </g>
      </svg>
      <svg className="gs-fill ux-smoke" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {[[110, 230, 60], [170, 170, 76], [260, 120, 92], [350, 190, 56], [420, 130, 80], [730, 200, 58], [800, 130, 82], [920, 90, 96], [1410, 220, 60], [1480, 150, 84]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={light ? "#ffffff" : "#8b96aa"} opacity={light ? 0.42 : 0.17} style={{ filter: "blur(22px)" }} />)}
      </svg>
      <svg className="gs-fill" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <Gear cls="ux-gear" x={905} y={600} r={92} teeth={12} fill="#b9793d" hole={light ? "#efe2cf" : "#241a14"} />
        <Gear cls="ux-gear" x={790} y={672} r={62} teeth={9} fill="#8b95a6" hole={light ? "#efe2cf" : "#241a14"} />
        <Gear cls="ux-gear" x={1420} y={630} r={84} teeth={11} fill="#5f8f7c" hole={light ? "#efe2cf" : "#241a14"} />
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <g className="ux-load"><rect x="640" y="672" width="58" height="60" fill="#b9793d" /><path d="M640 672L698 732M698 672L640 732" fill="none" /></g>
          <g className="ux-load"><path d="M860 732V684Q860 672 872 672H904Q916 672 916 684V732Z" fill="#c3cad6" /><path d="M860 692H916M860 712H916" fill="none" /></g>
          <g className="ux-load"><circle cx="1110" cy="702" r="29" fill="#e0b04a" /><path d="M1110 684V720M1098 692H1118Q1124 700 1110 702Q1096 706 1102 712H1122" fill="none" /></g>
          <g className="ux-load"><path d="M1330 732L1342 664H1392L1404 732Z" fill="#5b8fd0" /><circle cx="1367" cy="700" r="13" fill="#d7ecff" /></g>
          <g className="ux-crane">
            <path d="M1180 60V250" stroke="#b7bfcc" strokeWidth="7" fill="none" />
            <path d="M1150 250H1210L1202 282H1158Z" fill="#d8743f" />
            <path d="M1160 282Q1128 312 1146 346M1200 282Q1232 312 1214 346" fill="none" stroke="#b7bfcc" strokeWidth="13" strokeLinecap="round" />
            <rect x="1146" y="330" width="68" height="60" rx="6" fill="#5fae8f" /><path d="M1158 352H1202M1158 368H1190" stroke="#e8fff5" fill="none" />
          </g>
          <path d="M880 60H1560M880 30H1560M880 60L920 30L960 60L1000 30L1040 60L1080 30L1120 60L1160 30L1200 60L1240 30L1280 60L1320 30L1360 60L1400 30L1440 60L1480 30L1520 60L1560 30" fill="none" stroke="#d6a03c" strokeWidth="7" />
        </g>
        <g className="ux-lamp">
          <path d="M520 0V320" stroke="#0c0f15" strokeWidth="8" />
          <path d="M508 372L190 800H850L532 372Z" fill="#ffdf9a" opacity=".2" />
          <path d="M452 372Q520 262 588 372Z" fill="#20252f" stroke={INK} strokeWidth="6" />
          <ellipse cx="520" cy="372" rx="58" ry="11" fill="#fff0c4" />
        </g>
      </svg>
      <div className="gs-vig" />
    </>
  );
}

/** A desk from above: a plan on graph paper, the pieces of a game coming together, tools and gears. */
export function BuildScene({ light }: { light: boolean }): ReactNode {
  const paper = light ? "#dfe9fb" : "#16243f", rule = light ? "#8fabd8" : "#3a5688", pen = light ? "#2c55a0" : "#bcd4ff", desk = light ? "#f3d9d0" : "#2b1822";
  const grid = (n: number, horizontal: boolean) => Array.from({ length: n }, (_, i) => (horizontal ? <line key={i} x1="420" x2="1560" y1={90 + i * 40} y2={90 + i * 40} /> : <line key={i} y1="70" y2="850" x1={440 + i * 40} x2={440 + i * 40} />));
  return (
    <>
      <svg className="gs-fill" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill={desk} />
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${i * 104 + 40}Q400 ${i * 104 + 20} 800 ${i * 104 + 44}T1600 ${i * 104 + 36}`} fill="none" stroke="#000" strokeOpacity={light ? 0.07 : 0.2} strokeWidth="4" />)}
        <g transform="rotate(-3 990 460)">
          <rect x="432" y="86" width="1140" height="780" rx="10" fill="#000" opacity=".28" />
          <rect x="420" y="70" width="1140" height="780" rx="10" fill={paper} />
          <g stroke={rule} strokeWidth="1.6" opacity=".6">{grid(19, true)}{grid(28, false)}</g>
          <rect x="450" y="100" width="1080" height="720" fill="none" stroke={pen} strokeWidth="3" opacity=".5" />
          <text x="1500" y="800" textAnchor="end" fontSize="26" fontWeight="700" fill={pen} opacity=".7" style={{ fontFamily: "system-ui, sans-serif" }}>MY GAME, SHEET 1</text>
        </g>
        <g fill="none" stroke={pen} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-3 990 460)">
          <path className="bx-line" d="M560 190H940V430H560ZM560 270H940M560 350H940M655 190V430M750 190V430M845 190V430" />
          <path className="bx-line" d="M1080 240Q1140 170 1210 240T1340 240T1470 230" />
          <path className="bx-line" d="M600 640Q700 540 800 640T990 610M960 590L992 610L966 640" />
          <path className="bx-line" d="M1160 660a70 70 0 1 0 140 0a70 70 0 1 0-140 0M1230 560V590M1230 730V760M1130 660H1160M1300 660H1330" />
        </g>
        <Gear cls="bx-gear" x={1500} y={150} r={96} teeth={12} fill={light ? "#e88fae" : "#a8486c"} hole={desk} />
        <Gear cls="bx-gear" x={1404} y={56} r={58} teeth={9} fill={light ? "#f2b36b" : "#a8713a"} hole={desk} />
        <g stroke="#0c0f18" strokeWidth="6" strokeLinejoin="round">
          <g className="bx-block"><rect x="920" y="300" width="150" height="104" rx="12" fill="#3f6fe0" /><text x="995" y="371" textAnchor="middle" fontSize="52" fontWeight="800" fill="#ffe08a" stroke="none" style={{ fontFamily: "system-ui, sans-serif" }}>200</text></g>
          <g className="bx-block"><rect x="1200" y="360" width="112" height="154" rx="14" fill="#ffb454" /><text x="1256" y="466" textAnchor="middle" fontSize="92" fontWeight="900" fill="#23180a" stroke="none" style={{ fontFamily: "system-ui, sans-serif" }}>?</text></g>
          <g className="bx-block"><path d="M1010 520h64a22 22 0 1 1 40 0h56v64a22 22 0 1 0 0 40v56h-160v-56a22 22 0 1 1 0-40Z" fill="#f06a9a" /></g>
          <g className="bx-block"><circle cx="1420" cy="560" r="62" fill="#35c08a" /><path d="M1398 526L1456 560L1398 594Z" fill="#fff" /></g>
        </g>
        <g stroke="#0c0f18" strokeWidth="6" strokeLinejoin="round">
          <g className="bx-tool"><path d="M1290 770L1480 660L1500 694L1310 804L1268 806Z" fill="#ffd54a" /><path d="M1290 770L1310 804L1268 806Z" fill="#f5deb0" /><path d="M1458 673L1480 660L1500 694L1478 707Z" fill="#ff8fb4" /></g>
          <g className="bx-tool"><path d="M790 780L1060 742L1066 786L796 824Z" fill={light ? "#fff" : "#dfe6f2"} />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${812 + i * 21} ${777 - i * 3}l2 ${i % 3 ? 12 : 22}`} strokeWidth="3" fill="none" />)}</g>
        </g>
      </svg>
      <div className="gs-vig" />
    </>
  );
}
