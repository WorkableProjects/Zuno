import { useEffect, useState } from "react";
import { Ban, BellOff, Bell, Check, ChevronLeft, Crown, Flag, LogOut, MessageCircle, Search, Settings2, Trash2, UserPlus, UserRound, UsersRound, X } from "lucide-react";
import { playSfx } from "../../lib/sfx";
import { useProfile } from "../../lib/profile";
import { acceptFriend, addToGroup, block, chatList, chatName, deleteGroup, dropRequest, findPerson, friendList, makeGroup, mute, nameGroup, openDm, personOf, removeFromGroup, report, requestFriend, runsGroup, setGroupAdmin, setGroupLook, setPrivacy, setSay, socialAvailable, transferGroup, unfriend, unreadIn, useSocial, type SocialState } from "../../lib/social";
import { GROUP_MAX, GROUP_NAME_MAX, HI_MAX, isOnline, SAY_MAX, type Chat, type Person } from "../../lib/socialCore";
import { ConfirmDialog, Dialog } from "../ui/Dialog";
import { ChatFace, doing, Face, Name, soon } from "./bits";
import { ThreadView } from "./ThreadView";
import "./social.css";

/** Runs something that can be refused, and keeps what was said about it. */
export function useAsk() {
  const [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const ask = async (run: () => Promise<unknown>, sound: Parameters<typeof playSfx>[0] = "vote") => { setBusy(true); setProblem(null); try { await run(); playSfx(sound); return true; } catch (e) { setProblem((e as Error).message); playSfx("wrong"); return false; } finally { setBusy(false); } };
  return { problem, busy, ask };
}

/** Friends to tick. */
function Ticks({ s, not = [], on, set }: { s: SocialState; not?: readonly string[]; on: ReadonlySet<string>; set: (n: ReadonlySet<string>) => void }) {
  const list = friendList(s).filter((f) => !not.includes(f.uid));
  if (!list.length) return <p className="so-none">{not.length ? "All your friends are here already." : "You need a friend first."}</p>;
  return <ul className="so-ticks">{list.map((f) => <li key={f.uid}><label><input type="checkbox" checked={on.has(f.uid)} onChange={() => { const n = new Set(on); if (!n.delete(f.uid)) n.add(f.uid); set(n); }} /><Face p={f.person} presence={f.p} size={32} /><Name p={f.person} /></label></li>)}</ul>;
}

function NewGroup({ onClose, onMade }: { onClose: () => void; onMade: (cid: string) => void }) {
  const s = useSocial(), [name, setName] = useState(""), [on, set] = useState<ReadonlySet<string>>(new Set()), { problem, busy, ask } = useAsk();
  return (
    <Dialog title="New group" onClose={onClose}>{(close) => (
      <form className="so-form" onSubmit={(e) => { e.preventDefault(); void ask(async () => { const id = await makeGroup(name, [...on]); close(); onMade(id); }, "join"); }}>
        <h2 className="dialog-title">New group</h2>
        <input className="input" value={name} maxLength={GROUP_NAME_MAX} placeholder="What it is called" aria-label="What it is called" data-autofocus onChange={(e) => setName(e.target.value)} />
        <Ticks s={s} on={on} set={set} />
        {problem && <p role="alert">{problem}</p>}
        <div className="dialog-actions"><button type="button" className="btn btn-secondary" onClick={close}>Cancel</button><button type="submit" className="btn btn-primary" disabled={busy || !on.size || on.size >= GROUP_MAX}>Start it</button></div>
      </form>
    )}</Dialog>
  );
}

const WHY = ["Mean or bullying", "Spam", "Something not okay to see", "Pretending to be somebody", "Something else"];
/** Tells the admin about somebody, and offers to block them as well. */
export function ReportPerson({ p, onClose }: { p: Person; onClose: () => void }) {
  const [why, setWhy] = useState(WHY[0]), [text, setText] = useState(""), [also, setAlso] = useState(true), { problem, busy, ask } = useAsk();
  return (
    <Dialog title={`Report ${p.name}`} onClose={onClose}>{(close) => (
      <form className="so-form" onSubmit={(e) => { e.preventDefault(); void ask(async () => { await report(p.uid, why, text.trim()); if (also) await block(p.uid, true); close(); }); }}>
        <h2 className="dialog-title">Report {p.name}</h2>
        <p className="dialog-text">This goes to the Zuno admin. {p.name} is not told.</p>
        <select className="input" value={why} aria-label="What is wrong" data-autofocus onChange={(e) => setWhy(e.target.value)}>{WHY.map((w) => <option key={w}>{w}</option>)}</select>
        <textarea className="input" rows={3} maxLength={500} value={text} placeholder="What happened (optional)" aria-label="What happened" onChange={(e) => setText(e.target.value)} />
        <label className="so-tick"><input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} /> Block them too</label>
        {problem && <p role="alert">{problem}</p>}
        <div className="dialog-actions"><button type="button" className="btn btn-secondary" onClick={close}>Cancel</button><button type="submit" className="btn btn-danger" disabled={busy}>Report</button></div>
      </form>
    )}</Dialog>
  );
}

