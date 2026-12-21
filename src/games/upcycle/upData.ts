/**
 * UPCYCLE static tables (docs/upcycle/PLAN.md §5, §6, §8, Appendix B).
 * Every id here is permanent once shipped. Retired ids go in RETIRED_IDS, never deleted silently.
 * Numbers that drive the economy are derived in upEconomy.ts from ACTS[].band; nothing here is a typed price.
 */

export type ResourceId =
  | "coins" | "scrap" | "compost" | "pulp" | "copper" | "ingots" | "helium3"
  | "freight" | "attention" | "engagement" | "mass" | "equity" | "constellationPoints";

export type Archetype =
  | "scatter_tap" | "sweep_drag" | "timing_band" | "hold_in_zone" | "sort_queue"
  | "scratch_reveal" | "ratio_dial" | "stage_build" | "market_exit" | "special";

export interface ActDef {
  n: number;
  name: string;
  /** Floor income in $/s for the whole cleared Act: [start, end] (§19 decision 3). */
  band: [number, number];
  bandLabel: string;
  palette: { accent: string; ink: string };
  system: string;
  pacingMin: [number, number];
}

export const ACTS: readonly ActDef[] = [
  { n: 1, name: "Street Hustle", band: [0.01, 250], bandLabel: "$0.01 → $250/s", palette: { accent: "#C8955A", ink: "#5B6670" }, system: "Appraisal scratch-offs", pacingMin: [10, 15] },
  { n: 2, name: "Curbside & Yard", band: [250, 1e4], bandLabel: "$250 → $10K/s", palette: { accent: "#C99A3B", ink: "#9A4A2A" }, system: "Compost and pulp feeds", pacingMin: [20, 30] },
  { n: 3, name: "The Salvage Yard", band: [1e4, 5e5], bandLabel: "$10K → $500K/s", palette: { accent: "#E38B2C", ink: "#2E2B2A" }, system: "Alloy Heat Band", pacingMin: [35, 45] },
  { n: 4, name: "Micro-Manufacturing", band: [5e5, 2.5e7], bandLabel: "$500K → $25M/s", palette: { accent: "#3FD6E0", ink: "#5E6B75" }, system: "Hype Ticker", pacingMin: [50, 70] },
  { n: 5, name: "Heavy Industry", band: [2.5e7, 1e9], bandLabel: "$25M → $1B/s", palette: { accent: "#A6D63A", ink: "#3B4048" }, system: "Power grid and freight routes", pacingMin: [80, 100] },
  { n: 6, name: "Tech & Attention", band: [1e9, 1e11], bandLabel: "$1B → $100B/s", palette: { accent: "#6B5CFF", ink: "#F2F3F7" }, system: "Cross-Act retroactive multipliers", pacingMin: [75, 95] },
  { n: 7, name: "High Finance", band: [1e11, 5e13], bandLabel: "$100B → $50T/s", palette: { accent: "#2FA36B", ink: "#6B2E22" }, system: "Market bubble and Liquidate", pacingMin: [115, 140] },
  { n: 8, name: "Planetary Engineering", band: [5e13, 1e16], bandLabel: "$50T → $10Qa/s", palette: { accent: "#E0402F", ink: "#17131A" }, system: "Staged megastructure builds", pacingMin: [160, 200] },
  { n: 9, name: "Solar Megastructures", band: [1e16, 1e23], bandLabel: "$10Qa → $100Sx/s", palette: { accent: "#D94BE0", ink: "#C9CED6" }, system: "Orbital mechanics (light)", pacingMin: [240, 300] },
  { n: 10, name: "Cosmic Equity", band: [1e23, 1e26], bandLabel: "$100Sx → $10^26/s", palette: { accent: "#E8C25A", ink: "#08070C" }, system: "Gravity-well compression", pacingMin: [420, 600] },
];

export interface IndustryDef {
  id: string;
  /** Global index 1..50. */
  g: number;
  act: number;
  /** Position in the Act, 1..5. */
  i: number;
  name: string;
  archetype: Archetype;
  /** Unlock animation tier (§10.3). */
  tier: 1 | 2 | 3 | 4;
  /** A side resource this floor produces (one unit per owned per second). */
  produces?: ResourceId;
  mechanic: string;
}

