import { headbandsFeats } from "../../lib/feats/party";
import { useFeats } from "../../lib/feats/useFeats";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRegisterRoom } from "../../lib/room";
import { sanitizeChatName } from "../../lib/chat";
import { ArrowLeft, Flag, Pause, Play, RotateCcw, Users } from "lucide-react";
import type { HeadbandsFile } from "../../game-files/schema/headbands";
import { ZunoMark } from "../../components/brand/Logo";
import { useEscape } from "../../components/navigation/spatialNav";
import { ConfirmDialog } from "../../components/ui/Dialog";
import type { HeadbandsStart } from "./HeadbandsSetup";
import { PhoneGame } from "./PhoneGame";
import { HostStrip } from "./HostStrip";
import { Turn } from "./TurnView";
import { Recap } from "./Recap";
import { RoundTimer } from "./RoundTimer";
import { GuessDialog, OverrideDialog, PlayersDialog } from "./HeadbandsDialogs";
import type { Dispatch } from "./hbShared";
import { reportEvent } from "../../lib/achievements";
import { useHeadbandsSounds } from "./useHeadbandsSounds";
import { moveToAction, playerId, publishGame, watchLobby, watchMoves, type LobbyState, type OnlineGame, type PlayerMove } from "./lobby";
import { createSession, deckOf, getPlayer, sessionReducer, solvedCount, type SessionAction, type SessionState } from "./headbandsEngine";
import "../jeopardy/jeopardy.css";
import "./headbands.css";
import { gameFontStyle } from "../gameFont";

interface Props {
  file: HeadbandsFile;
  start: HeadbandsStart;
  /** Set when players joined from their phones: the game is published to the lobby. */
  lobbyCode?: string;
  /** Back to setup for a fresh deal. */
  onAgain: () => void;
  onExit: () => void;
}

type Confirm = "exit" | "restart" | "end" | "reveal" | { remove: string } | { solve: string } | null;
/** What the phones see. No identities and no undo history. */
function toOnline(state: SessionState): OnlineGame {
  return {
    phase: state.phase,
    mode: state.mode,
    rules: state.rules,
    turn: state.turn,
    current: state.current,
    paused: state.paused,
    revealed: state.revealed,
    endedEarly: state.endedEarly,
    order: state.order,
    players: state.players.map(({ id, name, solved, solvedOrder, byHost, removed, questions, guesses, status, passes }) => ({ id, name, solved, solvedOrder, byHost, removed, questions, guesses, status, passes })),
    revision: state.revision,
    pending: state.pending,
    lastGuess: state.lastGuess,
    log: state.log,
  };
}

