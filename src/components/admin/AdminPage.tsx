import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { UserAvatar } from "../avatar/AvatarView";
import { TrophyStudio } from "./TrophyStudio";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { CosmeticPreview } from "../cosmetics/Preview";
import { TrophyArt } from "../console/TrophyArt";
import { getEngine } from "../../games/registry";
import { ACHIEVEMENTS, TIER_LABEL } from "../../lib/achievements";
import { banActive, closeReport, ForbiddenError, forceUnequip, giveTrophy, grant, liftBan, listReports, listUsers, removeCustom, revoke, setBan, type AdminUser, type Report } from "../../lib/admin";
import { ConfirmDialog } from "../ui/Dialog";
import { tierNameOf, type TrophyMoment } from "../../lib/customTrophies";
import { KINDS, type Cosmetic, type CosmeticKind } from "../../lib/cosmetics";
import { playSfx } from "../../lib/sfx";
import "../settings/settings.css";
import "../profile/profile.css";

const SHELVES = [...new Set(ACHIEVEMENTS.map((a) => a.gameType ?? ""))];

/** Every trophy of one shelf, to give to a player. */
function GiveTrophies({ user, busy, act }: { user: AdminUser; busy: boolean; act: (key: string, run: () => Promise<void>) => Promise<void> }) {
  const [when, setWhen] = useState<TrophyMoment>("now");
  const [shelf, setShelf] = useState("");
  return (
    <>
      <h3 className="pf-sub">Trophies</h3>
      <div className="ad-give">
        <div className="segmented" role="group" aria-label="When it pops">
          <button type="button" className={`segment${when === "now" ? " is-on" : ""}`} aria-pressed={when === "now"} onClick={() => setWhen("now")}>Right away</button>
          <button type="button" className={`segment${when === "login" ? " is-on" : ""}`} aria-pressed={when === "login"} onClick={() => setWhen("login")}>Next login</button>
        </div>
        <select className="input" value={shelf} onChange={(e) => setShelf(e.target.value)} aria-label="Trophies from">
          {SHELVES.map((g) => <option key={g} value={g}>{g ? getEngine(g)?.title ?? g : "Zuno"}</option>)}
        </select>
      </div>
      <p className="field-hint">{when === "now" ? "Pops while they play, or as soon as they are back." : "Waits until the next time they open Zuno or log in."} Several pop one after another. One that has arrived stays theirs.</p>
      <div className="ad-rows">
        {ACHIEVEMENTS.filter((a) => (a.gameType ?? "") === shelf).map((a) => {
          const has = user.trophies.includes(a.id), waits = user.waiting[a.id];
          return (
            <div key={a.id} className="ad-row">
              <TrophyArt def={a} />
              <span className="ad-row-text"><strong>{a.label}</strong><small>{TIER_LABEL[a.tier]}. {a.description}</small></span>
              {has ? <span className="ad-state is-yes"><Check size={13} /> Earned</span>
                : waits ? <button type="button" className="btn btn-secondary" disabled={busy} title={waits === "now" ? "On its way" : "Waiting for their next login"} aria-label={`Take back ${a.label}`} onClick={() => void act(a.id, () => giveTrophy(user.uid, a.id, null))}>Take back</button>
                : <button type="button" className="btn btn-primary" disabled={busy} aria-label={`Give ${a.label}`} onClick={() => void act(a.id, () => giveTrophy(user.uid, a.id, when))}>Give</button>}
            </div>
          );
        })}
      </div>
      <MadeTrophies user={user} busy={busy} act={act} />
    </>
  );
}

