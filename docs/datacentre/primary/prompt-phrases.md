> **How this file is used.** Dutch's prompt pack, added Dec 29, 2026, unchanged below. What follows from it for the game is in
> `Zuno Datacentre game plan.md` ("Quality rules from the prompt pack"). The plan wins where the two differ:
>
> - Phrase 181: the skill tree is no placeholder any more. Dutch's design is in the plan.
> - Phrases 32, 206: the room is walked through in first person. The tilted view from above is for planning.
> - Phrase 212 holds together with the graphics overhaul: more light, always from a source you can see.
> - The 100 competitors, the 12 areas and "everything can be moved" are newer than the pack and are not in it.

# Claude Prompt Phrases — Cold Aisle (Zuno Datacentre Game)

**Target:** [WorkableProjects/Zuno PR #84 — Cold Aisle 0.1](https://github.com/WorkableProjects/Zuno/pull/84)  
**Source of truth:** `docs/datacentre/Zuno Datacentre game plan.md`  
**Important:** PR #84 is a draft and must not be merged before Zuno 1.0. Treat the plan's Dec. 29, 2026 status section and “The loop, as Dutch wants it” as authoritative over older conflicting sections. Release 0.1 currently covers the old computer through the Garage / Eras 1–2. This pack is prompts to improve the game, not permission to ignore scope, replace the architecture, or silently change design decisions.

Use these as individual instructions, review prompts, or paste several together into Claude Code. For larger tasks, ask Claude to inspect the repository and plan first, identify the relevant files, make a small implementation plan, then implement and verify. Keep changes incremental and report what was actually tested.

## 1. Product vision and design discipline

1. “Read the entire Cold Aisle game plan before changing code; summarize the intended player fantasy, core loop, constraints, current release state, and next milestone.”
2. “Resolve conflicting sections of the plan by following the latest dated decisions and explicitly list any ambiguity instead of guessing.”
3. “Make every feature reinforce the hands-on datacentre tycoon fantasy: physically acquire, unpack, assemble, connect, power, train, deploy, and operate.”
4. “Do not turn Cold Aisle into a generic idle game with menus replacing the physical work; preserve meaningful hands-on actions.”
5. “Keep the game original: use genre references for broad inspiration, never copy another game's names, art, layout, progression, or content.”
6. “Before implementing a feature, explain what player problem it solves, what decision it creates, and how it connects to the loop.”
7. “Prefer a small, coherent, polished feature over a large half-finished feature surface.”
8. “Keep the 0.1 playable slice stable while planning future eras; do not sneak unreleased systems into the current milestone.”
9. “Mark planned, implemented, partially implemented, and verified features separately in the plan and release notes.”
10. “Do not claim a feature works unless you can point to its implementation and a test or reproducible manual check.”
11. “When the plan is underspecified, propose options with trade-offs and ask Dutch/Caden before committing to a major design choice.”
12. “Preserve the game’s dry, grounded technical humor and believable workshop atmosphere without making every interaction a joke.”
13. “Make the game understandable to a player who has never built a server or trained a model.”
14. “Ensure every new mechanic has a visible purpose, a useful feedback loop, and a reason to revisit it.”
15. “Audit the feature against the plan, current code, release scope, and platform requirements before declaring it complete.”

## 2. Core loop and pacing

16. “Make the moment-to-moment loop legible: earn, order hardware, receive a crate, unpack, build or upgrade, connect power/network, train, serve customers, and reinvest.”
17. “Ensure each early turn creates one clear near-term goal the player almost—but not quite—can afford.”
18. “Make the first session fast and tactile, then let later decisions become deeper without making every action slower.”
19. “Remove dead stretches where the player waits without a useful choice, interaction, milestone, or explanation.”
20. “Give the player multiple productive options when short on money: improve an existing machine, fulfil a small job, research, reorganize, or save for a bigger purchase.”
21. “Balance active play and idle income so automation is a reward for building a good operation, not a substitute for the game.”
22. “Make progress feel earned through better physical infrastructure and better models, not arbitrary multipliers alone.”
23. “Give each new era a new operational challenge, not merely larger prices and bigger numbers.”
24. “Make upgrades change how the player operates or plans, not only increase a stat by a percentage.”
25. “Use a clear chain of prerequisites so players understand why a new capability is locked.”
26. “Keep the first ten minutes fun and testable by a fresh player, not just by the developer who knows the systems.”
27. “Add a pacing audit that charts unlocks, costs, wait times, decisions, and likely player bottlenecks.”
28. “Make a stalled player’s next best action discoverable without a giant tutorial overlay.”
29. “Ensure the game remains satisfying when played in short sessions and when returning after a break.”
30. “Build a progression review that checks whether every milestone changes the player’s options in a meaningful way.”

## 3. Room, camera, movement, and spatial play

31. “Make the room feel like a real small workshop with readable scale, purposeful clutter, and clear walkable space.”
32. “Keep the top-down/tilt view readable while preserving the feeling of being in a physical place.”
33. “Tune camera orbit, zoom, pan, and follow behavior so the player can inspect equipment without losing orientation.”
34. “Prevent camera movement from fighting character movement, object selection, or interface gestures.”
35. “Make walking to an interactable feel responsive and reliable with mouse, touch, keyboard, and controller.”
36. “Give interactable objects clear proximity, focus, and selection feedback without covering the scene in labels.”
37. “Make the Bench interaction consistently move the player to the bench and seat them before opening the computer interface.”
38. “Ensure the computer desk icons remain aligned in a single column at supported viewport sizes.”
39. “Design a useful room-list fallback for devices without WebGL2, preserving the same actions and progression.”
40. “Make the fallback mode feel intentionally designed rather than like a debug menu or broken 3D scene.”
41. “Prevent entering the room too early from overwriting or starting a game in save slot 1.”
42. “Add safe handling for blocked movement, unreachable targets, room transitions, and interrupted interaction animations.”
43. “Make touch movement and selection comfortable without tiny hit targets or accidental double actions.”
44. “Ensure controller focus has a visible destination and never disappears behind a panel.”
45. “Test room navigation with a long play session and a large number of placed objects for input and performance regressions.”

## 4. Hands-on server assembly

46. “Make server assembly feel like a sequence of physical jobs, not a form where the player clicks ‘Build.’”
47. “Preserve the current 13-step assembly flow and verify every step has a clear start, action, result, and next instruction.”
48. “Make carrying a component to its slot feel physical while keeping the action quick and accessible.”
49. “Make thermal paste application tactile, readable, and forgiving enough to be enjoyable rather than tedious.”
50. “Make plugging cables in one by one communicate the correct connection and the consequences of a mistake.”
51. “Give the case lid a satisfying close action with clear visual and audio feedback.”
52. “Make USB boot media insertion and the power-button action feel like a memorable first boot sequence.”
53. “Show correct, incompatible, missing, and damaged components with distinct but restrained feedback.”
54. “Avoid letting assembly animations block the player from understanding the next step.”
55. “Allow the player to recover gracefully from a wrong placement without losing excessive progress.”
56. “Make a successful first boot feel earned with a short, polished sequence and useful status information.”
57. “Make missing-part boot attempts explain what is absent and how to fix it without spoiling every future challenge.”
58. “Keep physical assembly steps consistent with the server’s actual configuration and simulation data.”
59. “Make repeated server builds faster through learned shortcuts or later automation without erasing the original hands-on fantasy.”
60. “Audit all assembly states for softlocks, impossible actions, stale prompts, and inconsistent visual placement.”

## 5. Boxes, deliveries, unpacking, and physics

61. “Make ordered machines, fans, and circuits arrive as crates that visibly exist in the room and become usable only after unpacking.”
62. “Make boxes obey readable, stable physics: fall, slide, stack, and respond to player handling without jitter or chaos.”
63. “Tune object weight and momentum so handling feels physical but does not become frustrating.”
64. “Make a hard drop communicate a risk of damage through clear feedback and fair rules.”
65. “Prevent crates from clipping through floors, walls, racks, players, or one another in normal play.”
66. “Give the player a reliable way to pick up, rotate, move, set down, and inspect a box.”
67. “Make unpacking reveal the actual purchased item and preserve its data, condition, and ownership.”
68. “Give empty boxes a useful recycling action and a small, understandable reward.”
69. “Keep physics deterministic enough for saves, tests, and reliable gameplay outcomes.”
70. “Provide a low-physics or simplified handling mode when device performance or accessibility requires it.”
71. “Make crate labels communicate contents, size, fragility, and destination at a glance.”
72. “Ensure delivery queues, room capacity, and unpacked inventory cannot silently lose or duplicate items.”
73. “Test collisions and interactions with mouse, touch, keyboard, and controller.”
74. “Keep physics effects visually restrained; prioritize readable placement and reliable interaction over spectacle.”
75. “Add debug visualization for crate bounds, collision shapes, weight, and damage events without exposing it to players.”

## 6. Hardware, parts, machines, and compatibility

76. “Review the 42 parts and 8 machine types against the plan; identify missing data, duplicate roles, and unclear upgrade paths.”
77. “Give every part a readable silhouette, label, tier, role, and one gameplay-relevant trade-off.”
78. “Make CPU, memory, storage, accelerators, cooling, power, and networking constraints interact in understandable ways.”
79. “Prevent incompatible parts from being installed and explain the exact compatibility reason.”
80. “Make hardware tiers feel like genuine technological steps instead of simple reskins.”
81. “Make part stats consistent between inventory, assembly UI, room models, and simulation.”
82. “Show the player how a component changes throughput, memory capacity, heat, power draw, reliability, or cost.”
83. “Make used, damaged, counterfeit, or underperforming parts distinguishable when those systems are in scope.”
84. “Avoid presenting fictional game statistics as real-world engineering advice; clearly label the game’s simplified model.”
85. “Make the first hardware set easy to understand, with later parts introducing complexity gradually.”
86. “Give every machine a unique operational purpose and avoid redundant building categories.”
87. “Make machine placement, rack capacity, and service access matter without creating needless grid friction.”
88. “Ensure component upgrades can be compared against the player’s current setup before purchase.”
89. “Add a data integrity test that confirms every defined part has valid icons, descriptions, stats, costs, and unlock references.”
90. “Review hardware progression for dominant choices, useless items, and upgrades that never pay for themselves.”

## 7. Power, cooling, networking, and physical infrastructure

91. “Make power a real system with capacity, draw, distribution, failure modes, and clear player-facing diagnostics.”
92. “Make network connectivity a physical and strategic requirement rather than an invisible checkbox.”
93. “Give cables and fibre readable routes, endpoints, status, and meaningful consequences when disconnected.”
94. “Make heat originate from actual workloads and hardware, then move through cooling systems in a way players can understand.”
95. “Make fan noise, temperature, throttling, and power usage respond to the operation’s actual state.”
96. “Make cooling upgrades offer trade-offs in cost, power, space, maintenance, and reliability.”
97. “Make contained hot/cold aisles visually communicate airflow and efficiency.”
98. “Ensure liquid cooling and immersion systems have distinct setup, maintenance, and risk profiles.”
99. “Make PUE understandable with a concise explanation and a live comparison of facility power versus compute power.”
100. “Make power shortages produce useful warnings and fair consequences before catastrophic failure.”
101. “Make backup power, redundancy, and grid outages create strategic decisions rather than random punishment.”
102. “Make self-generated power unlock gradually and require meaningful land, infrastructure, and upkeep.”
103. “Make renewable, fossil, and reactor options differ in cost, reliability, footprint, and environmental consequences.”
104. “Ensure power and network layouts remain manageable as the room grows into large campuses.”
105. “Test edge cases where a player removes a cable, changes a part, loses power, or moves a machine during active workloads.”

## 8. Training, models, datasets, and deployment

106. “Make model training a sequence of visible, understandable stages: choose size, prepare text, clean data, train, stop, and deploy.”
107. “Give each training stage a clear purpose, progress indicator, cost, risk, and outcome.”
108. “Make data cleaning a hands-on decision with visible quality consequences, not a random minigame.”
109. “Make training duration and completion depend on real hardware capacity, power, heat, and dataset choices.”
110. “Make stopping training manually a strategic decision with clear quality-versus-cost feedback.”
111. “Make deployment a distinct milestone that turns trained capability into customer-facing revenue.”
112. “Show why a model cannot fit in memory and offer understandable paths such as a smaller model or hardware expansion.”
113. “Make quantization or compression trade off memory, cost, speed, and quality in a readable way.”
114. “Make batching, caching, and context length change real workload behavior and customer capacity.”
115. “Make model families and capabilities unlock through progression and research, not through unexplained menu entries.”
116. “Ensure the game’s model quality metric (II) has a clear definition, sensible range, and consistent impact.”
117. “Make benchmark results reflect training decisions and hardware rather than arbitrary success rolls.”
118. “Give a model release a satisfying presentation, a useful summary, and a clear next business opportunity.”
119. “Make versioning, model retirement, and replacement create strategic choices without making old work vanish.”
120. “Test training save/resume, manual stop, failure, deploy, and post-deploy earnings as one complete lifecycle.”

## 9. Customers, contracts, demand, and business decisions

121. “Make customers have recognizable needs, budgets, deadlines, quality expectations, and service requirements.”
122. “Make contract offers readable before acceptance, including risk, reward, workload, deadline, and failure conditions.”
123. “Give the player a reason to choose between a safe small contract and a risky high-value one.”
124. “Make customer demand respond to model capability, uptime, price, reputation, and competitor activity.”
125. “Make API request revenue and costs traceable so players understand where their money comes from.”
126. “Make rate limits, dropped requests, and overload visible as operational problems with actionable fixes.”
127. “Make enterprise contracts require meaningful reliability, capacity, and support rather than just a high cash threshold.”
128. “Give contracts varied objectives that encourage different infrastructure and model strategies.”
129. “Make deadline pressure fair: communicate time remaining, required capacity, and likely failure before it is too late.”
130. “Make reputation and customer retention matter over time, but avoid opaque hidden penalties.”
131. “Ensure customer files and private data have clear handling rules and meaningful security consequences.”
132. “Make customer-facing model errors or misleading answers a gameplay consequence with clear context, not a cheap gotcha.”
133. “Make demand forecasts useful enough that a player can act on them and learn from outcomes.”
134. “Review contract rewards and penalties against actual completion time and infrastructure costs.”
135. “Make business progression tell a story of growing from a tiny workshop into a serious compute provider.”

## 10. Economy, incremental scaling, and balance

136. “Run a full economy simulation across all ten eras before promising a total completion time.”
137. “Use the game plan’s repeated-multiplication cost curve consistently and test numeric precision at high ownership counts.”
138. “Verify the planned cost growth, payback curve, output breakpoints, and era bonuses against real simulated play.”
139. “Find long dead stretches, runaway growth, trivial upgrades, and purchases that never become worthwhile.”
140. “Make each economy tuning change measurable: state the old value, new value, expected effect, and simulation result.”
141. “Balance active earnings, passive earnings, contracts, training costs, maintenance, and expansion together.”
142. “Make the player’s scarce resource shift naturally over time: cash, space, power, cooling, network, training capacity, or attention.”
143. “Make output multipliers and large-number notation readable without losing scale or precision.”
144. “Support values beyond JavaScript’s safe integer range using the project’s chosen large-number approach.”
145. “Prevent NaN, Infinity, overflow, underflow, and rounding errors from corrupting saved progress or game state.”
146. “Make costs and earnings deterministic and testable rather than scattered across UI components.”
147. “Show payback time and the main bottleneck when comparing expensive infrastructure purchases.”
148. “Make idle earnings meaningful but bounded by the plan’s 80% efficiency and eight-hour offline cap.”
149. “Test offline progress across clock changes, reloads, multiple tabs, and malformed save timestamps.”
150. “Produce an economy report with progression time, purchase efficiency, bottleneck duration, and player choice diversity.”

## 11. Automation, helpers, blueprints, and scale

151. “Treat automation as a later reward that removes repetitive chores while preserving meaningful planning.”
152. “Make an auto-buyer obey player-defined budgets, priorities, inventory limits, and compatibility rules.”
153. “Make automation status visible and explain every action it takes or skips.”
154. “Make blueprints save a real server or infrastructure design and validate it before mass construction.”
155. “Make blueprint reuse reduce repetitive assembly while retaining costs, delivery, space, and power requirements.”
156. “Make helpers specialize in distinct tasks and require sensible training, pay, or capacity.”
157. “Prevent automation from silently spending all money, creating invalid builds, or locking the player into a bad strategy.”
158. “Make automation setup feel like designing an operation, not toggling every system to ‘on.’”
159. “Scale large fleets as grouped simulation entities rather than simulating every individual machine in full detail.”
160. “Give players useful fleet-level views while preserving the option to inspect individual hardware.”
161. “Make automation progressively unlock from simple purchasing to complete hall operations.”
162. “Test automation against shortages, broken parts, outages, price changes, full inventory, and unavailable prerequisites.”
163. “Make offline automation outcomes match the same rules as live simulation.”
164. “Ensure automation can be paused, inspected, edited, and reset without losing the player’s configuration.”
165. “Keep automation out of 0.1 unless the plan explicitly brings a specific piece into scope.”

## 12. Era progression, land, campuses, and endgame

166. “Make every era feel like a new place with a new scale, visual identity, and operational challenge.”
167. “Build a clear progression from bedroom computer to Garage, Server Closet, Server Room, Colocation Cage, Data Hall, Liquid Campus, Power Plant, World Grid, and Orbit.”
168. “Make new plots and rooms physically expand the world and give the player a visible sense of growth.”
169. “Polish the land-purchase signature moment: wall moves, floor tiles extend, and camera pulls back with controlled timing.”
170. “Make land value reflect location, capacity, power access, network, and expansion opportunity.”
171. “Make multiple campuses introduce logistics and specialization rather than simply multiplying income.”
172. “Give later eras new infrastructure and problems that require the player to revisit earlier systems.”
173. “Make Moon, orbital compute, and solar collector progression feel like earned endgame ambitions.”
174. “Ensure the endgame is a designed experience with goals, choices, and closure—not an endless number counter.”
175. “Make paradigm shifts or resets explain what is lost, what is retained, and why starting over is strategically valuable.”
176. “Make reset rewards open new play styles or decisions instead of only increasing permanent multipliers.”
177. “Check that every era’s unlock requirements, assets, costs, and tutorial text are internally consistent.”
178. “Use staged content loading for later eras while keeping transitions seamless and save-safe.”
179. “Make the player’s first visit to each new area memorable through environmental storytelling and one signature interaction.”
180. “Verify a scripted save can progress from the beginning through every era to the planned ending.”

## 13. Skill tree, research, and player build choices

181. “Treat the current skill tree as a placeholder until Dutch’s actual design is supplied; do not invent a final tree silently.”
182. “When the real tree arrives, document every node, cost, prerequisite, effect, downside, and branch identity.”
183. “Make each skill branch support a distinct play style rather than six versions of generic production bonuses.”
184. “Make keystones powerful, understandable, and accompanied by real trade-offs.”
185. “Make the skill tree navigation work with keyboard, controller, touch, zoom, and search.”
186. “Make node connections and unlock states visually obvious without turning the screen into a glowing neon web.”
187. “Make research points come from clear gameplay actions and communicate their scarcity.”
188. “Make respec rules explicit and preserve the plan’s intended free respec timing.”
189. “Test all prerequisite paths for unreachable nodes, accidental cycles, and invalid costs.”
190. “Balance the tree using build simulations and compare several viable strategies, not one optimal path.”

## 14. Interface, interaction design, and usability

191. “Follow the plan’s single top-line HUD: cash, tokens per second, and the tightest current limit.”
192. “Keep the build tray at the bottom and let the selected building or object open the relevant detailed interface.”
193. “Avoid a dashboard full of permanent cards; let the room and its objects remain the primary interface.”
194. “Use consistent interaction patterns for inspect, buy, move, build, upgrade, connect, and configure.”
195. “Make the most important action on each screen obvious while keeping secondary options discoverable.”
196. “Show disabled actions with a concise reason and a path to satisfy the requirement.”
197. “Make tooltips concise, useful, and keyboard/controller accessible; do not rely on hover alone.”
198. “Make text, numbers, labels, and icons readable at desktop, phone portrait, phone landscape, and TV distance.”
199. “Use the six Zuno themes correctly and preserve the game’s visual identity inside each one.”
200. “Respect reduced-motion settings and make every critical action understandable without animation.”
201. “Make everyday transitions finish quickly and reserve longer animation for major milestones.”
202. “Make error, success, warning, locked, selected, active, and unavailable states visually distinct.”
203. “Avoid identical rounded cards, decorative purple gradients, gratuitous glows, and emoji-as-icons as prohibited by the plan.”
204. “Use the plan’s daylight diorama palette, material language, and typography consistently.”
205. “Audit the UI for excessive clicks, hidden information, awkward back navigation, and accidental destructive actions.”

## 15. Visual art, animation, and atmosphere

206. “Make the art feel like a daylight physical diorama with tilt camera, readable hardware, worn edges, labels, and visible cable runs.”
207. “Use floor #DCE3E6, ink #15222B, cold #2F7FD1, hot #E4572E, and copper #B8743A as the intended palette unless the plan changes.”
208. “Use Saira for headings and numbers and Figtree for body text, matching the project’s existing font setup.”
209. “Make each hardware family identifiable by silhouette, material, proportions, and restrained color coding.”
210. “Use light along a cable only when it communicates real data flow or operational state.”
211. “Make environmental details tell the story of a growing business without cluttering interaction space.”
212. “Keep the workshop bright, grounded, and tactile; do not drift into a dark neon server-room aesthetic.”
213. “Give important actions distinct motion language: unpacking, assembly, boot, training, deployment, expansion, and failure.”
214. “Make animations communicate state changes and never conceal a result or block input longer than necessary.”
215. “Review all assets at full resolution and actual gameplay scale; reject blurry, generic, or AI-looking placeholder art.”
216. “Make icons legible in small sizes, high contrast, theme-safe, and consistent in stroke or material style.”
217. “Use visual variation to distinguish machine tiers while preserving a coherent art direction.”
218. “Make damage, heat, overload, and failure visible through believable material and status changes.”
219. “Capture screenshots of every era and viewport, identify the ten weakest visual details, and fix the worst three.”
220. “Compare before-and-after screenshots at the same camera, scale, theme, and viewport; keep only changes that genuinely improve readability or polish.”

## 16. Audio, feedback, and sound accessibility

221. “Use only openly licensed recordings for room ambience and game sound effects, and record every asset in the credits file.”
222. “Make the room bed respond to rack count and heat without becoming loud or monotonous.”
223. “Give relays, latches, floor expansion, assembly, boot, purchases, and trophies distinct audio feedback.”
224. “Use three to six variants for frequently repeated sounds to reduce fatigue.”
225. “Check every audio file for clipping, clicks, abrupt cuts, and loop seams.”
226. “Keep the synthesized UI sound language consistent with the plan’s D-major direction.”
227. “Make audio levels adjustable independently for ambience, effects, and music.”
228. “Ensure the game remains fully understandable with sound muted.”
229. “Avoid audio autoplay issues and handle browser audio activation rules gracefully.”
230. “Test audio behavior on desktop and mobile, including focus loss, pause, resume, and reduced-motion or accessibility settings.”

## 17. Tutorial, onboarding, codex, and help

231. “Keep the 13-step tutorial playable and contextual; teach by doing instead of presenting a wall of instructions.”
232. “Make tutorial instructions short, plain-language, and tied to the exact object or action currently needed.”
233. “Teach one new concept at a time and confirm the player has completed it before introducing the next.”
234. “Allow the player to pause, replay, or review tutorial guidance without resetting progress.”
235. “Make tutorial steps resilient if the player explores, buys something early, or performs actions in a different order.”
236. “Make the in-game codex explain simplified model and infrastructure concepts without pretending the game simulation is real engineering.”
237. “Give each system a short explanation, practical example, and link to the relevant live UI.”
238. “Make help available through context-sensitive hints rather than repeated popups.”
239. “Test onboarding with someone unfamiliar with the game and record where they hesitate or misunderstand.”
240. “Remove tutorial text that explains something the interface already makes obvious, and add text only where the player genuinely needs it.”

## 18. Save data, slots, export, offline progress, and resilience

241. “Audit the three save slots for isolation: creating, loading, deleting, exporting, or importing one slot must never affect another.”
242. “Make save data versioned, validated, and safely migrated when game updates change its schema.”
243. “Make export and import round-trip the complete game state, including room placement, inventory, research, models, contracts, and trophies.”
244. “Reject malformed or incompatible save files with a helpful explanation and preserve the existing valid save.”
245. “Prevent save corruption if the browser closes, reloads, loses focus, or crashes during a write.”
246. “Make offline earnings follow the plan’s 80% rate and eight-hour cap, with a transparent calculation.”
247. “Handle system clock changes and negative elapsed time safely without granting exploitative earnings.”
248. “Prevent multiple tabs from racing over the same slot or duplicating offline earnings.”
249. “Make destructive save actions require clear confirmation and never default to slot 1 unexpectedly.”
250. “Add migration, export/import, empty-slot, full-slot, corrupted-save, and long-idle regression tests.”

## 19. Trophies, secrets, missables, and achievement logic

251. “Treat the 200 trophy list as a data-driven feature and verify every trophy has a unique ID, name, description, tier, and emblem.”
252. “Keep trophy names within Zuno’s 28-character limit and validate the limit automatically.”
253. “Make trophy conditions correspond to actual game state and avoid achievement checks that rely on fragile UI events.”
254. “Ensure trophies waiting for future systems remain locked until those systems exist, rather than awarding impossible or misleading progress.”
255. “Make hidden trophies stay hidden in the player-facing list while still being testable in development.”
256. “Make missable trophies clearly fair in their underlying rules and avoid unknowable one-time failure conditions.”
257. “Test all 200 trophy conditions with controlled game states and document how each is earned.”
258. “Make the platinum condition depend on all other trophies and verify no trophy is unreachable or mutually exclusive without a new save.”
259. “Give each trophy a unique, polished emblem that reads clearly at small size and matches its tier.”
260. “Make trophy unlock feedback celebratory but brief, accessible, and non-disruptive to gameplay.”

## 20. Performance, responsive behavior, and platform integration

261. “Keep Cold Aisle entirely browser-based and compatible with Zuno’s static game delivery and platform architecture.”
262. “Do not assume the game has its own server, account system, or a separate `.zuno.json` format unless the actual platform contract requires it.”
263. “Inspect existing Zuno game registration, save, hosting, and input APIs before creating new infrastructure.”
264. “Keep game-specific code inside the intended `src/games/coldaisle/` structure and respect the existing React and TypeScript patterns.”
265. “Keep simulation logic separate from UI, rendering, input, and persistence so each can be tested independently.”
266. “Run the simulation in a Web Worker where appropriate and define a safe, explicit message contract.”
267. “Target 60 fps at 1080p on a laptop without a gaming GPU and measure rather than assume performance.”
268. “Keep the planned budgets of 150 draw calls and 500K triangles in view; use instancing and level-of-detail where needed.”
269. “Render only the current scale in detail and represent distant fleets as efficient grouped entities.”
270. “Keep first load under the planned 30 MB and load later-era assets only when needed.”
271. “Make phone scenes simpler while preserving the same core actions, data, and progression.”
272. “Test WebGL2 availability, context loss, recovery, resize, orientation changes, and fallback transitions.”
273. “Profile memory during a ten-minute play session and look for leaks, growing arrays, repeated listeners, and retained assets.”
274. “Make the game pause or throttle safely when the browser tab is hidden, then reconcile simulation time on return.”
275. “Use actual measurements from target hardware and browsers before changing performance claims in the plan.”

## 21. Input, accessibility, and device compatibility

276. “Verify mouse, touch, keyboard, and controller can complete every critical gameplay action without an input dead end.”
277. “Make input prompts adapt to the active device and avoid showing keyboard-only instructions to controller players.”
278. “Make keyboard navigation predictable, with visible focus and sensible escape/back behavior.”
279. “Make controller navigation work across room interactions, panels, menus, tutorial, save slots, and confirmation dialogs.”
280. “Use generous touch targets and avoid hover-dependent actions on phones.”
281. “Support reduced motion, readable contrast, scalable text, and non-color-only status communication.”
282. “Make important status information available to assistive technologies with meaningful labels and live updates.”
283. “Avoid rapid repeated input causing duplicated purchases, repeated assembly steps, or unintended destructive actions.”
284. “Test input transitions when a panel opens, the player sits at the bench, the room changes, or a modal closes.”
285. “Create a device compatibility matrix and record actual results for Chrome, Safari, Firefox, desktop, and phone.”

## 22. Testing, debugging, and quality gates

286. “Before changing code, inspect the relevant implementation, tests, and plan sections; do not invent file names or APIs.”
287. “Add focused unit tests for simulation rules, costs, compatibility, training, contracts, and save migrations.”
288. “Add integration tests for complete player workflows rather than only testing isolated buttons.”
289. “Add deterministic seeded tests so economy and physics-adjacent logic can be reproduced.”
290. “Test edge cases: zero money, full inventory, no power, no network, overheating, damaged parts, impossible model size, and expired contracts.”
291. “Run typecheck, production build, relevant Cold Aisle tests, and browser checks after each meaningful change.”
292. “Report exactly which checks passed, failed, were skipped, or could not be run.”
293. “Do not say ‘fully tested’ when only a typecheck or one browser run was performed.”
294. “Add a debug mode for simulation state, bottlenecks, object bounds, save version, and event history.”
295. “Make bugs easy to reproduce with seed, save export, current era, and a concise sequence of actions.”
296. “Use a regression checklist after changes to room interaction, save data, economy, input, or simulation timing.”
297. “Test full server construction in Chromium with mouse, touch, and keyboard, and add controller checks when hardware is available.”
298. “Explicitly track untested real-GPU frame rate, real-phone behavior, Safari, Firefox, controller hardware, and sound-by-ear until checked.”
299. “Make the ten-minute fun test with a fresh player the release gate for 0.1; developer familiarity does not count as proof.”
300. “Before calling a phase complete, verify its gate from the plan and list evidence for each requirement.”

## 23. Claude Code workflow and implementation quality

301. “Work in small, reviewable slices; avoid changing hundreds of files for a feature that can be implemented locally.”
302. “Before a broad refactor, show the intended architecture, files affected, migration plan, and risks.”
303. “Prefer existing project utilities and conventions over introducing a new library or framework.”
304. “Do not add dependencies without explaining bundle size, maintenance, browser support, and why existing code is insufficient.”
305. “Keep simulation rules in pure functions or explicit services wherever possible; do not hide game logic inside React components.”
306. “Use clear types for hardware, buildings, contracts, models, save data, and simulation events; avoid broad `any` types.”
307. “Make data tables the source of truth for content and derive UI presentation from them.”
308. “Avoid duplicated constants for costs, stats, limits, unlocks, and trophy conditions.”
309. “Do not silently rewrite unrelated game systems, Zuno platform systems, release notes, or design decisions.”
310. “After implementation, summarize changed files, behavior, tests, known limitations, and the next smallest useful task.”
311. “If a task fails three rounds in the same area, stop, explain the blockers, and ask Dutch rather than endlessly retrying.”
312. “Do not merge PR #84; it must remain a draft until Zuno 1.0 is complete and the owner approves.”
313. “Use the game plan as the source of truth and update it only when the implementation or a confirmed design decision genuinely changes.”
314. “Keep release notes honest: describe player-visible changes, unfinished systems, and compatibility risks.”
315. “Finish with a concise quality review: correctness, gameplay feel, visual polish, accessibility, performance, platform fit, and test evidence.”

## 24. Review prompts for recurring polish passes

316. “Play this feature as a first-time player and list every moment where the next action, result, or reason is unclear.”
317. “Review this screen at actual gameplay size; identify visual hierarchy problems, cramped text, low contrast, and unnecessary decoration.”
318. “Find every place this feature gives feedback too late, too vaguely, or only through color.”
319. “Identify the three most frustrating repeated actions and improve them without removing the hands-on character.”
320. “Look for ways the player can accidentally lose progress, spend money, break hardware, or miss a milestone without fair warning.”
321. “Check whether this mechanic creates a meaningful choice or whether one option dominates every other option.”
322. “Find all places where UI text, simulation values, save data, and visual models could disagree.”
323. “Look for performance costs that grow with the number of machines, crates, cables, effects, or events.”
324. “Review this implementation for maintainability: clear boundaries, reusable logic, explicit state transitions, and testable behavior.”
325. “Compare this implementation to the plan line by line and report missing, partial, contradictory, or unverified requirements.”
326. “Make a before/after capture and judge the change at full size; revert cosmetic changes that do not materially improve the game.”
327. “Test this feature with a save from the previous release and confirm migration and behavior remain correct.”
328. “Check that the feature remains useful with sound off, reduced motion, keyboard-only input, touch input, and controller input.”
329. “Find the smallest next improvement that increases player clarity, tactile satisfaction, or strategic depth without expanding scope.”
330. “Give me an honest ship/no-ship verdict against the milestone gate, with concrete evidence and the remaining blockers.”

---

## Suggested master prompt

> Read `docs/datacentre/Zuno Datacentre game plan.md` completely and inspect the current Cold Aisle implementation in PR #84. Treat the newest dated decisions and “The loop, as Dutch wants it” as authoritative. The game is a hands-on, browser-based datacentre tycoon: physical crates, unpacking, server assembly, power/network/cooling, model training, customer contracts, and progressive automation. Keep it original, tactile, readable, daylight-diorama art directed, and consistent with Zuno’s platform architecture. Do not merge the draft PR or silently change scope. First identify the relevant code, the exact plan requirements, and the smallest useful implementation slice. Then implement it with tests, run typecheck/build/relevant browser checks, and report changed files, verified behavior, untested areas, and the next gate. Avoid generic idle-game menus, decorative neon/glow, emoji icons, identical rounded cards, speculative features, and unsupported claims of completion.

## Best way to use the pack

- **One phrase at a time:** best for targeted polish or debugging.
- **A themed group:** paste 5–15 phrases from one section for a focused feature pass.
- **Master prompt + phrases:** use the master prompt to set project context, then add a few relevant phrases.
- **Audit mode:** ask Claude to evaluate the current implementation against phrases first, return findings ranked by severity, and wait for approval before modifying files.
