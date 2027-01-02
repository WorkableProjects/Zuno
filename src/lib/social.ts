import { useSyncExternalStore } from "react";
import { get, limitToLast, onDisconnect, onValue, orderByKey, push, query, ref, runTransaction, serverTimestamp, set, update, type Unsubscribe } from "firebase/database";
import { database, lobbiesAvailable } from "../games/headbands/lobby";
import { reportEvent } from "./achievements";
import { getPlayStats, subscribePlayStats } from "./playStats";
import type { Profile } from "./profile";
import { KINDS } from "./cosmetics";
import { byPresence, cleanChat, cleanMessage, cleanPerson, cleanPresence, cleanPrivacy, dayOf, dmId, gist, GROUP_MAX, GROUP_NAME_MAX, HI_MAX, nextStreak, runsGroup, SAY_MAX, sendMoments, TEXT_MAX, wasGhosted, type Chat, type GroupLook, type Message, type Mine, type Person, type Presence, type Privacy } from "./socialCore";

/**
 * Friends and messages, live. One store for the whole of Zuno: the page, the control center and the notices read the same one. It
 * runs while somebody is signed in, and every write is checked by the database rules (scripts/rules-social.py): this file only asks.
 */
export interface SocialState {
  /** Null until somebody is signed in. */
  me: string | null; ready: boolean;
  friends: Record<string, number>; requests: Record<string, { at: number; hi?: string }>; sent: Record<string, number>; blocks: Record<string, true>;
  presence: Record<string, Presence>; people: Record<string, Person>;
  chats: Record<string, Chat>; mine: Record<string, Mine>; seen: Record<string, number>;
  privacy: Privacy; say: string;
}
const EMPTY: SocialState = { me: null, ready: false, friends: {}, requests: {}, sent: {}, blocks: {}, presence: {}, people: {}, chats: {}, mine: {}, seen: {}, privacy: { requests: "all", playtime: "friends" }, say: "" };
let state = EMPTY;
const listeners = new Set<() => void>();
const put = (p: Partial<SocialState>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
export const getSocial = () => state;
export const subscribeSocial = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useSocial = () => useSyncExternalStore(subscribeSocial, getSocial, getSocial);
export const socialAvailable = lobbiesAvailable;

/** Something happened that is worth showing (SocialNotice.tsx). */
export type SocialEvent = { kind: "request" | "accepted"; who: string } | { kind: "message" | "ping" | "invite"; who: string; chat: string; text: string; room?: string; mid: string } | { kind: "group"; who: string; chat: string; text: string };
const hearers = new Set<(e: SocialEvent) => void>();
export const onSocial = (f: (e: SocialEvent) => void) => { hearers.add(f); return () => void hearers.delete(f); };
const tell = (e: SocialEvent) => hearers.forEach((f) => f(e));

const moment = (m: string) => reportEvent("social", m);
const at = (p: string) => ref(database(), p);
const me = () => { if (!state.me) throw new Error("Sign in first."); return state.me; };
/** Says what went wrong the way a person would. */
async function ask<T>(run: () => Promise<T>, no: string): Promise<T> {
  try { return await run(); } catch (e) { throw new Error(/permission/i.test(String((e as Error)?.message ?? e)) ? no : "That didn't go through. Check your connection and try again."); }
}
const once = (key: string) => { try { if (localStorage.getItem(key)) return false; localStorage.setItem(key, String(Date.now())); return true; } catch { return false; } };

// ---------------------------------------------------------------------------
// People

const asked = new Set<string>();
/** Looks up a name and a picture, once each visit. */
export function meet(uid: string | undefined): void {
  if (!uid || asked.has(uid) || !socialAvailable()) return;
  asked.add(uid);
  const read = (k: string) => get(at(`profiles/${uid}/${k}`)).then((s) => s.val() as unknown).catch(() => null);
  void Promise.all([read("username"), read("avatar"), ...KINDS.map((k) => read(k.field))]).then(([name, avatar, ...worn]) => {
    if (typeof name !== "string") { asked.delete(uid); return; }
    put({ people: { ...state.people, [uid]: cleanPerson(uid, name, avatar, Object.fromEntries(KINDS.map((k, i) => [k.field, worn[i]]))) } });
  });
}
export const personOf = (s: SocialState, uid: string | undefined): Person => (uid && s.people[uid]) || { uid: uid ?? "", name: "Player", avatar: { color: "#8A94A6", emoji: null, photo: null } };

/** Somebody by their exact name; upper and lower case are the same. */
export async function findPerson(name: string): Promise<Person | null> {
  const key = name.trim().replace(/^@/, "").toLowerCase();
  if (key.length < 2 || key.length > 24 || /[.#$/[\]]/.test(key.replace(/\./g, ""))) return null;
  const uid = await get(at(`usernames/${key}`)).then((s) => s.val() as unknown).catch(() => null);
  if (typeof uid !== "string") return null;
  meet(uid);
  for (let i = 0; i < 40 && !state.people[uid]; i++) await new Promise((r) => setTimeout(r, 75));
  return state.people[uid] ?? null;
}

export async function requestFriend(uid: string, hi = ""): Promise<void> {
  const m = me();
  // They asked first: this is a yes.
  if (state.requests[uid]) return acceptFriend(uid);
  const words = hi.trim().slice(0, HI_MAX);
  await ask(() => update(at("/"), { [`requests/${uid}/${m}`]: { at: serverTimestamp(), ...(words && { hi: words }) }, [`sent/${m}/${uid}`]: serverTimestamp() }), "They are not taking friend requests.");
}
export async function acceptFriend(uid: string): Promise<void> {
  const m = me();
  await ask(() => update(at("/"), { [`friends/${m}/${uid}`]: serverTimestamp(), [`friends/${uid}/${m}`]: serverTimestamp(), [`requests/${m}/${uid}`]: null, [`sent/${uid}/${m}`]: null }), "That request is gone.");
  moment("accept");
}
/** Says no to theirs, or takes back your own. */
export async function dropRequest(uid: string, theirs: boolean): Promise<void> {
  const m = me(), [to, from] = theirs ? [m, uid] : [uid, m];
  await ask(() => update(at("/"), { [`requests/${to}/${from}`]: null, [`sent/${from}/${to}`]: null }), "That request is gone.");
  moment("decline");
}
export async function unfriend(uid: string): Promise<void> {
  const m = me();
  await ask(() => update(at("/"), { [`friends/${m}/${uid}`]: null, [`friends/${uid}/${m}`]: null }), "That didn't work.");
}
/** Ends the friendship, any request, and everything they could send. */
export async function block(uid: string, on: boolean): Promise<void> {
  const m = me();
  await ask(() => update(at("/"), on ? { [`blocks/${m}/${uid}`]: true, [`friends/${m}/${uid}`]: null, [`friends/${uid}/${m}`]: null, [`requests/${m}/${uid}`]: null, [`sent/${uid}/${m}`]: null, [`requests/${uid}/${m}`]: null, [`sent/${m}/${uid}`]: null } : { [`blocks/${m}/${uid}`]: null }), "That didn't work.");
}
export async function report(who: string, why: string, text = "", cid = ""): Promise<void> {
  const m = me();
  await ask(() => set(push(at("reports")), { by: m, who, at: serverTimestamp(), why: why.slice(0, 200), ...(text && { text: text.slice(0, 1000) }), ...(cid && { cid }) }), "That didn't work.");
}
export async function setPrivacy(p: Partial<Privacy>): Promise<void> { await ask(() => update(at(`privacy/${me()}`), p), "That didn't work."); }
export async function setSay(text: string): Promise<void> {
  const t = text.trim().slice(0, SAY_MAX);
  await ask(() => set(at(`presence/${me()}/say`), t || null), "That didn't work.");
  if (t) moment("status");
}
/** How long somebody has played each game, if they let you see it. */
export const playtimeOf = (uid: string): Promise<Record<string, number> | null> => get(at(`playtime/${uid}`)).then((s) => { const v = s.val() as Record<string, unknown> | null; return v ? Object.fromEntries(Object.entries(v).filter((x): x is [string, number] => typeof x[1] === "number")) : {}; }).catch(() => null);

// ---------------------------------------------------------------------------
// Chats

/** The chat with a friend, made the first time it is needed. */
export async function openDm(uid: string): Promise<string> {
  const m = me(), { id, a, b } = dmId(m, uid);
  if (state.chats[id]) return id;
  const there = await get(at(`chats/${id}/kind`)).then((s) => s.exists()).catch(() => false);
  if (!there) await ask(() => update(at("/"), { [`chats/${id}`]: { kind: "dm", a, b, at: serverTimestamp(), n: 2, members: { [a]: serverTimestamp(), [b]: serverTimestamp() } }, [`inbox/${m}/${id}`]: serverTimestamp(), [`inbox/${uid}/${id}`]: serverTimestamp() }), "You can only message friends.");
  else await set(at(`inbox/${m}/${id}`), serverTimestamp()).catch(() => undefined);
  watchChat(id, false);
  return id;
}
export async function makeGroup(name: string, uids: readonly string[]): Promise<string> {
  const m = me(), all = [...new Set([m, ...uids])].slice(0, GROUP_MAX), id = `g_${push(at("chats")).key!.replace(/[^A-Za-z0-9_-]/g, "")}`;
  await ask(() => update(at("/"), { [`chats/${id}`]: { kind: "group", name: name.trim().slice(0, GROUP_NAME_MAX) || "New group", owner: m, at: serverTimestamp(), n: all.length, members: Object.fromEntries(all.map((u) => [u, serverTimestamp()])) }, ...Object.fromEntries(all.map((u) => [`inbox/${u}/${id}`, serverTimestamp()])) }), "Only friends can be added.");
  watchChat(id, false);
  moment("group");
  if (all.length >= 5) moment("group-5");
  if (all.length > 1 && Date.now() - since < 86_400_000) moment("day-one");
  return id;
}
export async function addToGroup(cid: string, uids: readonly string[]): Promise<void> {
  const list = Object.keys(state.chats[cid]?.members ?? {});
  let total = list.length;
  if (total + uids.length > GROUP_MAX) throw new Error(`A group holds ${GROUP_MAX}.`);
  for (const u of uids) {
    if (!list.includes(u)) total++;
    await ask(() => update(at("/"), { [`chats/${cid}/members/${u}`]: serverTimestamp(), [`chats/${cid}/n`]: total, [`inbox/${u}/${cid}`]: serverTimestamp() }).catch(() => set(at(`chats/${cid}/members/${u}`), serverTimestamp())), "Only your own friends can be added.");
  }
}
export async function removeFromGroup(cid: string, uid: string): Promise<void> {
  const m = me(), chat = state.chats[cid];
  if (uid === m) {
    const members = Object.keys(chat?.members ?? {});
    // The only one in it: leaving takes the whole group with him. Taking just his own name out was refused,
    // because a group with nobody in it is not a group the rules will hold.
    if (chat?.kind === "group" && members.length <= 1) {
      // A group made before the count was kept has none: write it first, or the rules cannot see he is the last one.
      if (!chat.n) await set(at(`chats/${cid}/n`), 1).catch(() => undefined);
      dropChat(cid);
      await ask(() => update(at("/"), { [`chats/${cid}`]: null, [`inbox/${m}/${cid}`]: null, [`chatmine/${m}/${cid}`]: null }), "That didn't work.");
      return;
    }
    const heir = Object.entries(chat?.members ?? {}).filter(([u]) => u !== m).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (chat?.owner === m && heir) await set(at(`chats/${cid}/owner`), heir).catch(() => undefined);
    dropChat(cid);
    await ask(() => update(at("/"), { [`chats/${cid}/members/${m}`]: null, [`chats/${cid}/n`]: members.length - 1, [`inbox/${m}/${cid}`]: null }), "That didn't work.");
  } else await ask(() => update(at("/"), { [`chats/${cid}/members/${uid}`]: null, [`chats/${cid}/n`]: Object.keys(chat?.members ?? {}).length - 1 }), "Only the owner or an admin can do that.");
}
/** The owner deletes the whole group. What was said in it stays unreadable to everybody. */
export async function deleteGroup(cid: string): Promise<void> {
  const m = me(), chat = state.chats[cid];
  if (chat?.owner !== m) throw new Error("Only whoever made the group can delete it.");
  dropChat(cid);
  await ask(() => update(at("/"), { [`chats/${cid}`]: null, [`inbox/${m}/${cid}`]: null, [`chatmine/${m}/${cid}`]: null }), "That didn't work.");
}
/** Handing the group on, or taking an admin on or off. The owner only either way. */
export const transferGroup = (cid: string, uid: string) => ask(() => set(at(`chats/${cid}/owner`), uid), "That didn't work.");
export const setGroupAdmin = (cid: string, uid: string, on: boolean) => ask(() => set(at(`chats/${cid}/admins/${uid}`), on ? serverTimestamp() : null), "That didn't work.");
/** The group's dress: its colour and its icon. Whoever runs the group may change either. */
export async function setGroupLook(cid: string, look: GroupLook): Promise<void> {
  const color = look.color && /^#[0-9a-f]{6}$/i.test(look.color) ? look.color.toLowerCase() : null;
  const icon = look.icon?.slice(0, 16) || null;
  await ask(() => set(at(`chats/${cid}/look`), color || icon ? { color, icon } : null), "Only whoever runs the group can do that.");
}
export { runsGroup };
export const nameGroup = (cid: string, name: string) => ask(() => set(at(`chats/${cid}/name`), name.trim().slice(0, GROUP_NAME_MAX) || "Group"), "That didn't work.");
export async function mute(cid: string, on: boolean): Promise<void> { await ask(() => set(at(`chatmine/${me()}/${cid}/mute`), on || null), "That didn't work."); if (on && state.chats[cid]?.kind === "group") moment("mute"); }
export async function pin(cid: string, m: Message | string): Promise<void> {
  const id = typeof m === "string" ? m : m.id;
  await ask(() => set(at(`chats/${cid}/pins/${id}`), typeof m === "string" ? null : { by: me(), at: serverTimestamp(), t: gist(m) }), "That didn't work.");
  if (typeof m !== "string" && state.chats[cid]?.kind === "group") moment("pin");
}

export type Draft = { k: "text"; t: string; /** In Zuno's name, for the admin: shown as the Zuno team. */ off?: boolean } | { k: "img"; data: string; w: number; h: number; t?: string } | { k: "gif"; gif: string } | { k: "sticker"; sticker: string } | { k: "ping"; t?: string } | { k: "invite"; room: string; t?: string };
/** Sends, and keeps the streak. `before` is what the thread shows, for the trophies that depend on it. */
export async function send(cid: string, d: Draft, before: readonly Message[], re?: string): Promise<string> {
  const m = me(), chat = state.chats[cid], id = push(at(`messages/${cid}`)).key!, now = Date.now();
  if (!chat) throw new Error("That chat is not open.");
  const { data, ...rest } = d as Extract<Draft, { k: "img" }>;
  const t = (rest as { t?: string }).t?.trim().slice(0, TEXT_MAX), node = { ...rest, ...(t ? { t } : {}), by: m, at: serverTimestamp(), ...(re && { re }) } as Record<string, unknown>;
  if (!t) delete node.t;
  if (d.k === "text" && !t) throw new Error("Write something first.");
  const run = nextStreak(state.mine[cid], now), was = state.seen[cid] ?? 0;
  await ask(() => update(at("/"), {
    ...(d.k === "img" && { [`media/${cid}/${id}`]: data }), [`messages/${cid}/${id}`]: node, [`seen/${cid}/${m}`]: serverTimestamp(),
    [`chats/${cid}/last`]: { by: m, at: serverTimestamp(), t: gist({ k: d.k, t }), mid: id, k: d.k },
  }), chat.kind === "dm" ? "You are not friends any more, so this can't be sent." : "You are not in this group any more.");
  if (run.fresh) void update(at(`chatmine/${m}/${cid}`), { streak: run.streak, day: run.day }).catch(() => undefined);
  const sent: Message = { ...(rest as object), id, by: m, at: now, k: d.k, ...(t && { t }) };
  for (const x of sendMoments({ chat, m: sent, before, me: m, now, seen: opened[cid] ?? was, streak: run.streak })) moment(x);
  opened[cid] = now;
  readRun[cid] = new Set();
  return id;
}
/** What `seen` was when a chat was opened: reading it brings that up to date, and one trophy asks how long it had been. */
const opened: Record<string, number> = {};
const readRun: Record<string, Set<string>> = {};

export async function editMessage(cid: string, m: Message, t: string): Promise<void> {
  const words = t.trim().slice(0, TEXT_MAX);
  if (!words) return takeBack(cid, m);
  await ask(() => set(at(`messages/${cid}/${m.id}`), { by: m.by, at: m.at, k: "text", t: words, edited: serverTimestamp(), ...(m.re && { re: m.re }) }), "That didn't work.");
  if (Date.now() - m.at < 10_000) moment("fast-fix");
}
export async function takeBack(cid: string, m: Message): Promise<void> {
  if (m.k === "img") await set(at(`media/${cid}/${m.id}`), null).catch(() => undefined);
  await ask(() => set(at(`messages/${cid}/${m.id}`), { by: m.by, at: m.at, k: "gone" }), "That didn't work.");
  if (state.chats[cid]?.pins[m.id]) void set(at(`chats/${cid}/pins/${m.id}`), null).catch(() => undefined);
  if (Date.now() - m.at < 10_000) moment("fast-fix");
}
export async function react(cid: string, m: Message, emoji: string | null): Promise<void> {
  await ask(() => set(at(`reactions/${cid}/${m.id}/${me()}`), emoji), "That didn't work.");
  if (emoji && m.by !== state.me) moment("react");
}
export const typing = (cid: string, on: boolean) => { if (state.me) void set(at(`typing/${cid}/${state.me}`), on ? serverTimestamp() : null).catch(() => undefined); };

/** A picture is fetched when it is looked at, and kept for this visit. */
const pictures = new Map<string, Promise<string | null>>();
export function picture(cid: string, mid: string): Promise<string | null> {
  const key = `${cid}/${mid}`;
  if (!pictures.has(key)) pictures.set(key, get(at(`media/${key}`)).then((s) => { const v = s.val() as unknown; return typeof v === "string" && /^data:image\/(jpeg|webp|png|gif);base64,/.test(v) ? v : null; }).catch(() => { pictures.delete(key); return null; }));
  return pictures.get(key)!;
}

export interface Thread { list: Message[]; ready: boolean; /** Emoji by message, by person. */ reactions: Record<string, Record<string, string>>; seen: Record<string, number>; typing: Record<string, number>; more: boolean }
const watching = new Map<string, number>();
/** Follows one chat while it is on screen: what is said, who has read it, who is writing. */
export function watchThread(cid: string, n: number, hear: (t: Partial<Thread>) => void): () => void {
  const m = me(), offs: Unsubscribe[] = [];
  watching.set(cid, (watching.get(cid) ?? 0) + 1);
  opened[cid] ??= state.seen[cid] ?? 0;
  let first = true;
  const map = (v: unknown) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).filter((x): x is [string, number] => typeof x[1] === "number"));
  offs.push(onValue(query(at(`messages/${cid}`), orderByKey(), limitToLast(n)), (s) => {
    const list = Object.entries((s.val() ?? {}) as object).flatMap(([id, v]) => cleanMessage(id, v) ?? []).sort((a, b) => a.at - b.at);
    hear({ list, ready: true, more: list.length >= n });
    if (state.chats[cid]?.kind === "group") {
      const run = (readRun[cid] ??= new Set());
      for (const x of list) if (x.by === m) run.clear(); else run.add(x.id);
      if (run.size >= 100) moment("lurker");
    }
    list.forEach((x) => { meet(x.by); const b = x.k === "ping" && x.by === m; if (b) pings.add(`${cid}/${x.id}`); });
    if (document.visibilityState === "visible") markSeen(cid);
  }, () => hear({ ready: true })));
  offs.push(onValue(at(`reactions/${cid}`), (s) => {
    const all = (s.val() ?? {}) as Record<string, Record<string, string>>;
    hear({ reactions: all });
    // A ready-up call of yours that three others answered.
    for (const key of pings) { const [c, id] = key.split("/"); if (c === cid && Object.entries(all[id] ?? {}).filter(([u, e]) => u !== m && e === IN).length >= 3) moment("ready-3"); }
  }, () => undefined));
  offs.push(onValue(at(`seen/${cid}`), (s) => {
    const seen = map(s.val());
    hear({ seen });
    if (!first) return;
    first = false;
    const other = state.chats[cid]?.other;
    if (other && seen[other]) void get(query(at(`messages/${cid}`), orderByKey(), limitToLast(5))).then((x) => { if (wasGhosted(Object.entries((x.val() ?? {}) as object).flatMap(([id, v]) => cleanMessage(id, v) ?? []), m, seen[other], Date.now())) moment("ghost"); }).catch(() => undefined);
  }, () => undefined));
  offs.push(onValue(at(`typing/${cid}`), (s) => hear({ typing: map(s.val()) }), () => undefined));
  return () => { offs.forEach((f) => f()); const k = (watching.get(cid) ?? 1) - 1; if (k > 0) watching.set(cid, k); else { watching.delete(cid); typing(cid, false); delete opened[cid]; } };
}
/** The answer to a ready-up call. */
export const IN = "✋";
const pings = new Set<string>();
export const isWatching = (cid: string) => watching.has(cid);
export function markSeen(cid: string): void {
  const last = state.chats[cid]?.last;
  if (!state.me || !last || (state.seen[cid] ?? 0) >= last.at) return;
  put({ seen: { ...state.seen, [cid]: Math.max(Date.now(), last.at) } });
  void set(at(`seen/${cid}/${state.me}`), serverTimestamp()).catch(() => undefined);
}
/** Words in the last messages of a chat, newest first. */
export async function searchChat(cid: string, words: string): Promise<Message[]> {
  const s = await get(query(at(`messages/${cid}`), orderByKey(), limitToLast(1500))), w = words.trim().toLowerCase();
  const out = Object.entries((s.val() ?? {}) as object).flatMap(([id, v]) => cleanMessage(id, v) ?? []).filter((m) => m.t?.toLowerCase().includes(w)).sort((a, b) => b.at - a.at);
  if (out.some((m) => Date.now() - m.at > 30 * 86_400_000)) moment("search-30");
  return out.slice(0, 60);
}

export const unreadIn = (s: SocialState, c: Chat) => !!c.last && c.last.by !== s.me && c.last.at > (s.seen[c.id] ?? 0);
/** Chats with something new, and people waiting for an answer. */
export const unreadCount = (s: SocialState) => Object.values(s.chats).filter((c) => unreadIn(s, c) && !s.mine[c.id]?.mute).length + Object.keys(s.requests).length;
export const chatName = (s: SocialState, c: Chat) => (c.kind === "group" ? c.name || "Group" : personOf(s, c.other).name);
export const friendList = (s: SocialState) => Object.keys(s.friends).map((uid) => ({ uid, name: personOf(s, uid).name, person: personOf(s, uid), p: s.presence[uid] as Presence | undefined })).sort(byPresence);
/** Groups, and talks with people who are still friends or in which something was said; newest first. */
export const chatList = (s: SocialState) => Object.values(s.chats).filter((c) => c.kind === "group" || c.last).sort((a, b) => (b.last?.at ?? b.at) - (a.last?.at ?? a.at));

/** Which chat the control center shows, and who is to be invited as soon as a room is open. */
let desk: { chat: string | null; invite: string | null } = { chat: null, invite: null };
const deskHeard = new Set<() => void>();
export const setDesk = (p: Partial<typeof desk>) => { desk = { ...desk, ...p }; deskHeard.forEach((l) => l()); };
export const useDesk = () => useSyncExternalStore((l) => { deskHeard.add(l); return () => void deskHeard.delete(l); }, () => desk, () => desk);
/** An invite to a room, in the chat with that friend. */
export const invite = async (uid: string, room: string) => { const cid = await openDm(uid); for (let i = 0; i < 40 && !state.chats[cid]; i++) await new Promise((r) => setTimeout(r, 75)); return send(cid, { k: "invite", room }, [{ id: "x", by: uid, at: 1, k: "sys" }]); };

// ---------------------------------------------------------------------------
// Running

let stop: Array<() => void> = [], since = 0;
const chatOffs = new Map<string, () => void>();
const dropChat = (id: string) => { chatOffs.get(id)?.(); chatOffs.delete(id); const { [id]: _gone, ...chats } = state.chats; put({ chats }); };

function watchChat(id: string, old: boolean) {
  if (chatOffs.has(id) || !state.me) return;
  const m = state.me;
  let known: number | null = old ? null : 0;
  const a = onValue(at(`chats/${id}`), (s) => {
    const c = cleanChat(id, s.val(), m);
    if (!c) return dropChat(id);
    Object.keys(c.members).forEach(meet);
    put({ chats: { ...state.chats, [id]: c } });
    const l = c.last;
    if (known === null) known = l?.at ?? 0;
    else if (l && l.at > known) {
      known = l.at;
      if (l.by !== m && !state.blocks[l.by] && !(isWatching(id) && document.visibilityState === "visible")) {
        const kind = l.k === "ping" ? "ping" : l.k === "invite" ? "invite" : "message";
        if (!state.mine[id]?.mute) {
          if (kind === "invite") void get(at(`messages/${id}/${l.mid}`)).then((x) => { const g = cleanMessage(l.mid, x.val()); if (g) tell({ kind, who: l.by, chat: id, text: l.t, mid: l.mid, room: g.room }); }).catch(() => undefined);
          else tell({ kind, who: l.by, chat: id, text: l.t, mid: l.mid });
        }
      }
    }
    const groups = Object.values(state.chats).filter((x) => x.kind === "group");
    if (groups.length >= 5) moment("groups-5");
    if (groups.length) moment("group");
    if (c.kind === "group" && Object.keys(c.members).length >= 5) moment("group-5");
    if (c.kind === "group" && c.owner === m && Date.now() - c.at > 365 * 86_400_000 && l && Date.now() - l.at < 30 * 86_400_000) moment("doors");
  }, () => dropChat(id));
  const b = onValue(at(`seen/${id}/${m}`), (s) => { const v = s.val() as unknown; if (typeof v === "number") put({ seen: { ...state.seen, [id]: Math.max(v, state.seen[id] ?? 0) } }); }, () => undefined);
  chatOffs.set(id, () => { a(); b(); });
}

let playing: string | null = null;
/** What friends see you play. */
export function setPlaying(game: string | null): void {
  playing = game;
  if (state.me) void set(at(`presence/${state.me}/game`), game).catch(() => undefined);
}

/** Starts for whoever is signed in; null ends it. Called when the account changes. */
export function runSocial(p: Pick<Profile, "uid" | "createdAt" | "username" | "avatar"> | null): void {
  if ((p?.uid ?? null) === state.me) return;
  if (state.me) { void update(at(`presence/${state.me}`), { on: false, at: serverTimestamp(), game: null }).catch(() => undefined); stop.forEach((f) => f()); chatOffs.forEach((f) => f()); }
  stop = []; chatOffs.clear(); asked.clear(); pings.clear(); pictures.clear();
  for (const k of Object.keys(opened)) delete opened[k];
  state = EMPTY;
  if (!p || !socialAvailable()) { put({}); return; }
  const m = p.uid, live = (path: string, f: (v: Record<string, unknown>) => void) => stop.push(onValue(at(path), (s) => f((s.val() ?? {}) as Record<string, unknown>), () => f({})));
  const firstEver = once(`zuno.social.${m}`);
  try { since = Math.max(p.createdAt ?? 0, Number(localStorage.getItem(`zuno.social.${m}`)) || 0); } catch { since = Date.now(); }
  put({ me: m, people: { [m]: { uid: m, name: p.username, avatar: p.avatar } } });
  asked.add(m);

  // On, for as long as this page is there. The server itself says "gone" when the line drops.
  stop.push(onValue(at(".info/connected"), (s) => {
    if (s.val() !== true) return;
    void onDisconnect(at(`presence/${m}`)).update({ on: false, at: serverTimestamp(), game: null }).then(() => update(at(`presence/${m}`), { on: true, at: serverTimestamp(), game: playing })).catch(() => undefined);
  }));
  live(`presence/${m}`, (v) => put({ say: cleanPresence(v).say ?? "" }));
  live(`privacy/${m}`, (v) => put({ privacy: cleanPrivacy(v) }));
  live(`blocks/${m}`, (v) => put({ blocks: Object.fromEntries(Object.keys(v).map((k) => { meet(k); return [k, true]; })) }));
  live(`chatmine/${m}`, (v) => put({ mine: Object.fromEntries(Object.entries(v).map(([k, x]) => { const o = (x ?? {}) as Mine; return [k, { mute: o.mute === true, streak: Number(o.streak) || 0, day: Number(o.day) || 0 }]; })) }));

  const near = new Map<string, () => void>();
  stop.push(() => near.forEach((f) => f()));
  let had: Set<string> | null = null;
  const mineSent = new Set<string>();
  live(`sent/${m}`, (v) => { Object.keys(v).forEach((k) => { meet(k); mineSent.add(k); }); put({ sent: v as Record<string, number> }); });
  live(`friends/${m}`, (v) => {
    const now = new Set(Object.keys(v));
    for (const u of now) {
      meet(u);
      if (!near.has(u)) near.set(u, onValue(at(`presence/${u}`), (s) => put({ presence: { ...state.presence, [u]: cleanPresence(s.val()) } }), () => undefined));
      if (had && !had.has(u) && mineSent.has(u)) { tell({ kind: "accepted", who: u }); if (firstEver) moment("first-session"); }
    }
    for (const [u, off] of near) if (!now.has(u)) { off(); near.delete(u); const { [u]: _p, ...presence } = state.presence; put({ presence }); }
    had = now;
    put({ friends: v as Record<string, number>, ready: true });
    if (now.size >= 25) moment("friends-25");
  });
  let reqs: Set<string> | null = null;
  live(`requests/${m}`, (v) => {
    const now = Object.keys(v);
    now.forEach(meet);
    const fresh = reqs ? now.filter((u) => !reqs!.has(u)) : [];
    reqs = new Set(now);
    put({ requests: Object.fromEntries(Object.entries(v).map(([k, x]) => { const o = (x ?? {}) as { at?: number; hi?: string }; return [k, { at: Number(o.at) || 0, ...(typeof o.hi === "string" ? { hi: o.hi.slice(0, HI_MAX) } : {}) }]; })) });
    fresh.forEach((u) => tell({ kind: "request", who: u }));
  });
  let box: Set<string> | null = null;
  live(`inbox/${m}`, (v) => {
    for (const id of Object.keys(v)) {
      const fresh = !!box && !box.has(id);
      if (fresh && id.startsWith("g_") && !chatOffs.has(id)) void get(at(`chats/${id}`)).then((s) => { const c = cleanChat(id, s.val(), m); if (c && c.owner !== m) tell({ kind: "group", who: c.owner ?? "", chat: id, text: c.name }); }).catch(() => undefined);
      watchChat(id, !fresh);
    }
    box = new Set(Object.keys(v));
  });

  // Time played, for the profile page. The larger of this device and the account.
  let held: Record<string, number> = {}, timer = 0;
  const save = () => { timer = 0; const own = Object.fromEntries(Object.entries(getPlayStats()).map(([g, s]) => [g, Math.min(1e9, Math.max(Math.round(s.secs), held[g] ?? 0))])); if (Object.keys(own).some((g) => own[g] > (held[g] ?? 0))) { held = { ...held, ...own }; void set(at(`playtime/${m}`), held).catch(() => undefined); } };
  void playtimeOf(m).then((v) => { held = v ?? {}; save(); });
  const later = subscribePlayStats(() => { timer ||= window.setTimeout(save, 20_000); });
  stop.push(() => { later(); window.clearTimeout(timer); });

  // One of the first hundred here.
  if (once(`zuno.doors.${m}`)) void runTransaction(at("doors/n"), (n: number | null) => ((n ?? 0) >= 100 ? undefined : (n ?? 0) + 1)).then((r) => { if (r.committed) moment("doors"); }).catch(() => undefined);
}
export { dayOf };
