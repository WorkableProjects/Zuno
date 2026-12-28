import { blackjackFeats } from "../../lib/feats/party";
import { useFeats } from "../../lib/feats/useFeats";
import { useEffect, useMemo, useState } from "react";
import { Hand as HandIcon, Layers, Plus, Split, Square } from "lucide-react";
import type { BlackjackFile } from "../../game-files/schema/party";
import { LocalShell, NameSetup, defaultNames, seatPlayers, useLocalGame, useSecondClock } from "../party/LocalBits";
import { HandView, PlayingCard } from "./BlackjackPlay";
import { DEFAULT_BJ_SETTINGS, DEALER_STEP_SECONDS, bjReducer, canBet, canSplit, createBlackjack, toBjOnline, type BjPlayer, type BjState } from "./bjEngine";
import { useBlackjackSounds } from "./useBlackjackSounds";
import "./blackjack.css";

export const LOCAL_BJ_SEATS = { min: 1, max: 6 } as const;

/** Who bets next: the first seat at the table that can cover the minimum and has not bet yet. */
export function nextBettor(s: BjState): BjPlayer | null {
  if (s.phase !== "betting") return null;
  return s.players.find((p) => canBet(s, p) && !s.bets[p.id]) ?? null;
}

/** Whose turn it is to act, as a seat, or null between turns. */
export function activeSeat(s: BjState): BjPlayer | null {
  if (s.phase === "betting") return nextBettor(s);
  if (s.phase === "playing" && s.turn) return s.players.find((p) => p.id === s.turn!.id) ?? null;
  return null;
}

interface Props {
  file?: BlackjackFile | null;
  onExit: () => void;
}

/** Blackjack on one screen: the dealer deals to 1 to 6 seats who take turns on the same device. */
export function BlackjackLocal({ file, onExit }: Props) {
  const settings = file?.settings ?? DEFAULT_BJ_SETTINGS;
  const [names, setNames] = useState(() => defaultNames(2));
  const [seated, setSeated] = useState<Array<{ id: string; name: string }> | null>(null);
  return (
    <LocalShell title="Blackjack" accent="#16A34A" gameType="blackjack" confirmExit={seated !== null} onExit={onExit}>
      {seated ? (
        <BlackjackTable key={seated.map((p) => p.name).join("|")} players={seated} settings={settings} onAgain={() => setSeated(null)} onExit={onExit} />
      ) : (
        <section className="card pl-main" aria-label="Seat the table">
          <div className="pl-head">
            <h2 className="rpg-h">Who is playing?</h2>
          </div>
          <p className="meta">
            Everyone plays on this screen against the dealer. {settings.decks} deck{settings.decks === 1 ? "" : "s"}, blackjack pays {settings.blackjackPays.replace(":", " to ")}, dealer {settings.dealerHitsSoft17 ? "hits" : "stands on"} soft 17.
          </p>
          <NameSetup label="Seats at the table" min={LOCAL_BJ_SEATS.min} max={LOCAL_BJ_SEATS.max} names={names} onChange={setNames} />
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={() => setSeated(seatPlayers(names))}>
              Deal me in
            </button>
          </div>
        </section>
      )}
    </LocalShell>
  );
}

