# Zuno Datacentre: game plan

Dec 28, 2026 · @Caden D. Erwin

## Where it stands (Dec 29, 2026)

Release 0.1 is playable on `coldaisle/v1`: eras 1 and 2, from the old computer to the Garage. The pull request is a draft and is not merged before 1.0.

**Done**

- [x] The room: walk, look, step up to the bench and sit down at the computer, with mouse, touch, keys or pad. Overview from above. A list instead of the room on devices without WebGL2.
- [x] Building by hand: 13 jobs from the case to the power button. Parts are carried to their place, paste is rubbed on, plugs are pulled in one by one, the lid is pressed shut, the system comes from a USB stick.
- [x] Deliveries: machines, fans and circuits come in a crate and work once they are unpacked.
- [x] The computer on the desk: ten programs, two of them marked as coming later (Skills, Blueprints).
- [x] Training one step at a time: size, text, cleaning by hand, training that you stop yourself, deploy.
- [x] All ten limits, contracts, eight research projects, seven plots of floor, heat, throttling and burned parts.
- [x] 42 parts, 8 machines, 50 library entries, the 200 trophies with a picture each. Most trophies wait for what they ask about.
- [x] Three save slots, export, earnings while away (80%, at most 8 hours), sound from open recordings, a theme.
- [x] A tutorial of 13 steps that is played, not read.
- [x] The inline icons (25 of them, each with a live demo) and their dev page.

**Started**

- [ ] The economy: budgets for all ten eras and a simulated player are there. Eras 1 and 2 are tuned; later eras miss some targets (`economy.md`).
- [ ] The skill tree: 193 tiles are budgeted, only the start tile is in the game.

**Not started:** the UI revamp, the graphics overhaul, the loop as Dutch wants it (boxes with physics, power and network in steps, ten and more areas, everything can be moved, 100 competitors), blueprints, helpers and every other automation, used parts, overclocking, eras 3 to 10, model skills, the skill tree on screen, incidents and surges, resets, secrets, Moon and orbit.

**Never checked:** frame rate on a real graphics card, a real phone, sound by ear, and whether ten minutes of building is fun for somebody who did not make it. That last one is the gate of 0.1.

## Pitch and rules

**Cold Aisle** (working title) is a 3D tycoon incremental for Zuno, scoped like a $1M studio project and running entirely in the browser. You start by screwing together one computer and end running compute across worlds. You build the servers, grow the model, and never have enough of either.

**One-frame test:** racks glowing, cables carrying light toward one model at the centre, and empty plots around it waiting to be bought.

**Pillars**

1. Always expanding, from a desk to other planets.
2. You build the machines, part by part.
3. The model visibly grows in size, intelligence and skills.
4. Very long: 300+ hours to platinum is the target (not yet simulated).
5. Smooth: 60 fps at 1080p in a browser is the target.

The scope is studio sized and the team is you and Claude, so it ships in releases. Each release must be fun and complete on its own.

**The no-slop rule** (applies to every screen, model, sound and line of text)

- Build it, look at it full size, list what is weak, then decide.
- If it looks generic or bad, redo it. Do not patch it or ship it for later.
- Text is plain and short, with no em dashes and no hype (Zuno rule).
- Banned: purple gradients, glows as decoration, emoji as icons, identical rounded cards, one fade used everywhere.
- After three failed rounds on the same item, stop and ask Dutch.

