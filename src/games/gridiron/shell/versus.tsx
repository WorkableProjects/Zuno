/**
 * The page before a game, dressed by whoever carries it. Each package brings its own place, type, plates and way of moving, taken from its
 * scorebug, so that the broadcast starts here. The facts and the buttons are the same on all of them. A new package has to have one: the
 * compiler asks for it, and a test holds it to readable words and a look nobody else has.
 */
import type { CSSProperties, ReactNode } from "react";
import type { Package } from "../broadcast/hook/plan";
import type { Team } from "../gmTypes";
import "./versus.css";

const v = (o: Record<string, string | number>) => o as CSSProperties, many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
const r = (i: number) => ((i * 37) % 23) / 23;
export interface Versus {
  /** What is behind everything. */ sky: string;
  /** A row of the list: its plate and the words on it. */ plate: string; ink: string;
  /** Ready, and whichever row is picked. */ hot: string; hotInk: string;
  /** Lines and small marks. */ edge: string;
  face: string; /** Corners of a plate. */ round: string;
  /** The walls of club tiles: as they always are, or out of the way of the package's own place. */ wall?: boolean;
  art: (t: readonly [home: Team, away: Team]) => ReactNode;
}
const SAIRA = '"Saira Variable", sans-serif', FIG = '"Figtree Variable", sans-serif', UNB = '"Unbounded Variable", sans-serif', OUT = '"Outfit Variable", sans-serif';
const bars = (n: number, name: string) => <div className={name}>{many(n, (i) => <i key={i} style={v({ "--i": i, "--r": r(i), "--x": i % 10, "--y": Math.floor(i / 10) })} />)}</div>;
export const VERSUS: Record<Package, Versus> = {
  // The stations
  d3: { sky: "linear-gradient(#0B0E11, #3A444D 58%, #14171B)", plate: "#E3E7EB", ink: "#0B0E11", hot: "#A9F3FF", hotInk: "#0B0E11", edge: "#A9F3FF", face: SAIRA, round: "2px", art: () => <div className="vs-d3">{many(7, (i) => <b key={i} style={v({ "--i": i })}>{"GAMEDAY"[i]}</b>)}</div> },
  cbs: { sky: "linear-gradient(#040B1E, #12357C 62%, #0A1E4A)", plate: "#0A1E4A", ink: "#FFFFFF", hot: "#FFFFFF", hotInk: "#0A1E4A", edge: "#5FA8FF", face: FIG, round: "30px", art: () => bars(6, "vs-cbs") },
  fox: { sky: "linear-gradient(#081223, #1E3A63 66%, #0B1524)", plate: "#12233B", ink: "#FFFFFF", hot: "#FFC93C", hotInk: "#081223", edge: "#FFC93C", face: SAIRA, round: "0px", art: ([h, a]) => <><div className="vs-fox">{[a, h].map((t, i) => <b key={i} style={v({ "--i": i })}>{t.abbr}</b>)}</div>{bars(9, "vs-foxlamps")}</> },
  nbc: { sky: "linear-gradient(#05060F, #16204A 60%, #3B2A54)", plate: "#23272D", ink: "#FFFFFF", hot: "#F2C14E", hotInk: "#14171B", edge: "#C9D3DE", face: OUT, round: "8px 28px 28px 8px", art: () => <><div className="vs-nbc">{many(6, (i) => <i key={i} style={v({ "--i": i, "--c": ["#F2C230", "#EF7A1E", "#D9293B", "#7A55B5", "#2C7BD1", "#2FA85A"][i] })} />)}</div>{bars(30, "vs-city")}</> },
  tnf: { sky: "linear-gradient(#02070F, #0B2A44 64%, #050E1A)", plate: "#101B2E", ink: "#EAF4FF", hot: "#37C7FF", hotInk: "#02070F", edge: "#37C7FF", face: UNB, round: "0px", art: () => bars(16, "vs-tnf") },
  espn: { sky: "linear-gradient(#060606, #3A070B 70%, #0A0405)", plate: "#121314", ink: "#FFFFFF", hot: "#E3202B", hotInk: "#FFFFFF", edge: "#FF4438", face: SAIRA, round: "0px", art: () => bars(18, "vs-espn") },
  nfln: { sky: "linear-gradient(#0B1B36, #1D3868 60%, #050D1C)", plate: "#0B1B36", ink: "#FFFFFF", hot: "#FFFFFF", hotInk: "#0B1B36", edge: "#E0314B", face: SAIRA, round: "0px", art: ([h, a]) => <div className="vs-nfln">{many(24, (i) => <i key={i} style={v({ "--i": i, "--r": r(i), "--c": [h.colors[0], "#16305C", a.colors[0], "#E0314B"][i % 4] })} />)}</div> },
  netflix: { sky: "radial-gradient(ellipse at 50% 100%, #6A0A10, #1A1416 52%, #050203)", plate: "#1A1416", ink: "#FFFFFF", hot: "#E50914", hotInk: "#FFFFFF", edge: "#FF3B46", face: '"Anton", "Saira Variable", sans-serif', round: "4px", art: () => <>{bars(9, "vs-nx")}{bars(14, "vs-nxlight")}</> },
  yt: { sky: "linear-gradient(#FFFFFF, #E9ECEF 66%, #C9CED4)", plate: "#FFFFFF", ink: "#0F0F0F", hot: "#D9002B", hotInk: "#FFFFFF", edge: "#FF0033", face: FIG, round: "18px", art: ([h, a]) => <><div className="vs-yt">{many(8, (i) => <span key={i} style={v({ "--i": i, "--c": (i % 2 ? h : a).colors[i > 3 ? 1 : 0] })}><i /></span>)}</div><div className="vs-ytbar"><i /></div></> },
  tw: { sky: "linear-gradient(135deg, #2D1758, #18181B 58%, #0E0E10)", plate: "#18181B", ink: "#FFFFFF", hot: "#00F593", hotInk: "#0E0E10", edge: "#9146FF", face: UNB, round: "0px", art: () => <>{bars(20, "vs-tw")}<div className="vs-twchat">{many(7, (i) => <p key={i} style={v({ "--i": i })}>{["let's go", "who you got?", "here for it", "GG early", "big one today", "hype", "we are so back"][i]}</p>)}</div></> },
  sc: { sky: "linear-gradient(#0D0F14, #3B424E 60%, #14171D)", plate: "linear-gradient(#5A616E, #2B303A 50%, #171A21 52%, #2B303A)", ink: "#FFFFFF", hot: "linear-gradient(#D5283A, #C4122A 46%, #8E0F20)", hotInk: "#FFFFFF", edge: "#D4D8DF", face: SAIRA, round: "0px", art: () => <>{bars(20, "vs-sc")}<div className="vs-screel">{many(3, (i) => <i key={i} style={v({ "--i": i })} />)}</div></> },
  colossus: { sky: "radial-gradient(ellipse at 50% 108%, #FFB84A, #B4480F 34%, #2A160B 70%, #120A06)", plate: "linear-gradient(150deg, #EADDC6, #B9A588)", ink: "#241B14", hot: "linear-gradient(#FFE38A, #FF9A2B)", hotInk: "#241B14", edge: "#FFA23A", face: SAIRA, round: "3px", art: () => <><div className="vs-co">{many(2, (k) => <span key={k}>{many(12, (i) => <i key={i} style={v({ "--a": `${i * 30}deg` })} />)}</span>)}</div>{bars(5, "vs-pillars")}{bars(14, "vs-flames")}{bars(18, "vs-embers")}</> },
  // The way up
  hs: { sky: "linear-gradient(#0A1626, #3D5C74 58%, #C98B4A 80%)", plate: "#14231B", ink: "#F3EBD6", hot: "#FFB22E", hotInk: "#14231B", edge: "#F3EBD6", face: '"Graduate", serif', round: "4px", art: ([h]) => <><div className="vs-hs"><b>{h.name}</b>{many(22, (i) => <i key={i} style={v({ "--i": i })} />)}</div>{bars(4, "vs-poles")}</> },
  college: { sky: "linear-gradient(#5FA0DC, #CFE6F5 66%, #6FA05A)", plate: "#101B3C", ink: "#F6F0E0", hot: "#E9B949", hotInk: "#101B3C", edge: "#E9B949", face: '"Graduate", serif', round: "2px 2px 16px 16px", art: ([h, a]) => <div className="vs-college">{many(80, (i) => <i key={i} style={v({ "--i": i, "--x": i % 20, "--y": Math.floor(i / 20), "--c": [h.colors[0], "#F6F0E0", a.colors[0], "#E9B949"][Math.floor(i / 5) % 4] })} />)}</div> },
  // The game's own
  zuno: { sky: "linear-gradient(#0E1218, #232B36 62%, #0A0D11)", plate: "#171C24", ink: "#F4F5F1", hot: "#FFC533", hotInk: "#0A0D12", edge: "#FFC533", face: SAIRA, round: "0px", art: () => bars(9, "vs-zuno") },
  prime: { sky: "linear-gradient(#0A0F1F, #3C357A 60%, #C98A7A)", plate: "rgb(10 15 31 / .9)", ink: "#F3F7FF", hot: "#5FE3FF", hotInk: "#0A0F1F", edge: "#9C7BFF", face: UNB, round: "16px", art: () => <svg className="vs-prime" viewBox="0 0 160 90" preserveAspectRatio="none">{many(6, (i) => <path key={i} pathLength={1} style={v({ "--i": i })} d={`M-5 ${16 + i * 9}C40 ${80 - i * 12} 60 ${i * 12} 90 ${40 + i * 4}S130 ${74 - i * 10} 166 ${20 + i * 10}`} />)}</svg> },
  classic: { sky: "linear-gradient(#141E55, #B3151F 62%, #FFC629)", plate: "linear-gradient(#F2F4F7, #B9BFCA)", ink: "#0B0E1C", hot: "#FFC629", hotInk: "#0B0E1C", edge: "#141E55", face: '"Bungee", "Saira Variable", sans-serif', round: "9px", art: () => <><div className="vs-sun" /><div className="vs-grid" />{bars(6, "vs-balls")}</> },
  one: { sky: "linear-gradient(#FFFFFF, #E4E9ED 64%, #C5CDD4)", plate: "#FFFFFF", ink: "#101318", hot: "#C8260F", hotInk: "#FFFFFF", edge: "#101318", face: OUT, round: "32px", art: () => <div className="vs-one">{many(60, (i) => <i key={i} style={v({ "--a": `${i * 6}deg`, "--i": i })} />)}<b /><b /></div> },
  vision: { sky: "#040504", plate: "#0B0E0B", ink: "#FFC247", hot: "#FFB000", hotInk: "#0B0E0B", edge: "#FFB000", face: '"Doto", monospace', round: "0px", art: () => bars(70, "vs-vision") },
  press: { sky: "linear-gradient(#EADFC6, #D8CBAE)", plate: "#F4ECDA", ink: "#1B1714", hot: "#1B1714", hotInk: "#F4ECDA", edge: "#8E1B1B", face: '"Old Standard TT", serif', round: "0px", art: ([h, a]) => <div className="vs-press">{many(4, (i) => <div key={i} style={v({ "--i": i })}><b>{i % 2 ? h.name : a.name}</b>{many(9, (k) => <i key={k} />)}</div>)}</div> },
  arcade: { sky: "linear-gradient(#0B0730, #2A1A6E 60%, #FF6BAE)", plate: "#0B0730", ink: "#FFFFFF", hot: "#FFE14D", hotInk: "#0B0730", edge: "#59E6FF", face: '"Jersey 10", monospace', round: "0px", art: () => <>{bars(20, "vs-arcade")}<strong className="vs-coin">Insert coin</strong></> },
  chalk: { sky: "radial-gradient(ellipse at 50% 40%, #2B4A3B, #16281F)", plate: "#1B3227", ink: "#F4F6EE", hot: "#F4F6EE", hotInk: "#16281F", edge: "#FFD966", face: '"Caveat", "Saira Variable", cursive', round: "14px 4px 18px 6px", art: () => <svg className="vs-chalk" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">{many(11, (i) => <circle key={i} style={v({ "--i": i })} pathLength={1} cx={56 + (i % 6) * 9} cy={i < 6 ? 58 : 70} r="3" />)}{many(9, (i) => <path key={i} style={v({ "--i": i + 8 })} pathLength={1} d={`M${50 + i * 7} ${38 - (i % 3) * 8}l5 5m0-5l-5 5`} />)}<path className="is-route" pathLength={1} d="M92 55C94 40 108 38 112 24S104 8 96 6l5 1m-5-1l3 5" /></svg> },
  varsity: { sky: "linear-gradient(#3C1418, #7A2A2A 60%, #24140C)", plate: "#F1E6CC", ink: "#3C1418", hot: "#E5AE2B", hotInk: "#3C1418", edge: "#3C1418", face: '"Graduate", serif', round: "2px 34px 34px 2px", art: ([h, a]) => <div className="vs-varsity">{many(10, (i) => <i key={i} style={v({ "--i": i, "--c": (i % 2 ? h : a).colors[0], "--d": (i % 2 ? h : a).colors[1] })} />)}</div> },
  gala: { sky: "linear-gradient(#0C0A06, #3C080F 62%, #0F0C07)", plate: "#14100A", ink: "#F6E7C1", hot: "#E6C274", hotInk: "#14100A", edge: "#E6C274", face: '"Limelight", "Saira Variable", serif', round: "0px", art: () => <><div className="vs-gala">{many(2, (k) => <span key={k}>{many(9, (i) => <i key={i} style={v({ "--a": `${(i - 4) * 20}deg` })} />)}</span>)}</div>{bars(10, "vs-drape")}</> },
};
export const versusVars = (x: Versus) => v({ "--v-plate": x.plate, "--v-ink": x.ink, "--v-hot": x.hot, "--v-hot-ink": x.hotInk, "--v-edge": x.edge, "--v-face": x.face, "--v-round": x.round });
/** The place itself, over the usual one. It comes in the package's own way whenever the package changes. */
export const Place = ({ pack, teams }: { pack: Package; teams: readonly [Team, Team] }) => <div className="vs" data-pack={pack} key={pack} aria-hidden="true" style={{ background: VERSUS[pack].sky, ...versusVars(VERSUS[pack]) }}>{VERSUS[pack].art(teams)}</div>;
