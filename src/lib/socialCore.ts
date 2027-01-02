import { parseAvatar, type AvatarSpec } from "../components/avatar/avatarData";
import { cleanCosmeticId, KINDS } from "./cosmetics";

/**
 * Friends and messages, the part without a network (social.ts has that): what a message may be, how a thread reads, streaks, and what
 * comes from somebody else made safe. The database rules (scripts/rules-social.py) say the same things and are the ones that count.
 */
export interface Person { uid: string; name: string; avatar: AvatarSpec }
export interface Presence { on: boolean; at: number; game?: string; say?: string }
export type MessageKind = "text" | "img" | "gif" | "sticker" | "ping" | "invite" | "sys" | "gone";
export interface Message { id: string; by: string; at: number; k: MessageKind; t?: string; re?: string; edited?: number; gif?: string; sticker?: string; w?: number; h?: number; room?: string; /** Sent by the admin in Zuno's name: shown as the Zuno team, not as the person. Only the admin may set it (the rules check). */ off?: boolean }
export interface Last { by: string; at: number; t: string; mid: string; k?: string }
/** How a group dresses itself: an accent color and an icon in place of the members' faces. Set by its owner or an admin. */
export interface GroupLook { color?: string; icon?: string }
export interface Chat { id: string; kind: "dm" | "group"; name: string; owner?: string; at: number; /** How many members the stored copy says there are: the rules may not count members, so the count is kept beside them. Absent on chats made before it. */ n?: number; members: Record<string, number>; /** Group admins besides the owner: they may add and remove members, take messages down and change the look. */ admins?: Record<string, number>; look?: GroupLook; pins: Record<string, { by: string; at: number; t: string }>; last?: Last; /** In a talk between two: the other one. */ other?: string }
/** An account the admin has stood down: suspended until a time, or banned outright. Kept at bans/{uid}; the rules stop a banned or suspended account writing. */
export interface Ban { state: "banned" | "suspended"; until?: number; reason?: string; at: number; by: string }
export const banActive = (b: Ban | null | undefined, now: number): boolean => !!b && (b.state === "banned" || (b.until ?? 0) > now);
export function cleanBan(raw: unknown): Ban | null {
  const v = obj(raw), state = v.state === "banned" || v.state === "suspended" ? v.state : null;
  if (!state) return null;
  return { state, at: num(v.at), by: str(v.by, 128) ?? "", ...(state === "suspended" && num(v.until) ? { until: num(v.until) } : {}), ...(str(v.reason, 200) ? { reason: str(v.reason, 200) } : {}) };
}
export interface Mine { mute?: boolean; streak?: number; day?: number }
export interface Privacy { requests: "all" | "none"; playtime: "all" | "friends" | "none" }

export const TEXT_MAX = 1000, SAY_MAX = 60, GROUP_NAME_MAX = 40, GROUP_MAX = 30, MEDIA_MAX = 420000, HI_MAX = 80;
const UID = /^[A-Za-z0-9_-]{1,128}$/, ID = /^[A-Za-z0-9_-]{1,40}$/;
const str = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.length > 0 && v.length <= max ? v : undefined);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Two people have one chat, whoever starts it. */
export const dmId = (a: string, b: string) => { const [x, y] = [a, b].sort((p, q) => (p < q ? -1 : 1)); return { id: `d_${x}_${y}`, a: x, b: y }; };

