# Cold Aisle — Additional Content & Progression Spec

**Companion to:** `Zuno Datacentre game plan.md`, `v0.1 rewrite/cold_aisle_01_rewrite_spec.md`, and `v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md`  
**Status:** Proposed additive specification  
**Target:** Cold Aisle 1.0 foundations, with the larger content rollout continuing through post-1.0 eras  
**Purpose:** Define the content that makes the planned phone, shops, people, vehicles, and progression systems feel like one connected world.

---

## 1. Why This Spec Exists

The existing plans already establish the major systems:

- Zuno OS, held phone/tablet, calls, texts, contacts, map/GPS, camera/Gallery, notifications, and Internal AI.
- A 10-era progression direction, 193 planned skill-tree tiles, research, trophies, reputation, relationships, sidequests, and cross-era save continuity.
- Banking, jobs, bills, properties, leisure, vehicle/fleet ownership, tools, shipping, manufacturing, staff hierarchy, and the AI model market.
- Dutch as a persistent broker/fixer whose deals and usefulness improve with the player's relationship, reputation, and Era.
- A map with store-category filters, pawn/surplus locations, and a general storefront/location information card.

Those systems are present as architecture or broad feature descriptions. The missing layer is the **specific world content and its rules**:

1. A defined catalogue of phone apps, including what each app does and how it unlocks.
2. An actual retailer ecosystem where different stores have different specialities, inventory, prices, services, and reputations.
3. A reusable character-specialty system so people have recognizable, useful abilities rather than being generic dialogue NPCs.
4. A vehicle-manufacturer and model catalogue where brands have distinct identities and vehicle trade-offs.
5. A single progression framework connecting apps, shops, characters, vehicle brands, research, skills, relationships, reputation, and Era milestones.

This document fills those gaps. It does **not** replace the 24 gameplay engines, SPARK, the master plan, or the full-loop rewrite. The existing master plan and rewrite spec remain authoritative if anything conflicts.

## 2. Design Principles

### 2.1 Make the world feel authored

A phone should feel like a device with useful apps, not a menu containing every game system. A store should feel like a specialist retailer, not a generic purchase screen. A character should be memorable because of what they know, do, and offer. A vehicle brand should have a reason to exist beyond its badge.

### 2.2 Every unlock must change the player's options

Unlocks should provide a new capability, contact, service, location, product range, or meaningful choice. Do not use arbitrary level gates that only make a number go up.

### 2.3 Keep the game original

GTA VI and PC Simulator (the Roblox experience discussed during planning) are **genre and interaction references only**. Use them to guide the feeling of a connected phone, discoverable apps, hands-on PC activities, and a living world. Do not copy their names, logos, app designs, artwork, maps, missions, progression, or protected content. Cold Aisle must have its own Zuno-branded identity and fictional content.

### 2.4 Keep content separate from simulation logic

Apps, retailers, characters, manufacturers, vehicles, and unlock definitions should be data-driven. Their data should be consumed by the existing systems; do not add a separate hard-coded gameplay loop for every individual shop or character.

### 2.5 Preserve the core architecture

All actions must continue through the existing command path:

**validate → apply → emitReaction**

This includes app installation, purchases, negotiations, hiring, unlocking a contact, buying a vehicle, accepting a delivery, and claiming a progression reward. UI components and NPC behavior must not mutate simulation state directly.

## 3. Audit: Already Planned vs. Missing

| Area | Already in the plans | Missing detail to add |
|---|---|---|
| Phone and Zuno OS | Zuno Home, held phone/tablet, calls, texts, contacts, map, camera/Gallery, notifications, Internal AI, OS integration | App catalogue, app-store/install behavior, app-specific functions, unlock conditions, upgrade paths, and a consistent app lifecycle |
| Stores and services | Map store filters, clothing/personal care, hardware/racks, banks, food, properties, vehicles, pawn/collectibles/surplus, and location cards | Individual retailer identities, stock categories, price/service differences, warranties, restocking, loyalty, unlock requirements, and online ordering |
| People | Episodic memory, relationships, reputation, gossip, staff hierarchy, 1-on-1s, hiring, Dutch's full spec, and sidequest contacts | Reusable specialty/ability profile, broader roster of useful contacts, recruitable expert roles, and balanced mechanical effects |
| Vehicles | Vehicle classes, fleet ownership, fuel/condition, storage, cargo, delivery vehicles, and later-era transport | Manufacturer identities, model/trim data, brand specialities, dealer types, vehicle unlocks, and a community asset-pack format |
| Progression | Era gates, research, skills, trophies, reputation, relationships, sidequests, and unlockable systems | One explicit unlock registry and a progression matrix linking all of the above without duplicate or contradictory gates |
| Economy | Deterministic budgets, part/facility/skill/research/contract budgets, banking, credit, and competitor revenue | Retailer stock/availability, vendor reputation, supplier pricing, restock cadence, and demand/availability trade-offs |

