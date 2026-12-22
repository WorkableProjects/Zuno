/** Pictures inside action and week cards, drawn in the club's colours. */
export type PicName = "coach" | "watch" | "sim" | "recap" | "box" | "next" | "press" | "practice" | "trade" | "contract" | "injury" | "growth" | "phase" | "decision" | "captain" | "snaps" | "talk";

const X = ({ x, y, s = 13 }: { x: number; y: number; s?: number }) => <path d={`M${x - s} ${y - s} L${x + s} ${y + s} M${x + s} ${y - s} L${x - s} ${y + s}`} />;
const O = ({ x, y, r = 13 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} />;

export function Pic({ name }: { name: PicName }) {
  const line = { fill: "none", stroke: "#F2F4F1", strokeWidth: 6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="gx-pic" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-40" y="-40" width="480" height="320" fill="var(--t-raise)" />
      <path d="M-40 280 L220 -40 H440 V280Z" fill="var(--t-solid)" />
      {name === "coach" && (
        <g {...line}>
          <path d="M-40 128 H440" opacity=".35" strokeWidth="3" />
          <O x={120} y={156} /><O x={160} y={156} /><rect x="187" y="143" width="26" height="26" /><O x={240} y={156} /><O x={280} y={156} /><O x={200} y={206} /><O x={56} y={156} /><O x={344} y={156} />
          <g stroke="var(--t-trim)"><X x={128} y={98} s={11} /><X x={178} y={98} s={11} /><X x={224} y={98} s={11} /><X x={272} y={98} s={11} /><X x={60} y={84} s={11} /></g>
          <path d="M344 136 V60 L262 24" stroke="#FAD63C" /><path d="M278 18 L260 23 L270 40" stroke="#FAD63C" /><path d="M56 136 V104 L118 52" stroke="#FAD63C" strokeDasharray="2 13" />
        </g>
      )}
      {name === "watch" && (
        <g>
          <path d="M250 96 L372 52 V196 L250 158Z" fill="#0a0d0b" /><rect x="60" y="66" width="200" height="118" rx="8" fill="#0C0F0D" stroke="#39433d" strokeWidth="4" />
          <circle cx="332" cy="124" r="46" fill="#1a211d" stroke="#4b564f" strokeWidth="6" /><circle cx="332" cy="124" r="28" fill="#0a0d0b" /><circle cx="322" cy="113" r="9" fill="#F2F4F1" opacity=".75" />
          <rect x="82" y="88" width="106" height="66" fill="var(--t-solid)" /><path d="M82 140 L112 118 L136 134 L158 104 L188 126 V154 H82Z" fill="#2F6B3A" /><circle cx="222" cy="98" r="8" fill="#D6303F" />
          <path d="M150 184 L104 260 M150 184 V260 M150 184 L198 260" stroke="#39433d" strokeWidth="11" /><rect x="90" y="34" width="130" height="24" rx="12" fill="#0a0d0b" />
        </g>
      )}
      {(name === "sim" || name === "next") && (
        <g>
          {[0, 1, 2].map((i) => <path key={i} d={`M${70 + i * 92} 40 L${156 + i * 92} 120 L${70 + i * 92} 200 H${30 + i * 92} L${114 + i * 92} 120 L${30 + i * 92} 40Z`} fill={i === 2 ? "#F2F4F1" : "var(--t-trim)"} opacity={0.3 + i * 0.33} />)}
          {name === "next" && <path d="M-40 214 H440" stroke="#F2F4F1" strokeWidth="5" opacity=".4" />}
        </g>
      )}
      {name === "recap" && (
        <g>
          <rect x="56" y="30" width="288" height="164" rx="6" fill="#0C0F0D" stroke="#39433d" strokeWidth="5" /><rect x="72" y="46" width="256" height="92" fill="#2F6B3A" /><path d="M72 92 H328 M136 46 V138 M200 46 V138 M264 46 V138" stroke="#F2F4F1" strokeWidth="3" opacity=".45" />
          <rect x="72" y="146" width="78" height="32" fill="#D6303F" /><rect x="156" y="146" width="172" height="32" fill="#E6E7E3" /><rect x="168" y="157" width="112" height="9" fill="#0C0F0D" /><path d="M180 194 H220 V214 H252 V224 H148 V214 H180Z" fill="#39433d" /><circle cx="222" cy="84" r="19" fill="none" stroke="#FAD63C" strokeWidth="6" />
        </g>
      )}
      {name === "box" && (
        <g>
          {[0, 1, 2].map((r) => <g key={r}>{[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={k === 0 ? 40 : 112 + (k - 1) * 52} y={42 + r * 56} width={k === 0 ? 64 : 44} height="46" fill={r === 0 ? "#0C0F0D" : k === 5 ? "var(--t-trim)" : "#E6E7E3"} opacity={r === 0 ? 0.7 : 0.94} />)}</g>)}
          {[[134, 121], [186, 121], [238, 121], [290, 121], [134, 177], [186, 177], [238, 177], [290, 177]].map(([x, y], i) => <rect key={i} x={x - 8} y={y - 10} width="16" height={i % 3 ? 20 : 12} fill="#0C0F0D" opacity=".75" />)}
        </g>
      )}
      {(name === "press" || name === "decision") && (
        <g>
          <path d="M-40 240 V176 L440 150 V240Z" fill="#0C0F0D" opacity=".75" />
          {[[96, -14, "#D6303F"], [164, -5, "#E6E7E3"], [232, 5, "var(--t-trim)"], [300, 13, "#E6E7E3"]].map(([x, r, f], i) => (
            <g key={i} transform={`translate(${x} 240) rotate(${r})`}><rect x="-6" y="-110" width="12" height="120" fill="#1a211d" /><rect x="-17" y="-128" width="34" height="34" fill={f as string} /><rect x="-15" y="-178" width="30" height="54" rx="15" fill="#2a322d" /><path d="M-15 -160 H15 M-15 -150 H15 M-15 -140 H15" stroke="#525d56" strokeWidth="3" /></g>
          ))}
        </g>
      )}
      {name === "practice" && (
        <g>
          <path d="M-40 250 L60 120 H340 L440 250Z" fill="#2F6B3A" /><path d="M80 146 H320 M48 184 H352 M12 226 H388" stroke="#F2F4F1" strokeWidth="4" opacity=".5" />
          {[[110, 176, 1], [204, 140, 0.76], [292, 196, 1.15]].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-27 22 H27 L22 13 H8 L3 -34 H-3 L-8 13 H-22Z" fill="#FF8A3C" /><path d="M-6 -2 H6 L7 8 H-7Z" fill="#F2F4F1" /></g>)}
          <g transform="translate(206 66)"><circle r="34" fill="#F2F4F1" /><circle r="26" fill="#0C0F0D" /><path d="M0 0 L0 -18 M0 0 L12 8" stroke="#FAD63C" strokeWidth="5" strokeLinecap="round" /><rect x="-7" y="-46" width="14" height="11" fill="#F2F4F1" /></g>
        </g>
      )}
      {name === "trade" && (
        <g {...line} strokeWidth={22}><path d="M70 88 H286" /><path d="M244 40 L300 88 L244 136" /><path d="M330 168 H114" stroke="var(--t-trim)" /><path d="M156 120 L100 168 L156 216" stroke="var(--t-trim)" /></g>
      )}
      {name === "contract" && (
        <g transform="rotate(-6 200 120)"><rect x="110" y="6" width="190" height="240" fill="#F2F4F1" /><path d="M134 44 H252 M134 70 H276 M134 92 H276 M134 114 H238" stroke="#0C0F0D" strokeWidth="8" opacity=".55" /><path d="M134 180 H276" stroke="#0C0F0D" strokeWidth="4" /><path d="M140 172 C156 130 170 196 184 160 S206 176 220 152 S246 176 262 156" fill="none" stroke="#1b3fae" strokeWidth="6" strokeLinecap="round" /><path d="M262 156 L330 78 L346 92 L274 164Z" fill="var(--t-trim)" stroke="#0C0F0D" strokeWidth="4" /></g>
      )}
      {name === "injury" && (
        <g><rect x="92" y="60" width="216" height="150" rx="12" fill="#F2F4F1" /><path d="M160 60 V34 H240 V60" fill="none" stroke="#F2F4F1" strokeWidth="14" /><path d="M200 88 V182 M153 135 H247" stroke="#D6303F" strokeWidth="32" /></g>
      )}
      {name === "growth" && <g>{[0, 1, 2].map((i) => <path key={i} d={`M100 ${206 - i * 58} L200 ${140 - i * 58} L300 ${206 - i * 58} V${168 - i * 58} L200 ${102 - i * 58} L100 ${168 - i * 58}Z`} fill={i === 2 ? "#F2F4F1" : "var(--t-trim)"} opacity={0.35 + i * 0.3} />)}</g>}
      {name === "captain" && (
        <g><path d="M60 70 H340 L322 120 L340 170 H60Z" fill="#F2F4F1" /><path d="M60 70 H340 L335 84 H60Z M60 156 H335 L340 170 H60Z" fill="var(--t-trim)" /><path d="M226 98 A32 30 0 1 0 226 142" fill="none" stroke="#0C0F0D" strokeWidth="17" /></g>
      )}
      {name === "snaps" && (
        <g><path d="M74 44 L150 120 L74 196 M326 44 L250 120 L326 196" fill="none" stroke="#F2F4F1" strokeWidth="22" opacity=".9" /><path d="M200 30 V210" stroke="var(--t-trim)" strokeWidth="8" strokeDasharray="4 20" strokeLinecap="round" /></g>
      )}
      {name === "talk" && (
        <g transform="translate(200 120) scale(.72) translate(-200 -120)"><path d="M40 40 H236 V150 H120 L84 188 V150 H40Z" fill="#F2F4F1" /><path d="M362 92 H196 V180 H296 L328 214 V180 H362Z" fill="var(--t-trim)" /><path d="M66 74 H206 M66 104 H176" stroke="#0C0F0D" strokeWidth="11" opacity=".6" /></g>
      )}
      {name === "phase" && (
        <g><rect x="80" y="44" width="240" height="170" fill="#F2F4F1" /><rect x="80" y="44" width="240" height="42" fill="#D6303F" /><path d="M126 26 V62 M274 26 V62" stroke="#0C0F0D" strokeWidth="12" strokeLinecap="round" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={98 + (i % 4) * 54} y={100 + Math.floor(i / 4) * 36} width="42" height="26" fill={i === 6 ? "var(--t-solid)" : "#0C0F0D"} opacity={i === 6 ? 1 : 0.14} />)}</g>
      )}
    </svg>
  );
}