const GIF = /^https:\/\/([a-z0-9-]+\.)*(giphy\.com|tenor\.com|imgur\.com)\/\S+$/;
/** Zuno's own GIFs (public/gifs), sent from the picker: a path under wherever Zuno is served. */
const LOCAL_GIF = /^([A-Za-z0-9_-]+\/)*gifs\/[a-z0-9-]+\.gif$/;
export const isGifLink = (s: string) => s.length <= 300 && (GIF.test(s.trim()) || LOCAL_GIF.test(s.trim()));
/** A page about a GIF is not the GIF. Giphy's pages end in its number, so those can be turned into the picture; others have to be the picture itself. */
export function gifFrom(link: string): string | null {
  const s = link.trim();
  if (!isGifLink(s)) return null;
  const page = /^https:\/\/giphy\.com\/(?:gifs|stickers|clips)\/(?:[^/?#]*-)?([A-Za-z0-9]{6,40})(?:[/?#].*)?$/.exec(s);
  if (page) return `https://media.giphy.com/media/${page[1]}/giphy.gif`;
  if (LOCAL_GIF.test(s)) return s;
  return /\.(gif|webp|gifv)(\?|$)/.test(s) || /^https:\/\/(media|i|c)[0-9]*\./.test(s) ? s.replace(/\.gifv(\?|$)/, ".gif$1") : null;
}

export const ROOM_RE = /^(hb|liar|rpg|bj|draw|feud)\/[A-Z0-9]{5}$/;
/** Which game a room is of. */
export const ROOM_GAME: Record<string, string> = { hb: "headbands", liar: "liar", rpg: "rpg", bj: "blackjack", draw: "drawit", feud: "feud" };
export const gameOfRoom = (room: string | undefined) => (room && ROOM_RE.test(room) ? ROOM_GAME[room.split("/")[0]] : undefined);

export function cleanMessage(id: string, raw: unknown): Message | null {
  const v = obj(raw), k = v.k as MessageKind, by = str(v.by, 128), at = num(v.at);
  if (!ID.test(id) || !by || !at || !["text", "img", "gif", "sticker", "ping", "invite", "sys", "gone"].includes(k)) return null;
  const m: Message = { id, by, at, k };
  if (k === "gone") return m;
  const t = str(v.t, TEXT_MAX), re = str(v.re, 40), gif = str(v.gif, 300), sticker = str(v.sticker, 40), room = str(v.room, 20);
  if (t) m.t = t;
  if (v.off === true) m.off = true;
  if (re) m.re = re;
  if (num(v.edited)) m.edited = num(v.edited);
  if (k === "text" && !t) return null;
  if (k === "gif") { if (!gif || !isGifLink(gif)) return null; m.gif = gif; }
  if (k === "sticker") { if (!sticker || !/^[a-z0-9-]{1,24}:[a-z]{1,8}$/.test(sticker)) return null; m.sticker = sticker; }
  if (k === "invite") { if (!room || !ROOM_RE.test(room)) return null; m.room = room; }
  if (k === "img") { m.w = Math.min(4000, Math.max(1, num(v.w) || 4)); m.h = Math.min(4000, Math.max(1, num(v.h) || 3)); }
  return m;
}
export function cleanChat(id: string, raw: unknown, me: string): Chat | null {
  const v = obj(raw), kind = v.kind === "group" ? "group" : v.kind === "dm" ? "dm" : null;
  const members = Object.fromEntries(Object.entries(obj(v.members)).filter(([k, at]) => UID.test(k) && num(at)).map(([k, at]) => [k, num(at)]));
  if (!kind || !members[me]) return null;
  const l = obj(v.last), last: Last | undefined = str(l.by, 128) && num(l.at) ? { by: l.by as string, at: num(l.at), t: str(l.t, 120) ?? "", mid: str(l.mid, 40) ?? "", k: str(l.k, 10) } : undefined;
  const pins = Object.fromEntries(Object.entries(obj(v.pins)).flatMap(([k, p]) => { const x = obj(p), t = str(x.t, 120); return ID.test(k) && t ? [[k, { by: str(x.by, 128) ?? "", at: num(x.at), t }]] : []; }));
  const admins = Object.fromEntries(Object.entries(obj(v.admins)).filter(([k, at]) => UID.test(k) && num(at) && members[k]).map(([k, at]) => [k, num(at)]));
  const lookRaw = obj(v.look), rawColor = str(lookRaw.color, 7), icon = str(lookRaw.icon, 16);
  const look: GroupLook = { ...(rawColor && /^#[0-9a-f]{6}$/i.test(rawColor) ? { color: rawColor.toLowerCase() } : {}), ...(icon ? { icon } : {}) };
  return { id, kind, name: str(v.name, GROUP_NAME_MAX) ?? "", owner: str(v.owner, 128), at: num(v.at), ...(num(v.n) > 0 ? { n: num(v.n) } : {}), members, ...(Object.keys(admins).length ? { admins } : {}), ...(look && Object.keys(look).length ? { look } : {}), pins, last, ...(kind === "dm" ? { other: Object.keys(members).find((k) => k !== me) } : {}) };
}
export function cleanPresence(raw: unknown): Presence {
  const v = obj(raw), game = str(v.game, 24), say = str(v.say, SAY_MAX);
  return { on: v.on === true, at: num(v.at), ...(game && /^[a-z0-9-]+$/.test(game) ? { game } : {}), ...(say ? { say } : {}) };
}
export const cleanPrivacy = (raw: unknown): Privacy => { const v = obj(raw); return { requests: v.requests === "none" ? "none" : "all", playtime: v.playtime === "all" || v.playtime === "none" ? v.playtime : "friends" }; };
/** Somebody's name and picture, with what they wear. */
export function cleanPerson(uid: string, name: unknown, avatar: unknown, worn: Record<string, unknown>): Person {
  const base = parseAvatar(avatar) ?? { color: "#8A94A6", emoji: null, photo: null };
  return { uid, name: str(name, 24) ?? "Player", avatar: { ...base, ...Object.fromEntries(KINDS.map((k) => [k.spec, cleanCosmeticId(worn[k.field])])) } };
}

/** What a list says about a message. */
export function gist(m: Pick<Message, "k" | "t">): string {
  const by: Record<MessageKind, string> = { text: m.t ?? "", img: "Sent a picture", gif: "Sent a GIF", sticker: "Sent a sticker", ping: "Who is in?", invite: "Sent an invite to play", sys: m.t ?? "", gone: "Took back a message" };
  const s = by[m.k].replace(/\s+/g, " ").trim() || "…";
  return s.length > 116 ? `${s.slice(0, 115)}…` : s;
}

export type Bit = { t: string } | { href: string; host: string; t: string };
/** Words and links. Only web addresses become links, and each says where it goes. */
export function linkify(text: string): Bit[] {
  const out: Bit[] = [];
  let from = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    const raw = m[0].replace(/[.,!?;:)\]]+$/, "");
    let url: URL;
    try { url = new URL(raw); } catch { continue; }
    // An address with a name before the @ is made to look like another site.
    if (url.username || url.password) continue;
    if (m.index > from) out.push({ t: text.slice(from, m.index) });
    out.push({ href: url.href, host: url.host.replace(/^www\./, ""), t: raw });
    from = m.index + raw.length;
  }
  if (from < text.length) out.push({ t: text.slice(from) });
  return out;
}
/** Nothing but one to three emoji: shown large. */
export function onlyEmoji(t: string): boolean {
  const s = t.trim();
  if (!s || s.length > 40 || /[A-Za-z0-9]/.test(s)) return false;
  const parts = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s.replace(/\s+/g, ""))].map((x) => x.segment);
  return parts.length <= 3 && parts.every((p) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(p));
}

