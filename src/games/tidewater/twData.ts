/**
 * Tidewater content tables. Everything here is static data: species, places, rod parts, enchantments,
 * pets, gear, bait, perks and quest templates. Ids are stable forever: saves store them, so never rename
 * an id (add a new one and retire the old one instead). See docs/tidewater/CONTENT_GUIDE.md.
 */

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
export const RARITY_LABEL: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic" };
/** Base roll weights before luck. */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 600, uncommon: 260, rare: 100, epic: 30, legendary: 8, mythic: 1.5 };
/** XP and difficulty multipliers per rarity. */
export const RARITY_MULT: Record<Rarity, number> = { common: 1, uncommon: 1.6, rare: 2.6, epic: 4.5, legendary: 8, mythic: 15 };

export type TimeOfDay = "dawn" | "day" | "dusk" | "night";
export type Weather = "clear" | "rain" | "fog" | "storm" | "snow" | "aurora";
export type FishShape = "round" | "long" | "flat" | "eel" | "puffer" | "shark" | "ray" | "squid" | "angler" | "koi";

export interface Species {
  /** extra roll weight factor for the rarest giants (default 1) */
  scarce?: number;
  id: string;
  name: string;
  biome: string;
  rarity: Rarity;
  /** kg */
  minW: number;
  maxW: number;
  /** coins per kg at base price */
  price: number;
  shape: FishShape;
  /** body, belly, fin colours from the palette */
  colors: [string, string, string];
  /** 1 (lazy) to 10 (frantic) */
  fight: number;
  times?: TimeOfDay[];
  weather?: Weather[];
  /** 5.0: only bites when the Sunken Archive hunt is open (all bottle notes found) */
  gate?: "archive";
  note: string;
}

export interface Biome {
  id: string;
  name: string;
  blurb: string;
  level: number;
  /** boat tier needed */
  boat: number;
  /** travel cost in coins */
  fee: number;
  water: [string, string];
  sky: [string, string];
  weathers: Weather[];
}

/**
 * Five big waters. Save format 4 folded the original ten into these (see ZONE_MERGE); each now holds
 * eleven to fourteen species, so a trip has more to find.
 */
export const BIOMES: Biome[] = [
  { id: "pond", name: "Willow Valley", blurb: "A quiet pond behind the bait shop and the fast Copper River below it. Everyone starts here.", level: 1, boat: 0, fee: 0, water: ["#3f8fa6", "#1f4f6b"], sky: ["#bfe6f2", "#f6e7c8"], weathers: ["clear", "rain", "fog", "storm"] },
  { id: "lake", name: "Glasswater Highlands", blurb: "Deep, clear lakes that freeze over up north. Big trout below, the aurora above.", level: 8, boat: 1, fee: 80, water: ["#3a7fb8", "#183f6e"], sky: ["#b3d9f5", "#e9e3f2"], weathers: ["clear", "rain", "fog", "snow", "aurora"] },
  { id: "coast", name: "Saltbell Coast", blurb: "Piers, tidepools and the candy-bright Sunglass Reef offshore.", level: 15, boat: 2, fee: 250, water: ["#22a3b8", "#14466e"], sky: ["#9fd4f0", "#ffe0b8"], weathers: ["clear", "rain", "fog", "storm"] },
  { id: "deep", name: "The Deep Blue", blurb: "Open ocean that drops into the Lantern Abyss. Marlin, sharks, and things that carry their own light.", level: 28, boat: 3, fee: 800, water: ["#1d5fa8", "#070a1f"], sky: ["#8cc4ee", "#3a3f7a"], weathers: ["clear", "rain", "storm", "fog", "aurora"] },
  { id: "isles", name: "Skyfire Isles", blurb: "A volcanic caldera whose steam lifts a lake into the clouds. The rarest fish live here.", level: 42, boat: 4, fee: 2400, water: ["#b4553a", "#5b6fc4"], sky: ["#f2b28a", "#c9d8ff"], weathers: ["clear", "fog", "storm", "aurora"] },
  { id: "archive", name: "The Sunken Archive", blurb: "A drowned library below the Abyss. Bottle notes found in deep water point the way down.", level: 50, boat: 4, fee: 6000, water: ["#1f4a52", "#06141c"], sky: ["#3b4a5c", "#161d2b"], weathers: ["fog", "clear", "aurora"] },
];

/** Old zone id → the bigger zone it now belongs to. Used for species, bait and old saves. */
export const ZONE_MERGE: Record<string, string> = { river: "pond", frost: "lake", reef: "coast", abyss: "deep", caldera: "isles", skyway: "isles" };
export const zoneOf = (id: string) => ZONE_MERGE[id] ?? id;

const s = (id: string, name: string, biome: string, rarity: Rarity, minW: number, maxW: number, price: number, shape: FishShape, colors: [string, string, string], fight: number, note: string, extra: Partial<Species> = {}): Species => ({ id, name, biome, rarity, minW, maxW, price, shape, colors, fight, note, ...extra });

