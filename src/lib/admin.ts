import { get, ref, serverTimestamp, set, update } from "firebase/database";
import { database } from "../games/headbands/lobby";
import { parseAvatar, type AvatarSpec } from "../components/avatar/avatarData";
import { ACHIEVEMENTS, cleanProgress } from "./achievements";
import { cleanColors, cleanCustom, newCustomId, type CustomTrophy, type TrophyMoment } from "./customTrophies";
import { banActive, cleanBan, type Ban } from "./socialCore";
import { packShow } from "./trophyShow";
import { findCosmetic, kindInfo, KINDS, readWorn, type CosmeticKind, type Worn } from "./cosmetics";

/**
 * Admin operations. These are plain database calls: what makes them admin-only is
 * database.rules.json, which Firebase enforces on its servers. A non-admin calling
 * any of these gets PERMISSION_DENIED (the Realtime Database's 403), whatever the UI shows.
 */

export interface AdminUser {
  uid: string;
  username: string;
  email: string;
  avatar: AvatarSpec | null;
  createdAt: number | null;
  worn: Worn;
  granted: Partial<Record<CosmeticKind, string[]>>;
  /** Trophies on their shelf. */
  trophies: string[];
  /** Trophies given and not yet on it. */
  waiting: Record<string, TrophyMoment>;
  /** Trophies made for them. */
  custom: CustomTrophy[];
  /** Stood down by the admin, when they are. */
  ban: Ban | null;
}
export { banActive };

const trueKeys = (v: unknown) => (v && typeof v === "object" ? Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] === true) : []);

export class ForbiddenError extends Error {
  constructor() {
    super("403 Forbidden: this account is not the Zuno admin.");
  }
}
const guard = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (e) {
    if (/permission/i.test(String((e as { code?: string; message?: string })?.code ?? (e as Error)?.message ?? ""))) throw new ForbiddenError();
    throw e;
  }
};

/** Every registered profile with its grants. Readable only by the admin. */
export async function listUsers(): Promise<AdminUser[]> {
  return guard(async () => {
    const db = database();
    const [profiles, grants, bans] = await Promise.all([get(ref(db, "profiles")), get(ref(db, "grants")), get(ref(db, "bans"))]);
    const p = (profiles.val() ?? {}) as Record<string, Record<string, unknown>>;
    const g = (grants.val() ?? {}) as Record<string, Record<string, unknown>>;
    const b = (bans.val() ?? {}) as Record<string, unknown>;
    // One row per account, even if the same account somehow turns up twice in the raw node.
    return Object.entries(p)
      .map(([uid, v]) => {
        const trophies = Object.entries(cleanProgress(v.achievements)).filter(([, x]) => x.at).map(([id]) => id);
        const given = (g[uid]?.trophies ?? {}) as Record<string, TrophyMoment>;
        return {
        uid,
        username: typeof v.username === "string" ? v.username : "(no name)",
        email: typeof v.email === "string" ? v.email : "",
        avatar: parseAvatar(v.avatar),
        createdAt: typeof v.createdAt === "number" ? v.createdAt : null,
        worn: readWorn(v),
        granted: Object.fromEntries(KINDS.map((k) => [k.kind, trueKeys(g[uid]?.[k.folder])])),
        trophies,
        custom: cleanCustom(g[uid]?.custom),
        ban: cleanBan(b[uid]),
        waiting: Object.fromEntries(Object.entries(given).filter(([id]) => !trophies.includes(id))),
      };
      })
      .sort((a, b) => a.username.localeCompare(b.username));
  });
}

const folder = (kind: CosmeticKind) => kindInfo(kind).folder;
const field = (kind: CosmeticKind) => kindInfo(kind).field;

export async function grant(uid: string, kind: CosmeticKind, id: string): Promise<void> {
  if (!findCosmetic(kind, id)) throw new Error("Unknown item.");
  await guard(() => set(ref(database(), `grants/${uid}/${folder(kind)}/${id}`), true));
}