/** What you can do with somebody, wherever they are shown: ask, answer, write, or end it. */
export function PersonActions({ p, onChat }: { p: Person; onChat: (cid: string) => void }) {
  const s = useSocial(), { problem, busy, ask } = useAsk(), [sure, setSure] = useState<"unfriend" | "block" | "report" | null>(null), [hi, setHi] = useState("");
  if (!s.me || p.uid === s.me) return null;
  const friend = !!s.friends[p.uid], theirs = s.requests[p.uid], mine = s.sent[p.uid], blocked = s.blocks[p.uid];
  return (
    <div className="so-actions">
      {blocked ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void ask(() => block(p.uid, false))}>Unblock</button>
        : friend ? <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void ask(async () => onChat(await openDm(p.uid)), "open")}><MessageCircle size={17} /> Message</button>
        : theirs ? <><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void ask(() => acceptFriend(p.uid), "join")}><Check size={17} /> Accept</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void ask(() => dropRequest(p.uid, true), "unequip")}>Decline</button></>
        : mine ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void ask(() => dropRequest(p.uid, false), "unequip")}>Take back request</button>
        : <><input className="input" value={hi} maxLength={HI_MAX} placeholder="Say who you are (optional)" aria-label="Say who you are" onChange={(e) => setHi(e.target.value)} /><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void ask(() => requestFriend(p.uid, hi))}><UserPlus size={17} /> Add friend</button></>}
      {friend && <button type="button" className="btn btn-quiet" onClick={() => setSure("unfriend")}>Remove friend</button>}
      {!blocked && <button type="button" className="btn btn-quiet" onClick={() => setSure("block")}><Ban size={16} /> Block</button>}
      <button type="button" className="btn btn-quiet" onClick={() => setSure("report")}><Flag size={16} /> Report</button>
      {problem && <p role="alert">{problem}</p>}
      {sure === "unfriend" && <ConfirmDialog title={`Remove ${p.name}?`} text="You both leave each other's list. What you wrote stays, and nobody can add to it." confirmLabel="Remove" danger onConfirm={() => void ask(() => unfriend(p.uid), "unequip")} onClose={() => setSure(null)} />}
      {sure === "block" && <ConfirmDialog title={`Block ${p.name}?`} text="They can't ask to be your friend or message you, and they are not told." confirmLabel="Block" danger onConfirm={() => void ask(() => block(p.uid, true), "unequip")} onClose={() => setSure(null)} />}
      {sure === "report" && <ReportPerson p={p} onClose={() => setSure(null)} />}
    </div>
  );
}