const SPECIES_RAW: Species[] = [
  // Willow Pond
  s("minnow", "Silver Minnow", "pond", "common", 0.02, 0.1, 40, "long", ["#b9c6cf", "#eef3f5", "#8fa1ad"], 1, "Tiny, quick and everywhere."),
  s("bluegill", "Bluegill", "pond", "common", 0.1, 0.6, 18, "round", ["#4e7fa3", "#f2c46b", "#2f5677"], 2, "Hungry at every hour."),
  s("perch", "Yellow Perch", "pond", "common", 0.2, 1, 16, "round", ["#d9b54a", "#f5ecc8", "#5d6b3a"], 2, "Striped and stubborn."),
  s("carp", "Mud Carp", "pond", "uncommon", 1, 9, 6, "round", ["#9a7a43", "#e7d2a0", "#6b5230"], 3, "Slow, heavy, patient."),
  s("pondkoi", "Pond Koi", "pond", "rare", 1, 6, 22, "koi", ["#f2f0e6", "#f2f0e6", "#e0533d"], 3, "Someone's pet that got away.", { times: ["dawn", "day"] }),
  s("frogfish", "Lily Frogfish", "pond", "epic", 0.5, 2, 90, "puffer", ["#6fae4f", "#d9ec9a", "#3f7a3a"], 4, "Hides under lily pads in the rain.", { weather: ["rain"] }),
  s("moonkoi", "Moonlit Koi", "pond", "legendary", 3, 12, 160, "koi", ["#e9ecff", "#ffffff", "#7f8cff"], 5, "Only rises on clear nights.", { times: ["night"], weather: ["clear"] }),
  // Copper River
  s("dace", "Red Dace", "river", "common", 0.05, 0.3, 45, "long", ["#c25b3f", "#f4d4b8", "#7a3a2c"], 2, "Flashes red in the shallows."),
  s("brook", "Brook Trout", "river", "common", 0.3, 2.5, 20, "long", ["#5f7a4b", "#f0b783", "#3c5232"], 4, "Spotted like river stones."),
  s("chub", "Creek Chub", "river", "common", 0.2, 1.2, 14, "round", ["#8c9aa3", "#e3e8eb", "#5b6870"], 3, "Eats anything you throw."),
  s("salmon", "Copper Salmon", "river", "uncommon", 2, 14, 15, "long", ["#c46a46", "#f3c7a2", "#7b3d2b"], 6, "Leaps the falls each autumn."),
  s("pike", "Razor Pike", "river", "rare", 2, 16, 18, "long", ["#61793c", "#dfe5b0", "#344420"], 7, "Ambushes from the reeds."),
  s("sturgeon", "Old Sturgeon", "river", "epic", 15, 90, 9, "shark", ["#6d6a63", "#cfc8b8", "#3f3c37"], 6, "Older than the bridge."),
  s("gildfin", "Gilded Finback", "river", "legendary", 4, 20, 140, "long", ["#f2c14e", "#fff1b8", "#b07d1e"], 8, "Its scales are said to be real gold.", { weather: ["storm"] }),
  // Glasswater Lake
  s("rainbow", "Rainbow Trout", "lake", "common", 0.5, 4, 22, "long", ["#7c9fb0", "#f5c1c7", "#d9617e"], 4, "A pink stripe like sunrise."),
  s("bass", "Largemouth Bass", "lake", "common", 0.6, 5, 18, "round", ["#5a7d45", "#e6e4b5", "#33502a"], 5, "Hits hard, jumps harder."),
  s("walleye", "Glass Walleye", "lake", "uncommon", 1, 7, 20, "long", ["#a59a5a", "#f0ead0", "#6b6234"], 4, "Eyes that shine in the dark.", { times: ["dusk", "night"] }),
  s("laketrout", "Deepwater Char", "lake", "rare", 3, 20, 16, "long", ["#4e6a85", "#f5e6d2", "#2c4156"], 6, "Lives where the lake turns black."),
  s("muskie", "Muskellunge", "lake", "epic", 6, 28, 24, "long", ["#8a8f52", "#ece9c2", "#4c5029"], 8, "The fish of ten thousand casts."),
  s("glassfish", "Living Glass", "lake", "legendary", 0.5, 3, 900, "flat", ["#cfefff", "#ffffff", "#8fc9ef"], 7, "You can see its heart beating.", { weather: ["fog"] }),
  // Saltbell Coast
  s("mackerel", "Saltbell Mackerel", "coast", "common", 0.3, 1.5, 22, "long", ["#3e6f9e", "#e9eef2", "#1d3e60"], 5, "Comes in shining schools."),
  s("flounder", "Flounder", "coast", "common", 0.4, 4, 18, "flat", ["#a68a68", "#f0e2cc", "#6e563c"], 3, "Both eyes on one side."),
  s("seabass", "Striped Sea Bass", "coast", "uncommon", 1, 10, 20, "round", ["#7d8a99", "#eef1f4", "#3a4552"], 6, "A pier favourite."),
  s("crab", "Bell Crab", "coast", "uncommon", 0.3, 2, 40, "puffer", ["#d2563a", "#f3b07a", "#8f2f22"], 3, "Not a fish. Still counts."),
  s("octo", "Tidepool Octopus", "coast", "rare", 1, 8, 30, "squid", ["#c96f8a", "#f4c4d0", "#7d3b52"], 7, "Escapes buckets. And lids."),
  s("halibut", "Barndoor Halibut", "coast", "epic", 10, 120, 12, "flat", ["#7a6a55", "#f4efe6", "#45392b"], 7, "As big as a door, they say."),
  s("bellwhale", "Saltbell Leviathan", "coast", "mythic", 200, 900, 6, "shark", ["#4b6aa0", "#dfe9f5", "#24375b"], 10, "The bell in the lighthouse rings when it surfaces.", { weather: ["storm"], times: ["night"] }),
  // Sunglass Reef
  s("clown", "Ribbon Clownfish", "reef", "common", 0.05, 0.3, 90, "round", ["#f28a2e", "#ffffff", "#1d1d2b"], 3, "Lives in the anemones."),
  s("tang", "Sapphire Tang", "reef", "common", 0.2, 1, 50, "flat", ["#2f6fe0", "#f5d84a", "#18337a"], 4, "Bright as a gemstone."),
  s("parrot", "Parrotfish", "reef", "uncommon", 1, 9, 26, "round", ["#4fc3a1", "#f4a6c8", "#2a7e6a"], 5, "Chews coral into sand."),
  s("lion", "Lionfish", "reef", "rare", 0.3, 1.5, 120, "puffer", ["#d96a4a", "#fbe4d6", "#7a2e22"], 6, "Every spine is a warning."),
  s("manta", "Reef Manta", "reef", "epic", 30, 200, 10, "ray", ["#2f3a52", "#f2f4f8", "#151c2b"], 7, "Glides like a kite."),
  s("prism", "Prism Angelfish", "reef", "legendary", 1, 4, 600, "flat", ["#ff7ad9", "#fff1a8", "#6fd8ff"], 8, "Changes colour with the light.", { times: ["day"], weather: ["clear"] }),
  // Hollowfrost
  s("smelt", "Frost Smelt", "frost", "common", 0.03, 0.2, 80, "long", ["#bcd6e8", "#f6fbff", "#7fa3c2"], 3, "Tastes like snow."),
  s("arctic", "Arctic Grayling", "frost", "common", 0.4, 2.5, 26, "long", ["#7d8ea6", "#e6edf5", "#5a4f8a"], 4, "Sail-like back fin."),
  s("icepike", "Ice Pike", "frost", "uncommon", 2, 14, 22, "long", ["#9bb6cc", "#f0f6fb", "#4f6a85"], 7, "Teeth like icicles."),
  s("burbot", "Burbot", "frost", "rare", 1, 9, 28, "eel", ["#6e6a52", "#d8d2b0", "#403d2c"], 5, "Spawns under the ice in midwinter."),
  s("glacier", "Glacier Sturgeon", "frost", "epic", 20, 140, 12, "shark", ["#a7c4dd", "#f6fbff", "#5f7f9c"], 8, "Frozen in time, mostly."),
  s("aurorafin", "Aurora Fin", "frost", "legendary", 2, 10, 300, "long", ["#59f2c2", "#d8fff2", "#b07bff"], 9, "Shimmers only under the lights.", { weather: ["aurora"] }),
  // The Deep Blue
  s("tuna", "Bluefin Tuna", "deep", "common", 20, 300, 8, "shark", ["#1f3f78", "#e4ebf3", "#c9a33c"], 8, "Pure muscle."),
  s("mahi", "Mahi-mahi", "deep", "common", 5, 30, 14, "long", ["#39b06a", "#f5de4a", "#1e6fa8"], 7, "Gold, green and blue."),
  s("swordfish", "Swordfish", "deep", "uncommon", 50, 400, 7, "long", ["#4c5d7a", "#e8ecf2", "#2a3448"], 9, "Fences with the line."),
  s("marlin", "Blue Marlin", "deep", "rare", 80, 600, 7, "long", ["#24508f", "#e7eef7", "#7ab7ff"], 9, "The king of the open sea."),
  s("shark", "Hammer Shark", "deep", "epic", 100, 450, 8, "shark", ["#7d8792", "#e9ecef", "#4a535c"], 9, "Do not let it near the boat."),
  s("oarfish", "Giant Oarfish", "deep", "legendary", 40, 270, 18, "eel", ["#cfd8e3", "#fbfcfe", "#e0483d"], 8, "Sailors called it a sea serpent.", { times: ["night"] }),
  s("kraken", "Young Kraken", "deep", "mythic", 300, 1500, 6, "squid", ["#8c2f4a", "#e5a2b6", "#4a1426"], 10, "Young. Imagine its mother.", { weather: ["storm"] }),
  // Ember Caldera
  s("cinder", "Cinder Minnow", "caldera", "common", 0.05, 0.3, 120, "long", ["#f28c3a", "#ffe0a8", "#a83a22"], 4, "Warm to the touch."),
  s("magmaperch", "Magma Perch", "caldera", "common", 0.5, 3, 40, "round", ["#c2412e", "#f7b36b", "#5a1a16"], 5, "Its fins smoke."),
  s("obsidian", "Obsidian Eel", "caldera", "uncommon", 2, 12, 34, "eel", ["#2a2230", "#6a5a7a", "#f25c2a"], 7, "Black glass with a burning edge."),
  s("ashray", "Ash Ray", "caldera", "rare", 5, 40, 30, "ray", ["#5a5560", "#d8d0cc", "#f28c3a"], 6, "Rises in clouds of ash.", { weather: ["fog"] }),
  s("salamander", "Salamander Koi", "caldera", "epic", 3, 15, 120, "koi", ["#ffcf6b", "#fff2c4", "#e2442f"], 8, "Swims through fire like water."),
  s("phoenix", "Phoenix Carp", "caldera", "legendary", 8, 30, 220, "koi", ["#ff6a2a", "#ffd36b", "#ffef9e"], 9, "Dies in flames, returns at dawn.", { times: ["dawn"] }),
  // Lantern Abyss
  s("lantern", "Lanternfish", "abyss", "common", 0.05, 0.4, 150, "long", ["#2c3f7a", "#8fa6ff", "#7ff5ff"], 4, "A tiny light in the dark."),
  s("hatchet", "Hatchetfish", "abyss", "common", 0.05, 0.3, 160, "flat", ["#9aa6c2", "#e4e9f7", "#5a6894"], 4, "Mirror-sided and odd."),
  s("angler", "Abyssal Angler", "abyss", "uncommon", 1, 12, 50, "angler", ["#3a2f4f", "#6c5f86", "#fff07a"], 7, "Follow the light. Don't."),
  s("gulper", "Gulper Eel", "abyss", "rare", 1, 8, 70, "eel", ["#1e1a2e", "#4a4466", "#ff7ad9"], 7, "Mostly mouth."),
  s("vampsquid", "Vampire Squid", "abyss", "epic", 0.5, 3, 400, "squid", ["#7a1f3a", "#d26a8a", "#5cf2ff"], 8, "Turns itself inside out."),
  s("leviathan", "Lantern Leviathan", "abyss", "mythic", 500, 2400, 6, "angler", ["#141a3a", "#3a4a8a", "#8affff"], 10, "Its lantern is the size of a house.", { weather: ["aurora"] }),
  // Cloudharbor
  s("skyfin", "Cloud Skyfin", "skyway", "common", 0.2, 1, 90, "flat", ["#f4f7ff", "#ffffff", "#9fbfff"], 5, "Swims through mist as well as water."),
  s("starling", "Star Minnow", "skyway", "uncommon", 0.05, 0.3, 300, "long", ["#ffe27a", "#fff8d6", "#ffb84a"], 6, "Fell from the night sky."),
  s("windray", "Windray", "skyway", "rare", 4, 30, 50, "ray", ["#b8c8ff", "#f4f6ff", "#7a8cff"], 7, "Rides updrafts between clouds."),
  s("sunwhale", "Dawn Whale Calf", "skyway", "epic", 100, 500, 10, "shark", ["#ffc4a8", "#fff2e8", "#ff8fb0"], 8, "Sings at sunrise.", { times: ["dawn"] }),
  s("celestial", "Celestial Koi", "skyway", "mythic", 10, 40, 600, "koi", ["#ffffff", "#e9f0ff", "#ffd56b"], 10, "The rarest fish in Tidewater.", { times: ["night"], weather: ["aurora", "clear"] }),

  // Giants: one per water, absurdly heavy, absurdly valuable, and very rare (scarce).
  s("catfishking", "Catfish King", "pond", "mythic", 300, 1400, 14, "angler", ["#5a4a3a", "#c9b08a", "#2c241c"], 10, "Older than the valley. The river bends around it.", { scarce: 0.12 }),
  s("behemothpike", "Glacier Behemoth", "lake", "mythic", 500, 2200, 12, "long", ["#7d9bb8", "#eef5fb", "#3c5a78"], 10, "A pike the length of a bus, frozen into legend.", { scarce: 0.12 }),
  s("megalodon", "Megalodon", "coast", "mythic", 3000, 18000, 6, "shark", ["#5d6b7a", "#e4e9ee", "#2e3640"], 10, "It never went extinct. It just went deeper.", { scarce: 0.08 }),
  s("titanshark", "Abyssal Titan", "deep", "mythic", 6000, 30000, 5, "shark", ["#1f2648", "#4a5490", "#8affff"], 10, "Its teeth glow. So do its eyes. Run.", { scarce: 0.06 }),
  s("magmaleviathan", "Magma Leviathan", "isles", "mythic", 5000, 25000, 6, "eel", ["#3a1a14", "#ff8a4a", "#ffd36b"], 10, "A river of fire that learned to swim.", { scarce: 0.06 }),
];