const SUSP = [["1 day", 86_400_000], ["1 week", 604_800_000], ["1 month", 2_592_000_000], ["3 months", 7_776_000_000]] as const;
/** Standing a player down: suspend for a while, or ban until it is lifted. Confirm first either way. */
function BanControls({ user, busy, act }: { user: AdminUser; busy: boolean; act: (key: string, run: () => Promise<void>) => Promise<void> }) {
  const [reason, setReason] = useState(""), [days, setDays] = useState<number>(SUSP[1][1]), [ask, setAsk] = useState<"ban" | "suspend" | null>(null), now = Date.now(), active = banActive(user.ban, now);
  return (
    <>
      <h3 className="pf-sub">Standing down</h3>
      {active && user.ban ? (
        <div className="ad-row">
          <span className="ad-row-text"><strong>{user.ban.state === "banned" ? "Banned" : `Suspended until ${new Date(user.ban.until ?? now).toLocaleString()}`}</strong><small>{user.ban.reason || "No reason given."} Set {new Date(user.ban.at).toLocaleDateString()} by {user.ban.by}.</small></span>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void act("lift", () => liftBan(user.uid))}>Lift it</button>
        </div>
      ) : (
        <>
          <input className="input" value={reason} maxLength={200} placeholder="Reason (shown to them)" aria-label="Reason" onChange={(e) => setReason(e.target.value)} />
          <div className="ad-give">
            <div className="segmented" role="group" aria-label="Suspend for">
              {SUSP.map(([label, ms]) => <button key={label} type="button" className={`segment${days === ms ? " is-on" : ""}`} aria-pressed={days === ms} onClick={() => setDays(ms)}>{label}</button>)}
            </div>
          </div>
          <p className="field-hint">They can still sign in and look, but they cannot send messages, join groups or ask for friends until it lifts. The rules on Firebase do the stopping.</p>
          <div className="ad-give">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setAsk("suspend")}>Suspend</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setAsk("ban")}>Ban</button>
          </div>
        </>
      )}
      {ask === "suspend" && <ConfirmDialog title={`Suspend ${user.username}?`} text={`No sending messages or joining groups for ${SUSP.find(([, ms]) => ms === days)?.[0]}${reason.trim() ? `. Reason they see: ${reason.trim()}` : ". No reason given"}.`} confirmLabel="Suspend" danger onConfirm={() => { void act("ban", () => setBan(user.uid, { state: "suspended", until: Date.now() + days, ...(reason.trim() ? { reason: reason.trim() } : {}) }, user.username)); setAsk(null); }} onClose={() => setAsk(null)} />}
      {ask === "ban" && <ConfirmDialog title={`Ban ${user.username}?`} text={`They cannot send anything or join groups until you lift it${reason.trim() ? `. Reason they see: ${reason.trim()}` : ". No reason given"}.`} confirmLabel="Ban" danger onConfirm={() => { void act("ban", () => setBan(user.uid, { state: "banned", ...(reason.trim() ? { reason: reason.trim() } : {}) }, user.username)); setAsk(null); }} onClose={() => setAsk(null)} />}
    </>
  );
}

/** What players reported, for the admin to read and put away. */
function Reports({ users, onPick }: { users: readonly AdminUser[]; onPick: (uid: string) => void }) {
  const [list, setList] = useState<Report[] | null>(null), [problem, setProblem] = useState<string | null>(null);
  const load = useCallback(() => void listReports().then(setList, () => { setList([]); setProblem("Reports need the newest database.rules.json in Firebase."); }), []);
  useEffect(load, [load]);
  const name = (uid: string) => users.find((u) => u.uid === uid)?.username ?? uid;
  return (
    <section className="st-card" style={{ gridColumn: "1 / -1" }} aria-labelledby="ad-rep">
      <h2 id="ad-rep" className="st-card-title">Reports</h2>
      {problem && <p className="field-hint">{problem}</p>}
      {list && !list.length && !problem && <p className="field-hint">Nothing reported.</p>}
      <div className="ad-rows">{list?.map((r) => (
        <div key={r.id} className="ad-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto auto" }}>
          <span className="ad-row-text"><strong>{name(r.who)}: {r.why}</strong>{r.text && <span style={{ overflowWrap: "anywhere" }}>{r.text}</span>}<small>From {name(r.by)}, {new Date(r.at).toLocaleString()}</small></span>
          <button type="button" className="btn btn-secondary" onClick={() => onPick(r.who)}>Look</button>
          <button type="button" className="btn btn-quiet" onClick={() => void closeReport(r.id).then(load, (e: Error) => setProblem(e.message))}>Done</button>
        </div>
      ))}</div>
    </section>
  );
}

