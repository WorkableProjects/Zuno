import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bell, BellOff, MessageCircle, Send, SmilePlus } from "lucide-react";
import { CHAT_FEED_MS, CHAT_MAX, CHAT_REACTIONS, type ChatMessage, type useChat } from "../../lib/chat";
import { StyledUsername } from "../cosmetics/Cosmetics";
import "../ui/chat.css";

/** The room's chat, in the control center. */
export function ChatPanel({ chat, value, onChange }: { chat: ReturnType<typeof useChat>; value: string; onChange: (text: string) => void }) {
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
    <div className="cc-chat" role="group" aria-label="Chat">
      <div className="chat-list" ref={list} role="log" aria-live="polite" aria-label="Messages" tabIndex={0}>
        {messages.length === 0 && <p className="cc-hint">No messages yet.</p>}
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
          data-autofocus=""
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
export function ChatFeedItem({ m, onTimeout, onOpen }: { m: ChatMessage; onTimeout: () => void; onOpen: () => void }) {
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