/**
 * Generated species fill every water up to 50 fish. Names come from fixed word lists, so ids are stable
 * forever (never reorder or edit these lists, only append). About one in five fish in each water is big:
 * a heavy-weight version that fights harder and pays per kilo.
 */
const ZONE_WORDS: Record<string, { adj: string[]; base: Array<[string, FishShape]>; colors: Array<[string, string, string]> }> = {
  pond: {
    adj: ["Willow", "Reed", "Mud", "Copper", "Pebble", "Mill", "Lily", "Brook", "Fern", "Rusty", "Bramble", "Moss", "Hazel", "Clover", "Thistle", "Acorn"],
    base: [["Shiner", "long"], ["Darter", "long"], ["Sunfish", "round"], ["Crappie", "flat"], ["Bullhead", "angler"], ["Sucker", "long"], ["Gar", "long"], ["Bowfin", "long"], ["Loach", "eel"], ["Sculpin", "puffer"], ["Madtom", "angler"], ["Topminnow", "long"]],
    colors: [["#7d8f5a", "#efe6c4", "#4f5a32"], ["#b07a46", "#f2dcb8", "#6b4728"], ["#5f8aa3", "#e6eef2", "#33556b"], ["#a3a25a", "#f4f0c8", "#6a6830"], ["#c46a46", "#f3c7a2", "#7b3d2b"], ["#6b7f8f", "#dfe6ea", "#3e4c57"]],
  },
  lake: {
    adj: ["Glass", "Frost", "Rime", "Cedar", "Slate", "Pine", "Snow", "Ice", "North", "Granite", "Mist", "Silverback", "Hollow", "Aurora", "Birch", "Tundra"],
    base: [["Trout", "long"], ["Char", "long"], ["Whitefish", "round"], ["Cisco", "long"], ["Grayling", "long"], ["Pike", "long"], ["Perch", "round"], ["Burbot", "eel"], ["Sauger", "long"], ["Muskie", "long"], ["Sturgeon", "shark"], ["Smelt", "long"]],
    colors: [["#7d9bb8", "#eef5fb", "#3c5a78"], ["#9bb6cc", "#f0f6fb", "#4f6a85"], ["#5a7d45", "#e6e4b5", "#33502a"], ["#a7c4dd", "#f6fbff", "#5f7f9c"], ["#59f2c2", "#d8fff2", "#3a8a74"], ["#8a8f52", "#ece9c2", "#4c5029"]],
  },
  coast: {
    adj: ["Saltbell", "Tide", "Sand", "Pier", "Kelp", "Shell", "Gull", "Harbor", "Coral", "Lagoon", "Sunglass", "Reef", "Surf", "Spray", "Anchor", "Driftwood"],
    base: [["Wrasse", "round"], ["Snapper", "round"], ["Grouper", "round"], ["Goby", "long"], ["Blenny", "eel"], ["Triggerfish", "flat"], ["Butterflyfish", "flat"], ["Damselfish", "round"], ["Ray", "ray"], ["Cuttlefish", "squid"], ["Barracuda", "long"], ["Pufferfish", "puffer"]],
    colors: [["#f28a2e", "#ffffff", "#1d1d2b"], ["#2f6fe0", "#f5d84a", "#18337a"], ["#4fc3a1", "#f4a6c8", "#2a7e6a"], ["#d96a4a", "#fbe4d6", "#7a2e22"], ["#3e6f9e", "#e9eef2", "#1d3e60"], ["#ff7ad9", "#fff1a8", "#6fd8ff"]],
  },
  deep: {
    adj: ["Blue", "Abyssal", "Lantern", "Trench", "Midnight", "Pelagic", "Storm", "Ink", "Hadal", "Twilight", "Pressure", "Gloom", "Sable", "Fathom", "Undertow", "Void"],
    base: [["Tuna", "shark"], ["Wahoo", "long"], ["Sailfish", "long"], ["Dragonfish", "eel"], ["Viperfish", "angler"], ["Anglerfish", "angler"], ["Squid", "squid"], ["Lanternfish", "long"], ["Shark", "shark"], ["Oarfish", "eel"], ["Hatchetfish", "flat"], ["Sunfish", "flat"]],
    colors: [["#1f3f78", "#e4ebf3", "#c9a33c"], ["#2c3f7a", "#8fa6ff", "#7ff5ff"], ["#3a2f4f", "#6c5f86", "#fff07a"], ["#24508f", "#e7eef7", "#7ab7ff"], ["#141a3a", "#3a4a8a", "#8affff"], ["#7d8792", "#e9ecef", "#4a535c"]],
  },
  isles: {
    adj: ["Ember", "Cinder", "Sky", "Cloud", "Ash", "Star", "Magma", "Dawn", "Comet", "Phoenix", "Basalt", "Halo", "Zephyr", "Obsidian", "Nimbus", "Solar"],
    base: [["Koi", "koi"], ["Carp", "koi"], ["Eel", "eel"], ["Ray", "ray"], ["Minnow", "long"], ["Skyfin", "flat"], ["Perch", "round"], ["Whale", "shark"], ["Puffer", "puffer"], ["Angler", "angler"], ["Squid", "squid"], ["Darter", "long"]],
    colors: [["#f28c3a", "#ffe0a8", "#a83a22"], ["#c2412e", "#f7b36b", "#5a1a16"], ["#f4f7ff", "#ffffff", "#9fbfff"], ["#ffc4a8", "#fff2e8", "#ff8fb0"], ["#2a2230", "#6a5a7a", "#f25c2a"], ["#ffe27a", "#fff8d6", "#ffb84a"]],
  },
};
const GEN_RARITY: Rarity[] = ["common", "common", "uncommon", "common", "rare", "uncommon", "common", "epic", "uncommon", "rare", "common", "legendary", "uncommon", "rare", "common", "epic", "uncommon", "common", "rare", "mythic"];
const NOTE_BITS = ["Quick to bite, slow to give up.", "Locals swear it's lucky.", "Hides where the light breaks.", "Shows up after a change in weather.", "Rarely seen in daylight.", "Fights like it owes you money.", "Pretty enough to keep.", "Its scales catch the sun.", "Nobody agrees on its real size.", "Older anglers call it by another name."];
export const SPECIES_PER_ZONE = 50;

function generateZone(zone: string, have: number, level: number, used: Set<string>): Species[] {
  const w = ZONE_WORDS[zone];
  const out: Species[] = [];
  const need = Math.max(0, SPECIES_PER_ZONE - have);
  for (let i = 0; out.length < need; i++) {
    const adj = w.adj[i % w.adj.length];
    const [base, shape] = w.base[(i * 5 + Math.floor(i / w.adj.length)) % w.base.length];
    const big = i % 4 === 0;
    const name = `${big ? "Giant " : ""}${adj} ${base}`;
    if (used.has(name)) continue;
    used.add(name);
    const rarity = GEN_RARITY[i % GEN_RARITY.length];
    const ri = RARITIES.indexOf(rarity);
    const scale = (1 + level / 12) * (big ? 30 : 1);
    const minW = Math.round((0.2 + (i % 7) * 0.15) * scale * 100) / 100;
    const maxW = Math.round(minW * (4 + (i % 3)) * 100) / 100;
    const price = Math.max(4, Math.round((40 / Math.sqrt(minW + 1)) * (1 + level / 20)));
    out.push({
      id: `g_${zone}_${i}`,
      name,
      biome: zone,
      rarity,
      minW,
      maxW,
      price,
      shape,
      colors: w.colors[(i * 7) % w.colors.length],
      fight: Math.min(10, 2 + ri + (big ? 3 : 0) + (i % 2)),
      note: big ? "A heavyweight. Bring strong line." : NOTE_BITS[i % NOTE_BITS.length],
      ...(rarity === "mythic" ? { scarce: 0.3 } : {}),
    });
  }
  return out;
}

const HANDMADE: Species[] = SPECIES_RAW.map((sp) => ({ ...sp, biome: zoneOf(sp.biome) }));
const ZONE_LEVELS: Record<string, number> = { pond: 1, lake: 8, coast: 15, deep: 28, isles: 42 };
/** 5.0: the Sunken Archive roster. Eight handcrafted species (ids are stable); the legendary is gated by the bottle-note chain. */
export const ARCHIVE_LEGEND_ID = "arc_archivist";
const ARCHIVE_SPECIES: Species[] = [
  s("arc_inkeel", "Inkwell Eel", "archive", "common", 0.4, 3, 26, "eel", ["#2a3a4a", "#6b8294", "#14202e"], 3, "Leaves a black trail like spilled ink."),
  s("arc_lamp", "Reading Lampfish", "archive", "common", 0.2, 1.4, 30, "round", ["#8fb9b0", "#e6f4d9", "#f2c14e"], 2, "Carries a tiny lamp for reading in the dark."),
  s("arc_pageray", "Pagefin Ray", "archive", "uncommon", 1, 9, 22, "ray", ["#d8cfb4", "#f4efde", "#a89a74"], 4, "Flat and pale as a loose page."),
  s("arc_ruinperch", "Ruin Perch", "archive", "uncommon", 0.6, 5, 24, "round", ["#6a7f6a", "#cdd6b6", "#3c4c3e"], 4, "Nests in the cracked marble."),
  s("arc_scrollsquid", "Scroll Squid", "archive", "rare", 2, 14, 30, "squid", ["#a87fb8", "#e7d3ee", "#5a3a6a"], 6, "Its arms curl like unrolled scrolls.", { times: ["dusk", "night"] }),
  s("arc_sealedgar", "Sealed Gar", "archive", "rare", 3, 18, 26, "long", ["#5e6b73", "#d3dadd", "#2f3a40"], 7, "Armoured in plates that look like wax seals.", { weather: ["fog"] }),
  s("arc_vaultangler", "Vault Angler", "archive", "epic", 8, 45, 24, "angler", ["#3a3447", "#8a7fa0", "#f2c14e"], 8, "Its lure is a key that opens nothing.", { times: ["night"] }),
  s("arc_archivist", "The Archivist", "archive", "legendary", 20, 120, 60, "koi", ["#e8dcc0", "#fff8e6", "#7fb8c6"], 9, "It remembers every angler who came before you.", { gate: "archive", scarce: 0.6 }),
];
export const SPECIES: Species[] = [
  ...HANDMADE,
  ...((used) => Object.keys(ZONE_WORDS).flatMap((z) => generateZone(z, HANDMADE.filter((sp) => sp.biome === z).length, ZONE_LEVELS[z], used)))(new Set(HANDMADE.map((sp) => sp.name))),
  ...ARCHIVE_SPECIES,
];