/** Somebody by name. */
function Find({ onPerson }: { onPerson: (uid: string) => void }) {
  const [name, setName] = useState(""), [found, setFound] = useState<Person | null | undefined>(undefined), [busy, setBusy] = useState(false), s = useSocial(), { problem, ask } = useAsk();
  return (
    <form className="so-seek" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return; setBusy(true); void findPerson(name).then(setFound).finally(() => setBusy(false)); }}>
      <label><Search size={17} aria-hidden="true" /><input className="input" value={name} maxLength={24} placeholder="Add somebody by name" aria-label="Add somebody by name" autoComplete="off" onChange={(e) => { setName(e.target.value); setFound(undefined); }} /></label>
      <button type="submit" className="btn btn-secondary" disabled={busy || name.trim().length < 2}>Find</button>
      {found === null && <p role="status">Nobody has that name. It has to be exact.</p>}
      {found && <div className="so-found"><button type="button" className="so-who" onClick={() => onPerson(found.uid)}><Face p={found} size={40} /><span><Name p={found} /><small>{found.uid === s.me ? "That is you" : s.friends[found.uid] ? "Your friend" : s.sent[found.uid] ? "Asked" : "See their page"}</small></span></button>{found.uid !== s.me && !s.friends[found.uid] && !s.sent[found.uid] && !s.blocks[found.uid] && <button type="button" className="btn btn-primary" onClick={() => void ask(async () => { await requestFriend(found.uid); setName(""); setFound(undefined); }, "arrive")}><UserPlus size={16} /> Add</button>}</div>}
      {problem && <p role="alert">{problem}</p>}
    </form>
  );
}

function Status({ s }: { s: SocialState }) {
  const [text, setText] = useState(s.say), { problem, busy, ask } = useAsk();
  useEffect(() => setText(s.say), [s.say]);
  return (
    <form className="so-status" onSubmit={(e) => { e.preventDefault(); void ask(() => setSay(text), "equip"); }}>
      <input className="input" value={text} maxLength={SAY_MAX} placeholder="Your status" aria-label="Your status. Friends see it." onChange={(e) => setText(e.target.value)} />
      {text.trim() !== s.say && <button type="submit" className="btn btn-primary" disabled={busy}>Set</button>}
      {problem && <p role="alert">{problem}</p>}
    </form>
  );
}

