/** The 32 NFL clubs in the league's own order: AFC East, North, South, West, then the NFC the same way. Used by NFL mode only. */
import type { TeamSeed } from "../gmLeague";
import type { Coverage, DefBase, OffScheme } from "../gmTypes";

export interface NflClub extends TeamSeed {
  /** The label EA's ratings page uses. */
  ea: string;
  stadium: string;
  dome: boolean;
  market: "Small" | "Medium" | "Large";
  off: OffScheme; def: DefBase; cover: Coverage;
  /** Leanings: how much they pass, go for it on fourth down, blitz and hurry, 0 to 100. */
  plan: [pass: number, bold: number, blitz: number, tempo: number];
}
const c = (city: string, name: string, abbr: string, a: string, b: string, stadium: string, dome: boolean, market: NflClub["market"], off: OffScheme, def: DefBase, cover: Coverage, plan: NflClub["plan"], ea = `${city} ${name}`): NflClub =>
  ({ city, name, abbr, colors: [a, b], stadium, dome, market, off, def, cover, plan, ea });

export const NFL_CLUBS: readonly NflClub[] = [
  c("Buffalo", "Bills", "BUF", "#00338D", "#C60C30", "Highmark Stadium", false, "Small", "Spread", "3-4", "Cover 2", [57, 62, 30, 55]),
  c("Miami", "Dolphins", "MIA", "#008E97", "#FC4C02", "Hard Rock Stadium", false, "Large", "West Coast", "4-3", "Cover 3", [59, 48, 34, 58]),
  c("New England", "Patriots", "NE", "#002244", "#C60C30", "Gillette Stadium", false, "Large", "Pro-Style", "3-4", "Cover 1", [56, 45, 36, 48]),
  c("New York", "Jets", "NYJ", "#125740", "#FFFFFF", "MetLife Stadium", false, "Large", "West Coast", "4-3", "Cover 1", [52, 46, 32, 46], "NY Jets"),
  c("Baltimore", "Ravens", "BAL", "#241773", "#9E7C0C", "M&T Bank Stadium", false, "Medium", "Pro-Style", "3-4", "Cover 3", [50, 60, 34, 42]),
  c("Cincinnati", "Bengals", "CIN", "#FB4F14", "#000000", "Paycor Stadium", false, "Small", "Spread", "4-3", "Cover 2", [66, 52, 30, 56]),
  c("Cleveland", "Browns", "CLE", "#311D00", "#FF3C00", "Huntington Bank Field", false, "Medium", "Air Raid", "4-3", "Cover 1", [57, 60, 34, 52]),
  c("Pittsburgh", "Steelers", "PIT", "#101820", "#FFB612", "Acrisure Stadium", false, "Medium", "West Coast", "3-4", "Cover 3", [53, 38, 38, 42]),
  c("Houston", "Texans", "HOU", "#03202F", "#A71930", "Reliant Stadium", true, "Large", "Pro-Style", "4-3", "Cover 3", [57, 42, 28, 50]),
  c("Indianapolis", "Colts", "IND", "#002C5F", "#A2AAAD", "Lucas Oil Stadium", true, "Small", "Spread", "4-3", "Cover 3", [54, 52, 30, 60]),
  c("Jacksonville", "Jaguars", "JAX", "#006778", "#D7A22A", "EverBank Stadium", false, "Small", "West Coast", "4-3", "Cover 3", [57, 54, 32, 54]),
  c("Tennessee", "Titans", "TEN", "#4B92DB", "#0C2340", "Nissan Stadium", false, "Small", "Spread", "4-3", "Cover 2", [56, 46, 30, 48]),
  c("Denver", "Broncos", "DEN", "#FB4F14", "#002244", "Empower Field at Mile High", false, "Medium", "West Coast", "3-4", "Man Blitz", [58, 50, 46, 54]),
  c("Kansas City", "Chiefs", "KC", "#E31837", "#FFB81C", "Arrowhead Stadium", false, "Medium", "West Coast", "4-3", "Man Blitz", [63, 56, 42, 52]),
  c("Las Vegas", "Raiders", "LV", "#000000", "#A5ACAF", "Allegiant Stadium", true, "Medium", "West Coast", "3-4", "Cover 3", [57, 42, 28, 48]),
  c("Los Angeles", "Chargers", "LAC", "#0080C6", "#FFC20E", "SoFi Stadium", true, "Large", "West Coast", "3-4", "Cover 2", [55, 48, 28, 44]),
  c("Dallas", "Cowboys", "DAL", "#041E42", "#869397", "AT&T Stadium", true, "Large", "Pro-Style", "3-4", "Cover 3", [61, 50, 34, 60]),
  c("New York", "Giants", "NYG", "#0B2265", "#A71930", "MetLife Stadium", false, "Large", "West Coast", "3-4", "Cover 1", [54, 50, 36, 54], "NY Giants"),
  c("Philadelphia", "Eagles", "PHI", "#004C54", "#A5ACAF", "Lincoln Financial Field", false, "Large", "West Coast", "3-4", "Cover 2", [51, 70, 28, 50]),
  c("Washington", "Commanders", "WAS", "#5A1414", "#FFB612", "Northwest Stadium", false, "Large", "Pro-Style", "3-4", "Cover 3", [55, 64, 34, 66]),
  c("Chicago", "Bears", "CHI", "#0B162A", "#C83803", "Soldier Field", false, "Large", "Pro-Style", "4-3", "Cover 1", [55, 58, 34, 50]),
  c("Detroit", "Lions", "DET", "#0076B6", "#B0B7BC", "Ford Field", true, "Medium", "Power Run", "4-3", "Cover 1", [54, 78, 36, 52]),
  c("Green Bay", "Packers", "GB", "#203731", "#FFB612", "Lambeau Field", false, "Small", "West Coast", "3-4", "Cover 3", [52, 54, 28, 46]),
  c("Minnesota", "Vikings", "MIN", "#4F2683", "#FFC62F", "U.S. Bank Stadium", true, "Medium", "West Coast", "3-4", "Man Blitz", [60, 48, 58, 50]),
  c("Atlanta", "Falcons", "ATL", "#A71930", "#000000", "Mercedes-Benz Stadium", true, "Medium", "Pro-Style", "3-4", "Cover 3", [53, 46, 38, 48]),
  c("Carolina", "Panthers", "CAR", "#0085CA", "#101820", "Bank of America Stadium", false, "Small", "West Coast", "3-4", "Cover 3", [54, 58, 30, 50]),
  c("New Orleans", "Saints", "NO", "#D3BC8D", "#101820", "Caesars Superdome", true, "Small", "Spread", "3-4", "Cover 2", [58, 50, 34, 66]),
  c("Tampa Bay", "Buccaneers", "TB", "#D50A0A", "#34302B", "Raymond James Stadium", false, "Medium", "West Coast", "3-4", "Man Blitz", [58, 54, 44, 50]),
  c("Arizona", "Cardinals", "ARI", "#97233F", "#FFB612", "State Farm Stadium", true, "Medium", "West Coast", "4-3", "Cover 3", [58, 50, 32, 54]),
  c("Los Angeles", "Rams", "LAR", "#003594", "#FFA300", "SoFi Stadium", true, "Large", "West Coast", "3-4", "Cover 3", [58, 50, 28, 52]),
  c("San Francisco", "49ers", "SF", "#AA0000", "#B3995D", "Levi's Stadium", false, "Large", "West Coast", "4-3", "Cover 3", [54, 46, 26, 46]),
  c("Seattle", "Seahawks", "SEA", "#002244", "#69BE28", "Lumen Field", false, "Medium", "West Coast", "3-4", "Cover 2", [53, 44, 30, 46]),
];