The economy documentation notes that its current simulator does not model real market demand or human decisions. Retailer stock and supplier behavior should therefore be introduced as a controlled, deterministic content layer, not assumed to exist already.

## 4. Content Registry Architecture

Suggested data locations:

```text
src/games/coldaisle/data/
├── apps/
├── retailers/
├── characters/
├── vehicleBrands/
├── vehicles/
└── progression/
```

Exact filenames may follow the repository's existing conventions. Prefer small, readable files grouped by content type. A central registry should validate IDs and references at load/build time.

### 4.1 Shared content fields

| Field | Purpose |
|---|---|
| `id` | Permanent, unique, save-safe identifier |
| `name` | Player-facing display name |
| `description` | Short explanation of the content and its purpose |
| `eraRange` | Earliest and latest Era in which it can appear |
| `unlockRequirements` | Explicit requirements evaluated by progression |
| `tags` | Search, filtering, category, and compatibility tags |
| `assetRefs` | Local asset manifest references; never hard-coded external URLs |
| `source` / `license` | Attribution and redistribution information for third-party assets |
| `availability` | Available, locked, unavailable, retired, or conditionally available |
| `version` | Content schema version for migrations and pack compatibility |

Not every record needs every field. Avoid copying large assets or duplicating simulation constants into content files.

### 4.2 Registry rules

- IDs are stable after release. Renaming a display name must not break saves.
- Missing optional content must degrade gracefully. A missing icon or model must not make a save unloadable.
- Unknown content IDs in a save should be preserved where possible and displayed as unavailable, not silently deleted.
- All random stock, offer, or event variation must use the existing seeded RNG and deterministic simulation rules.
- Costs and balance constants continue to come from the established economy source of truth. Do not fork prices into UI components.
- Content validation must catch missing unlock references, duplicate IDs, invalid Era ranges, missing assets, and invalid license metadata.

## 5. Phone Apps & Device Ecosystem

### 5.1 The phone should grow with the player

The phone begins as a believable personal device and gradually becomes the player's business control centre. Apps should arrive in response to real events: opening a bank account, taking a job, placing an order, releasing a model, hiring staff, or moving into a dedicated facility.

Use a familiar smartphone layout inspired by modern phone UX and the connected-world feel of GTA-style phone systems, but give it original Zuno branding, icons, layouts, copy, and behavior.

### 5.2 App lifecycle

Each app supports these states:

1. **Not discovered** — the app is not shown as an available install.
2. **Discovered / locked** — the player has heard about it, received a message, or seen it advertised, but has not met the requirements.
3. **Available** — requirements are met and the app can be installed or activated.
4. **Installed** — the app is available on the phone or tablet.
5. **Updated** — an optional upgrade or new feature has been unlocked.
6. **Unavailable** — a service is temporarily down, out of coverage, or inaccessible for a clearly explained reason.

Core apps can be installed from the start. Other apps should be discovered through contacts, stores, jobs, sidequests, Era transitions, and research. Installation should be quick and must not become a repetitive resource tax.

An app definition should include: app ID, display name, category, icon reference, short description, supported device, initial Era, unlock requirements, installation state, feature list, notification sources, command actions, and optional upgrade IDs.

### 5.3 Suggested app catalogue

Names are working names, not locked branding.

| App / service | Main purpose | Availability |
|---|---|---|
| **Phone** | Calls, voicemail, call history, missed calls, and contact actions | Start |
| **Messages** | Text threads, attachments, action cards, reply chips, and story choices | Start |
| **Contacts** | People, relationship status, contact details, and available services | Start |
| **Zuno Maps** | Full map, GPS, nearby locations, filters, routes, and saved places | Start |
| **Camera** | Phone camera, photo capture, and contextual photo tasks | Start |
| **Gallery** | Photos, receipts, delivery images, and marketing selections | Start |
| **Clock / Calendar** | Time, day-job shifts, appointments, scheduled deliveries, and reminders | Start |
| **Settings** | Device and game preferences, accessibility, notification controls | Start |
| **Help** | Tutorials, control guide, system explanations, and replayable guidance | Start |
| **Zuno Wallet** | Bank balances, transactions, cards, credit, loans, bills, and due dates | Era 1 after bank setup |
| **Shiftline** | Day-job schedule, clock-in/out, wage history, overtime, and career actions | Era 1 after job selection |
| **Parts Finder** | Component catalogue, compatibility details, local stock, and supplier comparisons | Era 1 |
| **Zuno Market** | Online orders, retailer listings, used listings, delivery options, and order history | Era 1 |
| **Delivery Tracker** | Shipping queue, courier status, estimated arrival, and delivery photos | First order |
| **RackWatch** | Power, temperature, cooling, network, uptime, and fault notifications | First working server |
| **Model Lab** | Dataset preparation, training, evaluation, model versions, and deployment | First computer / training unlock |
| **Model Exchange** | Released models, pricing, customers, demand, contracts, and market performance | First deployed model |
| **Internal AI** | Personal assistant and later company-operations AI controls | First deployed owned model |
| **Research** | Research projects, skill-tree branches, prerequisites, and RP sources | Research unlock |
| **Blueprints** | Saved builds, reusable rack layouts, PC builds, and shareable JSON blueprints | Era 2 or relevant skill |
| **Company Desk** | Company overview, revenue, reputation, contracts, and business goals | Era 2 |
| **People / Staff** | Applicants, hiring, shifts, assignments, training, morale, and 1-on-1s | First hiring unlock |
| **Fleet** | Owned vehicles, condition, fuel/charge, storage, assignments, service, and financing | First vehicle |
| **Factory Link** | Manufacturing queues, production orders, materials, and factory staff | Manufacturing unlock |
| **Community / Showcase** | Company posts, selected Gallery photos, product announcements, and reputation activity | Era 2 marketing unlock |
| **Bench Trials** | Optional PC Simulator-inspired build, compatibility, and troubleshooting challenges | Optional discovery / tutorial milestone |