export interface Junk {
  id: string;
  name: string;
  value: number;
  kind: "junk" | "treasure";
}
export const JUNK: Junk[] = [
  { id: "boot", name: "Soggy Boot", value: 1, kind: "junk" },
  { id: "can", name: "Rusty Can", value: 1, kind: "junk" },
  { id: "weed", name: "Clump of Weed", value: 0, kind: "junk" },
  { id: "bottle", name: "Message in a Bottle", value: 25, kind: "treasure" },
  { id: "coinpouch", name: "Coin Pouch", value: 80, kind: "treasure" },
  { id: "chest", name: "Sunken Chest", value: 250, kind: "treasure" },
  { id: "pearl", name: "Black Pearl", value: 600, kind: "treasure" },
];

// ---------------------------------------------------------------------------
// Rods: built from parts. Stats add up.

export interface RodStats {
  power: number; // fight strength: pulls fish in faster
  control: number; // widens the safe tension zone
  luck: number; // shifts rarity rolls
  strength: number; // max tension before the line snaps (kg-ish)
  lure: number; // faster bites
  cast: number; // cast distance bonus
}
export const ZERO_STATS: RodStats = { power: 0, control: 0, luck: 0, strength: 0, lure: 0, cast: 0 };
export const STAT_LABEL: Record<keyof RodStats, string> = { power: "Power", control: "Control", luck: "Luck", strength: "Line strength", lure: "Lure", cast: "Cast" };

export type PartSlot = "blank" | "reel" | "line" | "hook";
export interface RodPart {
  id: string;
  slot: PartSlot;
  name: string;
  cost: number;
  level: number;
  stats: Partial<RodStats>;
  /** blank colour */
  color?: string;
  note: string;
}
export const PARTS: RodPart[] = [
  { id: "b_willow", slot: "blank", name: "Willow Branch", cost: 0, level: 1, stats: { power: 2, control: 4, strength: 4 }, color: "#a27a4b", note: "It bends. That's the point." },
  { id: "b_bamboo", slot: "blank", name: "Bamboo Blank", cost: 150, level: 3, stats: { power: 4, control: 6, strength: 8 }, color: "#c9b46a", note: "Light and springy." },
  { id: "b_fiber", slot: "blank", name: "Fiberglass Blank", cost: 600, level: 8, stats: { power: 8, control: 7, strength: 16, cast: 4 }, color: "#5a8fd6", note: "Dependable workhorse." },
  { id: "b_carbon", slot: "blank", name: "Carbon Blank", cost: 2200, level: 15, stats: { power: 13, control: 10, strength: 30, cast: 8 }, color: "#2f3540", note: "Stiff, fast, unforgiving." },
  { id: "b_coral", slot: "blank", name: "Coralwood Blank", cost: 5200, level: 20, stats: { power: 14, control: 14, strength: 40, luck: 6 }, color: "#f27a8a", note: "Grown, not made." },
  { id: "b_frost", slot: "blank", name: "Rimeglass Blank", cost: 9000, level: 26, stats: { power: 18, control: 16, strength: 60, lure: 6 }, color: "#9fd8f2", note: "Never warms in the hand." },
  { id: "b_titan", slot: "blank", name: "Titanium Blank", cost: 16000, level: 32, stats: { power: 26, control: 14, strength: 110, cast: 10 }, color: "#a8b0bd", note: "For fish that weigh more than you." },
  { id: "b_ember", slot: "blank", name: "Emberforged Blank", cost: 28000, level: 40, stats: { power: 32, control: 18, strength: 160, luck: 8 }, color: "#e2552f", note: "Hammered in the caldera." },
  { id: "b_abyss", slot: "blank", name: "Voidglass Blank", cost: 50000, level: 48, stats: { power: 38, control: 24, strength: 260, luck: 14 }, color: "#3a2f6b", note: "Drinks the light around it." },
  { id: "b_star", slot: "blank", name: "Starwoven Blank", cost: 90000, level: 56, stats: { power: 46, control: 30, strength: 400, luck: 20, lure: 10 }, color: "#ffd56b", note: "Spun from fallen starlight." },
  { id: "r_tin", slot: "reel", name: "Tin Reel", cost: 0, level: 1, stats: { power: 2, control: 2 }, note: "Squeaks." },
  { id: "r_brass", slot: "reel", name: "Brass Reel", cost: 300, level: 5, stats: { power: 5, control: 4 }, note: "Smooth drag." },
  { id: "r_spin", slot: "reel", name: "Spinner Reel", cost: 1400, level: 12, stats: { power: 9, control: 7, cast: 5 }, note: "Casts a mile." },
  { id: "r_bait", slot: "reel", name: "Baitcaster", cost: 4800, level: 22, stats: { power: 15, control: 9 }, note: "Pure cranking power." },
  { id: "r_tide", slot: "reel", name: "Tidekeeper Reel", cost: 15000, level: 34, stats: { power: 22, control: 14, luck: 4 }, note: "Hums like the sea." },
  { id: "r_astral", slot: "reel", name: "Astral Reel", cost: 60000, level: 50, stats: { power: 32, control: 22, luck: 8 }, note: "Turns without friction." },
  { id: "l_cotton", slot: "line", name: "Cotton Line", cost: 0, level: 1, stats: { strength: 4 }, note: "Fine for minnows." },
  { id: "l_mono", slot: "line", name: "Mono Line", cost: 200, level: 4, stats: { strength: 12, control: 2 }, note: "Clear and stretchy." },
  { id: "l_braid", slot: "line", name: "Braided Line", cost: 1600, level: 14, stats: { strength: 40, power: 3 }, note: "Doesn't stretch, doesn't break." },
  { id: "l_steel", slot: "line", name: "Steel Leader", cost: 7000, level: 28, stats: { strength: 120, power: 4 }, note: "Teeth-proof." },
  { id: "l_silk", slot: "line", name: "Spidersilk Line", cost: 30000, level: 44, stats: { strength: 260, control: 8 }, note: "Thin as hair, strong as cable." },
  { id: "h_bent", slot: "hook", name: "Bent Pin", cost: 0, level: 1, stats: { control: 1 }, note: "Better than nothing." },
  { id: "h_barb", slot: "hook", name: "Barbed Hook", cost: 250, level: 4, stats: { control: 4, lure: 2 }, note: "Fish stay on." },
  { id: "h_circle", slot: "hook", name: "Circle Hook", cost: 1200, level: 10, stats: { control: 6, luck: 3 }, note: "Sets itself." },
  { id: "h_gold", slot: "hook", name: "Gold Hook", cost: 6000, level: 24, stats: { luck: 10, lure: 4 }, note: "Fish like shiny things." },
  { id: "h_trident", slot: "hook", name: "Trident Hook", cost: 25000, level: 40, stats: { control: 12, luck: 12, power: 6 }, note: "Three points of no escape." },
];

export const ROD_COLORS = ["#a27a4b", "#c9b46a", "#5a8fd6", "#2f3540", "#f27a8a", "#9fd8f2", "#a8b0bd", "#e2552f", "#3a2f6b", "#ffd56b", "#4fc38a", "#f2f0e6"];

// ---------------------------------------------------------------------------
// Enchantments: applied with Sea Glass at the Enchanting Altar.

export interface Enchant {
  id: string;
  name: string;
  max: number;
  /** Sea Glass per level (level n costs cost * n) */
  cost: number;
  level: number;
  desc: (lv: number) => string;
  stats?: (lv: number) => Partial<RodStats>;
  /** colour of the rod glow */
  glow: string;
  /** cannot share a rod with these */
  clash?: string[];
}
export const ENCHANTS: Enchant[] = [
  { id: "lure", name: "Lure", max: 5, cost: 3, level: 3, desc: (l) => `Bites come ${l * 8}% faster.`, stats: (l) => ({ lure: l * 4 }), glow: "#7ff5ff" },
  { id: "fortune", name: "Fortune", max: 5, cost: 5, level: 6, desc: (l) => `+${l * 4} luck for rarer fish.`, stats: (l) => ({ luck: l * 4 }), glow: "#ffd56b" },
  { id: "tough", name: "Unbreaking", max: 3, cost: 4, level: 5, desc: (l) => `Line holds ${l * 20}% more tension.`, glow: "#c8d2e0" },
  { id: "midas", name: "Midas", max: 3, cost: 8, level: 12, desc: (l) => `Fish sell for ${l * 10}% more.`, glow: "#f2c14e", clash: ["scholar"] },
  { id: "scholar", name: "Scholar", max: 3, cost: 8, level: 12, desc: (l) => `+${l * 15}% XP from every catch.`, glow: "#b07bff", clash: ["midas"] },
  { id: "magnet", name: "Magnet", max: 3, cost: 6, level: 10, desc: (l) => `Treasure is ${l * 50}% more likely; junk turns into coins.`, glow: "#e0533d" },
  { id: "frost", name: "Frostbite", max: 3, cost: 7, level: 18, desc: (l) => `Hooked fish tire ${l * 12}% faster.`, glow: "#9fd8f2", clash: ["blaze"] },
  { id: "blaze", name: "Blaze", max: 3, cost: 7, level: 18, desc: (l) => `+${l * 6} power while reeling.`, stats: (l) => ({ power: l * 6 }), glow: "#ff6a2a", clash: ["frost"] },
  { id: "tides", name: "Tidecaller", max: 3, cost: 9, level: 22, desc: (l) => `Weather-only fish appear in any weather ${l * 10}% of the time.`, glow: "#2f8fb5" },
  { id: "giant", name: "Titan's Grip", max: 3, cost: 10, level: 28, desc: (l) => `Fish weigh up to ${l * 8}% more.`, glow: "#a8b0bd" },
  { id: "twin", name: "Twin Hook", max: 2, cost: 14, level: 34, desc: (l) => `${l * 6}% chance to land a second fish of the same kind.`, glow: "#4fc38a" },
  { id: "echo", name: "Echo", max: 1, cost: 30, level: 45, desc: () => "Shows the hooked fish's silhouette and rarity before the strike.", glow: "#9fe6f2" },
  { id: "abyssal", name: "Abyssal", max: 1, cost: 40, level: 45, desc: () => "Mythic fish are twice as likely.", glow: "#5a3fd6" },
];