function Rules({ s, onClose }: { s: SocialState; onClose: () => void }) {
  const { problem, ask } = useAsk(), gone = Object.keys(s.blocks);
  const Row = <T extends string>({ label, value, of, set }: { label: string; value: T; of: ReadonlyArray<readonly [T, string]>; set: (v: T) => void }) => <div className="so-rule"><span>{label}</span><div className="segmented" role="group" aria-label={label}>{of.map(([k, t]) => <button key={k} type="button" className={`segment${value === k ? " is-on" : ""}`} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}</div></div>;
  return (
    <Dialog title="Who can do what" onClose={onClose}>{(close) => (
      <div className="so-form">
        <h2 className="dialog-title">Who can do what</h2>
        {Row({ label: "Friend requests", value: s.privacy.requests, of: [["all", "Anybody"], ["none", "Nobody"]], set: (requests) => void ask(() => setPrivacy({ requests })) })}
        {Row({ label: "Who sees how long you play", value: s.privacy.playtime, of: [["all", "Everybody"], ["friends", "Friends"], ["none", "Nobody"]], set: (playtime) => void ask(() => setPrivacy({ playtime })) })}
        <p className="dialog-text">Only friends can message you, see when you are on, or see your status. Your name, picture and trophies can be seen by anybody signed in.</p>
        {gone.length > 0 && <><h3 className="pf-sub">Blocked</h3><ul className="so-ticks">{gone.map((u) => <li key={u}><span><Face p={personOf(s, u)} size={30} /><Name p={personOf(s, u)} /><button type="button" className="btn btn-quiet" onClick={() => void ask(() => block(u, false))}>Unblock</button></span></li>)}</ul></>}
        {problem && <p role="alert">{problem}</p>}
        <div className="dialog-actions"><button type="button" className="btn btn-primary" data-autofocus onClick={close}>Done</button></div>
      </div>
    )}</Dialog>
  );
}

const LOOK_COLORS = ["#ef476f", "#f78c6b", "#ffd166", "#06d6a0", "#118ab2", "#7b6cf0", "#f15bb5", "#8ac926"];
const LOOK_ICONS = ["🏈", "🎮", "🔥", "⭐", "🎉", "🏆", "🐐", "💬"];
/** Everything about one chat: who is in it, its name, quiet, and leaving. */
function Info({ s, c, onPerson, onLeft }: { s: SocialState; c: Chat; onPerson: (uid: string) => void; onLeft: () => void }) {
  const [more, setMore] = useState<ReadonlySet<string> | null>(null), [name, setName] = useState(c.name), [leave, setLeave] = useState(false), [del, setDel] = useState(false), [hand, setHand] = useState<string | null>(null), { problem, busy, ask } = useAsk(), quiet = !!s.mine[c.id]?.mute, p = personOf(s, c.other), owner = c.owner === s.me, runs = runsGroup(c, s.me), alone = c.kind === "group" && Object.keys(c.members).length <= 1;
  useEffect(() => setName(c.name), [c.name]);
  const look = (next: { color?: string | null; icon?: string | null }) => void ask(() => setGroupLook(c.id, { color: next.color === null ? undefined : next.color ?? c.look?.color, icon: next.icon === null ? undefined : next.icon ?? c.look?.icon }), "equip");
  return (
    <aside className="so-info" aria-label="About this chat">
      {c.kind === "dm" ? <><ChatFace s={s} c={c} size={88} /><h2><Name p={p} /></h2><p>{s.friends[p.uid] ? doing(s.presence[p.uid]) : "Not on your list"}</p>{s.presence[p.uid]?.say && <p className="so-said">{s.presence[p.uid].say}</p>}<button type="button" className="btn btn-secondary" onClick={() => onPerson(p.uid)}><UserRound size={16} /> Their page</button></> : (
        <>
          <ChatFace s={s} c={c} size={88} />
          <form onSubmit={(e) => { e.preventDefault(); void ask(() => nameGroup(c.id, name), "equip"); }}><input className="input" value={name} maxLength={GROUP_NAME_MAX} aria-label="Name of the group" onChange={(e) => setName(e.target.value)} />{name.trim() && name.trim() !== c.name && <button type="submit" className="btn btn-primary" disabled={busy}>Save</button>}</form>
          <ul className="so-ticks">{Object.keys(c.members).map((u) => <li key={u}><span><button type="button" className="so-who" onClick={() => onPerson(u)}><Face p={personOf(s, u)} presence={s.presence[u]} size={32} /><span><Name p={personOf(s, u)} />{u === c.owner ? <span className="so-role">Owner</span> : c.admins?.[u] ? <span className="so-role">Admin</span> : null}<small>{u === s.me ? "You" : s.friends[u] ? doing(s.presence[u]) : ""}</small></span></button>{runs && u !== s.me && <button type="button" className="icon-btn" aria-label={`Remove ${personOf(s, u).name}`} disabled={busy} onClick={() => void ask(() => removeFromGroup(c.id, u), "unequip")}><X size={16} /></button>}</span>{owner && u !== s.me && <span className="so-member-acts"><button type="button" className="btn btn-quiet" disabled={busy} aria-pressed={!!c.admins?.[u]} onClick={() => void ask(() => setGroupAdmin(c.id, u, !c.admins?.[u]), "equip")}>{c.admins?.[u] ? "Remove admin" : "Make admin"}</button><button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setHand(u)}><Crown size={14} /> Hand over group</button></span>}</li>)}</ul>
          {runs && <div className="so-look" aria-label="Group look">
            <h3 className="pf-sub">Group colour and icon</h3>
            <div className="so-look-sw">{LOOK_COLORS.map((col) => <button key={col} type="button" className={c.look?.color === col ? "is-on" : ""} style={{ background: col }} aria-label={`Colour ${col}`} aria-pressed={c.look?.color === col} disabled={busy} onClick={() => look({ color: col })} />)}<label className="so-look-pick" title="Pick any colour"><input type="color" value={c.look?.color ?? "#118ab2"} aria-label="Pick any colour" disabled={busy} onChange={(e) => look({ color: e.target.value })} /></label>{c.look?.color && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => look({ color: null })}>No colour</button>}</div>
            <div className="so-look-icons">{LOOK_ICONS.map((ic) => <button key={ic} type="button" className={c.look?.icon === ic ? "is-on" : ""} aria-label={`Icon ${ic}`} aria-pressed={c.look?.icon === ic} disabled={busy} onClick={() => look({ icon: ic })}>{ic}</button>)}{c.look?.icon && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => look({ icon: null })}>No icon</button>}</div>
          </div>}
          {more ? <div className="so-more"><Ticks s={s} not={Object.keys(c.members)} on={more} set={setMore} /><button type="button" className="btn btn-quiet" onClick={() => setMore(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy || !more.size} onClick={() => void ask(async () => { await addToGroup(c.id, [...more]); setMore(null); }, "join")}>Add</button></div> : <button type="button" className="btn btn-secondary" onClick={() => setMore(new Set())}><UserPlus size={16} /> Add friends</button>}
          <button type="button" className="btn btn-quiet" onClick={() => setLeave(true)}><LogOut size={16} /> Leave</button>
          {owner && <button type="button" className="btn btn-quiet so-danger" onClick={() => setDel(true)}><Trash2 size={16} /> Delete group</button>}
        </>
      )}
      <button type="button" className="btn btn-quiet" aria-pressed={quiet} onClick={() => void ask(() => mute(c.id, !quiet), quiet ? "equip" : "unequip")}>{quiet ? <Bell size={16} /> : <BellOff size={16} />} {quiet ? "Unmute" : "Mute"}</button>
      {problem && <p role="alert">{problem}</p>}
      {leave && <ConfirmDialog title={`Leave ${c.name}?`} text={alone ? "You are the only one in it, so leaving deletes the whole group. What was said in it goes with it." : "Somebody in the group would have to add you again."} confirmLabel={alone ? "Leave and delete" : "Leave"} danger onConfirm={() => { onLeft(); void ask(() => removeFromGroup(c.id, s.me!), "unequip"); }} onClose={() => setLeave(false)} />}
      {del && <ConfirmDialog title={`Delete ${c.name}?`} text="The whole group goes for everybody, and what was said in it can no longer be opened. This cannot be undone." confirmLabel="Delete group" danger onConfirm={() => { onLeft(); void ask(() => deleteGroup(c.id), "unequip"); }} onClose={() => setDel(false)} />}
      {hand && <ConfirmDialog title={`Hand ${c.name} over?`} text={`${personOf(s, hand).name} becomes the owner. They can rename the group, pick admins, remove people and delete it. You stay in it as a member.`} confirmLabel="Hand over" onConfirm={() => { void ask(() => transferGroup(c.id, hand), "equip"); setHand(null); }} onClose={() => setHand(null)} />}
    </aside>
  );
}