The full catalogue is not a requirement to ship every app at once. Build the registry and lifecycle so new apps can be added as content without redesigning the phone.

### 5.4 Bench Trials: optional PC-building game

Bench Trials is a small, optional in-universe app/game inspired by the hands-on PC-building appeal of PC Simulator. It should reinforce Cold Aisle's real systems instead of becoming a separate full game.

Possible challenge types:

- Identify compatible CPU, motherboard, memory, and GPU combinations.
- Complete a short assembly sequence in the correct order.
- Diagnose a machine using symptoms, logs, temperature, and power draw.
- Arrange a small rack or route cables within stated constraints.
- Compare two builds against a budget, workload, heat, and reliability target.

Rewards should primarily be knowledge, tutorial completion, profile cosmetics, badges, or blueprint variants. Do not let the app become an unlimited money or research-point exploit. Challenge rewards must be one-time or explicitly capped and should never replace hands-on building.

### 5.5 App behavior and polish

- Apps use one shared launcher, consistent navigation, readable empty states, and clear locked-state explanations.
- Notifications must be tied to meaningful events and support sensible controls; avoid constant low-value push spam.
- Opening a phone app should not pause the simulation unless the action explicitly requests a pause or time-skip.
- Walk mode may use a compact diegetic screen; Focus mode may use the crisp DOM/React overlay already planned.
- Apps must work with keyboard, controller, touch, and the non-WebGL fallback.
- The player must be able to pin, reorder, or hide non-critical apps without breaking progression.
- Core actions must remain reachable from the relevant world object as well as the phone app. The phone is a companion interface, not the only way to play.

## 6. Retailers, Stores & Suppliers

### 6.1 Store identity

Every retailer needs a clear reason to exist. Different stores should offer different combinations of selection, price, quality, stock, warranty, delivery speed, and service.

A retailer record should include:

- **Identity:** ID, name, description, storefront type, location, opening hours, and map category.
- **Speciality:** product categories, brands/manufacturers carried, service capabilities, and Era availability.
- **Commerce:** base price modifier, stock capacity, restock cadence, used/new condition support, warranty, returns, and delivery options.
- **Progression:** unlock requirements, reputation thresholds, loyalty perks, and related sidequests/contacts.
- **Presentation:** storefront assets, staff/contact references, app listing, signage, and map icon.

A store's inventory must be validated against the shared item catalog. It must not create incompatible or duplicate versions of hardware.

### 6.2 Store categories

| Store type | What makes it different | Example stock / services |
|---|---|---|
| Local electronics retailer | Convenient starter supplier; smaller selection and normal retail pricing | Consumer CPUs, GPUs, RAM, SSDs, cases, fans, cables, peripherals |
| Specialist PC component shop | Deeper enthusiast selection, compatibility advice, better upgrade range | Performance parts, cooling, custom cases, thermal materials, overclocking accessories |
| Server and network supplier | Enterprise-focused, less useful for everyday household purchases | Rack units, rails, PDUs, UPS units, switches, transceivers, fiber, structured cabling |
| Electrical / facilities supplier | Specialized infrastructure and compliance-related parts | Breakers, power distribution, cable protection, grounding, cooling and facility equipment |
| Refurbished / repair shop | Lower prices with condition and warranty trade-offs | Tested used parts, repaired GPUs, refurbished servers, replacement components |
| Pawn / collectibles counter | Buys and sells unusual items and collectible hardware | Vintage CPUs, server badges, cards, rare components, scrap, and buyback offers |
| Dutch's private supply channel | Contact-driven surplus deals rather than a normal public shop | Liquidation lots, discounted pulls, pre-tested enterprise gear, bundled rack/PDU offers |
| Grocery / convenience retailer | Supports life-needs loop with fast, local purchases | Food, water, household basics, hygiene and personal-care supplies |
| Clothing / barber / personal-care services | Supports character appearance and Presentation Buff | Clothing, grooming, cosmetics, haircuts, and appearance options |
| Furniture / home and office retailer | Supports room layout and quality-of-life decisions | Desks, beds, storage, chairs, shelving, lighting, office furniture |
| Vehicle dealerships | Distinct inventory for personal and work vehicles | Used cars, commuter vehicles, performance vehicles, cargo vans, trucks, and fleet packages |
| Vehicle service garage | Keeps owned vehicles usable and supports upgrades | Repairs, tires, battery, inspections, parts, towing, and permitted modifications |
| Property / leasing office | Supports Era transitions and physical expansion | Rentals, leases, deposits, sale listings, facility upgrades |
| Enterprise distributor / manufacturer | Bulk and direct procurement unlocked at scale | Server batches, components, factory materials, custom orders, volume pricing |
| Freight / logistics provider | Different shipping choices and handling capability | Standard, express, freight liftgate, pallet delivery, scheduled delivery |