// ---------------------------------------------------------------------------
// Pets: hatched from eggs, level up by being fed fish.

export type PetBonus = "luck" | "xp" | "coins" | "bite" | "treasure" | "tension" | "weight" | "glass";
export interface PetDef {
  id: string;
  name: string;
  kind: "cat" | "otter" | "gull" | "turtle" | "crab" | "seal" | "axolotl" | "jelly" | "dragon" | "phoenix" | "penguin" | "frog";
  rarity: Rarity;
  bonus: PetBonus;
  /** bonus per level, in percent */
  per: number;
  colors: [string, string];
  note: string;
}
export const PET_BONUS_LABEL: Record<PetBonus, string> = { luck: "Luck", xp: "XP", coins: "Sell price", bite: "Bite speed", treasure: "Treasure", tension: "Tension zone", weight: "Fish weight", glass: "Sea Glass" };
export const PETS: PetDef[] = [
  { id: "tabby", name: "Dockside Tabby", kind: "cat", rarity: "common", bonus: "bite", per: 2, colors: ["#e3a35a", "#fff1dc"], note: "Sits very close to the bucket." },
  { id: "frog", name: "Lily Frog", kind: "frog", rarity: "common", bonus: "xp", per: 2, colors: ["#6fae4f", "#d9ec9a"], note: "Ribbits when a fish bites." },
  { id: "crab", name: "Hermit Crab", kind: "crab", rarity: "common", bonus: "treasure", per: 4, colors: ["#d2563a", "#f3e1c2"], note: "Collects shiny junk." },
  { id: "gull", name: "Salty Gull", kind: "gull", rarity: "uncommon", bonus: "coins", per: 2, colors: ["#f4f6f8", "#f2b33d"], note: "Haggles at the market. Loudly." },
  { id: "otter", name: "River Otter", kind: "otter", rarity: "uncommon", bonus: "tension", per: 1.5, colors: ["#8a5a3a", "#e7cfb0"], note: "Holds the line with its paws." },
  { id: "penguin", name: "Rockhopper", kind: "penguin", rarity: "uncommon", bonus: "weight", per: 1.5, colors: ["#25283a", "#f6f6f2"], note: "Brings home only the big ones." },
  { id: "turtle", name: "Sea Turtle", kind: "turtle", rarity: "rare", bonus: "luck", per: 2, colors: ["#4f9a6a", "#e6d6a0"], note: "Has seen everything twice." },
  { id: "seal", name: "Harbor Seal", kind: "seal", rarity: "rare", bonus: "xp", per: 3, colors: ["#8c96a3", "#d9dee5"], note: "Claps for every catch." },
  { id: "axolotl", name: "Axolotl", kind: "axolotl", rarity: "epic", bonus: "glass", per: 4, colors: ["#f7a6c2", "#ffe3ee"], note: "Finds Sea Glass in the mud." },
  { id: "jelly", name: "Moon Jelly", kind: "jelly", rarity: "epic", bonus: "luck", per: 3, colors: ["#c9b8ff", "#f4efff"], note: "Glows brighter near rare fish." },
  { id: "dragon", name: "Tide Dragon", kind: "dragon", rarity: "legendary", bonus: "coins", per: 4, colors: ["#2f8fb5", "#9fe6f2"], note: "Hoards coins, shares some." },
  { id: "scribecrab", name: "Scribe Crab", kind: "crab", rarity: "legendary", bonus: "treasure", per: 6, colors: ["#6f8f9a", "#e8dcc0"], note: "Keeps the Archive's ledger in its claws. Archive reward only." },
  { id: "phoenix", name: "Ember Phoenix", kind: "phoenix", rarity: "mythic", bonus: "luck", per: 5, colors: ["#ff6a2a", "#ffd36b"], note: "A legend that chose you." },
];
export interface EggDef {
  id: string;
  name: string;
  cost: number;
  level: number;
  /** pet id -> weight */
  table: Record<string, number>;
  color: string;
}
export const EGGS: EggDef[] = [
  { id: "egg_shore", name: "Shore Egg", cost: 500, level: 3, table: { tabby: 40, frog: 30, crab: 25, gull: 5 }, color: "#f3e1c2" },
  { id: "egg_tide", name: "Tide Egg", cost: 3500, level: 12, table: { gull: 30, otter: 30, penguin: 25, turtle: 10, seal: 5 }, color: "#9fd4f0" },
  { id: "egg_coral", name: "Coral Egg", cost: 15000, level: 24, table: { turtle: 35, seal: 30, axolotl: 20, jelly: 14, dragon: 1 }, color: "#f7a6c2" },
  { id: "egg_ember", name: "Ember Egg", cost: 60000, level: 40, table: { axolotl: 30, jelly: 30, dragon: 35, phoenix: 5 }, color: "#ff8a4a" },
];
export const PET_MAX_LEVEL = 20;
export const petXpFor = (lv: number) => Math.round(30 * Math.pow(lv, 1.6));

// ---------------------------------------------------------------------------
// Equipment: five slots, wearable by the angler.

export type GearSlot = "hat" | "vest" | "gloves" | "boots" | "charm";
export const GEAR_SLOTS: GearSlot[] = ["hat", "vest", "gloves", "boots", "charm"];
export interface GearDef {
  id: string;
  slot: GearSlot;
  name: string;
  cost: number;
  level: number;
  set?: string;
  stats: Partial<RodStats> & { xp?: number; coins?: number };
  color: string;
  note: string;
}
export const GEAR: GearDef[] = [
  { id: "g_straw", slot: "hat", name: "Straw Hat", cost: 80, level: 1, stats: { lure: 2 }, color: "#e8c86a", note: "Shade and patience." },
  { id: "g_cap", slot: "hat", name: "Captain's Cap", cost: 2400, level: 14, set: "captain", stats: { luck: 4, control: 2 }, color: "#24375b", note: "Commands respect from fish." },
  { id: "g_sou", slot: "hat", name: "Sou'wester", cost: 6000, level: 22, set: "storm", stats: { strength: 20, lure: 4 }, color: "#f2c14e", note: "Made for storms." },
  { id: "g_crown", slot: "hat", name: "Coral Crown", cost: 30000, level: 40, set: "coral", stats: { luck: 10, xp: 10 }, color: "#f27a8a", note: "The reef chose its ruler." },
  { id: "g_vest", slot: "vest", name: "Canvas Vest", cost: 200, level: 2, stats: { control: 2 }, color: "#8a9a5b", note: "Twenty pockets, all empty." },
  { id: "g_coat", slot: "vest", name: "Captain's Coat", cost: 3000, level: 14, set: "captain", stats: { power: 4, coins: 5 }, color: "#24375b", note: "Brass buttons, salt stains." },
  { id: "g_slicker", slot: "vest", name: "Storm Slicker", cost: 7500, level: 22, set: "storm", stats: { strength: 30, control: 3 }, color: "#f2c14e", note: "Rain rolls right off." },
  { id: "g_scale", slot: "vest", name: "Coral Scale Mail", cost: 36000, level: 40, set: "coral", stats: { power: 10, strength: 60 }, color: "#f27a8a", note: "Light as water." },
  { id: "g_gloves", slot: "gloves", name: "Work Gloves", cost: 150, level: 2, stats: { power: 2 }, color: "#a68a68", note: "No more line burn." },
  { id: "g_grip", slot: "gloves", name: "Grip Gloves", cost: 2600, level: 16, set: "captain", stats: { power: 5, control: 3 }, color: "#24375b", note: "Never slip." },
  { id: "g_storm", slot: "gloves", name: "Storm Mitts", cost: 6500, level: 22, set: "storm", stats: { power: 6, strength: 20 }, color: "#f2c14e", note: "Warm and dry." },
  { id: "g_coralg", slot: "gloves", name: "Coral Gauntlets", cost: 32000, level: 40, set: "coral", stats: { power: 12, control: 6 }, color: "#f27a8a", note: "Fish feel the pull of the reef." },
  { id: "g_boots", slot: "boots", name: "Rubber Boots", cost: 120, level: 1, stats: { control: 1, cast: 2 }, color: "#3f7a3a", note: "Waterproof, mostly." },
  { id: "g_deck", slot: "boots", name: "Deck Shoes", cost: 2200, level: 14, set: "captain", stats: { control: 4, cast: 4 }, color: "#24375b", note: "Never slip on a wet deck." },
  { id: "g_waders", slot: "boots", name: "Storm Waders", cost: 6000, level: 22, set: "storm", stats: { cast: 8, strength: 10 }, color: "#f2c14e", note: "Walk right into the surf." },
  { id: "g_fins", slot: "boots", name: "Coral Fins", cost: 30000, level: 40, set: "coral", stats: { cast: 12, lure: 6 }, color: "#f27a8a", note: "Half fish, half angler." },
  { id: "g_shell", slot: "charm", name: "Lucky Shell", cost: 400, level: 3, stats: { luck: 3 }, color: "#f3e1c2", note: "Found on the first day." },
  { id: "g_compass", slot: "charm", name: "Old Compass", cost: 4000, level: 15, stats: { xp: 10 }, color: "#c9a33c", note: "Always points to fish." },
  { id: "g_coin", slot: "charm", name: "Doubloon", cost: 9000, level: 25, stats: { coins: 10 }, color: "#f2c14e", note: "From the Sunken Chest." },
  { id: "g_eye", slot: "charm", name: "Leviathan's Eye", cost: 70000, level: 50, stats: { luck: 15, lure: 8 }, color: "#8affff", note: "Still watching." },
];
/** Two pieces: +bonus, four pieces: +more. */
export const GEAR_SETS: Record<string, { name: string; two: string; four: string; twoStats: Partial<RodStats> & { xp?: number; coins?: number }; fourStats: Partial<RodStats> & { xp?: number; coins?: number } }> = {
  captain: { name: "Captain", two: "+5% sell price", four: "+6 luck", twoStats: { coins: 5 }, fourStats: { luck: 6 } },
  storm: { name: "Storm", two: "+20 line strength", four: "+8 power in storms", twoStats: { strength: 20 }, fourStats: { power: 8 } },
  coral: { name: "Coral", two: "+10% XP", four: "+12 luck", twoStats: { xp: 10 }, fourStats: { luck: 12 } },
};