/** The made trophies this player has. New ones come out of the studio below. */
function MadeTrophies({ user, busy, act }: { user: AdminUser; busy: boolean; act: (key: string, run: () => Promise<void>) => Promise<void> }) {
  if (!user.custom.length) return null;
  return (
    <>
      <h3 className="pf-sub">Made trophies</h3>
      <div className="ad-rows">
        {user.custom.map((t) => (
          <div key={t.id} className="ad-row">
            <TrophyArt def={t} />
            <span className="ad-row-text"><strong>{t.label}</strong><small>{tierNameOf(t)}. {user.trophies.includes(t.id) ? "On their shelf" : t.when === "now" ? "On its way" : "Waiting for their next login"}</small></span>
            <button type="button" className="btn btn-secondary" disabled={busy} aria-label={`Remove ${t.label}`} onClick={() => void act(t.id, () => removeCustom(user.uid, t.id))}>Remove</button>
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * The admin panel (#/admin). App only renders it for the verified admin, but that is a
 * convenience: every read and write here is checked by the database rules on Firebase's
 * servers, so anyone else gets PERMISSION_DENIED (403) whatever the page does.
 */
export function AdminPage({ onOpenProfile }: { onOpenProfile: (uid: string) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [unequip, setUnequip] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setProblem(null);
    try {
      setUsers(await listUsers());
    } catch (e) {
      setProblem(e instanceof ForbiddenError ? e.message : e instanceof Error ? e.message : "Couldn't load users.");
      setUsers([]);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? []).filter((u) => !q || u.username.toLowerCase().includes(q) || u.email.includes(q) || u.uid.toLowerCase().startsWith(q));
  }, [users, query]);
  const user = users?.find((u) => u.uid === selected) ?? null;
  // One person, more than one account: the same email or the same name on two rows (#103).
  const dupOf = useMemo(() => {
    const by = (key: (u: AdminUser) => string) => { const m = new Map<string, AdminUser[]>(); for (const u of users ?? []) { const k = key(u); if (!k) continue; m.set(k, [...(m.get(k) ?? []), u]); } return m; };
    const emails = by((u) => u.email.trim().toLowerCase()), names = by((u) => u.username.trim().toLowerCase());
    return (u: AdminUser) => ({ byEmail: (emails.get(u.email.trim().toLowerCase()) ?? []).filter((x) => x.uid !== u.uid), byName: (names.get(u.username.trim().toLowerCase()) ?? []).filter((x) => x.uid !== u.uid) });
  }, [users]);

  const act = async (key: string, run: () => Promise<void>) => {
    setBusy(key);
    setProblem(null);
    try {
      await run();
      playSfx("equip");
      await load();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work.");
      playSfx("wrong");
    } finally {
      setBusy(null);
    }
  };

  const rows = (kind: CosmeticKind, items: readonly Cosmetic[]) =>
    user &&
    items.map((c) => {
      const granted = !!user.granted[kind]?.includes(c.id);
      const worn = user.worn[kind] === c.id;
      const key = `${kind}:${c.id}`;
      // Free and achievement items aren't granted; exclusive Zuno items stay with the admin account.
      const grantable = c.unlock === "grant" || c.unlock === "achievement";
      return (
        <div key={key} className="ad-row">
          <span aria-hidden="true"><CosmeticPreview kind={kind} id={c.id} name={user.username} avatar={user.avatar} /></span>
          <span className="ad-row-text">
            <strong>{c.label}</strong>
            <small>
              {c.unlock === "free" ? "Free for everyone" : c.unlock === "admin" ? "Admin only" : c.unlock === "achievement" ? "Trophy reward (grant to give it early)" : "Gift"}
              {worn ? " · wearing" : ""}
            </small>
          </span>
          {grantable ? (
            granted ? (
              <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => void act(key, () => revoke(user.uid, kind, c.id, unequip))}>
                Revoke
              </button>
            ) : (
              <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={() => void act(key, () => grant(user.uid, kind, c.id))}>
                Grant
              </button>
            )
          ) : (
            <span className={`ad-state${worn ? " is-yes" : ""}`}>{worn ? <><Check size={13} /> Wearing</> : "—"}</span>
          )}
        </div>
      );
    });

  return (
    <main className="lx-page pf">
      <header className="lx-head">
        <h1 className="lx-title">Admin</h1>
        <button type="button" className="btn btn-quiet" onClick={() => void load()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>
      {problem && (
        <p className="st-problem" role="alert">
          <ShieldAlert size={16} /> {problem}
        </p>
      )}
      <div className="ad-layout">
        <section className="st-card" aria-label="Users">
          <label className="ad-search">
            <Search size={18} aria-hidden="true" />
            <input className="input" placeholder="Search name, email or ID" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search users" />
          </label>
          {users === null ? (
            <p className="field-hint">Loading users…</p>
          ) : (
            <ul className="ad-users">
              {shown.map((u) => (
                <li key={u.uid}>
                  <button type="button" className={`ad-user${selected === u.uid ? " is-on" : ""}`} onClick={() => setSelected(u.uid)}>
                    <UserAvatar name={u.username} avatar={u.avatar} decoration={u.worn.decoration} size={36} />
                    <span className="ad-user-text">
                      <StyledUsername name={u.username} styleId={u.worn.nameStyle} />
                      <small>{u.email || u.uid}{banActive(u.ban, Date.now()) ? ` · ${u.ban?.state === "banned" ? "Banned" : "Suspended"}` : ""}{dupOf(u).byEmail.length ? " · Same email elsewhere" : dupOf(u).byName.length ? " · Same name elsewhere" : ""}</small>
                    </span>
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="field-hint">No users match.</li>}
            </ul>
          )}
        </section>

        <section className="st-card" aria-label="Selected user">
          {!user ? (
            <p className="field-hint">Pick a user to give them trophies and change their cosmetics.</p>
          ) : (
            <>
              <div className="pf-hero">
                <UserAvatar name={user.username} avatar={user.avatar} decoration={user.worn.decoration} size={64} />
                <div className="pf-hero-text">
                  <h2 className="st-card-title" style={{ margin: 0 }}>
                    <StyledUsername name={user.username} styleId={user.worn.nameStyle} />
                  </h2>
                  <small className="field-hint">
                    {user.email || "No email on file"} · joined {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "unknown"}
                  </small>
                  <small className="field-hint pf-mono" style={{ display: "block" }}>
                    {user.uid}
                  </small>
                </div>
                <button type="button" className="btn btn-quiet" onClick={() => onOpenProfile(user.uid)}>
                  <ExternalLink size={16} /> Profile
                </button>
              </div>
              {(dupOf(user).byEmail.length > 0 || dupOf(user).byName.length > 0) && (
                <p className="field-hint" role="note">Looks like the same person twice: {[...dupOf(user).byEmail.map((x) => `${x.username} (same email)`), ...dupOf(user).byName.filter((x) => !dupOf(user).byEmail.includes(x)).map((x) => `${x.username} (same name)`)].join(", ")}. Pick the other account above to compare, then ban the spare one if it is a duplicate.</p>
              )}
              <BanControls user={user} busy={busy !== null} act={act} />
              <GiveTrophies user={user} busy={busy !== null} act={act} />
              <label className="ad-opts">
                <input type="checkbox" checked={unequip} onChange={(e) => setUnequip(e.target.checked)} /> Take an item off right away when I revoke it
              </label>
              {KINDS.map((k) => (
                <details key={k.kind} className="ad-kind" open={k.kind === "decoration"}>
                  <summary>{k.title} <small>{user.granted[k.kind]?.length ?? 0} given</small></summary>
                  <div className="ad-rows">{rows(k.kind, k.items)}</div>
                  <button type="button" className="btn btn-quiet" disabled={busy !== null || !user.worn[k.kind]} onClick={() => void act(`unequip:${k.kind}`, () => forceUnequip(user.uid, k.kind))}>
                    Take off what they wear
                  </button>
                </details>
              ))}
            </>
          )}
        </section>
        {users && users.length > 0 && <Reports users={users} onPick={onOpenProfile} />}
        {users && users.length > 0 && <TrophyStudio users={users} busy={busy !== null} act={act} />}
      </div>
    </main>
  );
}
