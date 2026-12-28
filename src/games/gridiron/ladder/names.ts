import type { Career } from "../gmTypes";
import { COLLEGES } from "../rtg/schools";
/** The college conference you coach in, by name. */
export const conferenceOf = (c: Pick<Career, "level" | "teams" | "userTeam">): string => (c.level === "college" ? COLLEGES[c.teams[c.userTeam]?.school ?? 0]?.conf ?? "" : "");