// ---------------------------------------------------------------------------
// Bait: consumables. One is used per cast.

export interface BaitDef {
  id: string;
  name: string;
  cost: number;
  /** pack size */
  pack: number;
  level: number;
  lure: number;
  luck: number;
  /** only these biomes get the bonus (empty = all) */
  biomes?: string[];
  note: string;
}
export const BAIT: BaitDef[] = [
  { id: "worm", name: "Worms", cost: 10, pack: 10, level: 1, lure: 6, luck: 0, note: "The classic." },
  { id: "cricket", name: "Crickets", cost: 30, pack: 10, level: 4, lure: 8, luck: 2, biomes: ["pond", "lake"], note: "Freshwater favourite." },
  { id: "shrimp", name: "Shrimp", cost: 60, pack: 10, level: 10, lure: 10, luck: 3, biomes: ["coast", "deep"], note: "Saltwater favourite." },
  { id: "squidbait", name: "Squid Strips", cost: 200, pack: 10, level: 26, lure: 12, luck: 6, biomes: ["deep"], note: "Big fish can't resist." },
  { id: "glowgrub", name: "Glowgrubs", cost: 400, pack: 10, level: 36, lure: 14, luck: 8, biomes: ["isles", "deep", "lake"], note: "Light in the dark." },
  { id: "golden", name: "Golden Fly", cost: 1500, pack: 5, level: 20, lure: 10, luck: 18, note: "Rare fish only want the best." },
  { id: "stardust", name: "Stardust", cost: 6000, pack: 5, level: 50, lure: 16, luck: 30, note: "Pulled from Cloudharbor's mist." },
];

// ---------------------------------------------------------------------------
// Boats gate biomes.

export const BOATS = [
  { tier: 0, name: "On foot", cost: 0, level: 1, note: "Shore and riverbank only." },
  { tier: 1, name: "Rowboat", cost: 800, level: 7, note: "Reaches the highland lakes." },
  { tier: 2, name: "Skiff", cost: 6000, level: 14, note: "Fast enough for the coast and the reef." },
  { tier: 3, name: "Trawler", cost: 25000, level: 27, note: "Built for the open ocean and the abyss." },
  { tier: 4, name: "Skyship", cost: 120000, level: 41, note: "Rides the caldera's steam up to the clouds." },
];

// ---------------------------------------------------------------------------
// Skill tree: one point per level.

export interface Perk {
  id: string;
  name: string;
  branch: "angler" | "merchant" | "explorer";
  max: number;
  needs?: string;
  desc: (lv: number) => string;
}
export const PERKS: Perk[] = [
  { id: "steady", name: "Steady Hands", branch: "angler", max: 5, desc: (l) => `Safe tension zone +${l * 3}%.` },
  { id: "strongarm", name: "Strong Arm", branch: "angler", max: 5, needs: "steady", desc: (l) => `+${l * 2} reel power.` },
  { id: "quickset", name: "Quick Set", branch: "angler", max: 3, needs: "steady", desc: (l) => `Hook window +${l * 80}ms.` },
  { id: "patience", name: "Patience", branch: "angler", max: 5, desc: (l) => `Bites come ${l * 5}% faster.` },
  { id: "trophy", name: "Trophy Hunter", branch: "angler", max: 5, needs: "patience", desc: (l) => `+${l * 2} luck.` },
  { id: "haggle", name: "Haggler", branch: "merchant", max: 5, desc: (l) => `Fish sell for ${l * 4}% more.` },
  { id: "bulk", name: "Bulk Buyer", branch: "merchant", max: 3, needs: "haggle", desc: (l) => `Shop prices ${l * 5}% lower.` },
  { id: "curator", name: "Curator", branch: "merchant", max: 5, needs: "haggle", desc: (l) => `Aquarium earns ${l * 15}% more.` },
  { id: "glassfinder", name: "Glass Finder", branch: "merchant", max: 5, desc: (l) => `+${l * 8}% Sea Glass from rare fish.` },
  { id: "scout", name: "Scout", branch: "explorer", max: 5, desc: (l) => `Travel fees ${l * 10}% lower.` },
  { id: "salvager", name: "Salvager", branch: "explorer", max: 5, needs: "scout", desc: (l) => `Treasure ${l * 10}% more likely.` },
  { id: "weathered", name: "Weathered", branch: "explorer", max: 3, needs: "scout", desc: (l) => `+${l * 4} luck in rain, storms and snow.` },
  { id: "student", name: "Student of the Sea", branch: "explorer", max: 5, desc: (l) => `+${l * 5}% XP.` },
];

// ---------------------------------------------------------------------------
// Feats: Tidewater's trophies. Each pays coins once per save and is a trophy on the player's Zuno shelf (lib/achievements.ts).

export interface Feat {
  id: string;
  name: string;
  desc: string;
  reward: number;
  tier: "bronze" | "silver" | "gold";
  /** One chance per save. */
  missable?: true;
}
export const FEATS: Feat[] = [
  { id: "first", name: "First Bite", desc: "Catch your first fish.", reward: 50, tier: "bronze" },
  { id: "ten", name: "Getting the Hang of It", desc: "Catch 10 fish.", reward: 100, tier: "bronze" },
  { id: "hundred", name: "Seasoned Angler", desc: "Catch 100 fish.", reward: 800, tier: "silver" },
  { id: "thousand", name: "Living Legend", desc: "Catch 1,000 fish.", reward: 10000, tier: "gold" },
  { id: "rare", name: "Something Shiny", desc: "Catch a Rare fish.", reward: 150, tier: "bronze" },
  { id: "epic", name: "Epic Tale", desc: "Catch an Epic fish.", reward: 500, tier: "silver" },
  { id: "legend", name: "Legend Landed", desc: "Catch a Legendary fish.", reward: 2500, tier: "gold" },
  { id: "mythic", name: "Myth Made Real", desc: "Catch a Mythic fish.", reward: 15000, tier: "gold" },
  { id: "dex25", name: "Field Notes", desc: "Discover 25 species.", reward: 1500, tier: "silver" },
  { id: "dexall", name: "Completionist", desc: "Discover every species.", reward: 50000, tier: "gold" },
  { id: "crafter", name: "Rodsmith", desc: "Build a custom rod.", reward: 100, tier: "bronze" },
  { id: "enchanter", name: "Spark of Magic", desc: "Enchant a rod.", reward: 200, tier: "bronze" },
  { id: "pet", name: "Best Friend", desc: "Hatch a pet.", reward: 200, tier: "bronze" },
  { id: "treasure", name: "X Marks the Spot", desc: "Fish up a Sunken Chest.", reward: 300, tier: "bronze" },
  { id: "heavy", name: "Heavyweight", desc: "Land a fish over 100 kg.", reward: 1000, tier: "silver" },
  { id: "perfect", name: "Perfectionist", desc: "Land 25 perfect catches.", reward: 600, tier: "silver" },
  { id: "tourney", name: "Champion", desc: "Win a tournament.", reward: 1500, tier: "silver" },
  { id: "clean", name: "Soft Hands", desc: "Land your first 10 fish by hand without snapping a line.", reward: 400, tier: "silver", missable: true },
  { id: "upstart", name: "Who Is That Kid?", desc: "Win a tournament before level 10.", reward: 1500, tier: "silver", missable: true },
  { id: "aurora", name: "Night Lights", desc: "Catch a fish under an aurora.", reward: 400, tier: "bronze" },
  { id: "set", name: "Matching Set", desc: "Wear all four pieces of one gear set.", reward: 1200, tier: "silver" },
  { id: "storm", name: "Storm Chaser", desc: "Catch a Legendary fish in a storm.", reward: 4000, tier: "gold" },
  { id: "rarest", name: "Top Shelf", desc: "Catch the rarest fish of every location.", reward: 25000, tier: "gold" },
  { id: "allbiomes", name: "Globetrotter", desc: "Fish in every location.", reward: 5000, tier: "gold" },
];

export const MAX_LEVEL = 70;
export const xpForLevel = (lv: number) => Math.round(80 * Math.pow(lv, 1.75));
/** In-game minutes per real second while fishing. One day = 24 in-game hours. */
export const MINUTES_PER_CAST = 18;

// ---------------------------------------------------------------------------
// v2: RNG systems and long-term progression (save format 2).

/** Enchantment rarity for the altar's random rolls. Rarer enchants show up less often. */
export const ENCHANT_RARITY: Record<string, Rarity> = {
  lure: "common", fortune: "common", tough: "common",
  magnet: "uncommon", midas: "rare", scholar: "rare",
  frost: "rare", blaze: "rare", tides: "epic",
  giant: "epic", twin: "legendary", echo: "legendary", abyssal: "mythic",
};