type Row = [string, string, Archetype, string, ResourceId?];

// [id suffix, name, archetype, mechanic, resource]
const ROWS: Row[] = [
  ["soda_cans", "Soda Can Collecting", "scatter_tap", "Tap cans scattered across alley tiles; crushed cans pay in cents.", "scrap"],
  ["stray_coins", "Stray Coin Sweeping", "sweep_drag", "Drag a broom over the drain grate; a rare penny glints."],
  ["cardboard", "Cardboard Bundling", "sort_queue", "Drop boxes into a baler; wet boxes weigh more."],
  ["gum_scraping", "Gum Scraping & Resale", "sweep_drag", "Scrape gum off the pavement; rare flavours sell higher."],
  ["pawn_drops", "Lost-Item Pawn Drops", "scratch_reveal", "Pawn-shop scratch-off appraisal; every item is rolled."],
  ["lawn_clippings", "Lawn Clippings", "sweep_drag", "Sweep mower lanes; clippings feed the compost bin.", "compost"],
  ["junk_mail", "Junk Mail Pulping", "sweep_drag", "Shred-and-sort timing; pulp fills the slurry tanks.", "pulp"],
  ["garage_sale", "Garage Sale Flipping", "market_exit", "Haggle meter: sell at the right moment before the buyer walks."],
  ["pallet_wood", "Pallet Wood Chopping", "timing_band", "Axe timing on the grain line; clean splits make planks."],
  ["copper_wire", "Copper Wire Stripping", "timing_band", "Strip-speed rhythm; copper pushes the price tick.", "copper"],
  ["appliance_smashing", "Appliance Smashing", "sort_queue", "Mallet hits with hit-stop; parts fall into bins by type."],
  ["pcb_desoldering", "E-Waste PCB Desoldering", "hold_in_zone", "Heat-gun temperature band; overheating burns the board."],
  ["battery_reclamation", "Battery Reclamation", "sort_queue", "Charge-balance sorting; leaking cells cost a little."],
  ["car_crushing", "Junker Car Crushing", "timing_band", "Press cycle; stacked cubes raise the pressure bonus."],
  ["ingot_smelting", "Scrap Ingot Smelting", "hold_in_zone", "Keep the furnace in the green band for purer ingots.", "ingots"],
  ["rubber_duck", "Rubber Duck Molding", "scatter_tap", "Mould cycles; overflowing duck piles."],
  ["fidget_spinner", "Fidget Spinner Stamping", "timing_band", "Stamp press; a Hype surge boosts all stamps."],
  ["box_folding", "Box Folding", "sort_queue", "Conveyor sequencing; folding streaks multiply output."],
  ["neon_sign", "Neon Sign Bending", "scatter_tap", "Bend tolerance; each letter lights a tube."],
  ["novelty_merch", "Novelty Merch Assembly", "sort_queue", "Kit assembly to fill Hype orders."],
  ["concrete_batching", "Concrete Batching", "stage_build", "Mix in stages; a wrong order spoils the batch."],
  ["steel_beam", "Steel Beam Rolling", "timing_band", "Roller passes; beams sell by tonnage."],
  ["petrochemical", "Petrochemical Cracking", "hold_in_zone", "Pressure–temperature band; fractions sort into tiers."],
  ["diesel_generators", "Diesel Generator Farms", "ratio_dial", "Power grid: generators must match the floors' demand."],
  ["freight_ports", "Automated Freight Ports", "stage_build", "Route planner; routes boost every unlocked Act.", "freight"],
  ["phone_refurb", "Phone Refurbishing", "sort_queue", "Screen and battery tests; a pass is a clean sale."],
  ["wafer_etching", "Wafer Etching", "ratio_dial", "Mask alignment; a yield meter sets the output."],
  ["algorithm_slop", "Algorithm Slop", "sort_queue", "A content queue; engagement feeds Ad-Tech.", "engagement"],
  ["adtech_attention", "Ad-Tech Attention Mining", "sort_queue", "Attention meter; feeds the Act 4 duck floor.", "attention"],
  ["cloud_racks", "Cloud Server Racks", "ratio_dial", "Rack balancing; uptime tiers set the rate."],
  ["penny_stock", "Penny-Stock Boiler Room", "market_exit", "Pump the hype cycle, then exit."],
  ["mortgage_stamping", "Mortgage Stamping", "timing_band", "Stamp tranches; each rating sets its payout."],
  ["bond_shredding", "High-Frequency Bond Shredding", "timing_band", "Micro-trade ticks; latency widens the window."],
  ["hostile_buyouts", "Hostile Buyouts", "market_exit", "A takeover bid meter; time the buyout."],
  ["sovereign_derivatives", "Sovereign Derivatives", "market_exit", "Layered options; where the bubble peaks."],
  ["diamond_bore", "Deep-Crust Diamond Bore", "hold_in_zone", "Drill depth in stages; vent the core heat."],
  ["desalination", "Oceanic Desalination", "hold_in_zone", "Membrane stacks; freshwater unlocks bonuses."],
  ["geothermal_taps", "Geothermal Mantle Taps", "hold_in_zone", "Valve pressure; too much trips a shutdown."],
  ["weather_futures", "Weather Futures", "scratch_reveal", "Forecast bets; storms are volatility events."],
  ["space_elevator", "Space Elevator", "stage_build", "Tether segments built one by one up the screen."],
  ["lunar_helium3", "Lunar Helium-3", "sweep_drag", "Rover path on a lunar map; He-3 fuels Act 9.", "helium3"],
  ["asteroid_towing", "Asteroid Belt Towing", "hold_in_zone", "Tow-line tension; catch rocks at the right angle."],
  ["satellite_herding", "Dead Satellite Herding", "sweep_drag", "Orbital nudges into collector orbits."],
  ["ringworld_forging", "Ringworld Forging", "stage_build", "Ring segments built and joined."],
  ["dyson_mirrors", "Dyson Swarm Mirrors", "stage_build", "Each placed mirror adds sunlight income."],
  ["solar_flare", "Solar Flare Harvesting", "timing_band", "Flare timing; chained flares combo."],
  ["dark_matter", "Dark-Matter Futures", "scratch_reveal", "Bets on unseen mass; the odds are visible."],
  ["hawking_arbitrage", "Hawking Arbitrage", "market_exit", "Radiation bets against an evaporation timer."],
  ["timeline_patents", "Timeline Patent Licensing", "sort_queue", "Licences multiply earlier Acts."],
  ["universal_liquidation", "Universal Liquidation", "special", "Compress the universe into one Pure Equity cube."],
];