The [PC Simulator page](https://www.roblox.com/games/92401274388677/PC-Simulator) describes building PCs, a workshop, server farms and overclocking. It gives no detail on expansion, so the expansion design in this plan is original. The [AzrilichIdle channel](https://www.youtube.com/@AzrilichIdle) is tagged incremental and idle. Its videos were not watched for this plan.

## The loop, as Dutch wants it (Dec 29, 2026)

Planned, not built. Where this section and an older one disagree, this one wins.

**The model to follow is [PC Simulator on Roblox](https://www.roblox.com/games/92401274388677/PC-Simulator).** Every want leads back to something you do with your hands:

```
A cleverer AI  <-  training  <-  money  <-  better PCs and automation  <-  parts, power, network, room  <-  money ...
      |                                                                                                       ^
      +---------------------------- sells better answers, takes bigger contracts -----------------------------+
```

Around it stand 100 competitors who want the same customers: standing still means losing some.

One turn: earn, order a part, unpack the box, build or upgrade a machine, plug it into power and network, train, sell more. Each turn ends with one thing you nearly can afford. The first turn takes minutes, later ones longer.

### Boxes with physics

- [ ] Everything you order comes in a real box: it falls, slides, stacks and can be thrown. Weight counts, and a hard drop can damage what is in it.
- [ ] You cut it open, take the thing out and carry it to its place. Empty boxes are recycled for a little money.
- [ ] Jolt does the physics, as in the rest of Zuno. Only boxes near you are awake, and a box that ends up out of reach comes back to the door.

**Boxes have upgrades of their own, beside the skill tree.** They are bought with money, not with research points.

| Upgrade | Steps |
| --- | --- |
| Where boxes land | Front door, then beside the desk, a loading dock, a conveyor, a shelf or room you choose for each kind, straight to the rack |
| Tools to open them | Hands, box cutter, electric cutter, unpacking table, unpacking robot |
| Tools to move them | Hands, hand truck, cart, pallet jack, forklift, drones |
| Delivery | One box at a time, bundles, faster vans, a standing order |

The last step of each row is the helper for that job. The rule stays: by hand first, and by hand always possible.

### Power and network

Both are things in the room that you buy, place, wire and upgrade. Too little of either slows everything behind it, and you can see where.

| Step | Power | Network |
| --- | --- | --- |
| 1 | Wall socket and power strip | Home router |
| 2 | More circuits, a larger breaker panel | Switch and patch panel |
| 3 | Backup battery | Fibre line, rack switch |
| 4 | Generator, three-phase power | Several lines, a core router |
| 5 | Solar and a battery field | Own fibre between buildings |
| 6 | Substation, then a reactor | Exchange, then satellites |

- [ ] A machine works only when it has a plug and a network cable. Cables run along the floor or a tray and can be tidied.

### Small is big (Dutch, Dec 29, 2026)

**Every small thing is a feature: it looks right, and it works.** An outlet is not decoration. It has a place, a number of holes, a limit, and something is plugged into it. Nothing in the room is only there to look at if it could do its job.

A thing is finished when it has all of these: a real shape up close, a state you can see, something your hand can do with it, a sound, a limit that counts in the simulation, and a line that says so when you look at it.

**Outlets and power**

- [ ] Outlets on the wall, in the floor and hanging from the ceiling, each with a frame, screws and a set number of holes. You buy them, choose where they go, and the cable to them is really there.
- [ ] Power strips: a lit switch that cuts everything on it, a small lamp for "on", holes that fill up. A fat adapter covers the hole beside it, unless you turn it or use a short extension.
- [ ] Distribution boxes screwed to the wall with brackets, chained one below the other. Each has its own limit, and the chain is only as strong as its weakest box.
- [ ] Plugs are different things: wall plug, machine plug, heavy plug. A plug only goes where it fits. A colored collar tells the two feeds apart (feed A and feed B), so that a machine with two power supplies keeps running when one feed dies.
- [ ] Cables hang, bundle and run through clips, trays and pipes along walls and ceilings. Cable ties and labels are things you buy and use. A tidy run is easier to follow, cools better, and counts for the trophies.
- [ ] Overload one strip and its fuse goes: only that strip is dark, and you go there and reset it.

**Racks**

- [ ] A rack has real height units (24U, later 42U), rails with holes, cage nuts, adjustable feet, side panels, a door and light strips. Every machine takes its units, slides in on rails and is screwed down.
- [ ] Look at it and one short block says it all: units used, watts of the most it can take, outlets used, network ports used, linked or not. Green is fine, amber is tight, red is over. A press opens the inspection.
- [ ] What you look at gets a thin outline: you always know what your hand is on.
- [ ] Shelves, blank plates, patch panels, a drawer with a screen, a power bar at the back: small parts, each with a use (blank plates keep the cold air where it belongs).

**The start-up menu of a machine (BIOS)**

- [ ] Every machine has one, by a key while it starts. A simple page shows the main things, a second one has every setting.
- [ ] Shows: board, processor, each memory slot, each drive, temperatures, voltages, fan speeds, all from the simulation.
- [ ] Changes: memory profile, a fan curve with points you drag, fan modes from silent to full speed, boot order (with the USB stick in it), fast start, clock and voltage.
- [ ] **"If you save now"**: what it will earn, how much that changes, the hottest part, the power it draws, and whether it still starts. Every machine page gets such a block.
- [ ] A setting that is too much does not start. A small jumper or button on the board puts everything back.

**The computer on the desk grows into a real system**

- [ ] Programs are installed one by one, some earned, some bought. A bar at the bottom with pinned programs, network, sound, clock and leave. Backgrounds to choose.
- [ ] Work: files, text editor, mail, news, system information, disks (parts and formatting), updates, terminal.
- [ ] Machines: hardware monitor, server manager, fan and light control, benchmark, tuning, memory checker, part planner that says before buying whether everything fits.
- [ ] Money: wallet, power bill and contract with the power company, a marketplace for used parts, ready-made machines, a scrapyard, a dark market later on, share prices of the competitors.
- [ ] Building: room planner, fleet and robots, vehicles.
- [ ] Fun: music, weather that matches the window, small games, a camera, trophies, the ranking.
- [ ] Each program is small and does one thing well. The names, icons and pictures are ours. The icons stay in one column on the desk; what does not fit goes into a start menu.

**The room around it**

- [ ] Doors that slide, windows with a view and weather, a roof with skylights, a ceiling fan that turns and cools a little, ducts that carry air, lamps on cords, an exit sign, a fire extinguisher that works.
- [ ] A kitchen corner, plants, posters, a clock that is right, a bookshelf with the library in it, a toolbox where the tools really lie.
- [ ] An upper floor with stairs and a railing, scaffolding, a pallet stacker you drive.
- [ ] Things are of use where that makes sense: coffee for helpers, plants for the mood, the toolbox for the job.

**How to build so many small things:** one table of objects (shape, price, size, sockets, limits, states, sound) and a handful of behaviors shared by all (plug, switch, door, drawer, screw, screen, light). A new object is a row, not a new system. Each release takes a handful to the very end; a half-done one is not shown.

### At least ten expansions of the area you build in

These make the room you stand in larger. They come before and beside the 11 scales below. 0.1 has seven plots that only push one wall out: they become the first of these. Names and order are a proposal, prices come from the simulator.

| # | Area | What it adds |
| --- | --- | --- |
| Start | Spare room | Desk, bench, one socket |
| 1 | The whole garage | Build mode: everything can be moved |
| 2 | Side bay | Room for racks, second bench |
| 3 | Storeroom | Shelves for boxes and parts |
| 4 | Loading dock | Boxes on pallets, hand truck |
| 5 | Power room | Panel, battery, generator |
| 6 | Network room | Patch panel, fibre |
| 7 | Upper floor | Stairs and railing, offices, kitchen corner, helpers |
| 8 | Cold room | Contained aisles |
| 9 | Yard | Chillers, solar, forklift |
| 10 | Second hall | Whole rows of racks |
| 11 | Basement | Liquid cooling |
| 12 | Next building | Leads to the building scale |

### Everything can be moved

From the first expansion on, **nothing in the working area is fixed**: PC, desk, computer, monitor, bench, server, rack, shelf, chair, lamp, boxes and cables.

- [ ] Pick a thing up, turn it, put it down. It snaps to the floor, a wall or a table, and shows green or red before you let go.
- [ ] What stands on a desk comes along with the desk. A running machine is switched off first, or its cables follow as far as they reach.
- [ ] Undo, and "put it back" for one thing or the whole room, so nobody can lock themselves in.
- [ ] The layout is part of the save. Old saves start with the room as it is today.
- [ ] Mouse, finger, keys and pad, in the room and from above.

What this needs in the code: positions of the furniture are constants today (`field3d/roomLayout.ts`), and the camera, the walls to bump into and the walks to a place all read them. They have to come from the save first.

### A hundred competitors

You are one of 101 AI companies and start at the bottom. **All 100 others have to be fought off**, one after another, up to number 1.

- [ ] A ranking on the desk computer: name, what they are good at, intelligence, customers, and how close they are. All companies and people are made up.
- [ ] They grow by themselves on the same rules as you, from the seed of the save: the same save gives the same rivals. They keep growing while you are away, but nobody takes anything from you then.
- [ ] They want the same customers and contracts. The better model, price, speed or trust wins the customer.

| Tier | Rivals | Where | What they do to you |
| --- | --- | --- | --- |
| Garage | 40 | Eras 1 and 2 | Undercut your price |
| Local | 25 | Eras 3 and 4 | Take contracts that you leave lying, buy up parts so that they cost more |
| National | 20 | Eras 5 and 6 | Lure customers away with a new model |
| Giants | 10 | Eras 7 and 8 | Price wars, long contracts, a race for power and land |
| Final five | 5 | Eras 9 and 10 | Each has a story, a style and a last showdown |

**How you fight:** launch a better model, win a contract against them, benchmark duels, a price war, more trust, faster answers, hire their people, and buy them once you are much larger. A beaten rival closes or joins you, and leaves something: customers, parts, a tool, a helper or a building.

**How they fight back:** you see it coming and there is always an answer to it. A rival can cost you customers and money, never your machines, your save or anything you built. One attack at a time, and none in the tutorial.

- [ ] The five of the end are people you know by then: they write, brag, and turn up early as small companies.
- [ ] **The last competitor is the finish line, for the story and for 100% alike.** Nobody finishes the game without finishing off number 100. That one can be challenged once the other 99 are beaten.
  - **Just the story:** beat the last one, and the ending and the credits play. The save stays open to play on.
  - **100%:** the same win, and everything else: all 200 trophies. The platinum cannot be had while the last one still stands.
- [ ] The last showdown uses everything you learned: a server built by hand, a training stopped at the right moment, power and network that hold, and customers who choose. It can be lost and tried again, and nothing is taken for it.
- [ ] The numbers per tier are a proposal and go through the simulator first.
- [ ] They are numbers, not companies played out one by one: a row each, a few times a minute, so that they cost no frame rate.
- [ ] The secret "rival campus" of the trophies belongs to one of the final five.

### What was found out about PC Simulator

A short look on Dec 29, 2026. The game is by Nonslop Studios, opened on Dec 11, 2026 and still changes.

- **Its page says:** build and customize PCs, design your workshop, turn it into a business, mine cryptocurrency, run server farms, overclock, trade and sell PCs to other players, visit their workshops. "Easy to learn, fun to master."
- **Its pictures show:** cards and parts in five generations (DDR1 to DDR5), better and better power supplies, a black market with rare parts, a nuclear reactor and a quantum computer.
- **It sells looks for Robux:** room themes, case wraps, neon signs, plushies.
- **Dutch's screenshots show** (Dec 29, 2026): wall, floor and hanging outlets with yellow cables run through the whole hall; distribution boxes screwed to the wall, chained, with colored plugs; power strips with switch and lamp; a 24U rack that says units, watts, outlets and ports used when you look at it, with an outline and an "Inspect" key; a start-up menu with fan curve, memory profile, boot order and a preview of what saving would earn; a desk computer with about forty programs; a large loft with an upper floor, stairs, kitchen, plants, skylight, duct, ceiling fan and a pallet stacker. It ran at about 30 pictures a second there. Ours has to do 60.
- **Still not seen:** how its boxes behave, how things are moved, how the area grows, and prices. Its [wiki](https://pcsimulator.miraheze.org/wiki/Main_Page) does not let programs read it, and nobody here has played it. The tables above are our own design from Dutch's description and screenshots. A short recording of boxes, moving and expanding would settle the rest.

We take the way it plays, not its names, art, texts or numbers.

## Core loop and expansion

| # | Step | What you decide | Automated by | In the game now |
| --- | --- | --- | --- | --- |
| 1 | Read the market | Which contracts to chase, each asking for II and skills | Era 6 | By hand |
| 2 | Design the model | Size, skills to train, compression later | Era 8 | By hand: size only |
| 3 | Gather data | Crawl, license, buy or make it | Era 4 | By hand: crawl only |
| 4 | Clean data | Quality against quantity and time | Era 4 | By hand |
| 5 | Buy parts | New, used or locked parts | Era 3 | By hand: new parts only |
| 6 | Assemble servers | Parts, slots, cooling, blueprint | Era 3 | By hand |
| 7 | Rack and wire | Placement, network, fibre | Era 5 | Wires inside a server; crates are unpacked |
| 8 | Power and cool | Supply, containment, liquid | Era 6 | By hand: fans and circuits |
| 9 | Train | Compute share, stop time, checkpoints | Era 7 | By hand |
| 10 | Evaluate | Benchmarks set II and skill levels | Era 5 | Not yet |
| 11 | Tune and safety test | Helpfulness, honesty, risk | Era 8 | Not yet |
| 12 | Compress and deploy | Quantize or distill: cheaper, maybe duller | Era 7 | Deploy only |
| 13 | Serve requests | Pricing, queues, tokens into cash | Era 2 | Sells by itself once deployed, or by hand |
| 14 | Run operations | Faults, surges, user feedback back into data | Era 9 | Not yet |
| 15 | Reinvest and release | Research, expansion, or a new generation | Never | By hand: research, machines, floor |

No helper exists yet: the column "Automated by" says when each one comes.

Steps unlock a few at a time. Each one is hands-on first, then automated, so the loop grows without becoming a chore. Automation still lets you step in for a bonus.

**Ten limits drive the expansion.** Fixing one exposes the next, and the top bar always names the tightest.

| Limit | What it blocks | You fix it with |
| --- | --- | --- |
| Intelligence (II) | Contracts, skills, eras | Bigger models, better data, research |
| Compute | Training and serving speed | Accelerators, more servers |
| Memory | The largest model you can hold | GPU memory, more linked servers |
| Storage | Data and checkpoints | Drives, storage racks |
| Bandwidth | Servers working as one | Network cards, switches, fibre |
| Data | Further training | Crawlers, licences, user feedback |
| Power | Everything | Circuits, substations, solar, reactors |
| Cooling | Clock speed; parts can burn | Fans, containment, liquid, immersion |
| Space | More machines | Plots, floors, campuses, orbit |
| Trust | Customers and big contracts | Safety tests, uptime, honest answers |

**Expansion has 11 scales:** bench, rack, aisle, hall, building, campus, region, world, orbit, Moon, sun ring. Zooming out turns the last scale into one tile of the next, and you can always zoom back in.

**Three reset layers:** Release (new model, keeps Weights), Relaunch (new company, keeps Patents) and Paradigm Shift (new architecture, keeps Insights and changes rules).

**Active play, never required:** request surges, hardware faults to fix, demand forecasts, and choosing what to train. Idle income continues offline, capped at 8 hours and raised by skills.

**First five minutes:** fit a memory stick into an old computer, press power, watch it predict a letter, train it, sell the first answer and see the first heat warning.

## Servers you build

The mechanics follow PC Simulator: [fit the CPU and cooler, then memory, board into case, power supply, drives and graphics card](https://en.namu.wiki/w/PC%20Simulator), close it, press the button and install the system from a USB stick. Parts, brands, art and names are all original.

| Slot | Sets | Rule |
| --- | --- | --- |
| Chassis | Slots and airflow | Tower, open bench, 1U, 4U, blade, liquid sled, immersion tank, orbital module |
| Board | Sockets and accelerator slots | Small boards have no accelerator slot |
| Processor | How fast data reaches accelerators | Socket must match |
| Cooler | Safe clock | Missing or weak: throttle, then burn |
| Memory | Data handling | Generation must match the board |
| Accelerators, 1 to 8 | Compute and model memory | The heart of the server |
| Drives | Data and checkpoints | Speed limits training reads |
| Power supply | Total watts | Must exceed the draw of all parts |
| Network card | Cluster scaling | Needed to share one model |
| Cables | Connects it all | Missed cable: no boot |

- **By hand** (0.1, done): one job at a time, the place lights up, near enough is enough.
- About 8 tiers per slot, 100+ parts in total.
- Full PC Simulator behaviour: boot error codes, overclocking, overheating, locked parts, and a used market where parts can be worn, fake or carry ransomware.
- Server stats come straight from the parts. A weak processor or network card starves good accelerators.
- **Scale without tedium** (0.3): build one by hand, save it as a blueprint, then stamp whole racks. Open any server later to upgrade its parts, one at a time or across a fleet.

## How the model grows

**Size** is counted in parameters, in pM (millions). At 16 bits, 1 pM needs about 2 MB of memory to hold, and training needs several times more.

**Intelligence Index (II)** = 10 × log10(1 + pM) × data quality (0.5 to 1.5) × training progress (0 to 1) + research points. This is a game formula. Bigger alone gives shrinking returns, so data and research matter.

**Skills** each have levels I to V. A level needs II, training data of that kind and compute, and some need parts. Contracts ask for combinations.

| Group | Skills | You see |
| --- | --- | --- |
| Talk | Chat, Translation, Voice | It answers, switches language, speaks |
| Build | Code, Math, Computer Use | It writes a small app, then clicks through it |
| Take in | Files, Vision, Audio | Pages, pictures and sound go in |
| Make | :imageGen:, Video, Music | Static resolves into results |
| Think | Reasoning, Web Search, Memory, Science | Thinking trail, sources, longer recall |
| Act | Tools, Agents, Robotics, World Models | Helpers work around your campus |
| Care | Safety, Speed | Fewer bad answers, faster replies |

**Also grows:** context length, speed (tokens per second), reliability, cost per token, personality (from your tuning choices) and reputation.

## Eras, AI concepts and economy

Each era has 4 hardware types (40 total), one AI idea and one new mechanic.

| Era | pM | II | AI idea | What you see in game |
| --- | --- | --- | --- | --- |
| 1 Desk | 0.001 | 0 | Predicting the next character | Letter odds bars, the model picks one |
| 2 Garage | 1 | 3 | Tokens | Text splits into coloured chunks |
| 3 Server Closet | 100 | 15 | Training and inference | A loss curve falls, then the model answers |
| 4 Server Room | 1,000 | 28 | Attention and context | Lines link words; a context bar fills |
| 5 Cage | 10,000 | 40 | :imageGen: diffusion | Static sharpens into a picture |
| 6 Data Hall | 70,000 | 55 | Speech and video | Waveforms, then frames that hold together |
| 7 Liquid Campus | 400,000 | 70 | Reasoning tokens | A thinking trail costs compute first |
| 8 Power Plant | 2,000,000 | 90 | Agents and tools | Drones run errands between buildings |
| 9 World Grid | 20,000,000 | 110 | World models | A tiny simulated town |
| 10 Orbit and beyond | 100,000,000+ | 140+ | Fiction from here | Orbital racks, Moon halls, sun ring |

**Accuracy rules.** [Training adjusts the model once; inference runs for every prompt](https://akash.codemypixel.com/blog/how-ai-models-work/). Language models write one token at a time, while [image models usually start from noise and remove it](https://www.aitooldiscovery.com/ai-infra/how-does-chatgpt-work). Model size is limited by memory, and nearly all power drawn becomes heat. PUE is total facility power divided by computing power; 1.0 is perfect. In-game numbers are invented for play, and the in-game codex says so.

**Cost curve**

- Cost of the next unit: base × 1.15 ^ owned (computed by repeated multiplication, per Zuno’s sim rules).
- Each hardware type costs 8× the one before. Its payback is 120 s × 1.36 ^ tier.
- Output doubles at 25, 50, 100, 150, 200 and 300 owned, and once on reaching each new era.
- Release reward: Weights = floor(k × sqrt(lifetime tokens / threshold)). Set k and threshold in phase 2.

An earlier script tested only 40 buildings and reached the last at 172 hours. Servers, parts, II, skills and resets are not in it. The full economy must be simulated in phase 2 before any length is promised.

## Skill tree

Dutch's design (Dec 28, 2026): a map of touching hexagons. Roads of upgrades wind out from one start tile in the middle. Dark tiles are for sale and show a price, lit tiles are owned, "?" tiles are not known yet, and gold tiles are groups: each one brings a new feature and opens its own smaller map of upgrades, with a badge for how many can be bought.

One start tile and six branches of 32 tiles (193 in all). Each branch has 2 keystones and 3 to 5 groups; the tiles inside the groups count.

| Branch | Examples | Keystones |
| --- | --- | --- |
| Silicon | Clock speed, memory, custom chips | Overclock: +50% output, +80% heat / Wafer Scale: one giant chip per rack |
| Model | Batching, caching, quantization, distillation | Mixture of Experts / One Step Image |
| Thermals | Airflow, liquid, heat reuse | Immersion / Sell the Heat |
| Grid | Circuits, storage, generation | Island Mode / Reactor Fleet |
| Business | Pricing, contracts, uptime | Free Tier: huge demand, low price / Enterprise Only |
| Automation | Auto-buyers, blueprints, offline | Lights Out Ops / Self Improving Scheduler |

- Tiles that touch are linked. Cost rises with distance from the start; Research points pay for it.
- Keystones change how you play and have a real downside.
- Respec is free at each release.
- Controller and keyboard move along links; search and zoom work on phones.

## 200 trophies

100 bronze, 77 silver, 22 gold and 1 platinum. 24 are hidden and 16 are missable (one chance per save). The platinum needs all of them, so missed ones mean another of the three save slots. The tables show everything, so they are a spoiler list. Names fit Zuno’s 28 letter limit, and each needs its own emblem.

| # | Name | What to do | Metal |
| --- | --- | --- | --- |
| 1 | Hello, World | Earn your first token. | Bronze |
| 2 | It Guessed a Letter | Run your first prediction. | Bronze |
| 3 | Desk Job | Own 10 units of desk hardware. | Bronze |
| 4 | Fan Noise | Hit your first heat throttle. | Bronze |
| 5 | Tripped Breaker | Run out of power for the first time. | Bronze |
| 6 | Paying Customer | Sell to your first API customer. | Bronze |
| 7 | Loss Going Down | Finish your first training run. | Bronze |
| 8 | Batch of One | Buy your first batching upgrade. | Bronze |
| 9 | Out of the Bedroom | Reach the Garage. | Bronze |
| 10 | Closet Case | Reach the Server Closet. | Bronze |
| 11 | Room for Racks | Reach the Server Room. | Bronze |
| 12 | Caged In | Reach the Colocation Cage. | Silver |
| 13 | Hall Pass | Reach the first Data Hall. | Silver |
| 14 | Water Works | Reach the Liquid Campus. | Silver |
| 15 | Own the Meter | Reach the Power Plant. | Silver |
| 16 | More Than One Roof | Reach the World Grid. | Silver |
| 17 | Low Orbit | Reach Orbit. | Gold |
| 18 | Past the Map | Finish the last hardware tier. | Gold |
| 19 | A Thousand Words | Make 1K tokens. | Bronze |
| 20 | Million Token Club | Make 1M tokens. | Bronze |
| 21 | Billion Served | Make 1B tokens. | Bronze |
| 22 | Trillion Talk | Make 1T tokens. | Silver |
| 23 | Quadrillion Quips | Make 1Qa tokens. | Silver |
| 24 | Numbers Need Names | Make 1Qi tokens. | Silver |
| 25 | Scientific Notation | Make 1e30 tokens. | Silver |
| 26 | The Counter Gave Up | Make 1e42 tokens. | Gold |
| 27 | Ramen Money | Earn $1K. | Bronze |
| 28 | Seed Round | Earn $1M. | Bronze |
| 29 | Unicorn | Earn $1B. | Bronze |
| 30 | Bigger Than a Country | Earn $1T. | Silver |
| 31 | Money Is a Rounding Error | Earn $1e30. | Gold |
| 32 | Row of Twelve | Fill one full rack row. | Bronze |
| 33 | Cable Management | Link 50 racks with fibre. | Bronze |
| 34 | Hot Aisle, Cold Aisle | Build a contained aisle. | Bronze |
| 35 | Liquid Assets | Install 25 coolant loops. | Bronze |
| 36 | PUE 1.2 | Run a hall at PUE 1.2 or lower. | Silver |
| 37 | PUE 1.05 | Run a hall at PUE 1.05 or lower. | Gold |
| 38 | Full Plate | Buy 100 of one building. | Bronze |
| 39 | Stacked | Buy 300 of one building. | Silver |
| 40 | Nothing Idle | Hold 95% utilisation for 10 minutes. | Bronze |
| 41 | Redundant | Survive a grid outage on backup. | Silver |
| 42 | New Wall, Who Dis | Buy your first land plot. | Bronze |
| 43 | Good Neighbours | Own 10 plots. | Bronze |
| 44 | Sprawl | Own 25 plots. | Silver |
| 45 | Zoning Board Nightmare | Own 60 plots. | Silver |
| 46 | All of It | Own every plot on the map. | Gold |
| 47 | Second Home | Open a second campus. | Silver |
| 48 | Every Time Zone | Open a campus on every continent. | Gold |
| 49 | Autocomplete | Ship the bigram model. | Bronze |
| 50 | Chatty | Ship your first chat model. | Bronze |
| 51 | Attention Paid | Unlock attention. | Bronze |
| 52 | Long Memory | Reach a 1M token context. | Silver |
| 53 | :imageGen: Ready | Unlock image generation. | Bronze |
| 54 | Say It Back | Unlock speech. | Bronze |
| 55 | Moving Pictures | Unlock video. | Silver |
| 56 | Think First | Unlock reasoning. | Silver |
| 57 | Has Tools | Unlock agents. | Silver |
| 58 | World Builder | Unlock world models. | Gold |
| 59 | Pure Noise | Watch a full denoise from step 0. | Bronze |
| 60 | Six Fingers | Ship an image model undertrained. | Bronze |
| 61 | Five Fingers | Fix the hands. | Bronze |
| 62 | Gallery Wall | Save 25 different generated images. | Silver |
| 63 | Fifty Steps | Run a 50 step image job. | Bronze |
| 64 | One Step Wonder | Unlock one step distillation. | Silver |
| 65 | First Branch | Buy your first skill. | Bronze |
| 66 | Specialist | Finish one skill branch. | Bronze |
| 67 | Double Major | Finish two skill branches. | Silver |
| 68 | Full Ride | Finish four skill branches. | Silver |
| 69 | Know It All | Buy every skill node. | Gold |
| 70 | Keystone | Buy your first keystone. | Bronze |
| 71 | No Regrets | Respec your skill tree. | Bronze |
| 72 | Version Two | Release your first new model. | Bronze |
| 73 | Point Releases | Release 5 models. | Bronze |
| 74 | Model Zoo | Release 25 models. | Silver |
| 75 | Deprecated | Release 100 models. | Gold |
| 76 | Open Weights | Bank 1K Weights. | Silver |
| 77 | Heavyweight | Bank 1M Weights. | Gold |
| 78 | Set and Forget | Hire your first auto-buyer. | Bronze |
| 79 | Lights Out | Automate every building in a hall. | Silver |
| 80 | While You Were Out | Collect offline earnings. | Bronze |
| 81 | Night Shift | Collect a full offline cap. | Bronze |
| 82 | Perfect Batch | Clear a request surge with no drops. | Silver |
| 83 | Firefighter | Fix 25 incidents by hand. | Silver |
| 84 | Good Call | Win 10 demand forecasts. | Silver |
| 85 | Speedrun (missable) | Reach the Garage in 30 minutes. | Silver |
| 86 | Turn It Off and On (hidden) | Restart one server 10 times. | Bronze |
| 87 | Touch Grass (hidden) | Look outside the window. | Bronze |
| 88 | Ask It Anything (hidden) | Ask the model who you are. | Bronze |
| 89 | It Says Sorry (hidden) | Catch 10 wrong answers. | Bronze |
| 90 | First Contract | Sign an enterprise contract. | Bronze |
| 91 | Five Nines | Keep 99.999% uptime for one hour. | Silver |
| 92 | Rate Limited | Turn away 1K requests. | Bronze |
| 93 | Household Name | Serve 1B requests. | Silver |
| 94 | Sunny Side | Build a solar field. | Bronze |
| 95 | Split the Atom | Build a reactor. | Silver |
| 96 | Off the Grid | Make all your own power. | Silver |
| 97 | Lights On | Play through a full day and night. | Bronze |
| 98 | Tour Guide | Fly the camera over every building. | Bronze |
| 99 | Centurion | Play for 100 hours. | Silver |
| 100 | First Screwdriver | Assemble your first server. | Bronze |

| # | Name | What to do | Metal |
| --- | --- | --- | --- |
| 101 | It Posts | Boot a server on the first try. | Bronze |
| 102 | Three Short Beeps | Boot with a missing part. | Bronze |
| 103 | Wrong Socket | Try to fit an incompatible CPU. | Bronze |
| 104 | Paste Master | Apply thermal paste perfectly 10 times. | Bronze |
| 105 | Magic Smoke | Burn out a part. | Bronze |
| 106 | Silent Night | Finish a server with no fan over 30% load. | Bronze |
| 107 | Overclocker | Run a stable overclock. | Bronze |
| 108 | Edge of Stable | Hold the top overclock for 1 hour. | Silver |
| 109 | Clean Build | Route every cable in one server. | Bronze |
| 110 | Spaghetti Code | Run a server with every cable crossed. | Bronze |
| 111 | Blueprint | Save your first server design. | Bronze |
| 112 | Copy Paste | Build 100 servers from one blueprint. | Silver |
| 113 | Parts Hoarder | Own every part at least once. | Gold |
| 114 | Flagship | Build a server with all top tier parts. | Silver |
| 115 | Used But Not Abused | Buy a part from the used market. | Bronze |
| 116 | Read the Label | Spot a fake part before buying. | Bronze |
| 117 | Full Slots | Fill every slot on an 8 card board. | Bronze |
| 118 | Under Water | Build your first liquid sled. | Bronze |
| 119 | Deep Bath | Build an immersion tank. | Silver |
| 120 | One Million | Reach 1 pM. | Bronze |
| 121 | Billionaire Brain | Reach 1,000 pM. | Bronze |
| 122 | Trillion Club | Reach 1,000,000 pM. | Gold |
| 123 | Too Big to Fit | Start a model your memory cannot hold. | Bronze |
| 124 | Shrink Ray | Halve a model with no II lost. | Bronze |
| 125 | Small but Mighty | Reach II 50 under 1,000 pM. | Silver |
| 126 | Sharp as a Tack | Reach II 25. | Bronze |
| 127 | Honor Roll | Reach II 75. | Silver |
| 128 | Genius Grant | Reach II 100. | Silver |
| 129 | Off the Chart | Reach II 150. | Gold |
| 130 | Good Talker | Max the Chat skill. | Silver |
| 131 | Ships on Friday | Max the Code skill. | Silver |
| 132 | Look, No Hands | Max Computer Use. | Silver |
| 133 | Read the Whole PDF | Max File Handling. | Silver |
| 134 | Twenty Twenty | Max Vision. | Silver |
| 135 | Art Department | Max Image Generation. | Silver |
| 136 | Golden Voice | Max Voice. | Silver |
| 137 | Director’s Cut | Max Video. | Silver |
| 138 | Show Your Work | Max Reasoning. | Silver |
| 139 | Carry the One | Max Math. | Silver |
| 140 | Cite Your Sources | Max Web Search. | Silver |
| 141 | Never Forgets | Max Memory. | Silver |
| 142 | Polyglot | Max Translation. | Silver |
| 143 | Peer Review | Max Science. | Silver |
| 144 | Hands On | Max Robotics. | Silver |
| 145 | Team Player | Run 100 agents on one job. | Silver |
| 146 | Do No Harm | Max Safety. | Silver |
| 147 | Renaissance Model | Hold level III in every skill. | Gold |
| 148 | Jack of All Trades | Max every skill. | Gold |
| 149 | Data Miner | Collect your first terabyte. | Bronze |
| 150 | Garbage In | Train on unfiltered data. | Bronze |
| 151 | Squeaky Clean | Train on data rated 100% clean. | Bronze |
| 152 | Fair and Square | Train only on licensed data. | Bronze |
| 153 | Benchmarked | Top a public leaderboard. | Bronze |
| 154 | Overfit | Ace a test and fail the real job. | Bronze |
| 155 | Early Stopping | Stop training at the best moment. | Bronze |
| 156 | No Sleep | Finish a 24 hour training run. | Bronze |
| 157 | Checkpoint Saved | Recover a crashed training run. | Bronze |
| 158 | Contract Killer | Complete 500 contracts. | Silver |
| 159 | Paradigm Shift | Do your first paradigm shift. | Silver |
| 160 | First Words (hidden, missable) | Read the very first thing your model says. | Silver |
| 161 | The Cat (hidden) | Find the cat in the server room. | Bronze |
| 162 | Seven of Them (hidden) | Find all seven sticky notes. | Bronze |
| 163 | Cheat Thermostat (hidden) | Enter the old cheat code on the thermostat. | Bronze |
| 164 | 3 AM Thoughts (hidden) | Talk to the model at 3 AM. | Bronze |
| 165 | Duck Debugger (hidden) | Explain a fault to the rubber duck. | Bronze |
| 166 | The Basement (hidden) | Find the door under Era 1. | Bronze |
| 167 | Old Friend (hidden) | Boot your first laptop in Orbit. | Bronze |
| 168 | Hello Again (hidden) | Ask the model to remember your first words. | Bronze |
| 169 | Blue Screen (hidden) | Crash a server in the most dramatic way. | Bronze |
| 170 | Forty Two (hidden) | Hold exactly 42 of five buildings. | Bronze |
| 171 | Please and Thank You (hidden) | Be polite to the model 100 times. | Bronze |
| 172 | Do You Dream (hidden) | Watch the idle model for 10 minutes. | Bronze |
| 173 | Haunted Rack (hidden) | Find the rack that draws power while off. | Bronze |
| 174 | Signal From Orbit (hidden) | Decode the orbital message. | Gold |
| 175 | The Other Lab (hidden) | Find the rival’s abandoned campus. | Bronze |
| 176 | Pixel Perfect (hidden) | Hide a picture in the floor with racks. | Bronze |
| 177 | Morse Rack (hidden) | Spell a word with status lights. | Bronze |
| 178 | Zero Days (hidden) | Restore from a ransomware attack. | Bronze |
| 179 | Meta (hidden) | Train the model on its own game manual. | Bronze |
| 180 | Day One Believer (missable) | Keep your first customer to Era 5. | Silver |
| 181 | No Burnouts (missable) | Reach Era 4 without burning a part. | Silver |
| 182 | First Try (missable) | Pass your first benchmark at once. | Silver |
| 183 | Bootstrapped (missable) | Reach Era 3 without a loan. | Silver |
| 184 | Honest Machine (missable) | Reach Era 6 with no misleading answer. | Silver |
| 185 | By Hand (missable) | Reach Era 3 with no auto-buyer. | Silver |
| 186 | The Original (missable) | Keep your first server running to Orbit. | Gold |
| 187 | The Offer (missable) | Turn down the buyout before Era 5. | Silver |
| 188 | Founding Data (missable) | Keep your first dataset untouched. | Silver |
| 189 | Blackout Hero (missable) | Save every job in the first blackout. | Silver |
| 190 | One Shot Launch (missable) | Launch orbital compute first time. | Silver |
| 191 | Secret Keeper (missable) | Never leak a customer’s file. | Silver |
| 192 | Deadline Legend (missable) | Meet every contract deadline in an era. | Silver |
| 193 | Green From Day One (missable) | Never buy fossil power. | Gold |
| 194 | Moonshot | Build a data hall on the Moon. | Gold |
| 195 | Dyson Draft | Build the first ring of sun collectors. | Gold |
| 196 | Million Servers | Run 1M servers at once. | Gold |
| 197 | Ten Dot Oh | Release your tenth model family. | Silver |
| 198 | All Systems | Have every step of the loop automated. | Silver |
| 199 | Full Circle | Finish the game and start a new save. | Bronze |
| 200 | Technological Singularity | Earn every other trophy. | Platinum |

## Look, UI, tokens and sound

**Walkable:** you are inside the machine room in first person and walk to the bench, the racks and the terminal. One press pulls out to a diorama with a tilt camera for planning, and back to where you stood. Every place can be walked, from the desk room to the Moon hall.

**Art:** a daylight machine room. Chunky, readable hardware with worn edges, labels and cable runs. Light along a cable means real data flow. Not a dark neon server room.

**Palette:** floor #DCE3E6, ink #15222B, cold #2F7FD1, hot #E4572E, copper #B8743A. Type: Saira for numbers and headings, Figtree for text (both already in Zuno).

**Signature moment:** buying a plot pushes the wall out, the floor tiles drop in and the camera pulls back.

**UI:** one top line (cash, tokens per second, the tightest limit), the parts on the lower edge of the bench, everything else opens from the building you click. It works with mouse, touch, keys and controller, in all six Zuno themes, with reduced motion. Animations follow the thing being changed, and everyday ones finish in under half a second.

**Tokens like :imageGen:** (read here as inline capability icons you can type as a developer)

- Any game string may contain `:imageGen:`, `:speech:`, `:video:`, `:reason:`, `:agent:`, `:gpu:`, `:heat:`, `:power:`.
- One registry file maps each to an icon, a label for screen readers and a small live demo.
- One component renders them in tooltips, the tree, trophies and dialogue.
- An unknown token fails a test. A dev page shows every token at every size and theme.
- The `:imageGen:` demo really denoises: it blends seeded noise into a picture over the chosen number of steps. No image model runs.

**Sound** (nobody has heard any of it yet)

| Layer | Source | Reacts to |
| --- | --- | --- |
| Room bed: fans, hum | Openly licensed recordings | Rack count, heat |
| Relays, latches, floor tiles | Openly licensed recordings | Buying, building |
| UI ticks and chimes | Synthesized in D major, like Zuno’s sfx.ts | Clicks, trophies |
| Music, one theme per era | Openly licensed recordings, no generated music | Era, surges |

Repeated sounds get 3 to 6 variants. Each file is checked for peaks, clicks and loop seams, and listed in a credits file.

## UI revamp: every screen is a thing in the room (Dec 29, 2026)

Planned, not built. **The one idea:** this game has no floating panels. Every screen is an object of the workshop that you walk up to, pick up or switch on. If a page could stand in another game, it is not done.

**What stays:** the actions, the numbers, the saves, the controls, one top line, no new settings, no extra step between opening the game and playing.

| Screen | Today | After the revamp |
| --- | --- | --- |
| Home | A name plate and three buttons beside the room | **The closed garage door from outside, early in the morning.** Light comes through the gap. The name is the enamel sign above it. Continue pulls the door up and you walk in: no cut, no loading page. What you built shines through the windows |
| Save slots | Cards in a list | Three key tags on a hook board: a picture of the room, era, money, time played. A new room is a blank tag that you write on |
| Load, export, delete | Buttons on the card | A floppy disk goes in or comes out; delete is a shredder that has to be held |
| Top line | Plates across the top | One slim rail: cash, tokens a second, the tightest limit. The limit is a gauge whose needle moves |
| Limits | A side panel | The breaker panel on the wall: ten gauges, each with its cause and its fix |
| Bench | Job bar, line, parts on the lower edge (new in 0.1) | A checklist on a clipboard that ticks itself, a parts drawer that slides out of the bench |
| Shop | A page on the computer | A paper-like catalog on the computer: pages turn, a part can be looked at from all sides and compared with the one you have |
| Contracts | Rows | Letters in a tray. Opening one shows workload, pay, deadline and risk; taking it is a stamp |
| Research and skill tree | Rows, one start tile | A pinboard for projects; the hexagon map on a table you lean over |
| Competitors | Not there | The ranking as a wall of company plates. A beaten one is unscrewed |
| Build mode | Not there | The room from above on blueprint paper, with real things on it |
| Trophies, tutorial, messages | Small notices | A shelf that fills up, a sticky note on the thing it is about, a label printer that prints the news |
| Era change, contract won, plot bought | A plate that slides in | A full scene in the room, over in a few seconds, can be skipped |
| Pause, settings, away report | Zuno's menu, a notice | The light switch by the door; a report clipped to the door when you come back |

**How it moves.** In, out, on hover, on press, on change and at rest, each in the way of its material: paper slides and curls, metal clicks, a drawer has weight, a gauge swings and settles. Everyday ones are over in under half a second. Reduced motion gets the same screens without the travel. No blinking.

**Rules for every screen**

- The most important action is obvious; the rest can be found. Something that cannot be pressed says why, and what to do about it.
- A buy, a contract and an upgrade show what they change **before** you say yes: money, speed, heat, power, memory, and what holds you back next.
- Readable on a desktop, a phone both ways up and a television. Never by color alone, never on hover alone, never by sound alone.
- Mouse, finger, keys and pad reach everything. The focus is always visible and never behind something. The words name the device in your hand.
- Deleting, selling and resetting ask first. Pressing twice never buys twice.
- Works in all six Zuno themes without losing its own look.

- [ ] Home and save slots
- [ ] Top line, limits, bench
- [ ] The desk computer: shop, contracts, model, research
- [ ] Skill tree, competitors, build mode (come with those features, in this look from the start)
- [ ] Trophies, messages, moments, away report

## Graphics overhaul: light does the work (Dec 29, 2026)

Planned, not built. **Graphics are a main point of this game, not the last coat of paint** (Dutch). Two things carry it: light, where every lamp, window, screen and hot part throws real light that bounces and lands on what stands near it, and small things, which hold up when you put your nose to them.

**Today:** one sun with one shadow, two fill lights without a source, flat materials, no reflections, no bounced light, no contact shadows.

| Part | What it becomes |
| --- | --- |
| Daylight | Sun and sky through the window and the door, by time of day and weather. It lies on the floor, bounces up the walls and takes on their color |
| Lamps | Each lamp is a real light with a shape, a color and a switch. Dark corners stay dark until you put one there |
| Heat | Hot parts, coils and exhausts glow from their real temperature and warm what is near. Air shimmers above them |
| Screens and cables | A monitor lights the desk and your hands. Light in a cable means data, and falls on the floor under it |
| The model | The glass block shines by its real size and load: the brightest thing in the room, and it grows |
| Shadows | Soft and wider with distance, and a dark line where a thing touches the floor, so that nothing floats |
| Reflections | Glass, steel, enamel and wet concrete show the room around them |
| Materials | Painted steel with worn edges, brushed aluminum, oak, cardboard, rubber, dust, scratches, fingerprints, printed labels. Each has its own surface, not only its own color |
| Models | Every one of the 42 parts and 8 machines gets its own shape with bevels, screws, ports and stickers. A better tier is recognized without reading |
| Air | Dust in the light, haze in cold aisles, breath in the cold room, steam at the coolers |
| Small things | Outlet frames, screw heads, plug collars, cable clips, labels, switch lamps, vents: modelled where the hand gets close, simpler from afar |
| Damage | Dents, burn marks, dust and cable mess come from what really happened |
| Camera | Slight depth of field when you lean in, gentle exposure when you come from the dark into the light |
| Each era | A light of its own: warm garage, white closet, blue-white hall, wet green campus, reactor glow, hard sun in orbit |

**It stays a daylight game.** Light always has a source you can point at. No neon room, no glow as decoration, no purple.

**How, in WebGL2 without ray tracing**

1. **The room itself** (walls, floor, ceiling) gets bounced light that is worked out ahead of time, per area and per time of day, and blended.
2. **Things that can be moved** cannot have baked light: everything is movable. They take it from a grid of light probes in the room, plus a contact shadow of their own. Probes near a moved lamp or machine are refreshed one after another, never all at once.
3. **Reflections** come from one picture of the room, taken again when something large moved, and only while nobody would notice.
4. **On the strong steps only:** screen-space shading in corners, soft bloom on real sources, depth of field, haze.
5. **The governor decides**, never the player. The lightest step keeps the bounced light of the room, the probes and the contact shadows: that is what makes it look right.

**It must not cost frame rate.** Measured before and after on the same machine: 60 fps at 1080p on a laptop without a gaming card, at most 150 draw calls and 500K triangles, first load under 30 MB. Nothing is created per frame, nothing flickers, resolution is never lowered to pay for it. A phone draws less, but shows the same things.

- [ ] Dutch picks one or two pictures of games whose light he likes: they are the goal for the first room.
- [ ] Light first: one room, one lamp, one outlet with a plug in it, one bench, old and new side by side. Dutch looks at it before anything else is made.
- [ ] Materials and the room
- [ ] The 42 parts and 8 machines
- [ ] Heat, screens, the model, air and damage
- [ ] The light of each era, as the era is built
- [ ] Pictures of every area on desktop and phone: ten weakest things, fix the worst three, take them again

## Quality rules from the prompt pack (Dec 29, 2026)

Taken from Dutch's 330 phrases, kept whole in [`prompt-phrases.md`](prompt-phrases.md). These hold for every feature below. Where the pack is older than this plan, this plan wins; the differences are at the top of that file.

**Before building:** say which problem of the player it solves, which decision it makes possible and how it ties into the loop. Small and finished beats large and half done.

| Topic | What it has to do |
| --- | --- |
| Loop | One clear goal that is almost in reach, and more than one useful thing to do when money is short. No waiting without a choice |
| Bench | A wrong part says exactly why it does not fit. A mistake costs little. Later builds are quicker, the hands-on way stays |
| Boxes | The label tells what is in it, how heavy and how fragile. Nothing clips through a wall, nothing is lost or doubled. A calmer way of handling on slow devices |
| Hardware | Every part has a job and a trade-off. No upgrade that never pays off, none that beats all others. Compare before buying |
| Power, cooling, network | Capacity, draw and faults can be seen and traced. A warning always comes before damage |
| Training | Every step has a purpose, a cost, a risk and a result. A model that does not fit in memory offers ways out |
| Contracts | Workload, deadline, pay and risk are known before you accept. Money can be traced to where it came from |
| Economy | Every change states the old number, the new one and what the simulator says. No `NaN`, no overflow. Offline follows the same rules as live |
| Automation | Obeys a budget and priorities, says what it did and what it skipped, can be paused. Never spends everything |
| Eras | A new problem each time, not only larger numbers. A reset says what is lost and what is kept |
| Skill tree | Branches are ways to play. Every tile can be reached, every keystone costs something |
| Tutorial and help | One idea at a time, robust when somebody goes his own way, can be looked at again |
| Saves | Three slots that never touch each other. Export and import bring everything back. A broken file never replaces a good one. Two tabs and a changed clock cannot double or destroy anything |
| Trophies | Conditions read the state of the game, not a click. One that waits for a later feature stays locked |
| Sound | Levels for room, effects and music. Three to six variants for what repeats. The game can be understood without it |

**Before saying "done":** compare with this plan line by line, play it as somebody who has never seen it, check mouse, finger, keys and pad, sound off and reduced motion, a save from the release before, and ten minutes of play for memory. Say what passed, what failed and what was not checked.

- [ ] **Audit of 0.1 against the pack:** go through all 330 phrases, list what is missing by weight, and let Dutch pick before anything is changed. Known already: contracts and purchases do not show enough before you say yes, two tabs with the same slot were never tested, and there are no separate sound levels for this game that we have checked.

## Build plan and performance

**Fits the [Zuno repo](https://github.com/WorkableProjects/Zuno):** React, TypeScript, three.js in `src/games/coldaisle/`, with `sim/`, `field3d/` and `ui/`. The sim is seeded, ticks 10 times a second and follows Zuno’s math rules. Three save slots with export. Trophies go in `trophyData.ts`. Jolt drives the boxes (planned). No subagents unless you ask.

**Performance budget** (targets, not measured)

- Browser only: static files on Zuno, WebGL2, no game server, no install.
- 60 fps at 1080p on a laptop without a gaming GPU. Phones supported with simpler scenes.
- At most 150 draw calls and 500K triangles. Only the current scale is drawn in detail.
- One instanced mesh per hardware type. Fleets are simulated as groups, never one by one.
- The sim runs in a Web Worker and catches up after a background tab sleeps.
- First load under 30 MB; later eras download when needed.
- Saves stay in the browser, in three slots with file export. Numbers past 1e308 need a big number type.
- Flat memory over a 10 minute run.

**Phases** (each ends at a gate; a failed gate means redo)

| Release | Phase | Build | Gate | Done |
| --- | --- | --- | --- | --- |
| 0.1 | Grey slice | Server building, one limit, first contract | Building is fun for 10 minutes with plain boxes | Built. Gate open: nobody has judged the ten minutes yet |
| 0.2 | Economy and the workshop | All limits, II, full simulator, offline. Boxes with physics, build mode, the first three areas, power and network steps 1 and 2 with working outlets, strips and plugs, the first rack, the ranking with the first 40 competitors. Audit against the prompt pack. The first room in the new light; home and save slots | Simulated curve has no long dead stretch | Partly: all limits, II and offline are in; the simulated curve is open after era 2 |
| 0.3 | First act | **Graphics overhaul and UI revamp** for everything up to era 3, parts, blueprints, sound, the start-up menu of a machine, a desk computer with installable programs | Passes the slop review at full size, and keeps 60 fps on your machine | Partly: art and sound of eras 1 and 2 |
| 0.5 | Growth | In the new look from the start: eras 4 to 6, model skills, skill tree, :imageGen: | Each skill is clear without text | The inline icons only |
| 0.7 | Scale | In the new look from the start: eras 7 to 9, fleets, agents, Relaunch | Frame times measured on your machine | No |
| 0.9 | Beyond | Orbit, Moon, sun ring, Paradigm Shift, the last competitor and the ending | A scripted save reaches the end | No |
| 1.0 | Completion | 200 trophies, secrets, missables, polish | Every trophy proven reachable | Trophies are written and drawn; most cannot be earned yet |

**Review after every step**

1. Screenshot every era on desktop, phone landscape and phone portrait.
2. Look at them full size and list the ten weakest things.
3. Fix the worst three.
4. Take the same shots again. Revert if it is not better.

Typecheck and the few relevant tests run locally; CI runs the rest. Nothing merges before 1.0, and then only with your OK.

## Still needed from you

- [x] Attach the skill tree design.
- [x] Screenshots of PC Simulator (power, rack, start-up menu, desk computer, hall).
- [ ] A short recording of its boxes, moving things and expanding.
- [x] "Heavily radiated" means: put the weight on graphics.
- [ ] One or two pictures of games whose light you like (Dutch looks for them).
- [ ] May competitors sabotage, or only take customers and money?
- [ ] Check the list of areas and their order.
- [ ] Keep the name Cold Aisle, or pick another.
- [ ] Confirm what `:imageGen:` should do, if it is not the inline icon described above.