/** Pet variants. Shiny only comes from eggs; golden and rainbow come from the machines. */
export type PetVariant = "normal" | "shiny" | "golden" | "rainbow";
export const PET_VARIANTS: PetVariant[] = ["normal", "shiny", "golden", "rainbow"];
export const VARIANT_MULT: Record<PetVariant, number> = { normal: 1, shiny: 1.5, golden: 1.75, rainbow: 2.75 };
export const VARIANT_LABEL: Record<PetVariant, string> = { normal: "Normal", shiny: "Shiny", golden: "Golden", rainbow: "Rainbow" };
/** Base odds of a shiny from any egg. */
export const SHINY_ODDS = 1 / 150;
/** Pets of the same kind and variant fed into a machine: each adds this chance; 10 is a sure thing. */
export const MACHINE_PER_PET = 0.1;
export const MACHINE_MAX_PETS = 10;
export const PET_STORAGE = 60;

/** Harbour upgrades, bought with coins. They survive a rebirth. */
export interface Upgrade {
  id: string;
  name: string;
  max: number;
  /** cost of the next level (lv = current level) */
  cost: (lv: number) => number;
  desc: (lv: number) => string;
}
export const UPGRADES: Upgrade[] = [
  { id: "eggluck", name: "Egg luck", max: 10, cost: (l) => Math.round(800 * Math.pow(1.9, l)), desc: (l) => `Rarer pets ${l * 12}% more likely` },
  { id: "petslots", name: "Pet slots", max: 3, cost: (l) => [3000, 25000, 150000][l] ?? 0, desc: (l) => `${1 + l} pet${l ? "s" : ""} fish with you` },
  { id: "multihatch", name: "Multi-hatch", max: 2, cost: (l) => [5000, 60000][l] ?? 0, desc: (l) => (l === 0 ? "Open one egg at a time" : `Open up to ${l === 1 ? 3 : 8} eggs at once`) },
  { id: "shiny", name: "Shiny charm", max: 5, cost: (l) => Math.round(4000 * Math.pow(2.2, l)), desc: (l) => `Shiny odds ×${(1 + l * 0.4).toFixed(1)}` },
  { id: "machine", name: "Machine tuning", max: 5, cost: (l) => Math.round(6000 * Math.pow(2, l)), desc: (l) => `+${l * 4}% machine success per pet` },
  { id: "enchantluck", name: "Altar luck", max: 10, cost: (l) => Math.round(1200 * Math.pow(1.85, l)), desc: (l) => `Rarer enchantments and higher levels ${l * 10}% more likely` },
  { id: "coins", name: "Market reputation", max: 10, cost: (l) => Math.round(1000 * Math.pow(1.8, l)), desc: (l) => `+${l * 5}% coins from fish` },
  { id: "xp", name: "Angler's journal", max: 10, cost: (l) => Math.round(1000 * Math.pow(1.8, l)), desc: (l) => `+${l * 5}% XP` },
];

/** Rebirth: reach this level to retire to the lighthouse and start again stronger. */
export const REBIRTH_LEVEL = 35;
/** Permanent bonus per rebirth, in percent, to coins and XP. */
export const REBIRTH_BONUS = 15;

/** The Legacy tree, bought with Pearls earned from rebirths. Never resets. */
export interface LegacyPerk {
  id: string;
  name: string;
  max: number;
  cost: (lv: number) => number;
  needs?: string;
  desc: (lv: number) => string;
}
export const LEGACY: LegacyPerk[] = [
  { id: "purse", name: "Old purse", max: 5, cost: (l) => 1 + l, desc: (l) => `Start each life with ${500 * Math.max(1, l)} extra coins` },
  { id: "tidesoul", name: "Tide soul", max: 10, cost: (l) => 1 + Math.floor(l / 2), desc: (l) => `+${Math.max(1, l) * 6}% coins forever` },
  { id: "memory", name: "Deep memory", max: 10, cost: (l) => 1 + Math.floor(l / 2), desc: (l) => `+${Math.max(1, l) * 6}% XP forever` },
  { id: "keeneye", name: "Keen eye", max: 10, needs: "tidesoul", cost: (l) => 2 + l, desc: (l) => `+${Math.max(1, l) * 2} luck forever` },
  { id: "bond", name: "Pet bond", max: 2, needs: "memory", cost: (l) => 6 + l * 6, desc: (l) => `+${Math.max(1, l)} pet slot${l > 1 ? "s" : ""}` },
  { id: "hatchery", name: "Lucky hatchery", max: 5, needs: "keeneye", cost: (l) => 4 + l * 2, desc: (l) => `Rarer pets ${Math.max(1, l) * 15}% more likely` },
  { id: "glasswork", name: "Glasswork", max: 5, needs: "memory", cost: (l) => 3 + l, desc: (l) => `+${Math.max(1, l) * 15}% Sea Glass` },
  { id: "harbourmaster", name: "Harbourmaster", max: 1, needs: "keeneye", cost: () => 12, desc: () => "Keep your boat when you rebirth" },
];

// ---------------------------------------------------------------------------
// v3: huge pets and the pet enchant machine.

/** Base odds of a huge pet from any egg. Huge pets are drawn larger and multiply their bonus. */
export const HUGE_ODDS = 1 / 4000;
export const HUGE_MULT = 4;

/** Traits rolled onto a pet at the pet enchant machine. Each adds a flat percent per tier to one stat. */
export interface PetTrait {
  id: string;
  name: string;
  bonus: "luck" | "xp" | "coins" | "bite" | "treasure" | "tension" | "weight" | "glass";
  rarity: Rarity;
  /** percent added per tier (tiers 1 to 3) */
  per: number;
  note: string;
}
export const PET_TRAITS: PetTrait[] = [
  { id: "eager", name: "Eager", bonus: "bite", rarity: "common", per: 4, note: "Wags at every ripple" },
  { id: "studious", name: "Studious", bonus: "xp", rarity: "common", per: 5, note: "Takes notes on every catch" },
  { id: "steady", name: "Steady paws", bonus: "tension", rarity: "uncommon", per: 3, note: "Holds the line with you" },
  { id: "greedy", name: "Greedy", bonus: "coins", rarity: "uncommon", per: 5, note: "Haggles harder than you do" },
  { id: "digger", name: "Digger", bonus: "treasure", rarity: "rare", per: 10, note: "Sniffs out chests" },
  { id: "hefty", name: "Hefty", bonus: "weight", rarity: "rare", per: 4, note: "Only fetches the big ones" },
  { id: "glassy", name: "Glass-eyed", bonus: "glass", rarity: "epic", per: 8, note: "Spots Sea Glass in the shallows" },
  { id: "charmed", name: "Charmed", bonus: "luck", rarity: "legendary", per: 6, note: "Rare fish come to it" },
];
export const MAX_TRAIT_TIER = 3;

// ---------------------------------------------------------------------------
// v5: fish modifiers, rolled on every catch. Luck makes them more likely.

export interface FishMod {
  id: string;
  name: string;
  /** base chance per catch */
  chance: number;
  /** sell value multiplier */
  value: number;
  /** XP multiplier */
  xp: number;
  /** tint laid over the fish art, and the label colour */
  color: string;
}
/** Thirty mutations, common first. Each rolls on its own, so most fish carry one to three and they stack (values multiply). */
export const FISH_MODS: FishMod[] = [
  { id: "silver", name: "Silver", chance: 0.3, value: 1.3, xp: 1.09, color: "#c8d2e0" },
  { id: "glossy", name: "Glossy", chance: 0.28, value: 1.2, xp: 1.06, color: "#eef0f5" },
  { id: "spotted", name: "Spotted", chance: 0.26, value: 1.15, xp: 1.04, color: "#a68a68" },
  { id: "striped", name: "Striped", chance: 0.25, value: 1.15, xp: 1.04, color: "#7d8a99" },
  { id: "albino", name: "Albino", chance: 0.18, value: 1.5, xp: 1.15, color: "#fbf6ea" },
  { id: "shadow", name: "Shadow", chance: 0.16, value: 1.5, xp: 1.15, color: "#3a3f55" },
  { id: "frozen", name: "Frozen", chance: 0.14, value: 1.6, xp: 1.18, color: "#9fd8f2" },
  { id: "scorched", name: "Scorched", chance: 0.14, value: 1.6, xp: 1.18, color: "#e2552f" },
  { id: "gold", name: "Gold", chance: 0.12, value: 2, xp: 1.3, color: "#f2c14e" },
  { id: "coral", name: "Coral", chance: 0.11, value: 1.8, xp: 1.24, color: "#f27a8a" },
  { id: "stormy", name: "Stormy", chance: 0.1, value: 1.9, xp: 1.27, color: "#6b8fb0" },
  { id: "mossy", name: "Mossy", chance: 0.1, value: 1.7, xp: 1.21, color: "#5f8a4b" },
  { id: "electric", name: "Electric", chance: 0.08, value: 2.2, xp: 1.36, color: "#ffe27a" },
  { id: "crystal", name: "Crystal", chance: 0.07, value: 2.4, xp: 1.42, color: "#cfefff" },
  { id: "diamond", name: "Diamond", chance: 0.05, value: 3, xp: 1.6, color: "#9fe6f2" },
  { id: "emerald", name: "Emerald", chance: 0.045, value: 3.2, xp: 1.66, color: "#4fc38a" },
  { id: "sapphire", name: "Sapphire", chance: 0.04, value: 3.4, xp: 1.72, color: "#3d6fe0" },
  { id: "ruby", name: "Ruby", chance: 0.035, value: 3.6, xp: 1.78, color: "#e5484d" },
  { id: "amethyst", name: "Amethyst", chance: 0.03, value: 3.8, xp: 1.84, color: "#a45cff" },
  { id: "lunar", name: "Lunar", chance: 0.025, value: 4, xp: 1.9, color: "#d9dcf5" },
  { id: "solar", name: "Solar", chance: 0.02, value: 4.5, xp: 2.05, color: "#ffb84a" },
  { id: "prismatic", name: "Prismatic", chance: 0.015, value: 5, xp: 2.2, color: "#ff7ad9" },
  { id: "toxic", name: "Toxic", chance: 0.012, value: 5.5, xp: 2.35, color: "#8fdc3c" },
  { id: "radioactive", name: "Radioactive", chance: 0.01, value: 7, xp: 2.8, color: "#b6ff3c" },
  { id: "ghostly", name: "Ghostly", chance: 0.008, value: 8, xp: 3.1, color: "#c9d2ff" },
  { id: "cosmic", name: "Cosmic", chance: 0.005, value: 10, xp: 3.7, color: "#7a5cff" },
  { id: "digitized", name: "Digitized", chance: 0.003, value: 15, xp: 5.2, color: "#3d8bfd" },
  { id: "glitched", name: "Glitched", chance: 0.002, value: 18, xp: 6.1, color: "#ff4f8b" },
  { id: "ancient", name: "Ancient", chance: 0.0012, value: 25, xp: 8.2, color: "#b4a786" },
  { id: "godlike", name: "Godlike", chance: 0.0003, value: 60, xp: 18.7, color: "#fff4c2" },
];