const tierOf = (g: number): 1 | 2 | 3 | 4 => (g <= 10 ? 1 : g <= 25 ? 2 : g <= 40 ? 3 : 4);
const pad = (g: number) => String(g).padStart(2, "0");

export const INDUSTRIES: readonly IndustryDef[] = ROWS.map(([suffix, name, archetype, mechanic, produces], k) => {
  const g = k + 1;
  const act = Math.ceil(g / 5);
  return { id: `ind_${pad(g)}_${suffix}`, g, act, i: g - 5 * (act - 1), name, archetype, tier: tierOf(g), mechanic, ...(produces ? { produces } : {}) };
});

export const INDUSTRY_BY_ID: ReadonlyMap<string, IndustryDef> = new Map(INDUSTRIES.map((d) => [d.id, d]));
export const industryAt = (g: number): IndustryDef => INDUSTRIES[g - 1];
export const industriesOfAct = (act: number): IndustryDef[] => INDUSTRIES.filter((d) => d.act === act);
export const FINALE_ID = INDUSTRIES[49].id;
/** Every floor that is bought and automated (1..49). Industry 50 is the finale, not a floor. */
export const FLOORS: readonly IndustryDef[] = INDUSTRIES.slice(0, 49);

/** Minigame archetype parameters (Appendix B). */
export const ARCHETYPES: Record<Archetype, { cooldownS: number; streakWindowS: number | null; label: string }> = {
  scatter_tap: { cooldownS: 0.1, streakWindowS: 2.5, label: "Tap targets" },
  sweep_drag: { cooldownS: 0, streakWindowS: 2.5, label: "Sweep" },
  timing_band: { cooldownS: 0.6, streakWindowS: 3, label: "Strike in the window" },
  hold_in_zone: { cooldownS: 0, streakWindowS: 3, label: "Hold in the band" },
  sort_queue: { cooldownS: 0.4, streakWindowS: 3, label: "Route to bins" },
  scratch_reveal: { cooldownS: 1.5, streakWindowS: null, label: "Reveal" },
  ratio_dial: { cooldownS: 1, streakWindowS: 4, label: "Set the dial" },
  stage_build: { cooldownS: 1, streakWindowS: 4, label: "Place stages" },
  market_exit: { cooldownS: 2, streakWindowS: null, label: "Choose the exit" },
  special: { cooldownS: 0, streakWindowS: null, label: "Finale" },
};