/** The day in the player's own time, as a number that goes up by one. */
export const dayOf = (at: number) => { const d = new Date(at); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); };
/** Days in a row with a message from you. */
export function nextStreak(m: Mine | undefined, now: number): { streak: number; day: number; fresh: boolean } {
  const day = dayOf(now), was = m?.day ?? 0;
  if (was === day) return { streak: m?.streak ?? 1, day, fresh: false };
  return { streak: was === day - 1 ? (m?.streak ?? 0) + 1 : 1, day, fresh: true };
}
export const streakNow = (m: Mine | undefined, now: number) => (m?.day && dayOf(now) - m.day <= 1 && (m.streak ?? 0) >= 2 ? m.streak! : 0);

export interface Row { m: Message; /** First of a run by the same person. */ head: boolean; /** A new day starts here. */ day: boolean }
/** Messages one after another by the same person, within five minutes, stand together. */
export const rowsOf = (list: readonly Message[]): Row[] => list.map((m, i) => { const p = list[i - 1], day = !p || dayOf(p.at) !== dayOf(m.at); return { m, day, head: day || p.by !== m.by || p.k === "sys" || m.at - p.at > 300_000 }; });

export const isOnline = (p: Presence | undefined) => !!p?.on;
/** Friends who are on first, then whoever was here last. */
export const byPresence = (a: { p?: Presence; name: string }, b: { p?: Presence; name: string }) => Number(isOnline(b.p)) - Number(isOnline(a.p)) || (b.p?.at ?? 0) - (a.p?.at ?? 0) || a.name.localeCompare(b.name);

/** Which trophies one sent message brings, from what is known around it. */
export function sendMoments(o: { chat: Chat; m: Message; before: readonly Message[]; me: string; now: number; seen: number; streak: number }): string[] {
  const { chat, m, before, me, now } = o, h = new Date(now).getHours(), out: string[] = ["sent"];
  if (chat.kind === "dm") out.push("dm");
  if (chat.kind === "dm" && !before.length && (["sticker", "gif"].includes(m.k) || (m.k === "text" && onlyEmoji(m.t ?? "")))) out.push("wave");
  if (h >= 2 && h < 5) out.push("night");
  if (h >= 5 && h < 8) out.push("dawn");
  const talk = before.filter((x) => x.k !== "sys" && x.k !== "gone");
  if (chat.kind === "dm" && talk.length >= 4 && talk.slice(-4).every((x) => x.by === me)) out.push("five-row");
  if (o.seen && now - o.seen > 90 * 86_400_000 && /^hey[.!]*$/i.test((m.t ?? "").trim())) out.push("hey");
  if (chat.kind === "group" && Object.keys(chat.members).length === 1 && chat.at < now) out.push("alone");
  if (o.streak >= 7) out.push("streak-7");
  if (o.streak >= 30) out.push("streak-30");
  return out;
}
/** Who runs a group: its owner, or one of the admins the owner picked. */
export const runsGroup = (c: Chat | undefined, uid: string | null | undefined): boolean => !!c && c.kind === "group" && (!!uid && (c.owner === uid || !!c.admins?.[uid]));

/** Your last word was read two days ago or more, and nothing came back. */
export const wasGhosted = (list: readonly Message[], me: string, readAt: number, now: number) => { const l = list.filter((x) => x.k !== "sys").at(-1); return !!l && l.by === me && l.k !== "gone" && readAt >= l.at && now - readAt > 48 * 3_600_000; };
