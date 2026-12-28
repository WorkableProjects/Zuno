/** Tries to get around the rules for friends and messages (scripts/rules-social.py) on the database emulator: `npm run test:rules`. */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { get, ref, serverTimestamp, set, update } from "firebase/database";
import { ADMIN_EMAIL } from "../src/lib/cosmetics";

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST, NOW = serverTimestamp();
const RULES = readFileSync(new URL("../database.rules.json", import.meta.url), "utf8");

describe.skipIf(!HOST)("database rules: friends and messages", () => {
  let env: RulesTestEnvironment;
  const [host, port] = (HOST ?? "127.0.0.1:9000").split(":");
  const as = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true }).database();
  const nobody = () => env.unauthenticatedContext().database(), admin = () => env.authenticatedContext("admin1", { email: ADMIN_EMAIL, email_verified: true }).database();
  const at = (uid: string, path: string) => ref(as(uid), path);
  const befriend = (a: string, b: string) => env.withSecurityRulesDisabled((c) => update(ref(c.database()), { [`friends/${a}/${b}`]: 1, [`friends/${b}/${a}`]: 1 }));
  const dm = { kind: "dm", a: "ann", b: "bob", at: NOW, members: { ann: NOW, bob: NOW } };
  const say = (uid: string, more: object = {}) => ({ by: uid, at: NOW, k: "text", t: "hi", ...more });

  beforeAll(async () => { env = await initializeTestEnvironment({ projectId: "demo-zuno-social", database: { host, port: Number(port), rules: RULES } }); });
  afterAll(async () => env?.cleanup());
  beforeEach(async () => {
    await env.clearDatabase();
    await env.withSecurityRulesDisabled((c) => update(ref(c.database()), Object.fromEntries(["ann", "bob", "cat", "dan"].flatMap((u) => [[`profiles/${u}/username`, u], [`usernames/${u}`, u]]))));
  });

  it("a request goes to somebody real, once, from yourself, and only the two see it", async () => {
    await assertSucceeds(update(ref(as("ann")), { "requests/bob/ann": { at: NOW, hi: "It's me" }, "sent/ann/bob": NOW }));
    await assertFails(set(at("cat", "requests/bob/ann2"), { at: NOW }));
    await assertFails(set(at("ann", "requests/ann/ann"), { at: NOW }));
    await assertFails(set(at("ann", "requests/ghost/ann"), { at: NOW }));
    await assertFails(set(at("ann", "requests/cat/ann"), { at: NOW, hi: "x".repeat(81) }));
    await assertSucceeds(get(at("bob", "requests/bob")));
    await assertFails(get(at("cat", "requests/bob")));
    await assertFails(get(at("cat", "sent/ann")));
    await assertSucceeds(update(ref(as("bob")), { "requests/bob/ann": null, "sent/ann/bob": null }));
  });
  it("nobody makes themselves a friend: it takes a request and the other one's yes", async () => {
    await assertFails(set(at("ann", "friends/ann/bob"), NOW));
    await assertFails(set(at("ann", "friends/bob/ann"), NOW));
    await assertSucceeds(set(at("ann", "requests/bob/ann"), { at: NOW }));
    const both = { "friends/ann/bob": NOW, "friends/bob/ann": NOW, "requests/bob/ann": null };
    await assertFails(update(ref(as("ann")), both));
    await assertFails(update(ref(as("cat")), both));
    await assertSucceeds(update(ref(as("bob")), both));
    await assertFails(get(at("cat", "friends/ann")));
    await assertFails(set(at("ann", "requests/bob/ann"), { at: NOW }));
    await assertSucceeds(update(ref(as("ann")), { "friends/ann/bob": null, "friends/bob/ann": null }));
  });
  it("a block or a closed door stops requests, and a blocked request cannot be accepted by a trick", async () => {
    await assertSucceeds(set(at("bob", "blocks/bob/ann"), true));
    await assertFails(set(at("ann", "requests/bob/ann"), { at: NOW }));
    await assertFails(get(at("ann", "blocks/bob")));
    await assertFails(set(at("ann", "blocks/bob/ann"), null));
    await assertSucceeds(set(at("cat", "privacy/cat/requests"), "none"));
    await assertFails(set(at("ann", "requests/cat/ann"), { at: NOW }));
    await assertFails(set(at("ann", "privacy/cat/requests"), "all"));
  });
  it("two friends talk; strangers can neither start it, read it, nor join it", async () => {
    await assertFails(set(at("ann", "chats/d_ann_bob"), dm));
    await befriend("ann", "bob");
    await assertFails(set(at("ann", "chats/d_bob_ann"), { ...dm, a: "bob", b: "ann" }));
    await assertFails(set(at("ann", "chats/d_ann_bob"), { ...dm, members: { ...dm.members, cat: NOW } }));
    await assertFails(set(at("cat", "chats/d_ann_bob"), dm));
    await assertSucceeds(update(ref(as("ann")), { "chats/d_ann_bob": dm, "inbox/ann/d_ann_bob": NOW, "inbox/bob/d_ann_bob": NOW }));
    await assertSucceeds(set(at("bob", "messages/d_ann_bob/m1"), say("bob")));
    await assertSucceeds(get(at("ann", "messages/d_ann_bob")));
    for (const p of ["messages/d_ann_bob", "chats/d_ann_bob", "media/d_ann_bob/m1", "seen/d_ann_bob", "typing/d_ann_bob", "reactions/d_ann_bob"]) { await assertFails(get(at("cat", p))); await assertFails(get(ref(nobody(), p))); }
    await assertFails(set(at("cat", "messages/d_ann_bob/m2"), say("cat")));
    await befriend("ann", "cat");
    await assertFails(set(at("ann", "chats/d_ann_bob/members/cat"), NOW));
    await assertFails(set(at("cat", "inbox/bob/d_ann_bob"), NOW));
  });
  it("nobody writes as somebody else, changes another's words, or brings odd things", async () => {
    await befriend("ann", "bob");
    await set(at("ann", "chats/d_ann_bob"), dm);
    const m = (id: string) => `messages/d_ann_bob/${id}`;
    await assertFails(set(at("ann", m("m1")), say("bob")));
    await assertFails(set(at("ann", m("m1")), { ...say("ann"), at: 5 }));
    for (const bad of [{ k: "html" }, { t: "x".repeat(1001) }, { gif: "https://evil.example/a.gif" }, { gif: "https://giphy.com.evil.example/a.gif" }, { gif: "javascript:alert(1)//giphy.com/" }, { room: "rpg/../../x" }, { sticker: "a b" }, { script: 1 }]) await assertFails(set(at("ann", m("m1")), say("ann", bad)));
    await assertSucceeds(set(at("ann", m("m0")), say("ann", { k: "gif", gif: "https://media.giphy.com/media/abc/giphy.gif" })));
    await assertSucceeds(set(at("ann", m("m1")), say("ann")));
    const when = (await get(at("ann", `${m("m1")}/at`))).val() as number;
    await assertFails(set(at("bob", m("m1")), { ...say("bob"), at: when }));
    await assertFails(set(at("bob", m("m1")), null));
    await assertFails(set(at("ann", m("m1")), { ...say("ann", { t: "later" }), at: NOW }));
    await assertSucceeds(set(at("ann", m("m1")), { by: "ann", k: "text", t: "better", at: when, edited: NOW }));
    await assertSucceeds(set(at("ann", m("m1")), { by: "ann", k: "gone", at: when }));
    await assertFails(set(at("ann", m("m1")), { by: "ann", k: "text", t: "back", at: when }));
    await assertFails(set(at("ann", "media/d_ann_bob/m3"), "data:text/html;base64,AAAA"));
    await assertFails(set(at("ann", "media/d_ann_bob/m3"), `data:image/png;base64,${"A".repeat(420001)}`));
    await assertSucceeds(set(at("ann", "media/d_ann_bob/m3"), "data:image/png;base64,AAAA"));
    await assertFails(set(at("bob", "media/d_ann_bob/m3"), null));
    await assertSucceeds(set(at("bob", "reactions/d_ann_bob/m1/bob"), "👍"));
    await assertFails(set(at("bob", "reactions/d_ann_bob/m1/ann"), "👍"));
    await assertFails(set(at("bob", "reactions/d_ann_bob/none/bob"), "👍"));
    await assertFails(set(at("bob", "seen/d_ann_bob/ann"), 5));
  });
  it("when a friendship ends, so does the talking, whoever ended it", async () => {
    await befriend("ann", "bob");
    await set(at("ann", "chats/d_ann_bob"), dm);
    await assertSucceeds(update(ref(as("bob")), { "blocks/bob/ann": true, "friends/ann/bob": null, "friends/bob/ann": null }));
    await assertFails(set(at("ann", "messages/d_ann_bob/m1"), say("ann")));
    await assertFails(set(at("ann", "media/d_ann_bob/m1"), "data:image/png;base64,AAAA"));
    await assertFails(set(at("ann", "chats/d_ann_bob/last"), { by: "ann", at: NOW, t: "hey", mid: "m1" }));
    await assertFails(get(at("ann", "presence/bob")));
  });
  it("a group takes in friends of whoever adds them, and only its maker removes others", async () => {
    await befriend("ann", "bob"); await befriend("bob", "cat");
    const id = "g_abcdefgh1", g = { kind: "group", name: "Friday", owner: "ann", at: NOW, members: { ann: NOW, bob: NOW } };
    await assertFails(set(at("ann", `chats/${id}`), { ...g, members: { ...g.members, cat: NOW } }));
    await assertSucceeds(update(ref(as("ann")), { [`chats/${id}`]: g, [`inbox/ann/${id}`]: NOW, [`inbox/bob/${id}`]: NOW }));
    await assertFails(set(at("cat", `chats/${id}/members/cat`), NOW));
    await assertFails(set(at("ann", `chats/${id}/members/cat`), NOW));
    await assertSucceeds(update(ref(as("bob")), { [`chats/${id}/members/cat`]: NOW, [`inbox/cat/${id}`]: NOW }));
    await assertSucceeds(set(at("cat", `messages/${id}/m1`), say("cat")));
    await assertSucceeds(set(at("cat", `chats/${id}/name`), "Saturday"));
    await assertSucceeds(set(at("cat", `chats/${id}/pins/m1`), { by: "cat", at: NOW, t: "8 pm" }));
    await assertFails(set(at("cat", `chats/${id}/members/bob`), null));
    await assertFails(set(at("cat", `chats/${id}/owner`), "cat"));
    await assertSucceeds(set(at("ann", `chats/${id}/members/bob`), null));
    await assertFails(get(at("bob", `messages/${id}`)));
    await assertSucceeds(set(at("ann", `chats/${id}/members/ann`), null));
    await assertSucceeds(set(at("cat", `chats/${id}/owner`), "cat"));
    await assertFails(set(at("cat", `chats/${id}`), null));
  });
  it("friends see when you are on and how long you play; others only if you say so", async () => {
    await befriend("ann", "bob");
    await assertSucceeds(set(at("ann", "presence/ann"), { on: true, at: NOW, game: "gridiron", say: "Two minutes left" }));
    await assertSucceeds(get(at("bob", "presence/ann")));
    await assertFails(get(at("cat", "presence/ann")));
    await assertFails(set(at("bob", "presence/ann/say"), "I am silly"));
    await assertSucceeds(set(at("ann", "playtime/ann"), { gridiron: 4000 }));
    await assertSucceeds(get(at("bob", "playtime/ann")));
    await assertFails(get(at("cat", "playtime/ann")));
    await assertSucceeds(set(at("ann", "privacy/ann/playtime"), "all"));
    await assertSucceeds(get(at("cat", "playtime/ann")));
    await assertSucceeds(set(at("ann", "privacy/ann/playtime"), "none"));
    await assertFails(get(at("bob", "playtime/ann")));
  });
  it("a report reaches the admin and nobody else", async () => {
    const x = { by: "ann", who: "bob", at: NOW, why: "Being mean", text: "what was said" };
    await assertSucceeds(set(at("ann", "reports/r1"), x));
    await assertFails(set(at("ann", "reports/r2"), { ...x, by: "cat" }));
    await assertFails(set(at("ann", "reports/r1"), null));
    await assertFails(get(at("ann", "reports")));
    await assertFails(get(at("bob", "reports/r1")));
    await assertSucceeds(get(ref(admin(), "reports")));
    await assertSucceeds(set(ref(admin(), "reports/r1"), null));
  });
});
