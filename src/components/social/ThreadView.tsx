import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, CheckCheck, CornerUpLeft, Flag, Gamepad2, Hand, ImagePlus, MoreHorizontal, Pencil, Pin, PinOff, Search, SendHorizontal, Smile, SmilePlus, Undo2, X } from "lucide-react";
import { getEngine } from "../../games/registry";
import { playSfx } from "../../lib/sfx";
import { useRoom } from "../../lib/room";
import { chatName, editMessage, IN, markSeen, personOf, pin, react, report, runsGroup, searchChat, send, takeBack, typing, useSocial, watchThread, type Draft, type Thread } from "../../lib/social";
import { useProfile } from "../../lib/profile";
import { gifPath, searchGifs } from "../../lib/gifCatalogue";
import { OWNER_UID } from "../../lib/cosmetics";
import { gameOfRoom, gifFrom, isGifLink, MEDIA_MAX, onlyEmoji, ROOM_RE, rowsOf, streakNow, TEXT_MAX, type Message } from "../../lib/socialCore";
import { MessageText } from "../ui/RichText";
import { TileCover } from "../dashboard/GameTile";
import { ConfirmDialog, Dialog } from "../ui/Dialog";
import { ChatFace, day, doing, Gif, Name, Picture, shrinkToSend, Sticker, STICKERS, stickerName, time, ZunoFace } from "./bits";

const REACT = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
const SMILES = ["😀", "😂", "🥲", "😎", "😭", "😡", "🤔", "🤯", "😴", "🤝", "👏", "🙌", "👀", "💀", "🔥", "❤️", "💯", "🎉", "🏆", "🏈", "🎮", "🎲", "🎨", "🃏", "🍕", "☕", "👋", "✌️", "👌", "🙏", "🫡", "🐐"];
/** What was being written in each chat, until it is sent. */
const drafts = new Map<string, string>();

function Words({ t }: { t: string }) {
  return <MessageText text={t} />;
}