/** The eight manual tools (§8.2, §19 decision 5). */
export const TOOLS = [
  { id: "tool_tongs", name: "Tongs", act: 1, role: "Pick up single items" },
  { id: "tool_broom", name: "Broom", act: 1, role: "Sweep" },
  { id: "tool_putty_knife", name: "Putty Knife", act: 1, role: "Scrape" },
  { id: "tool_mallet", name: "Mallet", act: 3, role: "Heavy hits with hit-stop" },
  { id: "tool_stamp", name: "Stamp", act: 4, role: "Stamp runs and combos" },
  { id: "tool_magnet", name: "Magnet", act: 5, role: "Pull metal across the screen" },
  { id: "tool_physics_crane", name: "Physics crane", act: 5, role: "Clears a whole room in seconds" },
  { id: "tool_wrecking_ball", name: "Wrecking ball", act: 8, role: "Clears a megastructure site" },
] as const;

export type BotKind = "haul" | "feeder" | "sorter";
/** One-time bot prices as multiples of the floor's baseCost (§7.4). */
export const BOTS: Record<BotKind, { name: string; costMult: number; role: string }> = {
  haul: { name: "Haul bot", costMult: 20, role: "Automates the floor" },
  feeder: { name: "Feeder bot", costMult: 35, role: "+0.10 to the floor's additive bonus" },
  sorter: { name: "Sorter bot", costMult: 60, role: "+0.25 manual quality, +5% rare anomaly chance" },
};

/** Anomaly payout table (§8.3): multiple of total $/s and its chance. */
export const ANOMALY_TABLE: ReadonlyArray<{ multiple: number; chance: number }> = [
  { multiple: 3, chance: 0.6 },
  { multiple: 10, chance: 0.3 },
  { multiple: 50, chance: 0.09 },
  { multiple: 250, chance: 0.01 },
];

export interface ResourceDef { id: ResourceId; shownAs: string; source: string; kind: string; persistsOffline: boolean; resetByNgPlus: boolean }
export const RESOURCES: readonly ResourceDef[] = [
  { id: "coins", shownAs: "$", source: "all Acts", kind: "currency", persistsOffline: true, resetByNgPlus: true },
  { id: "scrap", shownAs: "scrap", source: "Act 1", kind: "resource", persistsOffline: true, resetByNgPlus: true },
  { id: "compost", shownAs: "compost", source: "Act 2 (Lawn Clippings)", kind: "resource, feeds Act 2 floors", persistsOffline: true, resetByNgPlus: true },
  { id: "pulp", shownAs: "pulp", source: "Act 2 (Junk Mail)", kind: "resource, feeds Act 2 floors", persistsOffline: true, resetByNgPlus: true },
  { id: "copper", shownAs: "copper", source: "Act 2 (Copper Wire)", kind: "resource, moves the price tick", persistsOffline: true, resetByNgPlus: true },
  { id: "ingots", shownAs: "ingots", source: "Act 3 (Smelting)", kind: "resource", persistsOffline: true, resetByNgPlus: true },
  { id: "helium3", shownAs: "He-3", source: "Act 9 (Lunar)", kind: "fuel for Act 9 floors", persistsOffline: true, resetByNgPlus: true },
  { id: "freight", shownAs: "freight credits", source: "Act 5 (Freight)", kind: "currency for route bonuses", persistsOffline: true, resetByNgPlus: true },
  { id: "attention", shownAs: "attention", source: "Act 6 (Ad-Tech)", kind: "resource, feeds Act 4 buffs", persistsOffline: true, resetByNgPlus: true },
  { id: "engagement", shownAs: "engagement", source: "Act 6 (Algorithm Slop)", kind: "resource, feeds Ad-Tech", persistsOffline: true, resetByNgPlus: true },
  { id: "mass", shownAs: "Mass", source: "Act 10 (compression)", kind: "currency for Act 10 floors", persistsOffline: true, resetByNgPlus: true },
  { id: "equity", shownAs: "Equity", source: "Act 7 (liquidation)", kind: "prestige currency", persistsOffline: true, resetByNgPlus: false },
  { id: "constellationPoints", shownAs: "CP", source: "all Acts", kind: "currency for constellation", persistsOffline: true, resetByNgPlus: false },
];
export const RESOURCE_IDS: readonly ResourceId[] = RESOURCES.map((r) => r.id);