The first release does not need a unique building for every category. Several categories may share a physical complex while remaining distinct businesses and inventory sources in the data.

### 6.3 Example retailer identities

These are optional working names to give the world a recognizable identity. Review them before treating them as final canon:

- **Circuit County** — starter consumer electronics and common PC components.
- **Rack & Relay** — server racks, PDUs, networking, and cabling.
- **Second Spin Tech** — repair, refurbishment, tested used parts, and trade-ins.
- **Daily Supply** — groceries, household goods, and personal-care basics.
- **Roadline Motors** — commuter and everyday vehicles.
- **FleetWorks Commercial** — vans, box trucks, and work-fleet packages.
- **Dutch's Drops** — private broker channel, surfaced through Dutch's contact thread rather than a standard public storefront.

Avoid making every store equally good. The trade-offs are the feature.

### 6.4 Stock, pricing, and retailer reputation

The store layer should support deterministic stock and price behavior:

- **Stock:** defined initial stock, capacity, restock cadence, stockouts, and limited-time offers.
- **Pricing:** item base cost, retailer markup/discount, condition, warranty, reputation, and event modifiers.
- **Condition:** new, open-box, refurbished, used, or unverified surplus, with explicit quality and failure risk.
- **Warranty:** return window, repair coverage, replacement terms, and whether used/surplus items are final sale.
- **Delivery:** pickup, standard shipping, express shipping, or freight, using the existing shipping queue.
- **Reputation:** repeat business, completed orders, returns, payment behavior, and story outcomes can unlock better stock or terms.
- **Comparisons:** the player can compare a small number of relevant offers by total cost, delivery, condition, compatibility, warranty, and risk.

Do not introduce a complex stock-market simulation. Use a few readable restock and price rules that create meaningful choices and remain deterministic. The existing economy budget table remains the source for balance anchors.

### 6.5 Dutch and public retailers must remain different

Dutch is not just another discount shop. His value comes from personal trust, access to unusual supply, deal timing, and his evolving relationship with the player. Public retailers should be predictable and transparent; Dutch's offers can be more personal and variable, with the condition and compliance trade-offs already described in his supplemental spec.

## 7. People, Specialties & Character Abilities

### 7.1 Reusable character profile

Every important contact and recruit should have a structured profile:

| Field | Meaning |
|---|---|
| `id` / `name` | Stable identity and display name |
| `role` | Broker, mentor, technician, researcher, recruiter, mechanic, manager, customer, neighbor, etc. |
| `eraRange` | When the character can appear |
| `specialty` | The primary domain they understand |
| `skills` | Numeric or tiered ratings used by relevant systems |
| `traits` | A small set of personality/behavior traits used by the existing AI/social layer |
| `signatureAbility` | One recognizable active or passive ability |
| `limitation` | A cost, weakness, availability limit, or trade-off |
| `relationshipHooks` | How trust, history, and story choices affect the character |
| `unlocks` | Services, contacts, recruits, stock, missions, or information they can introduce |
| `assetRefs` | Avatar, portraits, voice, and other approved local assets |

Keep character abilities contextual. A mechanic should help with vehicles; a facilities engineer should help with power and cooling. Avoid universal bonuses that make one recruit mandatory for every task.

### 7.2 Character types

Keep these groups distinct:

- **Recurring contacts:** story characters and specialists who provide services, information, deals, or opportunities.
- **Recruitable staff:** employees who can be hired, trained, assigned, promoted, and dismissed through the staff system.
- **Customers and clients:** people or organizations whose needs, contracts, and satisfaction feed the business.
- **World characters:** neighbors, shopkeepers, coworkers, inspectors, and other people who make locations feel inhabited.

A contact is not automatically an employee. A character can become recruitable only when the story or progression explicitly supports it.

### 7.3 Suggested specialist roles

These are roster roles to populate over time, not mandatory named characters. Names, likenesses, and voices should be selected and approved separately.

