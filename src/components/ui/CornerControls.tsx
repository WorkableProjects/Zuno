import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BellOff, Bell, LayoutGrid, MessageCircle, Music2, Send, SmilePlus, Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import "./chat.css";
import { SoundBoard } from "./SoundBoard";
import { preloadBoardClips, useSoundboardListener } from "../../lib/soundboard";
import { useRoom } from "../../lib/room";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { CHAT_FEED_MS, CHAT_MAX, CHAT_REACTIONS, useChat, type ChatMessage } from "../../lib/chat";
import { isSfxEnabled, playSfx, subscribeSfx } from "../../lib/sfx";
import { getVolume, isMuted, setMuted, setVolume, subscribeMuted } from "../../lib/audio";

type Panel = "volume" | "board" | "chat";

/**
 * Bottom-right multi-button. One main button expands (hover, focus or click)
 * into volume, soundboard and chat buttons, each with its own popover. Recent
 * chat messages also surface in a small feed in the bottom-left.
 */
export function CornerControls({ docked = false }: { docked?: boolean }) {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const volume = useSyncExternalStore(subscribeMuted, getVolume, () => 0.7);
  const percent = Math.round(volume * 100);
  const sfxOn = useSyncExternalStore(subscribeSfx, isSfxEnabled, () => true);
  const silent = muted || percent === 0;
  const heardOff = silent || !sfxOn;
  const VolIcon = silent ? VolumeX : percent < 34 ? Volume : percent < 67 ? Volume1 : Volume2;
  const room = useRoom();
  useSoundboardListener();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [pinned, setPinned] = useState(false);
  // Kept here, not in ChatPanel, so an unsent draft survives closing the chat.
  const [draft, setDraft] = useState("");
  const active: Panel | null = panel === "chat" && !room ? null : panel;
  const chatOpen = active === "chat";
  const chat = useChat(room, chatOpen);
  const { feed, unread, dismiss } = chat;
  useEffect(() => {
    if (!room) setPanel((p) => (p === "chat" ? null : p));
  }, [room]);
  const root = useRef<HTMLDivElement>(null);
  const buttons = useRef<Partial<Record<Panel, HTMLButtonElement | null>>>({});
  const showBadge = !!room && !chatOpen && unread > 0;
  // A new message pops up on screen with a soft chime.
  const lastFeed = useRef<string | null>(null);
  useEffect(() => {
    const top = feed[feed.length - 1]?.key ?? null;
    if (top && top !== lastFeed.current) playSfx("open");
    lastFeed.current = top;
  }, [feed]);

  useEffect(() => {
    if (active === "board") void preloadBoardClips();
    if (!active && !pinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Keep the screen underneath from also reacting to this Escape.
      e.preventDefault();
      if (active) {
        buttons.current[active]?.focus();
        setPanel(null);
      } else setPinned(false);
    };
    const onDown = (e: PointerEvent) => {
      if (root.current?.contains(e.target as Node)) return;
      setPanel(null);
      setPinned(false);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [active, pinned]);

  // On phones the on-screen keyboard shrinks the visual viewport but not fixed
  // elements: lift the controls so the chat input stays visible above it.
  useEffect(() => {
    const vv = window.visualViewport;
    const el = root.current;
    if (!vv || !el) return;
    const apply = () => {
      const covered = chatOpen ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      el.style.setProperty("--kb", `${Math.round(covered)}px`);
    };
    apply();
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
      el.style.removeProperty("--kb");
    };
  }, [chatOpen]);

  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));
  const stackBtn = (p: Panel) => (el: HTMLButtonElement | null) => void (buttons.current[p] = el);
  const open = pinned || active !== null;

  return (
    <>
      <div className={`corner${docked ? " is-docked" : ""}`} ref={root} data-open={open}>
        <button
          type="button"
          className="icon-btn corner-main"
          aria-expanded={open}
          aria-controls="corner-stack"
          aria-label={showBadge ? `Sound and chat controls, ${unread} unread message${unread === 1 ? "" : "s"}` : "Sound and chat controls"}
          title="Sound and chat"
          onClick={(e) => {
            if (open) {
              setPanel(null);
              setPinned(false);
              e.currentTarget.blur();
            } else setPinned(true);
          }}
        >
          <LayoutGrid size={20} strokeWidth={1.5} />
          {showBadge && <span className="corner-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <div className="corner-stack" id="corner-stack" role="group" aria-label="Sound and chat">
          {room && (
            <button
              ref={stackBtn("chat")}
              type="button"
              className="icon-btn corner-sub"
              aria-expanded={chatOpen}
              aria-controls="corner-chat"
              aria-label={showBadge ? `Chat, ${unread} unread` : "Chat"}
              title="Chat"
              onClick={() => toggle("chat")}
            >
              <MessageCircle size={18} strokeWidth={1.5} />
              {showBadge && <span className="corner-badge corner-badge-sub" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
            </button>
          )}
          <button ref={stackBtn("board")} type="button" className="icon-btn corner-sub" aria-expanded={active === "board"} aria-controls="corner-board" aria-label="Soundboard" title="Soundboard" onClick={() => toggle("board")}>
            <Music2 size={18} strokeWidth={1.5} />
          </button>
          <button ref={stackBtn("volume")} type="button" className="icon-btn corner-sub" aria-expanded={active === "volume"} aria-controls="corner-volume" aria-label="Volume" title={silent ? "Sound off" : `Volume ${percent}%`} onClick={() => toggle("volume")}>
            <VolIcon size={18} strokeWidth={1.5} />
          </button>
        </div>

        {active === "volume" && (
          <div className="corner-panel corner-volume" id="corner-volume" role="group" aria-label="Volume">
            <span className="corner-level" aria-hidden="true">{silent ? "Off" : `${percent}%`}</span>
            <input
              type="range"
              className="corner-slider"
              min={0}
              max={100}
              step={1}
              value={muted ? 0 : percent}
              aria-label="Volume"
              aria-valuetext={silent ? "Off" : `${percent} percent`}
              style={{ "--level": `${muted ? 0 : percent}%` } as React.CSSProperties}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
            />
            <button
              type="button"
              className="icon-btn corner-sub"
              aria-pressed={muted}
              aria-label={muted ? "Sound is off. Turn sound on" : "Sound is on. Turn sound off"}
              title={muted ? "Turn sound on" : "Turn sound off"}
              onClick={() => {
                // Unmuting at 0% would still be silent, so bring the level back up.
                if (muted && percent === 0) setVolume(0.7);
                setMuted(!muted);
              }}
            >
              <VolIcon size={18} strokeWidth={1.5} />
            </button>
          </div>
        )}

        {active === "board" && (
          <div className="corner-panel corner-board" id="corner-board" role="group" aria-label="Soundboard">
            <SoundBoard />
            <p className="corner-hint">{room ? "Plays for everyone in this room" : "Plays on this device"}</p>
            {heardOff && <p className="corner-hint corner-warn" role="status">{!sfxOn && !silent ? "Sound effects are off in Settings, so you will not hear the board." : "Sound is off, so you will not hear the board."}</p>}
          </div>
        )}

        {chatOpen && <ChatPanel chat={chat} value={draft} onChange={setDraft} />}
      </div>

      {room && !chatOpen && feed.length > 0 && (
        <ul className="chat-feed" aria-label="New chat messages">
          {feed.map((m) => (
            <ChatFeedItem
              key={m.key}
              m={m}
              onTimeout={() => dismiss(m.key)}
              onOpen={() => {
                dismiss(m.key);
                setPanel("chat");
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}

function ChatPanel({ chat, value, onChange }: { chat: ReturnType<typeof useChat>; value: string; onChange: (text: string) => void }) {
  const { messages, send, muted, mute, unmute, reactions, react, hiddenCount } = chat;
  const [note, setNote] = useState("");
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [showMuted, setShowMuted] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  useLayoutEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);
  const submit = async () => {
    if (!value.trim()) return;
    const r = await send(value);
    if (r === "ok") {
      onChange("");
      setNote("");
    } else if (r === "cooldown") setNote("One message per second.");
    else if (r === "error") setNote("Could not send. Try again.");
    input.current?.focus();
  };
  return (
    <div className="corner-panel corner-chat" id="corner-chat" role="group" aria-label="Chat">
      <div className="chat-list" ref={list} role="log" aria-live="polite" aria-label="Messages" tabIndex={0}>
        {messages.length === 0 && <p className="corner-hint">No messages yet.</p>}
        {messages.map((m) => (
          <div key={m.key} className={`chat-msg${m.own ? " chat-own" : ""}`}>
            <p className="chat-line">
              <StyledUsername as="strong" className="chat-name" name={m.n} styleId={m.s} />
              <span className="chat-text">{m.t}</span>
            </p>
            <div className="chat-tools">
              {(reactions[m.key] ?? []).map((e) => (
                <button key={e} type="button" className="chat-react is-on" aria-pressed="true" aria-label={`Remove reaction ${e}`} onClick={() => react(m.key, e)}>
                  {e}
                </button>
              ))}
              <button type="button" className="chat-react" aria-expanded={pickFor === m.key} aria-label="Add a reaction" title="React (only you see reactions)" onClick={() => setPickFor((k) => (k === m.key ? null : m.key))}>
                <SmilePlus size={14} strokeWidth={1.5} />
              </button>
              {!m.own && (
                <button type="button" className="chat-react" aria-label={`Mute ${m.n}`} title={`Mute ${m.n} on this device`} onClick={() => mute(m.n)}>
                  <BellOff size={14} strokeWidth={1.5} />
                </button>
              )}
            </div>
            {pickFor === m.key && (
              <div className="chat-picker" role="group" aria-label="Pick a reaction">
                {CHAT_REACTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    className="chat-react"
                    aria-label={`React ${e}`}
                    onClick={() => {
                      react(m.key, e);
                      setPickFor(null);
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {muted.length > 0 && (
        <div className="chat-muted">
          <button type="button" className="chat-react chat-muted-toggle" aria-expanded={showMuted} onClick={() => setShowMuted((v) => !v)}>
            <Bell size={14} strokeWidth={1.5} /> Muted ({muted.length}){hiddenCount > 0 ? `, ${hiddenCount} hidden` : ""}
          </button>
          {showMuted && (
            <ul className="chat-muted-list">
              {muted.map((n) => (
                <li key={n}>
                  <span>{n}</span>
                  <button type="button" className="chat-react" aria-label={`Unmute ${n}`} onClick={() => unmute(n)}>
                    Unmute
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={input}
          className="chat-input"
          value={value}
          maxLength={CHAT_MAX}
          autoComplete="off"
          placeholder="Message"
          aria-label="Message"
          onChange={(e) => {
            onChange(e.target.value);
            setNote("");
          }}
        />
        <button type="submit" className="icon-btn chat-send" aria-label="Send message" title="Send" disabled={!value.trim()}>
          <Send size={16} strokeWidth={1.5} />
        </button>
      </form>
      {(note || value.length >= CHAT_MAX - 40) && (
        <div className="chat-foot" aria-live="polite">
          <span className="chat-note">{note}</span>
          {value.length >= CHAT_MAX - 40 && <span className="chat-count">{value.length}/{CHAT_MAX}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * One chat pop-up. It leaves after CHAT_FEED_MS, but the countdown pauses
 * while the pointer rests on it or it has focus, so a message is never pulled
 * away mid-read.
 */
function ChatFeedItem({ m, onTimeout, onOpen }: { m: ChatMessage; onTimeout: () => void; onOpen: () => void }) {
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const remaining = useRef(CHAT_FEED_MS);
  const started = useRef(0);
  const done = useRef(onTimeout);
  done.current = onTimeout;
  useEffect(() => {
    if (paused || leaving) return;
    started.current = performance.now();
    const id = window.setTimeout(() => setLeaving(true), remaining.current);
    return () => {
      window.clearTimeout(id);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
    };
  }, [paused, leaving]);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => done.current(), 320);
    return () => window.clearTimeout(id);
  }, [leaving]);
  return (
    <li
      className={`chat-feed-item${paused ? " is-paused" : ""}${leaving ? " is-leaving" : ""}`}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <button type="button" className="chat-feed-btn" aria-label={`${m.n} says: ${m.t}. Open chat`} onClick={onOpen}>
        <span className="chat-feed-avatar" aria-hidden="true">
          {m.n.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <span className="chat-feed-body">
          <StyledUsername as="strong" className="chat-name" name={m.n} styleId={m.s} />
          <span className="chat-text">{m.t}</span>
        </span>
        <span className="chat-feed-hint" aria-hidden="true">
          <MessageCircle size={14} strokeWidth={2} />
        </span>
        <span className="chat-feed-timer" aria-hidden="true" />
      </button>
    </li>
  );
}