/**
 * Feedback edges (§8.0). Formulas are named and live in upEconomy.ts.
 * `group`: multiply edges on the same target in one group take the strongest, not the product (Mk II replaces ×12).
 * `requiresNode`: the edge is active only once that constellation node is bought.
 */
export interface FeedbackEdge {
  id: string;
  fromIndustry: string;
  toIndustry: string;
  resourceId: ResourceId;
  mode: "produce" | "multiply" | "meter";
  formulaId: "feed_small" | "retro_x12" | "retro_x1000" | "retro_x3" | "patent_x10" | "hype_gain";
  group?: string;
  requiresNode?: string;
}

const id = (g: number) => INDUSTRIES[g - 1].id;

function buildEdges(): FeedbackEdge[] {
  const out: FeedbackEdge[] = [
    { id: "compost_to_junk_mail", fromIndustry: id(6), toIndustry: id(7), resourceId: "compost", mode: "produce", formulaId: "feed_small" },
    { id: "pulp_to_garage_sale", fromIndustry: id(7), toIndustry: id(8), resourceId: "pulp", mode: "produce", formulaId: "feed_small" },
    { id: "copper_to_appliance", fromIndustry: id(10), toIndustry: id(11), resourceId: "copper", mode: "produce", formulaId: "feed_small" },
    { id: "ingots_to_steel_beam", fromIndustry: id(15), toIndustry: id(22), resourceId: "ingots", mode: "produce", formulaId: "feed_small" },
    { id: "engagement_to_adtech", fromIndustry: id(28), toIndustry: id(29), resourceId: "engagement", mode: "produce", formulaId: "feed_small" },
    { id: "algorithm_to_duck", fromIndustry: id(28), toIndustry: id(16), resourceId: "attention", mode: "multiply", formulaId: "retro_x12", group: "duck_algorithm" },
    { id: "algorithm_mk2_to_duck", fromIndustry: id(36), toIndustry: id(16), resourceId: "attention", mode: "multiply", formulaId: "retro_x1000", group: "duck_algorithm" },
    { id: "attention_to_duck_hype", fromIndustry: id(29), toIndustry: id(16), resourceId: "attention", mode: "meter", formulaId: "hype_gain" },
    { id: "helium3_to_towing", fromIndustry: id(41), toIndustry: id(42), resourceId: "helium3", mode: "produce", formulaId: "feed_small" },
    { id: "helium3_to_ringworld", fromIndustry: id(41), toIndustry: id(44), resourceId: "helium3", mode: "produce", formulaId: "feed_small" },
  ];
  // Timeline patents (49) license every earlier Act's floors (Acts 1–9).
  for (let g = 1; g <= 45; g++) out.push({ id: `patent_to_${pad(g)}`, fromIndustry: id(49), toIndustry: id(g), resourceId: "mass", mode: "multiply", formulaId: "patent_x10", group: "patent" });
  // Constellation cross-Act nodes (Acts 6–10): each adds a ×3 retro edge onto the Act three below.
  for (let a = 6; a <= 10; a++) {
    for (let k = 1; k <= 5; k++) {
      const target = 5 * (a - 4) + k;
      out.push({ id: `cross_a${a}_to_${pad(target)}`, fromIndustry: id(5 * (a - 1) + 1), toIndustry: id(target), resourceId: "attention", mode: "multiply", formulaId: "retro_x3", group: `cross_a${a}`, requiresNode: `node_a${pad(a)}_5` });
    }
  }
  return out;
}
export const FEEDBACK_EDGES: readonly FeedbackEdge[] = buildEdges();