export function ChatRow({ s, c, on, onOpen }: { s: SocialState; c: Chat; on: boolean; onOpen: () => void }) {
  const fresh = unreadIn(s, c), l = c.last;
  return <li><button type="button" className={`so-item${on ? " is-on" : ""}${fresh ? " is-fresh" : ""}`} aria-current={on || undefined} onClick={onOpen}><ChatFace s={s} c={c} /><span><strong>{c.kind === "dm" ? <Name p={personOf(s, c.other)} /> : chatName(s, c)}</strong><small>{l ? `${l.by === s.me ? "You: " : c.kind === "group" ? `${personOf(s, l.by).name}: ` : ""}${l.t}` : "New group"}</small></span><em>{l && soon(l.at)}{s.mine[c.id]?.mute ? <BellOff size={13} aria-label="Muted" /> : fresh && <i aria-label="New" />}</em></button></li>;
}

/** Friends and messages (#/friends, #/friends/<chat>). */
export function SocialPage({ chat, onChat, onPerson, onJoin, onProfile }: { chat: string | null; onChat: (cid: string | null) => void; onPerson: (uid: string) => void; onJoin: (room: string) => void; onProfile: () => void }) {
  const profile = useProfile(), s = useSocial(), [group, setGroup] = useState(false), [rules, setRules] = useState(false), [info, setInfo] = useState(false), { problem, busy, ask } = useAsk();
  const open = chat ? s.chats[chat] : undefined;
  if (!profile || !socialAvailable()) return (
    <main className="lx-page so-out"><h1 className="lx-title">Friends</h1><p>{profile === undefined && socialAvailable() ? "Loading your profile…" : !socialAvailable() ? "Friends need the online version of Zuno." : "Sign in to add friends, message them and play together."}</p>{profile === null && socialAvailable() && <button type="button" className="btn btn-primary" onClick={onProfile}>Sign in</button>}</main>
  );
  const asks = Object.entries(s.requests), friends = friendList(s), chats = chatList(s);
  return (
    <main className="so" data-open={open ? "" : undefined} data-info={open && info ? "" : undefined}>
      <div className="so-side">
        <header><h1>Friends</h1><button type="button" className="icon-btn" aria-label="New group" title="New group" onClick={() => setGroup(true)}><UsersRound size={20} /></button><button type="button" className="icon-btn" aria-label="Who can do what" title="Who can do what" onClick={() => setRules(true)}><Settings2 size={20} /></button></header>
        <Status s={s} />
        <Find onPerson={onPerson} />
        {asks.length > 0 && <section aria-label="Friend requests"><h2>Wants to be friends</h2><ul>{asks.map(([u, r]) => <li key={u} className="so-ask"><button type="button" className="so-who" onClick={() => onPerson(u)}><Face p={personOf(s, u)} size={44} /><span><Name p={personOf(s, u)} /><small>{r.hi || soon(r.at)}</small></span></button><button type="button" className="icon-btn is-yes" aria-label={`Accept ${personOf(s, u).name}`} disabled={busy} onClick={() => void ask(() => acceptFriend(u), "join")}><Check size={19} /></button><button type="button" className="icon-btn" aria-label={`Decline ${personOf(s, u).name}`} disabled={busy} onClick={() => void ask(() => dropRequest(u, true), "unequip")}><X size={19} /></button></li>)}</ul></section>}
        {problem && <p role="alert">{problem}</p>}
        {chats.length > 0 && <section aria-label="Chats"><h2>Chats</h2><ul>{chats.map((c) => <ChatRow key={c.id} s={s} c={c} on={c.id === chat} onOpen={() => { playSfx("open"); onChat(c.id); }} />)}</ul></section>}
        <section aria-label="Your friends"><h2>Your friends <small>{friends.filter((f) => isOnline(f.p)).length} on now</small></h2>
          {friends.length ? <ul>{friends.map((f) => <li key={f.uid}><button type="button" className="so-item" onClick={() => void ask(async () => onChat(await openDm(f.uid)), "open")}><Face p={f.person} presence={f.p} size={40} /><span><strong><Name p={f.person} /></strong><small>{f.p?.say || doing(f.p)}</small></span></button></li>)}</ul> : <p className="so-none">Nobody yet. Find a friend by the name they use on Zuno.</p>}
          {Object.keys(s.sent).length > 0 && <p className="so-none">Waiting for {Object.keys(s.sent).map((u) => personOf(s, u).name).join(", ")}.</p>}
        </section>
      </div>
      {open ? (
        <>
          <ThreadView key={open.id} cid={open.id} onJoin={onJoin} head={<button type="button" className="icon-btn so-back" aria-label="All chats" onClick={() => onChat(null)}><ChevronLeft size={22} /></button>} />
          <button type="button" className="icon-btn so-infobtn" aria-label="About this chat" aria-pressed={info} onClick={() => setInfo(!info)}><UserRound size={19} /></button>
          {info && <Info s={s} c={open} onPerson={onPerson} onLeft={() => onChat(null)} />}
        </>
      ) : <div className="so-empty" aria-hidden={chats.length > 0 || undefined}><MessageCircle size={44} strokeWidth={1.4} /><p>Pick a chat, or a friend to start one with.</p></div>}
      {group && <NewGroup onClose={() => setGroup(false)} onMade={onChat} />}
      {rules && <Rules s={s} onClose={() => setRules(false)} />}
    </main>
  );
}