| Specialty | Signature capability | Trade-off / limitation |
|---|---|---|
| Hardware mentor | Helps identify compatible parts, reduces early build mistakes, and introduces component suppliers | Limited to consumer PC and early server hardware |
| Facilities / power engineer | Improves fault diagnosis, power planning, cooling setup, and compliance preparation | Has a higher wage or requires a suitable facility |
| Logistics coordinator | Helps plan freight, bulk orders, delivery windows, and warehouse throughput | Requires sufficient storage and a recurring salary |
| Finance / account advisor | Explains loan offers, cash flow, credit, and supplier terms; can unlock better financing choices | Advice is not free and does not remove repayment risk |
| AI researcher / evaluator | Improves experiment planning, evaluation coverage, and research efficiency | Requires compute allocation, lab capacity, and fair compensation |
| Fleet mechanic | Reduces repair downtime and improves maintenance planning | Requires a service bay or external service budget |
| Sales / customer-success specialist | Improves customer onboarding, support response, contract retention, and reputation | Adds payroll cost and needs enough customers to justify the role |
| Procurement specialist | Compares supplier offers, identifies compatible alternatives, and helps negotiate bulk orders | Cannot create stock or bypass vendor requirements |

### 7.4 Ability design rules

- Each character should have **one signature capability** and, at most, a small supporting specialty.
- Abilities must state their effect, trigger, cost, duration, and limitation.
- Abilities may be active actions, access unlocks, information advantages, or modest passive modifiers.
- Do not stack unlimited percentage bonuses. Apply caps and diminishing returns where multiple people or skills affect the same system.
- A specialist cannot remove core constraints such as power, compatibility, space, shipping, or required maintenance.
- Characters should not provide benefits while unavailable, inactive, unassigned, or not employed where the role requires employment.
- Staff abilities should use the existing hiring, training, morale, wage, tasking, and hierarchy systems.

### 7.5 Dutch remains the canonical first example

The Dutch supplemental spec is already more detailed than a generic character proposal. Keep its existing identity and progression:

- **Early:** cheap parts, scrap-bin offers, short-notice drops, and higher condition/DOA risk.
- **Trusted:** better discounts, pre-tested stock, priority offers, and improved terms.
- **Devoted:** deeper enterprise liquidation lots, bundled equipment, and meaningful support during audits or cash pressure.

Do not replace Dutch's deal/relationship system with a generic shop loyalty meter. His actions continue to affect Money, Relationship, Reputation, and compliance/heat through the command pipeline.

### 7.6 Character progression

Characters should evolve through a mixture of:

- Relationship tier and relevant interaction history.
- Player and company reputation.
- Era and facility capability.
- Completed or missed sidequests.
- Successful deals, contracts, or staff milestones.
- Training and work history for recruitable employees.

Every new perk should be shown in the contact or staff profile with the condition needed to earn it. A player should understand why a character trusts them, what that trust unlocks, and what actions could damage it.

## 8. Vehicle Manufacturers, Brands & Models

### 8.1 Separate vehicle classes from manufacturers

The existing vehicle engine describes progression by broad vehicle type (sedan, van, box truck, SUV, sports car, boat, helicopter, and jet). This spec adds the manufacturer layer above those types.

A manufacturer should have a recognizable identity and a consistent design philosophy. A model should have its own capabilities and cost. A trim should alter a subset of those capabilities. Do not make the brand badge itself a stat boost.

### 8.2 Manufacturer and model profiles

A manufacturer profile should support:

- Brand ID, display name, description, visual language, badge asset, and optional lore.
- Brand speciality: commuter, performance, utility, commercial fleet, off-road, luxury, electric, or mixed.
- Model catalogue, dealership availability, Era range, and reputation requirements.
- Parts/service ecosystem, maintenance cost tendency, reliability profile, financing availability, and resale tendency.
- Optional open-content pack metadata and attribution.

A vehicle model should support:

- Manufacturer ID, model ID, model year, vehicle class, trim, and unlock requirements.
- Purchase price, lease/finance availability, running cost, insurance, maintenance, and estimated depreciation.
- Cargo capacity, passenger capacity, storage layout, towing/utility capability, and loading access.
- Fuel or battery capacity, efficiency, range, and charging/refueling needs where appropriate.
- Acceleration, handling, braking, durability, and condition.
- Compatible upgrades, paint/interior options, and approved asset references.

Do not expose irrelevant real-world specification trivia. Stats should support choices in the game.

### 8.3 Brand specialities

Begin with fictional manufacturers. Possible directions:

| Manufacturer direction | Product identity | Gameplay strength |
|---|---|---|
| Everyday / commuter | Affordable sedans, hatchbacks, and small SUVs | Low cost, efficient running, easy early ownership |
| Performance | Sports cars and premium performance trims | Speed and handling, but high price, insurance, and upkeep |
| Utility / off-road | Durable SUVs, pickups, and service vehicles | Toughness, access, and utility at the cost of efficiency |
| Commercial fleet | Cargo vans, box trucks, and fleet packages | Cargo, reliability, serviceability, and business financing |
| Electric mobility | EV commuter and commercial models | Low routine energy cost and quiet operation, but charging/range planning |
| Premium / executive | Luxury vehicles and late-game transport | Comfort, capacity, prestige, and high ownership costs |

