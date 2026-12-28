/** The league's own name for what the tracking measures, beside the numbers of the stations that carry real games. The transitions are in Gates.tsx. */
import { LeagueShield } from "../networks/Deep";
import "./wipes.css";

export const NextGen = ({ small = false }: { small?: boolean }) => <span className="ng-mark" data-small={small || undefined}><LeagueShield /><b>Next Gen<i>Stats</i></b></span>;
