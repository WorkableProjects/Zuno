import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { UserAvatar } from "../avatar/AvatarView";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { TrophyArt } from "../console/TrophyArt";
import { CUSTOM_EMBLEMS } from "../console/trophyEmblems";
import { getEngine } from "../../games/registry";
import { ACHIEVEMENTS, GOD, TIER_LABEL } from "../../lib/achievements";
import { ForbiddenError, forceUnequip, giveCustom, giveTrophy, grant, listUsers, removeCustom, revoke, type AdminUser } from "../../lib/admin";
import { METALS, NAME_MAX, previewTrophy, TEXT_MAX, type Metal, type TrophyMoment } from "../../lib/customTrophies";
import { DECORATIONS, NAME_STYLES, type Cosmetic, type CosmeticKind } from "../../lib/cosmetics";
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
      <MakeTrophy user={user} when={when} busy={busy} act={act} />
    </>
  );
}

const metalName = (m: Metal) => (m === "secret" ? "Secret" : TIER_LABEL[m]);

/** A trophy of the admin's own making, for one player. */
function MakeTrophy({ user, when, busy, act }: { user: AdminUser; when: TrophyMoment; busy: boolean; act: (key: string, run: () => Promise<void>) => Promise<void> }) {
  const [label, setLabel] = useState(""), [description, setDescription] = useState("");
  const [tier, setTier] = useState<Metal>("gold"), [emblem, setEmblem] = useState("star");
  const made = { label: label.trim(), description: description.trim(), tier, emblem, when };
  return (
    <>
      <h3 className="pf-sub">Make a trophy</h3>
      <form className="ad-make" onSubmit={(e) => { e.preventDefault(); if (made.label) void act("custom", async () => { await giveCustom(user.uid, made); setLabel(""); setDescription(""); }); }}>
        <div className="ad-make-top">
          <TrophyArt def={{ id: "preview", tier, emblem }} />
          <div>
            <input className="input" value={label} maxLength={NAME_MAX} placeholder="Name" aria-label="Trophy name" onChange={(e) => setLabel(e.target.value)} />
            <input className="input" value={description} maxLength={TEXT_MAX} placeholder="What it is for (optional)" aria-label="What it is for" onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <div className="ad-metals" role="group" aria-label="Kind">
          {METALS.map((m) => <button key={m} type="button" className={`segment${tier === m ? " is-on" : ""}`} aria-pressed={tier === m} onClick={() => setTier(m)}>{metalName(m)}</button>)}
        </div>
        <div className="ad-emblems" role="group" aria-label="Picture">
          {Object.entries(CUSTOM_EMBLEMS).map(([k, Icon]) => <button key={k} type="button" className={`icon-btn${emblem === k ? " is-on" : ""}`} aria-label={k} aria-pressed={emblem === k} onClick={() => setEmblem(k)}><Icon size={20} aria-hidden="true" /></button>)}
        </div>
        <div className="ad-give">
          <button type="button" className="btn btn-secondary" onClick={() => previewTrophy({ id: "preview", label: made.label || "Your trophy", tier, emblem })}>Preview</button>
          <button type="button" className="btn btn-secondary" onClick={() => previewTrophy(GOD)}>Watch the God trophy</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !made.label}>Give to {user.username}</button>
        </div>
      </form>
      {user.custom.length > 0 && (
        <div className="ad-rows">
          {user.custom.map((t) => (
            <div key={t.id} className="ad-row">
              <TrophyArt def={t} />
              <span className="ad-row-text"><strong>{t.label}</strong><small>{metalName(t.tier)}. {user.trophies.includes(t.id) ? "On their shelf" : t.when === "now" ? "On its way" : "Waiting for their next login"}</small></span>
              <button type="button" className="btn btn-secondary" disabled={busy} aria-label={`Remove ${t.label}`} onClick={() => void act(t.id, () => removeCustom(user.uid, t.id))}>Remove</button>
            </div>
          ))}
        </div>
      )}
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
      const granted = (kind === "decoration" ? user.grantedDecorations : user.grantedNameStyles).includes(c.id);
      const worn = (kind === "decoration" ? user.decoration : user.nameStyle) === c.id;
      const key = `${kind}:${c.id}`;
      // Free and achievement items aren't granted; exclusive Zuno items stay with the admin account.
      const grantable = c.unlock === "grant" || c.unlock === "achievement";
      return (
        <div key={key} className="ad-row">
          <span aria-hidden="true">{kind === "decoration" ? <UserAvatar name={user.username} avatar={user.avatar} decoration={c.id} size={36} /> : <StyledUsername name="Aa" styleId={c.id} />}</span>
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
                    <UserAvatar name={u.username} avatar={u.avatar} decoration={u.decoration} size={36} />
                    <span className="ad-user-text">
                      <StyledUsername name={u.username} styleId={u.nameStyle} />
                      <small>{u.email || u.uid}</small>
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
                <UserAvatar name={user.username} avatar={user.avatar} decoration={user.decoration} size={64} />
                <div className="pf-hero-text">
                  <h2 className="st-card-title" style={{ margin: 0 }}>
                    <StyledUsername name={user.username} styleId={user.nameStyle} />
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
              <GiveTrophies user={user} busy={busy !== null} act={act} />
              <label className="ad-opts">
                <input type="checkbox" checked={unequip} onChange={(e) => setUnequip(e.target.checked)} /> Take an item off right away when I revoke it
              </label>
              <h3 className="pf-sub">Avatar decorations</h3>
              <div className="ad-rows">{rows("decoration", DECORATIONS)}</div>
              <h3 className="pf-sub">Name styles</h3>
              <div className="ad-rows">{rows("nameStyle", NAME_STYLES)}</div>
              <div className="st-row" style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-quiet" disabled={busy !== null || !user.decoration} onClick={() => void act("unequip:d", () => forceUnequip(user.uid, "decoration"))}>
                  Remove worn decoration
                </button>
                <button type="button" className="btn btn-quiet" disabled={busy !== null || !user.nameStyle} onClick={() => void act("unequip:n", () => forceUnequip(user.uid, "nameStyle"))}>
                  Remove worn name style
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