/** Legacy tools (§8.5): Equity-bought, five ranks, persist through NG+. */
export const LEGACY_TOOLS = [
  { id: "legacy_golden_tongs", name: "Golden Tongs", effect: "+4% manual payout per rank" },
  { id: "legacy_ledger_accord", name: "Ledger Accord", effect: "+0.05 to the ledger dividend per rank" },
  { id: "legacy_steady_hands", name: "Steady Hands", effect: "+0.02 manual quality per rank" },
  { id: "legacy_long_streak", name: "Long Streak", effect: "+0.1 to the streak cap per rank" },
  { id: "legacy_hype_reservoir", name: "Hype Reservoir", effect: "+0.2 to the Hype cap per rank" },
  { id: "legacy_bubble_sense", name: "Bubble Sense", effect: "−2% crash loss per rank" },
  { id: "legacy_feeder_discount", name: "Feeder Discount", effect: "−4% bot costs per rank" },
  { id: "legacy_offline_heart", name: "Offline Heart", effect: "+30 minutes offline cap per rank" },
] as const;
export const LEGACY_MAX_RANK = 5;
export const legacyRankCost = (nextRank: number) => 3 * 2 ** (nextRank - 1);

/** Smuggled Tools (§8.5): NG+ only, bought once with Equity. */
export const SMUGGLED_TOOLS = [
  { id: "smuggled_pocket_crane", name: "Pocket Crane", cost: 25, effect: "Claims the first two anomalies in each 10-minute cycle automatically" },
  { id: "smuggled_cosmic_tongs", name: "Cosmic Tongs", cost: 25, effect: "Manual actions reach any unlocked floor" },
  { id: "smuggled_singularity_pebble", name: "Singularity Pebble", cost: 40, effect: "Doubles the Algorithm retro multiplier" },
] as const;

/** Upgrade constellation (§8.6): 6 nodes per Act; node 6 is a choice (6a or 6b). */
export type NodeKind = "rate" | "manual" | "bot" | "cross" | "choice_rate" | "choice_manual";
export interface ConstellationNode { id: string; act: number; kind: NodeKind; cost: number; label: string; excludes?: string }

function buildNodes(): ConstellationNode[] {
  const out: ConstellationNode[] = [];
  for (let a = 1; a <= 10; a++) {
    const p = `node_a${pad(a)}`;
    out.push({ id: `${p}_1`, act: a, kind: "rate", cost: 1, label: "+0.05 rate" });
    out.push({ id: `${p}_2`, act: a, kind: "manual", cost: 1, label: "+0.05 manual quality" });
    out.push({ id: `${p}_3`, act: a, kind: "rate", cost: 2, label: "+0.05 rate" });
    out.push({ id: `${p}_4`, act: a, kind: "bot", cost: 2, label: "+10% Feeder/Sorter effect" });
    out.push({ id: `${p}_5`, act: a, kind: a >= 6 ? "cross" : "rate", cost: 2, label: a >= 6 ? `×3 retro edge on Act ${a - 3}` : "+0.05 rate" });
    out.push({ id: `${p}_6a`, act: a, kind: "choice_rate", cost: 1, label: "Choice: +0.10 rate", excludes: `${p}_6b` });
    out.push({ id: `${p}_6b`, act: a, kind: "choice_manual", cost: 1, label: "Choice: +0.10 manual quality", excludes: `${p}_6a` });
  }
  return out;
}
export const CONSTELLATION: readonly ConstellationNode[] = buildNodes();
export const NODE_BY_ID: ReadonlyMap<string, ConstellationNode> = new Map(CONSTELLATION.map((n) => [n.id, n]));

/**
 * Micro-milestone ladder (§9.3). Ordered; the engine shows the first unfinished rung.
 * kinds: unlock (floor unlocked), owned (floor owned ≥ n, or already automated), haul (floor automated), trophy (Act cleared),
 * slot (Feeder/Sorter slot gained), compress (Act compressed), finale.
 */
export interface Milestone { id: string; kind: "unlock" | "owned" | "haul" | "trophy" | "slot" | "compress" | "finale"; target: string; n?: number; label: string }