/** Revokes an item; with `unequip`, also takes it off the player right away if they're wearing it. */
export async function revoke(uid: string, kind: CosmeticKind, id: string, unequip: boolean): Promise<void> {
  await guard(async () => {
    const db = database();
    const patch: Record<string, unknown> = { [`grants/${uid}/${folder(kind)}/${id}`]: null };
    if (unequip) {
      const worn = await get(ref(db, `profiles/${uid}/${field(kind)}`));
      if (worn.val() === id) patch[`profiles/${uid}/${field(kind)}`] = null;
    }
    await update(ref(db), patch);
  });
}

/** Gives a trophy, or with null takes back one that has not arrived yet. Their own Zuno puts it on the shelf (profile.ts). */
export async function giveTrophy(uid: string, id: string, when: TrophyMoment | null): Promise<void> {
  if (!ACHIEVEMENTS.some((a) => a.id === id)) throw new Error("Unknown trophy.");
  await write(`grants/${uid}/trophies/${id}`, when);
}
/** Gives a made trophy to any number of players in one go: all of them get it, or none does. With the id of one that exists it is changed for them. */
export async function giveCustom(uids: readonly string[], t: Omit<CustomTrophy, "id">, id = newCustomId()): Promise<string> {
  if (!uids.length) throw new Error("Pick somebody first.");
  const colors = cleanColors(t.colors);
  const node = { label: t.label, text: t.description, tier: t.tier, ...(t.tierLabel?.trim() && { tierLabel: t.tierLabel.trim().slice(0, 24) }), ...(colors && { colors }), emblem: t.emblem, when: t.when, ...(t.art && { art: t.art }), ...(t.show && { show: packShow(t.show) }) };
  await told(() => update(ref(database()), Object.fromEntries(uids.map((uid) => [`grants/${uid}/custom/${id}`, node]))));
  return id;
}
/** Takes a made trophy away, also from their shelf. */
export const removeCustom = (uid: string, id: string) => write(`grants/${uid}/custom/${id}`, null);

const write = (path: string, value: unknown) => told(() => set(ref(database(), path), value));
async function told(run: () => Promise<void>): Promise<void> {
  try {
    await guard(run);
  } catch (e) {
    // The admin can see this page's list, so a refusal here means the database still has the rules from before trophies.
    if (e instanceof ForbiddenError) throw new Error("Firebase refused it. Publish the newest database.rules.json in the Firebase console, then try again.");
    throw e;
  }
}

/** Takes any equipped item off a player. */
export async function forceUnequip(uid: string, kind: CosmeticKind): Promise<void> {
  await guard(() => set(ref(database(), `profiles/${uid}/${field(kind)}`), null));
}

/** Stands an account down: suspended until a time, or banned until the admin lifts it. The rules stop them writing either way. */
export async function setBan(uid: string, ban: Omit<Ban, "at" | "by"> | null, by: string): Promise<void> {
  await write(`bans/${uid}`, ban ? { ...ban, ...(ban.reason && { reason: ban.reason.slice(0, 200) }), at: serverTimestamp(), by } : null);
}
export const liftBan = (uid: string) => setBan(uid, null, "");

/** What players told on (scripts/rules-social.py). Newest first. */
export interface Report { id: string; by: string; who: string; at: number; why: string; text: string }
export async function listReports(): Promise<Report[]> {
  return guard(async () => {
    const v = ((await get(ref(database(), "reports"))).val() ?? {}) as Record<string, Record<string, unknown>>, t = (x: unknown) => (typeof x === "string" ? x : "");
    return Object.entries(v).map(([id, r]) => ({ id, by: t(r.by), who: t(r.who), at: Number(r.at) || 0, why: t(r.why), text: t(r.text) })).sort((a, b) => b.at - a.at);
  });
}
export const closeReport = (id: string) => write(`reports/${id}`, null);
