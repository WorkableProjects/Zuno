import { drawFeats } from "../../lib/feats/party";
import { paper } from "../../lib/feats/paper";
import { useFeats } from "../../lib/feats/useFeats";
import { useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Eye, EyeOff, Pencil, Trash2, Undo2 } from "lucide-react";
import type { DrawItFile } from "../../game-files/schema/party";
import { LocalShell, NameSetup, defaultNames, seatPlayers, useLocalGame, useSecondClock } from "../party/LocalBits";
import { CANVAS_H, CANVAS_W, paint, paintStroke, type Stroke } from "./canvasSync";
import { DEFAULT_DRAW_SETTINGS, createDraw, drawReducer, drawerOf, guessersLeft, settingsWithWords, toDrawOnline, type DrawSettings, type DrawState } from "./drawEngine";
import { useDrawItSounds } from "./useDrawItSounds";
import "./drawit.css";

export const LOCAL_DRAW_PLAYERS = { min: 2, max: 8 } as const;
const COLORS = ["#111827", "#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#8b5cf6", "#92400e"];
const SIZES = [4, 10, 22];

/** What the screen shows for a turn: the hand-off first, then the word choice, then the canvas, then the reveal. */
export type DrawStage = "handoff" | "choose" | "draw" | "reveal" | "over";
export function drawStage(s: DrawState, readyKey: number): DrawStage {
  if (s.phase === "over") return "over";
  if (s.phase === "reveal") return "reveal";
  if (s.phase === "draw") return "draw";
  return readyKey === s.turnKey ? "choose" : "handoff";
}

interface Props {
  file?: DrawItFile | null;
  onExit: () => void;
}

/** Draw It on one screen: pass the device to the drawer, who draws while everyone else shouts guesses. */
export function DrawItLocal({ file, onExit }: Props) {
  const base = file?.settings ?? DEFAULT_DRAW_SETTINGS;
  const settings = useMemo(() => settingsWithWords(base, file?.content.words ?? []), [base, file]);
  const [names, setNames] = useState(() => defaultNames(3));
  const [seated, setSeated] = useState<Array<{ id: string; name: string }> | null>(null);
  return (
    <LocalShell title="Draw It" accent="#F59E0B" gameType="drawit" confirmExit={seated !== null} onExit={onExit}>
      {seated ? (
        <DrawItGame key={seated.map((p) => p.name).join("|")} players={seated} settings={settings} onAgain={() => setSeated(null)} onExit={onExit} />
      ) : (
        <section className="card pl-main" aria-label="Set up">
          <div className="pl-head">
            <h2 className="rpg-h">Who is drawing?</h2>
          </div>
          <p className="meta">
            {settings.rounds} round{settings.rounds === 1 ? "" : "s"}, {settings.drawSeconds} seconds each. {file && file.content.words.length > 0 ? `Using the ${file.content.words.length} words in this file.` : "Using the built-in word list."}
          </p>
          <NameSetup label="Players" min={LOCAL_DRAW_PLAYERS.min} max={LOCAL_DRAW_PLAYERS.max} names={names} onChange={setNames} />
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={() => setSeated(seatPlayers(names))}>
              Start drawing
            </button>
          </div>
        </section>
      )}
    </LocalShell>
  );
}

