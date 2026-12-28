import { rpgFeats, type RpgView } from "../../lib/feats/party";
import { useFeats } from "../../lib/feats/useFeats";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, EyeOff, Plus, X } from "lucide-react";
import { formatCoins, type RpgFile } from "../../game-files/schema/rpg";
import { gameFontStyle } from "../gameFont";
import { reportEvent } from "../../lib/achievements";
import { playSfx } from "../../lib/sfx";
import { CHOICES, WINS_NEEDED, isMoney, playerById, rpgReducer, standings, type Choice, type RpgState } from "./rpgEngine";
import { LOCAL_MAX_PLAYERS, LOCAL_MIN_PLAYERS, challengeLocal, closeOverlay, createLocalSession, nextTurn, playRoundLocal, validateLocalNames } from "./rpgLocal";
import { RpgTitle } from "./RpgTitle";
import "./rpg.css";

const LABEL: Record<Choice, string> = { rock: "Rock", paper: "Paper", scissors: "Scissors" };

interface Props {
  file: RpgFile;
  onExit: () => void;
}

/** Rock Paper Gamble on one device: 2 to 6 players take turns, and a hand-off screen hides each choice. */
export function RpgLocalPlay({ file, onExit }: Props) {
  const [names, setNames] = useState<string[]>(["", ""]);
  const [game, setGame] = useState<RpgState | null>(null);
  const money = file.settings.startingMoney;
  const seen = useMemo<RpgView | null>(() => game && { phase: game.phase, players: game.players, startingMoney: money, result: game.result, bomb: game.bomb, event: game.event, endedEarly: game.endedEarly, match: game.match, duel: game.duel }, [game, money]);
  useFeats("rpg", seen, null, rpgFeats);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const style = { "--game": file.appearance.accentColor, ...gameFontStyle("rpg") } as React.CSSProperties;

  const bar = (
    <header className="screen-bar" data-nav-row="0">
      <button type="button" className="icon-btn" aria-label="Leave the game" onClick={onExit}>
        <ArrowLeft size={20} strokeWidth={1.5} />
      </button>
      <span className="screen-bar-title">Rock Paper Gamble on one device</span>
    </header>
  );

  if (!game) {
    return (
      <main className="screen game-scope" style={style}>
        {bar}
        <Setup names={names} setNames={setNames} money={file.settings.startingMoney} onStart={(n, money) => setGame(createLocalSession(n, money))} />
      </main>
    );
  }

  return (
    <main className="screen game-scope" style={style}>
      {bar}
      <div className="rpgl">
        {game.phase === "over" ? (
          <Over game={game} onAgain={() => setGame(createLocalSession(game.players.map((p) => p.name), file.settings.startingMoney))} onExit={onExit} />
        ) : (
          <>
            <Standings game={game} />
            {game.phase === "select" && <Select game={game} onChallenge={(t, w) => setGame((g) => (g ? challengeLocal(g, t, w) : g))} />}
            {game.phase === "duel" && game.duel && (
              <DuelPanel
                key={`${game.match}-${game.duel.round}-${game.duel.overlay > 0 ? "o" : "p"}`}
                game={game}
                onRound={(a, b) => setGame((g) => (g ? playRoundLocal(g, a, b) : g))}
                onContinue={() => setGame((g) => (g ? closeOverlay(g) : g))}
              />
            )}
            {game.phase === "results" && <Results game={game} onNext={() => setGame((g) => (g ? nextTurn(g) : g))} />}
            <div className="rpgl-foot">
              {confirmEnd ? (
                <>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setGame((g) => (g ? rpgReducer(g, { type: "endGame" }) : g))}>Confirm: end the game</button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmEnd(false)}>Cancel</button>
                </>
              ) : (
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmEnd(true)}>End game</button>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Setup({ names, setNames, money, onStart }: { names: string[]; setNames: (n: string[]) => void; money: number; onStart: (names: string[], money: number) => void }) {
  const [tried, setTried] = useState(false);
  const problems = useMemo(() => validateLocalNames(names), [names]);
  return (
    <form
      className="setup rpgl"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (problems.length === 0) onStart(names.map((n) => n.trim()), money);
      }}
    >
      <div className="setup-intro">
        <RpgTitle />
        <p className="page-lede">Pass one device around. Each duelist picks in private, and a hand-off screen hides the choice. Everyone starts with {formatCoins(money)}.</p>
      </div>
      <div className="card rpgl-card">
        <h2 className="liar-h">Players</h2>
        <ul className="rpgl-names" aria-label="Player names">
          {names.map((n, i) => (
            <li key={i}>
              <label className="rpgl-grow">
                <span className="sr-only">Player {i + 1} name</span>
                <input className="input" maxLength={20} placeholder={`Player ${i + 1}`} value={n} data-autofocus={i === 0 ? "" : undefined} onChange={(e) => setNames(names.map((x, k) => (k === i ? e.target.value : x)))} />
              </label>
              <button type="button" className="icon-btn" aria-label={`Remove player ${i + 1}`} disabled={names.length <= LOCAL_MIN_PLAYERS} onClick={() => setNames(names.filter((_, k) => k !== i))}>
                <X size={18} strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-quiet" disabled={names.length >= LOCAL_MAX_PLAYERS} onClick={() => setNames([...names, ""])}>
          <Plus size={16} strokeWidth={1.5} />
          Add player
        </button>
        {tried && problems.length > 0 && (
          <div className="notice" role="alert">
            <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        <button type="submit" className="btn btn-primary">Start game</button>
      </div>
    </form>
  );
}

function Standings({ game }: { game: RpgState }) {
  return (
    <ul className="rpgl-standings" aria-label="Coins">
      {game.players.map((p, i) => (
        <li key={p.id} className={`${i === game.active && game.phase !== "results" ? "is-turn " : ""}${p.coins <= 0 ? "is-out" : ""}`}>
          <span>{p.name}</span>
          <span className="rpg-balance">{formatCoins(p.coins)}</span>
        </li>
      ))}
    </ul>
  );
}

function Select({ game, onChallenge }: { game: RpgState; onChallenge: (target: string, wager: number) => void }) {
  const me = game.players[game.active];
  const foes = game.players.filter((p) => p.id !== me.id && !p.removed && p.coins > 0);
  const [target, setTarget] = useState(foes[0]?.id ?? "");
  const [wagerText, setWagerText] = useState("0");
  const foe = playerById(game, target);
  const max = foe ? Math.min(me.coins, foe.coins) : 0;
  const wager = Number(wagerText);
  const wagerOk = wagerText.trim() !== "" && Number.isInteger(wager) && (wager === 0 || isMoney(wager, max));
  return (
    <section className="card rpgl-card" aria-label="Choose an opponent">
      <h2 className="liar-h">{me.name}, pick an opponent</h2>
      <div className="rpgl-pick" role="group" aria-label="Opponent">
        {foes.map((p) => (
          <button key={p.id} type="button" className={`chip${target === p.id ? " is-picked" : ""}`} aria-pressed={target === p.id} onClick={() => setTarget(p.id)}>
            {p.name} · {formatCoins(p.coins)}
          </button>
        ))}
      </div>
      <label className="rpgl-field">
        <span className="field-label">Wager each (0 for a friendly duel, up to {formatCoins(max)})</span>
        <input className="input" inputMode="numeric" value={wagerText} onChange={(e) => setWagerText(e.target.value.replace(/[^0-9]/g, ""))} />
      </label>
      <div className="rpgl-pick" role="group" aria-label="Wager presets">
        {[0, Math.floor(max / 4), Math.floor(max / 2), max].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
          <button key={v} type="button" className="chip" onClick={() => setWagerText(String(v))}>{v === 0 ? "No wager" : v === max ? `All in ${formatCoins(v)}` : formatCoins(v)}</button>
        ))}
      </div>
      {!wagerOk && <p className="rpg-problem" role="alert">The wager must be a whole number from 0 to {formatCoins(max)}.</p>}
      <button type="button" className="btn btn-primary" disabled={!target || !wagerOk} onClick={() => onChallenge(target, wager)}>
        Challenge {foe?.name ?? ""}
      </button>
    </section>
  );
}

type Step = "first-gate" | "first-pick" | "second-gate" | "second-pick";

function DuelPanel({ game, onRound, onContinue }: { game: RpgState; onRound: (a: { id: string; choice: Choice }, b: { id: string; choice: Choice }) => void; onContinue: () => void }) {
  const duel = game.duel!;
  const a = playerById(game, duel.challenger)!;
  const b = playerById(game, duel.challengee)!;
  const [step, setStep] = useState<Step>("first-gate");
  const held = useRef<Choice | null>(null);

  const score = (
    <p className="meta" aria-live="polite">
      {a.name} {duel.score[a.id] ?? 0} : {duel.score[b.id] ?? 0} {b.name} · first to {WINS_NEEDED} · {duel.wager > 0 ? `${formatCoins(duel.wager)} each` : "no wager"}
    </p>
  );

  if (duel.overlay > 0 && duel.last) {
    const o = duel.last;
    const winner = o.winner ? playerById(game, o.winner)?.name : null;
    return (
      <section className="card rpgl-card" aria-label="Round result">
        <h2 className="liar-h" aria-live="polite">{winner ? `${winner} wins the round` : "Tie. The round is replayed"}</h2>
        <p>
          {a.name}: {o.picks[a.id] ? LABEL[o.picks[a.id]!] : "no pick"} · {b.name}: {o.picks[b.id] ? LABEL[o.picks[b.id]!] : "no pick"}
        </p>
        {score}
        <button type="button" className="btn btn-primary" data-autofocus ref={(el) => el?.focus()} onClick={onContinue}>Continue</button>
      </section>
    );
  }

  const gate = (who: string, next: Step) => (
    <section className="card rpgl-card rpgl-gate" aria-label="Hand-off">
      <EyeOff size={28} strokeWidth={1.5} aria-hidden="true" />
      <h2 className="liar-h">Pass the device to {who}</h2>
      <p className="meta">{who} picks in private. Everyone else, look away. Round {duel.round}.</p>
      <button type="button" className="btn btn-primary" data-autofocus ref={(el) => el?.focus()} onClick={() => setStep(next)}>I am {who}</button>
    </section>
  );
  const picker = (who: string, onPick: (c: Choice) => void) => (
    <section className="card rpgl-card" aria-label={`${who} picks`}>
      <h2 className="liar-h">{who}, choose your throw</h2>
      {score}
      <div className="rpgl-throws" role="group" aria-label="Rock, paper or scissors">
        {CHOICES.map((c) => (
          <button key={c} type="button" className="btn btn-secondary rpgl-throw" onClick={() => onPick(c)}>{LABEL[c]}</button>
        ))}
      </div>
    </section>
  );

  if (step === "first-gate") return gate(a.name, "first-pick");
  if (step === "first-pick")
    return picker(a.name, (c) => {
      held.current = c;
      setStep("second-gate");
    });
  if (step === "second-gate") return gate(b.name, "second-pick");
  return picker(b.name, (c) => {
    const first = held.current;
    held.current = null;
    if (first) {
      playSfx("reveal");
      onRound({ id: a.id, choice: first }, { id: b.id, choice: c });
    }
  });
}

function Results({ game, onNext }: { game: RpgState; onNext: () => void }) {
  const r = game.result;
  const winner = r?.winner ? playerById(game, r.winner)?.name : null;
  return (
    <section className="card rpgl-card" aria-label="Duel result">
      <h2 className="liar-h" aria-live="polite">{winner ? `${winner} wins the duel` : "The duel is void"}</h2>
      {r && !r.void && <p>Pool: {formatCoins(r.pool)}</p>}
      {r && Object.keys(r.delta).length > 0 && (
        <ul className="rpgl-delta" aria-label="Coin changes">
          {Object.entries(r.delta).filter(([, n]) => n !== 0).map(([id, n]) => (
            <li key={id}>{playerById(game, id)?.name}: {n > 0 ? "+" : "-"}{formatCoins(Math.abs(n))}</li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-primary" data-autofocus ref={(el) => el?.focus()} onClick={onNext}>Next turn</button>
    </section>
  );
}

function Over({ game, onAgain, onExit }: { game: RpgState; onAgain: () => void; onExit: () => void }) {
  const ranked = standings(game);
  const top = ranked[0];
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return;
    reported.current = true;
    if (!game.endedEarly && top && top.coins > 0) reportEvent("rpg", "wonLocal");
    playSfx("win");
  }, [game.endedEarly, top]);
  return (
    <section className="card rpgl-card" aria-label="Final standings">
      <h1 className="page-title">{game.endedEarly ? "Game ended" : `${top?.name ?? "Nobody"} wins`}</h1>
      <ol className="rpgl-delta">
        {ranked.map((p) => <li key={p.id}>{p.name}: {formatCoins(p.coins)}</li>)}
      </ol>
      <div className="rpg-row">
        <button type="button" className="btn btn-primary" data-autofocus ref={(el) => el?.focus()} onClick={onAgain}>Play again</button>
        <button type="button" className="btn btn-quiet" onClick={onExit}>Return to Zuno</button>
      </div>
    </section>
  );
}