/** One chat: what was said, and the place to say something. Used by the page and by the control center, which leaves out what does not fit. */
export function ThreadView({ cid, small = false, head, onJoin }: { cid: string; small?: boolean; head?: React.ReactNode; onJoin: (room: string) => void }) {
  const s = useSocial(), chat = s.chats[cid], me = s.me!, room = useRoom(), profile = useProfile();
  const adminMe = !!profile?.admin, ownerMe = me === OWNER_UID, [asZuno, setAsZuno] = useState(false);
  const [n, setN] = useState(small ? 30 : 60), [th, setTh] = useState<Thread>({ list: [], ready: false, reactions: {}, seen: {}, typing: {}, more: false });
  const [text, setText] = useState(() => drafts.get(cid) ?? ""), [re, setRe] = useState<Message | null>(null), [edit, setEdit] = useState<Message | null>(null), [tray, setTray] = useState<"smile" | "sticker" | "gif" | null>(null);
  const [menu, setMenu] = useState<string | null>(null), [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false), [large, setLarge] = useState<string | null>(null), [flag, setFlag] = useState<Message | null>(null);
  const [find, setFind] = useState<string | null>(null), [found, setFound] = useState<Message[] | null>(null), [low, setLow] = useState(true), [link, setLink] = useState(""), [now, setNow] = useState(Date.now);
  const box = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null), stuck = useRef(true), tall = useRef(0), file = useRef<HTMLInputElement>(null), wrote = useRef(0), fresh = useRef(new Set<string>()), known = useRef<Set<string> | null>(null);

  useEffect(() => watchThread(cid, n, (p) => setTh((t) => ({ ...t, ...p }))), [cid, n]);
  useEffect(() => { drafts.set(cid, text); }, [cid, text]);
  useEffect(() => { const i = window.setInterval(() => setNow(Date.now()), 3000); return () => window.clearInterval(i); }, []);
  // What was here when it opened stands still; what comes after it comes in moving.
  if (th.ready) { if (!known.current) known.current = new Set(th.list.map((m) => m.id)); else for (const m of th.list) if (!known.current.has(m.id)) { known.current.add(m.id); if (Date.now() - m.at < 20_000) fresh.current.add(m.id); } }
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // Older ones came in above: what is being read stays where it is.
    if (!stuck.current && tall.current && el.scrollHeight > tall.current && el.scrollTop < 80) el.scrollTop += el.scrollHeight - tall.current;
    else if (stuck.current) el.scrollTop = el.scrollHeight;
    tall.current = el.scrollHeight;
  }, [th.list, th.reactions, th.ready]);
  const last = th.list.at(-1)?.id;
  useEffect(() => {
    const seen = () => { if (document.visibilityState === "visible") markSeen(cid); };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [cid, last, chat?.last?.at]);
  const heard = useRef(last);
  useEffect(() => { if (last && heard.current && last !== heard.current && th.list.at(-1)?.by !== me) playSfx("tick"); heard.current = last; }, [last]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => rowsOf(th.list), [th.list]), byId = useMemo(() => new Map(th.list.map((m) => [m.id, m])), [th.list]);
  const say = useCallback(async (d: Draft) => {
    setBusy(true); setProblem(null);
    try { await send(cid, d, th.list, re?.id); stuck.current = true; setRe(null); playSfx("vote"); return true; }
    catch (e) { setProblem((e as Error).message); playSfx("wrong"); return false; }
    finally { setBusy(false); }
  }, [cid, th.list, re]);
  if (!chat) return <p className="so-none">Opening the chat…</p>;

  const name = chatName(s, chat), over = chat.kind === "dm" && !!chat.other && !s.friends[chat.other], streak = streakNow(s.mine[cid], now);
  const writing = Object.entries(th.typing).filter(([u, at]) => u !== me && now - at < 7000 && chat.members[u]).map(([u]) => personOf(s, u).name);
  const go = async () => {
    const t = text.trim();
    if (!t || busy) return;
    if (edit) { try { await editMessage(cid, edit, t); setEdit(null); setText(""); } catch (e) { setProblem((e as Error).message); } return; }
    setText("");
    typing(cid, false); wrote.current = 0;
    const gif = isGifLink(t) ? gifFrom(t) : null;
    const ok = await say(gif ? { k: "gif", gif } : { k: "text", t, ...(ownerMe && asZuno ? { off: true } : {}) });
    if (!ok) setText(t); else setAsZuno(false);
    field.current?.focus();
  };
  const wrap = (pre: string, post: string, fallback: string) => {
    const el = field.current;
    if (!el) return;
    const a = el.selectionStart ?? text.length, b = el.selectionEnd ?? text.length, sel = text.slice(a, b) || fallback;
    setText(`${text.slice(0, a)}${pre}${sel}${post}${text.slice(b)}`.slice(0, TEXT_MAX));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + pre.length, a + pre.length + sel.length); });
  };
  const write = (v: string) => {
    setText(v.slice(0, TEXT_MAX));
    if (Date.now() - wrote.current > 3000 && v.trim() && !edit) { wrote.current = Date.now(); typing(cid, true); }
  };
  const sendFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setProblem(null);
    try { const x = await shrinkToSend(f, MEDIA_MAX); await say({ k: "img", ...x, ...(text.trim() && !edit ? { t: text.trim() } : {}) }); if (!edit) setText(""); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  };
  const act = (run: Promise<unknown>) => { setMenu(null); void run.catch((e: Error) => setProblem(e.message)); };
  const readers = (m: Message) => Object.entries(th.seen).filter(([u, at]) => u !== me && chat.members[u] && at >= m.at).length;
  const jump = (id: string) => { const el = box.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`); if (!el) { setN((x) => Math.min(1500, x + 300)); return; } stuck.current = false; el.scrollIntoView({ block: "center", behavior: "smooth" }); el.dataset.lit = ""; window.setTimeout(() => delete el.dataset.lit, 1600); };
  const canInvite = !!room && ROOM_RE.test(room.path), lastMine = [...th.list].reverse().find((m) => m.by === me && m.k !== "sys")?.id;

  return (
    <section className={`so-thread${small ? " is-small" : ""}`} aria-label={`Chat with ${name}`}>
      <header className="so-top">
        {head}
        <ChatFace s={s} c={chat} size={small ? 34 : 44} />
        <div className="so-title"><strong>{chat.kind === "dm" ? <Name p={personOf(s, chat.other)} /> : name}</strong><small aria-live="polite">{writing.length ? <span className="so-writing">{writing.length === 1 ? `${writing[0]} is writing` : `${writing.length} people are writing`}<i /><i /><i /></span> : chat.kind === "dm" ? (over ? "Not friends any more" : (s.presence[chat.other!]?.say || doing(s.presence[chat.other!]))) : `${Object.keys(chat.members).length} people`}</small></div>
        {streak > 0 && <span className="so-streak" title={`${streak} days in a row`} aria-label={`${streak} days in a row`}>{streak}<small>days</small></span>}
        {!over && <button type="button" className="icon-btn" aria-label="Ask who is in" title="Ask who is in" disabled={busy} onClick={() => void say({ k: "ping" })}><Hand size={19} /></button>}
        {canInvite && !over && <button type="button" className="icon-btn" aria-label="Invite to your game" title="Invite to your game" disabled={busy} onClick={() => void say({ k: "invite", room: room.path })}><Gamepad2 size={19} /></button>}
        {!small && <button type="button" className="icon-btn" aria-label="Search this chat" aria-pressed={find !== null} onClick={() => { setFind(find === null ? "" : null); setFound(null); }}><Search size={19} /></button>}
      </header>
      {find !== null && (
        <form className="so-find" onSubmit={(e) => { e.preventDefault(); if (find.trim().length > 1) void searchChat(cid, find).then(setFound).catch(() => setFound([])); }}>
          <input className="input" autoFocus value={find} placeholder="Words in this chat" aria-label="Words in this chat" onChange={(e) => setFind(e.target.value)} /><button type="submit" className="btn btn-secondary">Search</button>
          {found && <ul>{found.length === 0 && <li>Nothing with those words.</li>}{found.map((m) => <li key={m.id}><button type="button" onClick={() => jump(m.id)}><strong>{m.by === me ? "You" : personOf(s, m.by).name}</strong> <span>{m.t}</span><small>{day(m.at)}</small></button></li>)}</ul>}
        </form>
      )}
      {!small && Object.keys(chat.pins).length > 0 && (
        <ul className="so-pins" aria-label="Pinned">{Object.entries(chat.pins).sort((a, b) => b[1].at - a[1].at).slice(0, 3).map(([id, p]) => <li key={id}><Pin size={14} aria-hidden="true" /><button type="button" onClick={() => jump(id)}>{p.t}</button><button type="button" className="icon-btn" aria-label={`Unpin: ${p.t}`} onClick={() => act(pin(cid, id))}><PinOff size={14} /></button></li>)}</ul>
      )}
      <div ref={box} className="so-list" tabIndex={0} role="log" aria-label="Messages" onScroll={(e) => { const el = e.currentTarget, end = el.scrollHeight - el.scrollTop - el.clientHeight < 60; stuck.current = end; setLow(end); if (el.scrollTop < 40 && th.more && th.ready && n < 1500) setN((x) => (x <= th.list.length ? x + 60 : x)); }}>
        {th.ready && !th.list.length && <div className="so-start"><Sticker id="duck:ready" size={72} /><p>Nothing here yet. Say something, or send the duck.</p>{!over && <button type="button" className="btn btn-secondary" onClick={() => void say({ k: "sticker", sticker: "duck:ready" })}>Send the duck</button>}</div>}
        {rows.map(({ m, head: first, day: newDay }) => {
          const mine = m.by === me, p = personOf(s, m.by), hands = Object.entries(th.reactions[m.id] ?? {}).filter(([u]) => chat.members[u]), tally = [...hands.reduce((a, [, e]) => a.set(e, (a.get(e) ?? 0) + 1), new Map<string, number>())], to = m.re ? byId.get(m.re) : undefined, big = m.k === "text" && onlyEmoji(m.t ?? ""), game = gameOfRoom(m.room);
          return (
            <div key={m.id} data-mid={m.id} className={`so-row${mine ? " is-mine" : ""}${first ? " is-first" : ""}${fresh.current.has(m.id) ? " is-new" : ""}`} data-k={m.k}>
              {newDay && <p className="so-day">{day(m.at)}</p>}
              {first && !mine && (m.off ? <span className="so-by"><ZunoFace size={26} /><b>Zuno</b><span className="so-official">Official</span><small>{time(m.at)}</small></span> : <span className="so-by"><ChatPerson uid={m.by} />{chat.kind === "group" && <b><Name p={p} /></b>}<small>{time(m.at)}</small></span>)}
              {first && mine && <span className="so-by"><small>{time(m.at)}</small></span>}
              {m.k === "gone" ? <p className="so-gone">{mine ? "You took this back" : `${p.name} took this back`}</p> : (
                <div className="so-line">
                  <div className={`so-bubble${big ? " is-big" : ""}`}>
                    {m.off && <span className="so-official" style={{ marginBottom: 6 }}><ZunoFace size={16} /> Zuno team</span>}
                    {m.re && <button type="button" className="so-re" onClick={() => jump(m.re!)}><strong>{to ? (to.by === me ? "You" : personOf(s, to.by).name) : "Earlier"}</strong>{to ? (to.t ?? (to.k === "sticker" ? "A sticker" : to.k === "gif" ? "A GIF" : to.k === "img" ? "A picture" : "A message")) : "Go to it"}</button>}
                    {m.k === "img" && <Picture cid={cid} mid={m.id} w={m.w!} h={m.h!} mine={mine} onOpen={setLarge} />}
                    {m.k === "gif" && <Gif src={m.gif!} />}
                    {m.k === "sticker" && <Sticker id={m.sticker!} />}
                    {m.k === "ping" && (() => { const inn = hands.filter(([, e]) => e === IN).map(([u]) => u); return <div className="so-ping"><strong>{mine ? "You asked who is in" : `${p.name} asks who is in`}</strong><p>{inn.length ? inn.map((u) => (u === me ? "You" : personOf(s, u).name)).join(", ") : "Nobody yet"}</p>{!mine && <button type="button" className="btn btn-primary" onClick={() => { playSfx("join"); act(react(cid, m, inn.includes(me) ? null : IN)); }}>{inn.includes(me) ? "I'm out after all" : "I'm in"}</button>}</div>; })()}
                    {m.k === "invite" && <div className="so-invite">{game && <span className="so-cover" aria-hidden="true"><TileCover gameType={game} /></span>}<div><strong>{getEngine(game ?? "")?.title ?? "A game"}</strong><small>Room {m.room!.split("/")[1]}</small>{!mine && <button type="button" className="btn btn-primary" onClick={() => onJoin(m.room!)}>Join</button>}</div></div>}
                    {m.t && m.k !== "ping" && m.k !== "invite" && <p>{big ? m.t : <Words t={m.t} />}{m.edited && <small> edited</small>}</p>}
                  </div>
                  {!over && <span className="so-acts">
                    <button type="button" className="icon-btn" aria-label="React" aria-expanded={menu === `r${m.id}`} onClick={() => setMenu(menu === `r${m.id}` ? null : `r${m.id}`)}><SmilePlus size={16} /></button>
                    <button type="button" className="icon-btn" aria-label="Answer this" onClick={() => { setRe(m); setEdit(null); field.current?.focus(); }}><CornerUpLeft size={16} /></button>
                    <button type="button" className="icon-btn" aria-label="More" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)}><MoreHorizontal size={16} /></button>
                  </span>}
                  {menu === `r${m.id}` && <span className="so-menu is-reacts">{REACT.map((e) => <button key={e} type="button" aria-label={`React with ${e}`} onClick={() => { playSfx("vote"); act(react(cid, m, th.reactions[m.id]?.[me] === e ? null : e)); }}>{e}</button>)}</span>}
                  {menu === m.id && <span className="so-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => act(pin(cid, chat.pins[m.id] ? m.id : m))}>{chat.pins[m.id] ? <PinOff size={15} /> : <Pin size={15} />}{chat.pins[m.id] ? "Unpin" : "Pin"}</button>
                    {mine && m.k === "text" && <button type="button" role="menuitem" onClick={() => { setMenu(null); setEdit(m); setRe(null); setText(m.t ?? ""); field.current?.focus(); }}><Pencil size={15} />Edit</button>}
                    {mine && <button type="button" role="menuitem" onClick={() => act(takeBack(cid, m))}><Undo2 size={15} />Take back</button>}
                    {!mine && runsGroup(chat, me) && <button type="button" role="menuitem" onClick={() => act(takeBack(cid, m))}><Undo2 size={15} />Take down</button>}
                    {!mine && <button type="button" role="menuitem" onClick={() => { setMenu(null); setFlag(m); }}><Flag size={15} />Report</button>}
                  </span>}
                </div>
              )}
              {m.k !== "gone" && tally.some(([e]) => m.k !== "ping" || e !== IN) && <span className="so-tally">{tally.filter(([e]) => m.k !== "ping" || e !== IN).map(([e, k]) => <button key={`${e}${k}`} type="button" aria-pressed={th.reactions[m.id]?.[me] === e} aria-label={`${e}, ${k}`} title={hands.filter(([, x]) => x === e).map(([u]) => personOf(s, u).name).join(", ")} disabled={over} onClick={() => act(react(cid, m, th.reactions[m.id]?.[me] === e ? null : e))}>{e}{k > 1 && <b>{k}</b>}</button>)}</span>}
              {m.id === lastMine && m.k !== "gone" && <span className="so-read">{readers(m) ? <><CheckCheck size={14} />{chat.kind === "dm" ? "Read" : `Read by ${readers(m)}`}</> : <><Check size={14} />Sent</>}</span>}
            </div>
          );
        })}
      </div>
      {!low && <button type="button" className="so-down" aria-label="To the newest" onClick={() => { stuck.current = true; box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }}><ArrowDown size={18} /></button>}
      {problem && <p className="so-problem" role="alert">{problem}<button type="button" className="icon-btn" aria-label="Close" onClick={() => setProblem(null)}><X size={14} /></button></p>}
      {over ? <p className="so-none">You can read this, but only friends can send something new.</p> : (
        <form className="so-write" onSubmit={(e) => { e.preventDefault(); void go(); }}>
          {(re || edit) && <p className="so-about">{edit ? "Changing your message" : `Answering ${re!.by === me ? "yourself" : personOf(s, re!.by).name}: ${re!.t ?? "…"}`}<button type="button" className="icon-btn" aria-label="Never mind" onClick={() => { if (edit) setText(""); setRe(null); setEdit(null); }}><X size={14} /></button></p>}
          {tray === "smile" && <div className="so-tray" role="group" aria-label="Emoji">{SMILES.map((e) => <button key={e} type="button" aria-label={e} onClick={() => { write(text + e); field.current?.focus(); }}>{e}</button>)}</div>}
          {tray === "sticker" && <div className="so-tray is-stickers" role="group" aria-label="Stickers">{STICKERS.map(([p, m]) => <button key={p + m} type="button" aria-label={stickerName(`${p}:${m}`)} disabled={busy} onClick={() => { setTray(null); void say({ k: "sticker", sticker: `${p}:${m}` }); }}><Sticker id={`${p}:${m}`} size={44} /></button>)}</div>}
          {tray === "gif" && <div className="so-tray is-gif">
            <input className="input" value={link} placeholder="Search Zuno's GIFs" aria-label="Search GIFs" onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
            <div className="so-gifgrid" role="group" aria-label="Zuno's GIFs">{searchGifs(link).map((g) => <button key={g.file} type="button" aria-label={g.label} title={g.label} disabled={busy} onClick={() => { setTray(null); void say({ k: "gif", gif: gifPath(g.file) }); }}><img src={`${import.meta.env.BASE_URL}${gifPath(g.file)}`} alt="" loading="lazy" /></button>)}{searchGifs(link).length === 0 && <small>No GIF with those words. Or paste one from Giphy, Tenor or Imgur below.</small>}</div>
            <small>Or paste a link from Giphy, Tenor or Imgur, or send a picture up to 300 KB with the picture button.</small>
          </div>}
          <div className="so-fmt" role="group" aria-label="Format the message">
            <button type="button" aria-label="Bold" onClick={() => wrap("**", "**", "bold")}><strong>B</strong></button>
            <button type="button" aria-label="Italic" onClick={() => wrap("*", "*", "italic")}><em>I</em></button>
            <button type="button" aria-label="Code" onClick={() => wrap("`", "`", "code")}>{"</>"}</button>
            <button type="button" aria-label="Math" onClick={() => wrap("$", "$", "x^2")}>$x$</button>
            <button type="button" aria-label="Display math" onClick={() => wrap("$$", "$$", "x^2")}>$$x$$</button>
            {ownerMe && <button type="button" className={asZuno ? "is-on" : ""} aria-pressed={asZuno} aria-label="Send as Zuno" title="Send as Zuno, the official team account" onClick={() => setAsZuno(!asZuno)}><ZunoFace size={18} /></button>}
            {ownerMe && asZuno && <small>Sending as Zuno, not as you</small>}
            {!adminMe && <small>**bold** *italic* `code` $math$</small>}
          </div>
          <div className="so-bar">
            <button type="button" className="icon-btn" aria-label="Send a picture" disabled={busy} onClick={() => file.current?.click()}><ImagePlus size={20} /></button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void sendFile(f); }} />
            <button type="button" className="icon-btn so-gifbtn" aria-label="Send a GIF" aria-pressed={tray === "gif"} onClick={() => setTray(tray === "gif" ? null : "gif")}>GIF</button>
            <button type="button" className="icon-btn" aria-label="Stickers" aria-pressed={tray === "sticker"} onClick={() => setTray(tray === "sticker" ? null : "sticker")}><StickerIcon /></button>
            <textarea ref={field} className="input" rows={1} value={text} maxLength={TEXT_MAX} placeholder={`Message ${name}`} aria-label={`Message ${name}`} data-autofocus={small ? "" : undefined}
              onChange={(e) => write(e.target.value)} onPaste={(e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); void sendFile(f); } }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void go(); } if (e.key === "Escape" && (re || edit)) { e.stopPropagation(); setRe(null); setEdit(null); } if (e.key === "ArrowUp" && !text) { const m = [...th.list].reverse().find((x) => x.by === me && x.k === "text"); if (m) { e.preventDefault(); setEdit(m); setText(m.t ?? ""); } } }} />
            <button type="button" className="icon-btn" aria-label="Emoji" aria-pressed={tray === "smile"} onClick={() => setTray(tray === "smile" ? null : "smile")}><Smile size={20} /></button>
            <button type="submit" className="icon-btn so-send" aria-label={edit ? "Save" : "Send"} disabled={!text.trim() || busy}>{edit ? <Check size={20} /> : <SendHorizontal size={20} />}</button>
          </div>
        </form>
      )}
      {large && <Dialog title="Picture" onClose={() => setLarge(null)} wide>{() => <img className="so-large" src={large} alt="" />}</Dialog>}
      {flag && <ConfirmDialog title="Report this message?" text="It is sent to the Zuno admin, with what it says and who wrote it. They are not told." confirmLabel="Report" danger onConfirm={() => { act(report(flag.by, "Message", flag.t ?? flag.k, cid)); setFlag(null); }} onClose={() => setFlag(null)} />}
    </section>
  );
}
function ChatPerson({ uid }: { uid: string }) { const s = useSocial(), p = personOf(s, uid); return <span className="so-mini"><ChatFace s={s} size={26} c={{ id: "", kind: "dm", name: "", at: 0, members: {}, pins: {}, other: p.uid }} /></span>; }
const StickerIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7z" /><path d="M13 20v-5a2 2 0 0 1 2-2h5" /><path d="M9 9v.500M15 9v.500" /></svg>;