export function DrawItGame({ players, settings, onAgain, onExit }: { players: Array<{ id: string; name: string }>; settings: DrawSettings; onAgain: () => void; onExit: () => void }) {
  const [s, dispatch] = useLocalGame(drawReducer, () => createDraw(players, settings, Math.floor(Math.random() * 2 ** 31)));
  const [readyKey, setReadyKey] = useState(-1);
  const [peek, setPeek] = useState(false);
  const online = useMemo(() => toDrawOnline(s), [s]);
  useDrawItSounds(online);
  useFeats("drawit", online, null, (a, b, me, n) => drawFeats(a, b, me, n, paper.colors));
  // Only the drawing clock runs by itself. Choosing a word and moving on wait for a tap.
  useSecondClock(s.phase === "draw", () => dispatch({ type: "tick" }));
  useEffect(() => setPeek(false), [s.turnKey, s.phase]);

  const stage = drawStage(s, readyKey);
  const drawer = drawerOf(s);
  const left = guessersLeft(s);
  const blanks = online.mask.filter((c) => c === "_").length;

  return (
    <section className="card pl-main draw-main" aria-live="polite">
      <div className="pl-head">
        <h2 className="rpg-h">{stage === "over" ? (s.endedEarly ? "Game ended" : "Game over") : stage === "handoff" || stage === "choose" ? `${drawer.name} draws next` : stage === "draw" ? `${drawer.name} is drawing` : "The word was"}</h2>
        {stage !== "over" && (
          <span className="meta">
            Round {Math.min(s.round, s.settings.rounds)} of {s.settings.rounds}
            {stage === "draw" ? ` · ${s.timeLeft}s left` : ""}
          </span>
        )}
      </div>

      <ul className="pl-scores" aria-label="Scores">
        {s.players.map((p) => (
          <li key={p.id} className={`pl-score${p.id === drawer?.id && stage !== "over" ? " is-on" : ""}`}>
            <span className="meta">
              {p.name}
              {p.id === drawer?.id && stage !== "over" ? " (drawer)" : p.id in s.turnPoints && stage === "draw" ? " (got it)" : ""}
            </span>
            <strong>{p.score}</strong>
          </li>
        ))}
      </ul>

      {stage === "handoff" && (
        <div className="pl-handoff">
          <h2 className="rpg-h">Pass the device to {drawer.name}</h2>
          <p className="meta">Everyone else, look away. {drawer.name} will see three secret words.</p>
          <button type="button" className="btn btn-primary" onClick={() => setReadyKey(s.turnKey)}>
            I am {drawer.name}, show my words
          </button>
        </div>
      )}

      {stage === "choose" && (
        <div className="pl-wordbox">
          <p className="meta">Pick one to draw. Do not say it out loud.</p>
          <div className="pl-choices">
            {s.choices.map((w, i) => (
              <button key={w} type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "move", by: drawer.id, move: { type: "pick", index: i } })}>
                {w}
              </button>
            ))}
          </div>
        </div>
      )}

      {stage === "draw" && (
        <>
          <div className="pl-wordbox">
            {peek && s.word ? <span className="pl-word">{s.word}</span> : <span className="pl-word" aria-label={`${blanks} letters hidden`}>{online.mask.map((c) => (c === "_" ? "_" : c)).join(" ")}</span>}
            <button type="button" className="btn btn-quiet btn-sm" aria-pressed={peek} onClick={() => setPeek((v) => !v)}>
              {peek ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              {peek ? "Hide the word" : `${drawer.name}: peek at the word`}
            </button>
          </div>
          <LocalCanvas key={s.turnKey} />
          <div className="pl-mark" role="group" aria-label="Who guessed it?">
            {left.map((p) => (
              <button key={p.id} type="button" className="btn btn-primary" onClick={() => dispatch({ type: "move", by: p.id, move: { type: "guess", text: s.word ?? "" } })}>
                {p.name} got it
              </button>
            ))}
            <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "skip" })}>
              {left.length === players.length - 1 ? "Nobody got it" : "Done"}
            </button>
          </div>
        </>
      )}

      {stage === "reveal" && (
        <div className="pl-wordbox">
          <span className="pl-word">{s.lastWord}</span>
          <ul className="draw-gains">
            {Object.entries(s.turnPoints)
              .sort((a, b) => b[1] - a[1])
              .map(([id, pts]) => (
                <li key={id}>
                  <span>
                    {s.players.find((p) => p.id === id)?.name}
                    {id === drawer.id ? " (drawer)" : ""}
                  </span>
                  <strong className="rpg-up">+{pts}</strong>
                </li>
              ))}
            {Object.keys(s.turnPoints).length === 0 && <li className="meta">Nobody got it.</li>}
          </ul>
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "skip" })}>
            Next drawer
          </button>
        </div>
      )}

      {stage === "over" && (
        <>
          <ol className="rpg-players party-standings" aria-label="Final scores">
            {[...s.players]
              .sort((a, b) => b.score - a.score)
              .map((p, i) => (
                <li key={p.id}>
                  <span className="rpg-rank">{i + 1}</span>
                  <span className="rpg-grow">{p.name}</span>
                  <strong className="rpg-money">{p.score}</strong>
                </li>
              ))}
          </ol>
          <div className="pl-row">
            <button type="button" className="btn btn-primary" onClick={onAgain}>
              Play again
            </button>
            <button type="button" className="btn btn-quiet" onClick={onExit}>
              Return to Zuno
            </button>
          </div>
        </>
      )}
      {(stage === "handoff" || stage === "choose" || stage === "draw" || stage === "reveal") && (
        <div className="pl-row">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => dispatch({ type: "end" })}>
            End game
          </button>
        </div>
      )}
    </section>
  );
}

/** A plain canvas for the drawer: brush, eraser, colours, sizes, undo and clear. Nothing leaves the device. */
export function LocalCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const active = useRef<Stroke | null>(null);
  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [count, setCount] = useState(0);

  const redraw = () => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    paint(ctx, strokes.current);
    if (active.current) paintStroke(ctx, active.current);
  };
  useEffect(redraw, []);

  const at = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * CANVAS_W), Math.round(((e.clientY - r.top) / r.height) * CANVAS_H)];
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const [x, y] = at(e);
    active.current = { t: tool, c: color, w: tool === "eraser" ? size * 2 : size, p: [x, y] };
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = active.current;
    if (!a) return;
    const [x, y] = at(e);
    a.p = [...a.p, x, y];
    redraw();
  };
  const up = () => {
    const a = active.current;
    if (!a) return;
    strokes.current = [...strokes.current, a];
    active.current = null;
    setCount(strokes.current.length);
    redraw();
  };

  return (
    <div className="draw-board">
      <canvas ref={ref} className="pl-canvas" width={CANVAS_W} height={CANVAS_H} aria-label="Drawing canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="pl-tools" role="toolbar" aria-label="Drawing tools">
        <button type="button" className="icon-btn" aria-label="Brush" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}>
          <Pencil size={20} strokeWidth={1.5} />
        </button>
        <button type="button" className="icon-btn" aria-label="Eraser" aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")}>
          <Eraser size={20} strokeWidth={1.5} />
        </button>
        {COLORS.map((c) => (
          <button key={c} type="button" className="pl-swatch" style={{ "--sw": c } as React.CSSProperties} aria-label={`Colour ${c}`} aria-pressed={color === c && tool === "pen"} onClick={() => (setColor(c), setTool("pen"))} />
        ))}
        {SIZES.map((n) => (
          <button key={n} type="button" className="btn btn-quiet btn-sm" aria-pressed={size === n} onClick={() => setSize(n)}>
            {n === SIZES[0] ? "Thin" : n === SIZES[1] ? "Medium" : "Thick"}
          </button>
        ))}
        <button type="button" className="icon-btn" aria-label="Undo" disabled={count === 0} onClick={() => ((strokes.current = strokes.current.slice(0, -1)), setCount(strokes.current.length), redraw())}>
          <Undo2 size={20} strokeWidth={1.5} />
        </button>
        <button type="button" className="icon-btn" aria-label="Clear the canvas" disabled={count === 0} onClick={() => ((strokes.current = []), setCount(0), redraw())}>
          <Trash2 size={20} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
