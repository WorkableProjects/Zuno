# Cold Aisle — Supplemental Character Spec (Dutch)

**Companion to:** `cold_aisle_01_rewrite_spec.md` & `COLD_AISLE_MASTER_PLAN_v7.md`

**Character Name:** Dutch (optional handle: `@itzdutchs` if the agent chooses to use it) — The Bargain Plug, Surplus Broker & Ride-or-Die Fixer (Era 1 → Era 2+)

**Likeness Source:** Local photo references placed in the **same directory** as this file (exact filenames to be discovered/manifested by the agent). Voice files in /public/datacentre.

## 1. Core Directive for the Agent

Add **Dutch** (optionally styled with the handle **`@itzdutchs`** where appropriate) as a **persistent, full-game recurring character** who serves as the player's **go-to source for cheap stuff**—echoing the **Brian / Donnie** energy from *GTA VI* (street-smart fixer, sketchy-but-useful hookups, side-yard deals, and lived-in banter)—with a key twist: **Dutch actually scales and gets better with the player** across **Era 1**, **Era 2**, and beyond.

* **Likeness & Photos:** Use the user's likeness photos located in the **same directory** as this `.md` file as the primary reference for 3D bust/head-sculpt generation, hair/facial-hair/accessory silhouettes, and **iFruit-style circular avatars** in `public/coldasile`.

* **Consent & Privacy Guardrails:** Treat the local likeness photos as **in-repo/local-only build assets** unless the user explicitly instructs otherwise. Do not upload them to external hosts, do not hardcode external URLs, and include a deterministic fallback/placeholder avatar if no image files are found during headless/CI builds.

* **Architecture Compliance:** Wire all interactions, calls, texts, deals, deliveries, GPS waypoints, and consequence deltas through `sim/commands.ts` (`validate → apply → emitReaction`). Zero direct state mutations.

## 2. Asset Discovery & `public/coldasile` Wiring

1. **Same-Directory Photo Scan:** On asset build/import, scan the directory containing this file for local reference photos (`*.png`, `*.jpg`, `*.jpeg`, `*.webp`). Record a lightweight manifest entry (e.g., `character_dutch_ref`) rather than dumping raw binaries into prompts.

2. **Phone & HUD Assets (`public/coldasile`):** Generate/register Dutch's required assets under `public/coldasile`:

   * iFruit-style circular 3D bust avatars (default + mood variants: `happy`, `annoyed`, `worried` for `ai/` trust/relationship tiers).

   * Contact ringtone/alert chime override (optional, with fallback to default).

   * Short voice-line clips / barked syllables + voicemail audio (with deterministic offline/synth fallback).

   * Photo/MMS attachments (e.g., trunk/pallet snapshots, "fell off a truck" GPU pulls, dusty PSUs, receipt/invoice photos).

3. **Map & Monogram Badge:** Register a **name-based monogram map icon** (e.g., `D` using the spec's thick-outlined badge grammar) with category tinting and urgency rings when a drop, deal, or meetup is active.

## 3. Character Identity, Role & Scaling ("Brian/Donnie, But He Levels Up With You")

* **Name & Optional Handle:** **Dutch** (can also surface `@itzdutchs` on contact notes, burner/drop chats, or social tags if the agent decides to use it).

* **Archetype:** The **cheap-stuff guy**—half *GTA VI* Brian (veteran hookup who knows where the real deals sit, keeps a cut/angle, and tests your nerve) and half Donnie (scrappy, familiar, always texting you about a crate before it hits the market).

* **Progression Twist (Gets Better With the Player):** Unlike static NPCs who stay stuck in the alley, Dutch **evolves** as your relationship tier (**5-tier Relationship**), **Reputation**, and **Era** climb:

  * **Tier 1–2 (Strained / Neutral):** Scrap-bin GPUs, older PSUs, cosmetic-scratched cables, higher DOA/fragile-roll variance, cash-only/short-notice drops.

  * **Tier 3–4 (Trusted / Close):** Better discounts, pre-tested pulls, fewer dead sticks, priority heads-up before public stock sells out, looser terms on surplus/gray-market hardware.

  * **Tier 5 (Devoted / Halo Ally):** Deep-cut enterprise liquidation lots, bundled rack/PDU hookups, lower compliance/heat friction on gray-market buys, and loyal backing during audits or cash crunches.

* **Consequence Hooks:** Every deal, bailout, or flaky *Read* emits structured deltas (`{ kind, delta, tierBefore, tierAfter, actorId, ts }`) for **Money**, **5-tier Relationship**, and **Reputation** (green on gain, red on loss).

## 4. Full-Game Arc (Era 1 → Era 2+)

### Era 1: "The Garage & The Paycheck"

* **Day 1 Lived-In Inbox:** Pre-populated text thread + missed call/voicemail pitching a cheap starter part or "don't blow the `15A` breaker" warning, plus a photo attachment from `public/coldasile`.

* **Bargain Loop Integration:**

  * Feeds `shippingQueue` / Jolt physical boxes with **discount drops** (still respecting physical carry, dollies, and `1,440 W` continuous `15A/120V` limits).

  * Offers **Action Cards** in texts (*Take the Pull*, *Haggle*, *Pass*, *Set GPS to Drop*) and **voice call choices** when a deal goes sideways.

* **Climax (Quitting the Day Job):** Drops a voice note/text celebrating the crossover and teases bigger liquidation lots once you leave the garage.

### Era 2: "Leaving the Garage Behind"

* **Transition Cameo:** Shows up in the **Era 2 cutscene** or moving-day thread—transitioning from garage trunk drops to **van/pallet-jack surplus runs** for `20A/120V` & `3φ 208V` gear and first `24U`/`42U` racks.

* **New Gameplay Role:** Graduates from "cheap parts guy" to **broker & fixer**—sourcing decommissioned clusters, flagging **compliance/heat** risks before inspectors do, and vouching for scrappy early hires.

### Era 3+ (Endgame / Scale)

* Stays in `comms/`, **Consequence & Notification Center** toasts, and VIP liquidation channels as a trusted inner-circle ally—never outgrown or written out.

## 5. Integration Touchpoints (Scoped File Map)

Keep edits minimal and token-efficient (per `cold_aisle_01_rewrite_spec.md` §0.5):

* `src/games/coldaisle/data/comms/` — Day 1 drop thread, call/voicemail scripts, action cards, and reply chips (`Warm`, `Neutral`, `Short/Blunt`, `Professional`, `Pushback`).

* `src/games/coldaisle/sim/engines/15-shipping-logistics/` (or deal/surplus hook) — Dutch's scaled discount table, condition/DOA variance, and gray-market/heat tags via `commands.ts`.

* `public/coldasile/` — Avatar busts, mood variants, MMS drop photos, and optional voice/ringtone clips.

* `src/engine/ai/` — Episodic memory hooks for honoring deals, haggling, or ghosting on *Read*.

* `src/engine/scripting/quests.ts` & `cutscenes.ts` — Deal beats & Era 1 → Era 2 cameo.

* `src/engine/map/` — Monogram icon & GPS waypoint support for drop spots.

## 6. Acceptance Checklist

* \[ \] Local photos in this directory are wired cleanly with a deterministic fallback if missing.

* \[ \] Dutch is established as the **cheap-stuff / surplus plug** (Brian/Donnie energy) whose deal quality, reliability, and perks **scale up** with the player.

* \[ \] All deals, calls, texts, and heat/consequence deltas route through `sim/commands.ts` and `public/coldasile`.

* \[ \] Character stays active across **Era 1**, **Era 2** transition cutscenes, and later eras without breaking saves.