export function BlackjackTable({ players, settings, onAgain, onExit }: { players: Array<{ id: string; name: string }>; settings: typeof DEFAULT_BJ_SETTINGS; onAgain: () => void; onExit: () => void }) {
  const [s, dispatch] = useLocalGame(bjReducer, () => createBlackjack(players, settings, Math.floor(Math.random() * 2 ** 31)));
  const online = useMemo(() => toBjOnline(s), [s]);
  useBlackjackSounds(online);
  useFeats("blackjack", online, null, blackjackFeats);
  // Only the dealer's reveal runs on a clock; every other step waits for a tap.
  useSecondClock(s.phase === "dealer", () => dispatch({ type: "tick" }), DEALER_STEP_SECONDS * 700);
  const bettor = nextBettor(s);
  // A table where nobody can cover the minimum closes itself.
  useEffect(() => {
    if (s.phase === "betting" && !bettor && Object.keys(s.bets).length === 0) dispatch({ type: "skip" });
  }, [s.phase, bettor, s.bets, dispatch]);

  const [bet, setBet] = useState(settings.minBet);
  useEffect(() => {
    if (bettor) setBet((b) => Math.min(Math.max(b, settings.minBet), Math.max(bettor.chips, settings.minBet)));
  }, [bettor, settings.minBet]);

  const seat = activeSeat(s);
  const h = s.turn && s.phase === "playing" ? s.hands[s.turn.id]?.[s.turn.hand] : null;
  const me = s.turn?.id ?? "";
  const mine = s.players.find((p) => p.id === me);
  const quick = [settings.minBet, settings.minBet * 5, settings.minBet * 10, settings.minBet * 25].filter((c, i, a) => a.indexOf(c) === i);
  const act = (move: Record<string, unknown>) => dispatch({ type: "move", by: me, move });
  const standings = [...s.players].sort((a, b) => b.chips - a.chips);

  return (
    <section className="card pl-main bj-table" aria-live="polite">
      <div className="pl-head">
        <h2 className="rpg-h">{s.phase === "over" ? (s.endedEarly ? "Table closed" : "Game over") : s.phase === "betting" ? (bettor ? `${bettor.name}, place your bet` : "Betting") : s.phase === "playing" ? `${seat?.name ?? "Someone"}, your move` : s.phase === "dealer" ? "Dealer plays" : "Payouts"}</h2>
        <span className="meta">
          Round {s.round}
          {s.settings.rounds > 0 ? ` of ${s.settings.rounds}` : ""}
        </span>
      </div>

      <ul className="pl-scores" aria-label="Chips">
        {s.players.map((p) => (
          <li key={p.id} className={`pl-score${seat?.id === p.id ? " is-on" : ""}`}>
            <span className="meta">{p.name}</span>
            <strong>{p.chips.toLocaleString("en-US")}</strong>
          </li>
        ))}
      </ul>

      {s.phase !== "over" && (
        <>
          <div className="bj-dealer">
            <span className="bj-label">
              Dealer {online.dealerTotal !== null && <span className="bj-total">{online.dealerTotal}</span>}
            </span>
            <div className="bj-cards">{online.dealer.length === 0 ? <span className="bj-card is-slot" /> : online.dealer.map((c, i) => <PlayingCard key={`${i}-${c}`} card={c} i={i} />)}</div>
          </div>
          <ul className="bj-seats">
            {s.players
              .filter((p) => s.hands[p.id]?.length)
              .map((p) => (
                <li key={p.id} className={`bj-seat${s.turn?.id === p.id ? " is-turn" : ""}`}>
                  <span className="bj-seat-name">
                    <strong>{p.name}</strong>
                  </span>
                  <div className="bj-hands">
                    {s.hands[p.id].map((hand, i) => (
                      <HandView key={i} hand={hand} active={s.turn?.id === p.id && s.turn.hand === i} />
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        </>
      )}

      {s.phase === "betting" && bettor && (
        <div className="bj-betbox card">
          <p className="meta">
            {bettor.name} has {bettor.chips.toLocaleString("en-US")} chips. Minimum bet {settings.minBet}.
          </p>
          <div className="bj-chips" role="group" aria-label="Quick chips">
            {quick.map((c) => (
              <button key={c} type="button" className="bj-chip" disabled={c > bettor.chips} onClick={() => setBet(c)}>
                {c}
              </button>
            ))}
            <button type="button" className="bj-chip is-all" onClick={() => setBet(bettor.chips)}>
              All in
            </button>
          </div>
          <div className="pl-row">
            <input className="input rpg-amount-input" inputMode="numeric" aria-label="Bet" value={String(bet)} onChange={(e) => setBet(Number(e.target.value.replace(/[^0-9]/g, "")) || 0)} />
            <button type="button" className="btn btn-primary" disabled={bet < settings.minBet || bet > bettor.chips} onClick={() => dispatch({ type: "move", by: bettor.id, move: { type: "bet", amount: bet } })}>
              <Layers size={16} strokeWidth={1.5} />
              Bet {bet}
            </button>
          </div>
        </div>
      )}

      {s.phase === "playing" && h && mine && (
        <div className="bj-actions" role="group" aria-label={`${mine.name}'s move`}>
          <button type="button" className="btn btn-primary bj-act" onClick={() => act({ type: "hit" })}>
            <Plus size={18} strokeWidth={1.5} />
            Hit
          </button>
          <button type="button" className="btn btn-secondary bj-act" onClick={() => act({ type: "stand" })}>
            <HandIcon size={18} strokeWidth={1.5} />
            Stand
          </button>
          <button type="button" className="btn btn-quiet bj-act" disabled={h.cards.length !== 2 || mine.chips < h.bet} onClick={() => act({ type: "double" })}>
            <Square size={18} strokeWidth={1.5} />
            Double
          </button>
          <button type="button" className="btn btn-quiet bj-act" disabled={!canSplit(s, me)} onClick={() => act({ type: "split" })}>
            <Split size={18} strokeWidth={1.5} />
            Split
          </button>
        </div>
      )}

      {s.phase === "results" && (
        <div className="pl-row">
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "skip" })}>
            {s.settings.rounds > 0 && s.round >= s.settings.rounds ? "Final standings" : "Deal the next round"}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "end" })}>
            Close the table
          </button>
        </div>
      )}

      {s.phase === "over" && (
        <>
          <ol className="rpg-players party-standings" aria-label="Final chips">
            {standings.map((p, i) => (
              <li key={p.id}>
                <span className="rpg-rank">{i + 1}</span>
                <span className="rpg-grow">{p.name}</span>
                <strong className="rpg-money">{p.chips.toLocaleString("en-US")}</strong>
              </li>
            ))}
          </ol>
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={onAgain}>
              New table
            </button>
            <button type="button" className="btn btn-quiet" onClick={onExit}>
              Return to Zuno
            </button>
          </div>
        </>
      )}
      {s.phase !== "over" && s.phase !== "results" && s.phase !== "dealer" && (
        <div className="pl-row">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "end" })}>
            Close the table
          </button>
        </div>
      )}
    </section>
  );
}
