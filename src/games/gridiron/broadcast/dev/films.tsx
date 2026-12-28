/** Dev only: the films of draft night and signing day. ?film=draft&n=3 or ?film=signing&mood=star, ?film=arrival or ball. */
import { Suspense } from "react";
import type { Root } from "react-dom/client";
import Theatre from "../../field3d/Theatre";
import { arrivalFilm, draftFilm, gameBallFilm, signingFilm, type Mood } from "../../gmFilms";
import { inventLook, myLook } from "../../gmCoachLook";
import { fullName } from "../../gmPlayers";
import type { Career } from "../../gmTypes";
import { atPodium, BOSS, dressedUp, kinOf } from "../../shell/people";

export function films(root: Root, q: URLSearchParams, c: Career) {
  const n = Number(q.get("n") ?? 1), team = c.teams[Number(q.get("team") ?? 2)], p = Object.values(c.players).filter((x) => x.teamId === team.id)[n * 3], draft = q.get("film") === "draft";
  const other = q.get("film") === "arrival" ? arrivalFilm({ seed: n, big: true, away: n % 2 === 0 }) : q.get("film") === "ball" ? gameBallFilm({ seed: n, big: n % 2 === 0 }) : null, film = other ?? (draft ? draftFilm({ seed: 7, year: 2027, overall: n, round: Math.ceil(n / 32) }) : signingFilm({ mood: (q.get("mood") ?? "star") as Mood, seed: n }));
  const plain = { headset: false, card: false, whistle: false } as const;
  const mates = Object.values(c.players).filter((x) => x.teamId === team.id).slice(0, 3), cast = other ? { man: dressedUp(p), one: kinOf(mates[0], 1), two: kinOf(mates[1], 2), three: kinOf(mates[2], 1), coach: { look: myLook(c) } } : draft ? { man: dressedUp(p), boss: BOSS, one: kinOf(p, 0), two: kinOf(p, 1), three: kinOf(p, 2) } : { man: atPodium(p), coach: { look: { ...myLook(c), ...plain } }, agent: { look: { ...inventLook("agent", n), ...plain, top: "suit" as const, hat: "none" as const } } };
  Object.assign(window, { __plan: film });
  root.render(<div style={{ position: "fixed", inset: 0 }}><style>{".gx-theatre,.gx-theatre canvas{position:absolute;inset:0;width:100%;height:100%}"}</style><Suspense fallback={null}><Theatre film={film} team={team} cast={cast} num={p.num} name={fullName(p)} title={draft ? `Pick ${n}` : "Signed"} /></Suspense></div>);
}
