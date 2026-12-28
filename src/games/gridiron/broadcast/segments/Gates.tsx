/**
 * Into a replay and out of it. The film cuts while the picture is covered; what covers it, and how it gets out of the way, is one idea
 * per package: an iris, a zipper, a page, a tube that dies. Going out is the same thing backwards.
 */
import type { CSSProperties, ReactNode } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { panelVars } from "../bugParts";
import type { Package } from "../hook/plan";
import type { PanelColors } from "../situation";
import "./gates.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
/** How many pieces it is made of, and whether the word stands on every one of them (so that it comes apart with them). */
const PIECES: Record<Package, [number, boolean?]> = {
  tw: [9], sc: [12], colossus: [2],
  d3: [4, true], cbs: [1], fox: [2, true], nbc: [14], tnf: [3, true], espn: [2, true], nfln: [4], netflix: [16], yt: [1, true], hs: [1, true], college: [60],
  zuno: [3], prime: [5], classic: [1, true], one: [1, true], vision: [96], press: [1, true], arcade: [1, true], chalk: [5, true], varsity: [2, true], gala: [12],
};
const Word = ({ word, team }: { word: string; team: Team }) => <span className="gt-word"><TeamLogo team={team} size={200} /><strong style={v({ "--n": word.length })}>{word}</strong></span>;
export function Gate({ word, pack, team, colors, back = false }: { word: string; pack: Package; team: Team; colors: PanelColors; /** Out of the replay again. */ back?: boolean }): ReactNode {
  const [n, on] = PIECES[pack], label = <Word word={word} team={team} />;
  return (
    <div className={`gt ${back ? "is-out" : "is-in"}`} data-pack={pack} style={panelVars(colors)} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} style={v({ "--i": i, "--r": ((i * 37) % 23) / 23, "--x": i % 12, "--y": Math.floor(i / 12), "--s": i % 2 ? 1 : -1 })}>{on && label}</i>)}
      {!on && label}
    </div>
  );
}