Working fictional brand names can be selected later. Do not make sample names mandatory canon.

### 8.4 Dealer ecosystem

Vehicle sellers should also specialize:

- **Used-car lot:** lower-cost, variable-condition vehicles with inspection and repair choices.
- **General dealership:** reliable commuter vehicles and ordinary financing.
- **Performance dealership:** specialist vehicles with higher insurance and service costs.
- **Commercial dealer:** vans, trucks, and fleet bundles.
- **Manufacturer showroom:** premium models, test drives, brand unlocks, and later-era custom orders.
- **Service garage:** diagnostics, repairs, maintenance, approved upgrades, tires, batteries, and recovery.

Vehicle purchases should connect to the existing banking/credit system, insurance/fuel bills, vehicle condition, property parking, cargo storage, and delivery/logistics gameplay.

### 8.5 Open-source and community vehicle content

The vehicle system should be **open-content friendly**, so community creators can contribute fictional manufacturers, models, liveries, and compatible vehicle assets through the existing modding/workshop direction.

A vehicle content pack should include:

- Pack ID, pack version, minimum game/content schema version, author, and description.
- Manufacturer and model definitions.
- Asset manifest with local paths, source, author, license identifier, and attribution text.
- Compatibility tags and validation results.
- Explicit permissions for redistribution, modification, and commercial use where applicable.

Use the planned GLB/GLTF and optimized texture pipeline. Prefer assets with clear CC0 or CC-BY terms where the license permits the intended use, and preserve all required attribution in the generated credits manifest.

**Important rights distinction:** An openly licensed 3D vehicle model does not automatically make the real manufacturer's name, logo, badge, or trademarks open source. Use fictional brands by default. Include real-world brands, logos, or recognizable trade dress only when the required permissions and rights have been confirmed. Never assume that an asset being downloadable means it is cleared for redistribution.

## 9. Unified Progression & Unlock Framework

### 9.1 One unlock system

Apps, retailers, characters, abilities, vehicle brands, models, services, and content packs should use one progression evaluator rather than implementing separate unlock rules in each UI.

Support these requirement types:

- Era reached.
- Skill or research completed.
- Player or company reputation threshold.
- Character relationship threshold.
- Sidequest or story flag completed.
- Job, contract, or business milestone completed.
- Property, facility, power, or storage capability available.
- Retailer loyalty or purchase history reached.
- Vehicle ownership, driving, or service milestone reached.
- Content pack installed and validated.

An unlock may require more than one condition, but the UI must show all requirements clearly. The system should distinguish **locked**, **available**, **owned/installed**, and **temporarily unavailable**.

### 9.2 Progression layers

Progress is shared across these layers:

1. **Player progression:** skills, personal-care/performance choices, driving/tool familiarity, and personal milestones.
2. **Company progression:** revenue, reputation, contracts, staff, research, facilities, and production capability.
3. **Relationship progression:** contacts, trust, loyalty, favors, and story outcomes.
4. **World access:** retailer stock, service availability, locations, dealerships, and supplier terms.
5. **Collection progression:** vehicles, hardware, blueprints, trophies, and optional content packs.
6. **Era progression:** the large transitions already defined in the master plan.

A single purchase should not accidentally unlock unrelated parts of the game. Every unlock must belong to a defined layer and have a visible reason.

### 9.3 Illustrative progression matrix

This matrix adds content direction; the master plan's existing Era gates remain authoritative.

| Stage | Phone and apps | Stores and services | People | Vehicles |
|---|---|---|---|---|
| **Era 1 — Starter** | Phone, Messages, Contacts, Maps, Camera, Gallery, Clock, Settings, Help | Local electronics, grocery/convenience, personal care, basic used-parts source | Day-job contacts, neighbors, first Dutch thread, basic shop staff | Walking/commute first; affordable used commuter vehicle becomes an option |
| **Era 1 — Established** | Wallet, Shiftline, Parts Finder, Market, Delivery Tracker, RackWatch, Model Lab, Model Exchange | Better PC components, repair/refurbishment, pawn/collectibles, first specialist hardware stock | Hardware mentor and additional local contacts; Dutch's offers improve with trust | First owned commuter vehicle or practical delivery vehicle, subject to budget/credit |
| **Era 2 — Startup** | Company Desk, Staff, Contracts/Support, Research, Blueprints, Fleet, expanded Internal AI | Server/network supplier, electrical/facilities supplier, office/furniture retailer, commercial vehicle dealer, freight provider | First hires and recruitable specialists; logistics and facilities expertise | Cargo van/box truck, service garage, fleet ownership and assignments |
| **Era 3–4 — Expansion** | Factory Link, advanced analytics, supplier accounts, expanded market tools | Enterprise distributors, direct manufacturer orders, specialist repair and production suppliers | Research, procurement, sales, and operations specialists | Larger fleet, specialist models, manufacturer relationships, more advanced upgrades |
| **Era 5–7 — Scale** | Advanced automation and multi-site management apps | Bulk procurement, factory channels, campus services, custom-order suppliers | Managers and highly specialized staff; deeper delegation | Fleet packages, heavy utility vehicles, specialist transport |
| **Era 8–10 — Endgame** | High-scale operations, advanced logistics, and optional community content tools | Rare/advanced suppliers, major infrastructure and endgame services | Executive and technical leadership, VIP contacts | Late-game transport and specialist vehicles already planned by the master progression |