function buildLadder(): Milestone[] {
  const out: Milestone[] = [];
  for (const d of FLOORS) {
    out.push({ id: `ms_unlock_${pad(d.g)}`, kind: "unlock", target: d.id, label: `Unlock ${d.name}` });
    for (const n of [1, 10]) out.push({ id: `ms_owned_${pad(d.g)}_${n}`, kind: "owned", target: d.id, n, label: `Own ${n} ${d.name}` });
    out.push({ id: `ms_haul_${pad(d.g)}`, kind: "haul", target: d.id, label: `Automate ${d.name}` });
    if (d.g % 10 === 0) out.push({ id: `ms_slot_${pad(d.g)}`, kind: "slot", target: d.id, label: "Gain a bot slot" });
    if (d.i === 5) out.push({ id: `ms_trophy_a${pad(d.act)}`, kind: "trophy", target: String(d.act), label: `Clear Act ${d.act}` });
  }
  for (let a = 1; a <= 9; a++) out.push({ id: `ms_compress_a${pad(a)}`, kind: "compress", target: String(a), label: `Compress Act ${a}` });
  out.push({ id: "ms_finale", kind: "finale", target: FINALE_ID, label: "Universal Liquidation" });
  return out;
}
export const MILESTONES: readonly Milestone[] = buildLadder();

/** Ids that were renamed or removed: old -> replacement (or null to drop). */
export const RETIRED_IDS: Readonly<Record<string, string | null>> = {};

/**
 * Quick-time events (PLAN.md Phase 6): floors whose minigame is interrupted at a key moment by a short
 * prompt that uses the keyboard and the mouse together. Success pays a burst and floor XP; failure costs
 * a little time, never progress. kinds: hold_drag (hold Space while dragging to a mark), key_sequence
 * (press the shown keys in order), click_hold (hold Shift and click the marked point), mash (tap Space fast).
 */
export type QteKind = "hold_drag" | "key_sequence" | "click_hold" | "mash";
export interface QteDef { id: string; industryId: string; kind: QteKind; prompt: string }
export const QTE_FLOORS: readonly QteDef[] = [
  { id: "qte_baler_jam", industryId: INDUSTRIES[2].id, kind: "mash", prompt: "The baler jammed. Tap Space to free it" },
  { id: "qte_pawn_haggle", industryId: INDUSTRIES[4].id, kind: "key_sequence", prompt: "The appraiser blinks. Call your price" },
  { id: "qte_wire_snag", industryId: INDUSTRIES[9].id, kind: "hold_drag", prompt: "The wire snagged. Hold Space and drag it clear" },
  { id: "qte_press_jam", industryId: INDUSTRIES[13].id, kind: "click_hold", prompt: "Press jam. Hold Shift and click the release" },
  { id: "qte_furnace_burst", industryId: INDUSTRIES[14].id, kind: "hold_drag", prompt: "Furnace burst. Hold Space and drag the vent shut" },
  { id: "qte_duck_overflow", industryId: INDUSTRIES[15].id, kind: "mash", prompt: "The duck pile is overflowing. Tap Space to bag them" },
  { id: "qte_grid_spike", industryId: INDUSTRIES[23].id, kind: "click_hold", prompt: "Grid spike. Hold Shift and click the breaker" },
  { id: "qte_viral_post", industryId: INDUSTRIES[27].id, kind: "key_sequence", prompt: "A post is going viral. Boost it" },
  { id: "qte_market_spike", industryId: INDUSTRIES[30].id, kind: "key_sequence", prompt: "The stock spiked. Dump it in order" },
  { id: "qte_valve_trip", industryId: INDUSTRIES[37].id, kind: "hold_drag", prompt: "Valve tripping. Hold Space and drag it back" },
  { id: "qte_tether_snap", industryId: INDUSTRIES[39].id, kind: "click_hold", prompt: "Tether snapping. Hold Shift and click the clamp" },
  { id: "qte_flare_chain", industryId: INDUSTRIES[45].id, kind: "mash", prompt: "Flare chain. Tap Space to catch every one" },
];
export const QTE_BY_FLOOR: ReadonlyMap<string, QteDef> = new Map(QTE_FLOORS.map((q) => [q.industryId, q]));