/** Auto-fishing (AFK): fast casts and bites, a quick reel, but never better than two stars. */
export const AUTO_REEL_MULT = 1.9;
export const AUTO_MAX_STARS = 2;
/** Ultra fish: auto-fishing at double speed; every ultra catch sells for 23% less. */
export const ULTRA_VALUE = 0.77;
/** Usain: auto-fishing at triple speed; every Usain catch sells for 40% less. */
export const USAIN_VALUE = 0.6;
/** Speed modes for auto-fishing: simulation speed and the value kept. */
export const AUTO_SPEEDS = { auto: { speed: 1, value: 1 }, ultra: { speed: 2, value: 0.77 }, usain: { speed: 3, value: 0.6 } } as const;

// ---------------------------------------------------------------------------
// 5.0 Seasons: four seasons of 7 days. Each leans on some fish shapes and some market prices.

export type SeasonId = "spring" | "summer" | "autumn" | "winter";
export const SEASON_DAYS = 7;
export interface SeasonInfo {
  id: SeasonId;
  name: string;
  blurb: string;
  /** roll-weight multiplier per fish shape (missing = 1) */
  fish: Partial<Record<FishShape, number>>;
  /** market price multiplier per fish shape (missing = 1) */
  price: Partial<Record<FishShape, number>>;
  festival: { id: string; name: string; blurb: string; colors: [string, string]; title: { id: string; name: string } };
}
export const SEASON_MODS: Record<SeasonId, SeasonInfo> = {
  spring: {
    id: "spring", name: "Spring", blurb: "Rivers run high and the small schools gather.",
    fish: { round: 1.2, koi: 1.25, long: 1.1, shark: 0.85 },
    price: { round: 1.08, koi: 1.1, shark: 0.95 },
    festival: { id: "bloom", name: "Blossom Regatta", blurb: "A cosmetic-only contest. Prizes are rod colours and a title.", colors: ["#f5a9c8", "#b8e08a"], title: { id: "blossom-angler", name: "Blossom Angler" } },
  },
  summer: {
    id: "summer", name: "Summer", blurb: "Warm water draws big predators and rays.",
    fish: { shark: 1.3, ray: 1.25, long: 1.15, eel: 0.85 },
    price: { shark: 1.1, ray: 1.1, eel: 0.95 },
    festival: { id: "sunfest", name: "Sunfest Derby", blurb: "A cosmetic-only contest. Prizes are rod colours and a title.", colors: ["#ffb347", "#3fd0c9"], title: { id: "sun-caster", name: "Sun Caster" } },
  },
  autumn: {
    id: "autumn", name: "Autumn", blurb: "Eels run and the deep dwellers rise.",
    fish: { eel: 1.3, angler: 1.2, flat: 1.2, puffer: 0.85 },
    price: { eel: 1.1, flat: 1.08, puffer: 0.95 },
    festival: { id: "harvest", name: "Harvest Haul", blurb: "A cosmetic-only contest. Prizes are rod colours and a title.", colors: ["#c8672b", "#8b5a2b"], title: { id: "harvest-hauler", name: "Harvest Hauler" } },
  },
  winter: {
    id: "winter", name: "Winter", blurb: "Cold and quiet. Squid and puffers hold the deep.",
    fish: { squid: 1.3, puffer: 1.2, angler: 1.1, koi: 0.8, round: 0.9 },
    price: { squid: 1.1, puffer: 1.1, round: 0.95 },
    festival: { id: "frostfair", name: "Frost Fair", blurb: "A cosmetic-only contest. Prizes are rod colours and a title.", colors: ["#bfe6ff", "#6b7fd6"], title: { id: "frost-fisher", name: "Frost Fisher" } },
  },
};
/** Festival rod colours, by season. Granted by festival placings only. */
export const FESTIVAL_COLORS: string[] = (Object.values(SEASON_MODS) as SeasonInfo[]).flatMap((x) => x.festival.colors);
/** The festival runs on the last two days of each season. */
export const FESTIVAL_FROM_DAY = 6;

// ---------------------------------------------------------------------------
// 5.0 Weather mechanics (small): rain bites faster, storms stir up rare fish.

export const WEATHER_BITE_PCT: Partial<Record<Weather, number>> = { rain: 5, storm: 3 };
/** multiplier on epic-and-above roll weights */
export const STORM_RARE_MULT = 1.15;

// ---------------------------------------------------------------------------
// 5.0 Rod mastery: catches on a rod earn mastery XP; tiers 0-5 unlock small perks.

/** XP needed for tiers 1..5 */
export const MASTERY_THRESHOLDS = [25, 100, 300, 800, 2000] as const;
export const MASTERY_MAX_TIER = 5;
/** mastery XP per catch, by rarity */
export const MASTERY_XP: Record<Rarity, number> = { common: 1, uncommon: 1.5, rare: 3, epic: 6, legendary: 12, mythic: 25 };
export interface MasteryPerk {
  tier: number;
  label: string;
  stats?: Partial<RodStats>;
  bucket?: number;
  /** reserved for the Echo system */
  echoReady?: boolean;
}
export const MASTERY_PERKS: MasteryPerk[] = [
  { tier: 1, label: "+2 Luck", stats: { luck: 2 } },
  { tier: 2, label: "+3 Control", stats: { control: 3 } },
  { tier: 3, label: "Faster reel (+4 Power)", stats: { power: 4 } },
  { tier: 4, label: "+1 bucket slot", bucket: 1 },
  { tier: 5, label: "Echo-ready", echoReady: true },
];
/** Trim colour drawn on the rod at each tier (index = tier, 0 = none). */
export const MASTERY_TRIM = ["", "#b87333", "#c0c8d4", "#ffd56b", "#6ee7d8", "#c084fc"];
export const MASTERY_NAMES = ["Novice", "Bronze", "Silver", "Gold", "Teal", "Master"];

// ---------------------------------------------------------------------------
// 5.0 Buffs: timed bonuses (cooking will apply them). `effect` is a key of Totals.

export type BuffEffect = "luck" | "control" | "power" | "xp" | "coins" | "bite" | "treasure";
export interface BuffDef {
  id: string;
  label: string;
  effect: BuffEffect;
  pct: number;
}
export const BUFFS: BuffDef[] = [
  { id: "lucky_stew", label: "Lucky Stew", effect: "luck", pct: 8 },
  { id: "steady_broth", label: "Steady Broth", effect: "control", pct: 6 },
  { id: "hearty_chowder", label: "Hearty Chowder", effect: "power", pct: 6 },
  { id: "scholar_tea", label: "Scholar's Tea", effect: "xp", pct: 15 },
  { id: "merchant_pie", label: "Merchant's Pie", effect: "coins", pct: 10 },
  { id: "bright_bait_roll", label: "Bright Bait Roll", effect: "bite", pct: 10 },
  { id: "angler_chowder", label: "Angler's Chowder", effect: "bite", pct: 10 },
];
export const buffById = (id: string) => BUFFS.find((b) => b.id === id);

// ---------------------------------------------------------------------------
// 5.0 Titles, collection rewards and cosmetic colours

/** Every angler title. Earned titles are stored in `TwSave.cosmetics` as "title:<id>". */
export const TITLES: Array<{ id: string; name: string }> = [
  ...(Object.values(SEASON_MODS) as SeasonInfo[]).map((x) => x.festival.title),
  { id: "willow-warden", name: "Willow Warden" },
  { id: "highland-hermit", name: "Highland Hermit" },
  { id: "saltbell-sailor", name: "Saltbell Sailor" },
  { id: "deep-drifter", name: "Deep Blue Drifter" },
  { id: "skyfire-sage", name: "Skyfire Sage" },
  { id: "archivist", name: "Archivist" },
];
export const titleName = (id: string | null | undefined): string => TITLES.find((x) => x.id === id)?.name ?? "";

/** Rod colours granted by Fishdex completion (100% of a water). */
export const COLLECTION_COLORS: Record<string, string> = { pond: "#6fae4f", lake: "#4a86c8", coast: "#e8765a", deep: "#1b3a78", isles: "#d8582c", archive: "#8e7cc3" };
export const COSMETIC_COLORS: string[] = [...FESTIVAL_COLORS, ...Object.values(COLLECTION_COLORS)];
export const COLLECTION_TITLES: Record<string, string> = { pond: "willow-warden", lake: "highland-hermit", coast: "saltbell-sailor", deep: "deep-drifter", isles: "skyfire-sage", archive: "archivist" };
/** Fishdex completion milestones, as percentages of a water's species. */
export const COLLECTION_STEPS = [25, 50, 100] as const;