### 9.4 Unlock communication

Every unlock should have:

- A clear source: what event, person, skill, Era, or purchase made it available.
- A brief explanation of the new option.
- A visible next step, if an action is required.
- A notification that can be reviewed later in Zuno OS.
- A deterministic save flag so the unlock persists across reloads and Era transitions.

Do not silently hide an entire system. Optional discoveries may be hidden until discovered, but the game should provide fair clues through calls, messages, map details, store signage, tutorials, or sidequests.

### 9.5 Keep progression meaningful

Add a progression audit alongside the existing economy/pacing review:

- Does this unlock create a new decision or capability?
- Does it arrive at the intended point in the player's economic and infrastructure growth?
- Does it make an earlier item or contact useless?
- Is there a clear reason to use the newly unlocked app, shop, person, or vehicle?
- Can the player reasonably afford the purchase and its ongoing costs?
- Does it add a meaningful trade-off rather than a flat upgrade?
- Is the unlock reachable in a normal playthrough and covered by tests?

## 10. Cross-System Gameplay Loops

These connections are the reason to build the content layer.

### 10.1 Phone → Store → Delivery → Workshop

A player discovers a supplier through a message or map listing, compares offers in Zuno Market, orders a part, tracks the delivery, receives a physical Jolt box, unpacks it, and uses the part in a build. Retailer stock, shipping, inventory, and assembly must all agree.

### 10.2 Person → Specialty → Better Decision

A hardware mentor identifies a compatibility issue. A facilities engineer points out a cooling or circuit risk. A logistics specialist helps plan a freight order. The player still makes the decision and pays the cost; the character provides expertise, access, or a limited advantage.

### 10.3 Vehicle → Store Access → Business Growth

A used commuter car improves access to jobs and stores. A cargo van makes larger pickups and delivery work practical. A box truck and fleet specialists help the company handle palletized supplies and larger operations. Vehicle cargo and condition must matter.

### 10.4 Relationship → Supplier Access

Repeated fair deals, paying on time, and completing favors improve trust with relevant contacts. This can unlock better offers, private inventory, introductions, or early notice. A bad deal or ignored commitment can damage access. Dutch's existing relationship-specific behavior is the first implementation reference.

### 10.5 Research → App Upgrade → Automation

Research should unlock meaningful app features: better rack telemetry, improved model evaluation, supplier comparison, blueprint tools, or staff automation. Upgrades must reflect capabilities the simulation actually supports; never show a fake or non-functional app feature.

## 11. Save Data, Determinism & Compatibility

- Store app installation and unlock state by stable app ID.
- Store retailer reputation and transaction history by stable retailer ID.
- Store character relationships, specialty progression, and story flags by stable character ID.
- Store owned vehicles by stable model ID and preserve condition, upgrades, financing, and ownership state.
- Store installed content-pack IDs and versions, not absolute file paths.
- Migrate older saves with safe defaults: existing players receive the appropriate already-earned apps, unlocks, and vehicle mappings without losing progress.
- Content removed from a later pack must not corrupt a save. Show a missing-content fallback and preserve recoverable ownership data.
- Keep stock refreshes, offers, rewards, and ability outcomes deterministic under the seeded simulation.
- Respect the existing multi-tab save locks, backups, export/import, and migration tests.

## 12. Testing & Acceptance Criteria

### 12.1 Content integrity

- [ ] Every app, retailer, character, manufacturer, vehicle, and unlock has a unique stable ID.
- [ ] All cross-references resolve; unknown or optional content has a safe fallback.
- [ ] App, retailer, and vehicle unlocks have valid Era and prerequisite definitions.
- [ ] Vehicle packs include attribution and license metadata for every third-party asset.
- [ ] UI data is not a second source of truth for costs, stats, or requirements.

### 12.2 Phone and apps

- [ ] Core apps are available from the start and usable on supported input modes.
- [ ] Locked apps explain how they are discovered or unlocked.
- [ ] App installation and upgrade state persists across save/load and Era transitions.
- [ ] Notifications are event-driven, reviewable, and configurable.
- [ ] Bench Trials rewards cannot be farmed for unlimited cash or research points.
- [ ] Phone actions work through the command pipeline and the no-WebGL fallback.

### 12.3 Stores and suppliers