export function HeadbandsGame({ file, start, lobbyCode, onAgain, onExit }: Props) {
  const deck = useMemo(() => deckOf(file.content.identities), [file]);
  const reducer = useCallback((state: SessionState, action: SessionAction) => sessionReducer(deck, state, action), [deck]);
  const [state, rawDispatch] = useReducer(reducer, null, () => createSession(start.players, start.mode, start.rules));
  const [confirm, setConfirm] = useState<Confirm>(null);
  // Score-affecting host overrides always go through a confirmation.
  const dispatch = useCallback<Dispatch>(
    (action) => {
      if (action.type === "markCorrect" && action.reason === undefined) {
        const id = action.playerId ?? state.current;
        if (id) setConfirm({ solve: id });
        return;
      }
      rawDispatch(action);
    },
    [state.current],
  );
  const [timerKey, setTimerKey] = useState(0);
  const [guessOpen, setGuessOpen] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  /** Notes last for this game, across turns. */
  const [notesId] = useState(() => Date.now().toString(36));
  const stage = useRef<HTMLDivElement>(null);
  /** Online, the host is a regular player on this device. */
  const me = useMemo(() => playerId(), []);
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  useEffect(() => {
    if (!lobbyCode) return;
    return watchLobby(lobbyCode, setLobby, () => undefined);
  }, [lobbyCode]);
  // When the host also plays, the chat shows their player name too.
  const hostPlayerName = lobby?.players[me]?.name?.trim();
  useRegisterRoom(lobbyCode ? `hb/${lobbyCode}` : null, hostPlayerName ? sanitizeChatName(`Host (${hostPlayerName})`) : "Host");
  const onHostMove = useCallback(
    (move: PlayerMove) => {
      const action = moveToAction(move, me);
      if (action) dispatch(action);
    },
    [me],
  );

  useHeadbandsSounds(state);
  // With a room open everybody has a phone, and each phone reports its own.
  useFeats("headbands", state, lobbyCode ? me : null, (a, b, who, n) => headbandsFeats(a, b, who, n).filter((id) => id !== "guessedIdentity"));
  const solvedSeen = useRef(0);
  useEffect(() => {
    const n = solvedCount(state);
    if (n > solvedSeen.current) reportEvent("headbands", "guessedIdentity");
    solvedSeen.current = n;
  }, [state]);
  const current = getPlayer(state, state.current);
  const solved = solvedCount(state);
  const total = state.players.filter((p) => !p.removed).length;

  // Online: publish every change, and apply the moves players send from their phones.
  const published = useMemo(() => JSON.stringify(toOnline(state)), [state]);
  useEffect(() => {
    if (lobbyCode) void publishGame(lobbyCode, JSON.parse(published) as OnlineGame).catch(() => undefined);
  }, [lobbyCode, published]);
  useEffect(() => {
    if (!lobbyCode) return;
    return watchMoves(lobbyCode, (by, move) => {
      const action = moveToAction(move, by);
      if (action) dispatch(action);
    });
  }, [lobbyCode]);

  const stageKey = `${state.phase}:${state.current}:${state.turn}:${state.cardVisible}:${state.paused}:${state.lastGuess ? (state.lastGuess.correct ? "right" : "wrong") : ""}`;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const target = el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>("button:not([disabled])");
    target?.focus({ preventScroll: true });
  }, [stageKey]);

  useEscape(
    useCallback(() => {
      if (state.phase === "over") onExit();
      else if (state.cardVisible) dispatch({ type: "hideCard" });
      else setConfirm("exit");
    }, [state.phase, state.cardVisible, onExit]),
    !guessOpen && !playersOpen && confirm === null,
  );

  return (
    <main className="screen game hb-game game-scope" style={{ "--game": file.appearance.accentColor, ...gameFontStyle("headbands") } as React.CSSProperties}>
      <header className="screen-bar game-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Exit to dashboard" onClick={() => (state.phase === "over" ? onExit() : setConfirm("exit"))}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <ZunoMark size={24} />
        <span className="screen-bar-title game-title">{file.metadata.title}</span>
        <span className="screen-bar-spacer" />
        {state.phase === "play" && (
          <>
            <span className="meta game-left">
              {solved} of {total} solved
            </span>
            {(state.rules.roundSeconds ?? 0) > 0 && <RoundTimer key={timerKey} seconds={state.rules.roundSeconds!} paused={state.paused} onExpire={() => dispatch({ type: "end" })} />}
            <button type="button" className="btn btn-quiet btn-sm" aria-label={state.paused ? "Resume" : "Pause"} aria-pressed={state.paused} onClick={() => dispatch({ type: state.paused ? "resume" : "pause" })}>
              {state.paused ? <Play size={18} strokeWidth={1.5} /> : <Pause size={18} strokeWidth={1.5} />}
              <span className="hb-bar-label">{state.paused ? "Resume" : "Pause"}</span>
            </button>
            <button type="button" className="btn btn-quiet btn-sm" aria-label="Players" onClick={() => setPlayersOpen(true)}>
              <Users size={18} strokeWidth={1.5} />
              <span className="hb-bar-label">Players</span>
            </button>
            <button type="button" className="btn btn-quiet btn-sm" aria-label="Restart round" onClick={() => setConfirm("restart")}>
              <RotateCcw size={18} strokeWidth={1.5} />
              <span className="hb-bar-label">Restart</span>
            </button>
            <button type="button" className="btn btn-quiet btn-sm" aria-label="End game" onClick={() => setConfirm("end")}>
              <Flag size={18} strokeWidth={1.5} />
              <span className="hb-bar-label">End game</span>
            </button>
          </>
        )}
      </header>

      <div className="stage hb-stage" ref={stage} key={state.phase === "over" ? "over" : `turn-${state.turn}`}>
        {state.phase === "play" && current && lobbyCode && (
          <div className="hb-host-play">
            <HostStrip state={state} current={current} dispatch={dispatch} />
            {lobby ? <PhoneGame code={lobbyCode} me={me} lobby={lobby} game={toOnline(state)} onMove={onHostMove} /> : <p className="meta" role="status">Connecting…</p>}
          </div>
        )}
        {state.phase === "play" && current && !lobbyCode && <Turn file={file} state={state} current={current} dispatch={dispatch} notesId={notesId} onGuess={() => setGuessOpen(true)} />}
        {state.phase === "over" && <Recap file={file} state={state} onReveal={() => setConfirm("reveal")} onAgain={onAgain} onExit={onExit} />}
      </div>

      {guessOpen && current && (
        <GuessDialog
          name={current.name}
          onSubmit={(text, confidence) => dispatch({ type: "guess", text, confidence })}
          onClose={() => setGuessOpen(false)}
        />
      )}
      {playersOpen && <PlayersDialog state={state} dispatch={dispatch} onRemove={(id) => setConfirm({ remove: id })} onClose={() => setPlayersOpen(false)} />}

      {confirm === "exit" && <ConfirmDialog title="Leave this game?" text="The session ends and progress is not kept." confirmLabel="Leave game" danger onConfirm={onExit} onClose={() => setConfirm(null)} />}
      {confirm === "restart" && (
        <ConfirmDialog
          title="Restart the round?"
          text="Everyone keeps the same identity. Solved players, questions and guesses are cleared."
          confirmLabel="Restart round"
          danger
          onConfirm={() => {
            setTimerKey((k) => k + 1);
            dispatch({ type: "restart" });
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === "end" && (
        <ConfirmDialog
          title="End the game now?"
          text="Players who have not solved will not see their identities unless you choose to reveal them on the next screen."
          confirmLabel="End game"
          danger
          onConfirm={() => dispatch({ type: "end" })}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === "reveal" && (
        <ConfirmDialog
          title="Reveal every identity?"
          text="Everyone who did not solve will see their identity on this screen."
          confirmLabel="Reveal"
          onConfirm={() => dispatch({ type: "reveal" })}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm !== null && typeof confirm === "object" && "solve" in confirm && (
        <OverrideDialog
          name={getPlayer(state, confirm.solve)?.name ?? "this player"}
          onConfirm={(reason) => rawDispatch({ type: "markCorrect", playerId: confirm.solve, reason })}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm !== null && typeof confirm === "object" && "remove" in confirm && (
        <ConfirmDialog
          title={`Remove ${getPlayer(state, confirm.remove)?.name ?? "this player"}?`}
          text="They leave the turn order. The game continues with everyone else."
          confirmLabel="Remove player"
          danger
          onConfirm={() => dispatch({ type: "remove", playerId: confirm.remove })}
          onClose={() => setConfirm(null)}
        />
      )}
    </main>
  );
}