- [ ] At least three starter retailers have genuinely different inventory and service behavior.
- [ ] A product's price, condition, warranty, stock, and shipping terms are consistent across map, app, and physical shop.
- [ ] Stockouts and restocks are deterministic and never create or delete player-owned inventory.
- [ ] Dutch's private offers use his relationship progression and do not collapse into generic retailer stock.
- [ ] Purchases, returns, and deals correctly update money, inventory, reputation, and shipping state.

### 12.4 People

- [ ] Dutch remains compatible with his existing supplemental spec.
- [ ] Each implemented specialist has a clear specialty, signature ability, limitation, and unlock source.
- [ ] Staff abilities require the appropriate role, employment state, training, and/or assignment.
- [ ] Ability effects are capped, understandable, and tested against stacking.
- [ ] Relationships and staff state survive Era transitions and save migrations.

### 12.5 Vehicles and content packs

- [ ] Vehicle models belong to valid manufacturer records and valid vehicle classes.
- [ ] Brand identity creates meaningful model choices without making one brand universally best.
- [ ] Purchase, finance, fuel/charge, repair, insurance, depreciation, and cargo behavior use the existing vehicle/banking/bills systems.
- [ ] An unavailable or invalid vehicle asset falls back safely without corrupting the vehicle record.
- [ ] Content-pack validation rejects missing attribution, unsupported schema versions, invalid model references, and incompatible assets.

### 12.6 Progression and full-game balance

- [ ] A scripted save can unlock the intended apps, retailers, specialists, and vehicle classes through the planned Era path.
- [ ] Every progression reward is reachable or explicitly marked as optional/missable.
- [ ] No optional app, retailer, character, or vehicle blocks the core Era 1 → Era 2 transition.
- [ ] Progression pacing is reviewed for cost, time, travel, stock availability, and player attention.
- [ ] Automated tests cover deterministic unlocks, save migration, command validation, and cross-system outcomes.

## 13. Delivery Scope

Do not let this content spec derail the already-defined 1.0 waves. Build the framework first, then add content in controlled batches.

### Required foundation for 1.0

- [ ] Add data registries and validation for apps, retailers, characters, vehicle manufacturers/models, and unlock definitions.
- [ ] Implement the phone app lifecycle and a small, functional starter catalogue.
- [ ] Connect the already-planned map filters and store cards to real retailer records.
- [ ] Give the first retailers distinct stock, condition, pricing, and delivery behavior.
- [ ] Integrate Dutch as the first fully specialized contact using his existing spec.
- [ ] Support the manufacturer/model data layer for the vehicles that already exist in the fleet progression.
- [ ] Add save migration defaults and deterministic progression tests.

### Expand through 1.1 and later Eras

- [ ] Roll out the full app catalogue and meaningful app upgrades.
- [ ] Add Bench Trials and its challenge library.
- [ ] Expand retailer identities, specialist inventory, loyalty, and manufacturer relationships.
- [ ] Populate the specialist contact and recruitable staff roster.
- [ ] Add multiple fictional vehicle manufacturers, model families, trims, dealerships, and service networks.
- [ ] Publish the open vehicle/content-pack format with clear license validation and attribution.
- [ ] Expand unlocks across the 10-era progression and connect them to research, skills, sidequests, and company milestones.

**Shipping principle:** A smaller number of fully functional, differentiated apps, stores, people, and vehicle choices is better than a large catalogue of decorative entries or unimplemented buttons.

## 14. Reference Material to Reuse

Use the existing reference assets as visual guidance rather than creating a second reference library:

- **ZUNO-OS Ref Sheet** — phone and operating-system visual direction.
- **GTAVI-ifruit-icons.png** and **GTAVIiconos.png** — broad reference for recognizable app/icon families only; create original Zuno icons.
- **RBXGame.3dTablet.png** — 3D device presentation and screen proportions.
- **Characters Ref Sheet** and **People Ref Sheet** — character identity and world/NPC direction.
- **ConsumerTech Ref Sheet** — device and consumer-electronics content.
- **Vehicles Ref Sheet** — vehicle classes and visual direction.
- **Factories Ref Sheet**, **Hardware Ref Sheet**, and **Maintenance Ref Sheet** — supplier, equipment, service, and business environments.
- **3d WorldBuilding**, **Env**, **Visuals**, **HUD and Non-First Person UI**, **Weather**, and **AI Training and Models** sheets — preserve the established world, interface, and simulation direction.

The reference directory contains 18 assets at the time of this review. Keep it as the visual source of truth and load the relevant sheets when building each content category.

## 15. Final Rule

Cold Aisle should feel like a world that gradually opens up around the player. The phone introduces useful services, stores create real purchasing decisions, people provide expertise and opportunities, vehicle manufacturers give ownership personality, and progression connects all of it to the player's rise from a garage setup to a serious datacentre operation.

**Do not implement these as five disconnected menus.** Build one coherent content and unlock layer that feeds the existing simulation, world, phone, economy, people, and progression systems.
