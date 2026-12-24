/** EA's abilities in this game's words, first choice first: the first one open to his position that he does not have yet. */
export const XFACTOR_MAP = {
  Bazooka: ["deep_sight"], Dots: ["surgeon"], "Pro Reads": ["surgeon"], "Run & Gun": ["houdini"], Truzz: ["houdini"], "Brick Wall": ["ice_age"],
  "Ankle Breaker": ["burner", "daylight"], "First One Free": ["daylight"], "Freight Train": ["wrecking_ball"], Phenom: ["runaway", "vault"],
  "Double Me": ["above_the_rim"], "YAC 'Em Up": ["chain_gang"],
  "Unstoppable Force": ["jailbreak"], Relentless: ["motor"], "Dual Threat": ["game_wrecker", "motor"], Fearmonger: ["game_wrecker"], "Momentum Shift": ["immovable"],
  Reinforcement: ["radar"], "Universal Coverage": ["radar", "blanket"], Shutdown: ["lights_out", "pickpocket"], Bottleneck: ["blanket", "pickpocket"],
};
const INSIDE = ["traffic_grip", "sure_thing", "press_breaker"], OUTSIDE = ["late_hands", "snap_break", "traffic_grip"], DEEP = ["sky_reach", "double_move", "extra_gear"];
const ZONE_KO = ["route_jumper", "lurker", "diagnose"], ROUTE_KO = ["strip_artist", "third_lock", "jam_artist"], DEEP_KO = ["ball_thief", "island", "stay_home"];
export const ABILITY_MAP = {
  "3rd Down Threat": ["sure_thing"], Acrobat: ["sky_reach", "late_hands"], "Adrenaline Rush": ["closer", "full_tank"], "All Day": ["anchor", "full_tank"], "Arm Bar": ["second_wind", "traffic_grip"],
  "B.O.G.O.": ["hand_fighter", "fury"], "Backfield Mismatch": ["outlet"], Backlash: ["fresh_legs"], "Bench Press": ["strip_artist"], Bruiser: ["piledriver"], Clutch: ["fresh_legs"],
  "Dashing Deadeye": ["off_balance"], "Deep Elite": DEEP, "Deep In Elite": DEEP, "Deep In Zone KO": DEEP_KO, "Deep Out Elite": ["double_move", ...DEEP], "Deep Out Zone KO": ["island", ...DEEP_KO], "Deep Route KO": DEEP_KO,
  Deflator: ["thunderclap", "closer", "long_arms"], Demoralizer: ["thunderclap", "bull_rush"], "Edge Protector": ["dancing_bear", "anchor"], "Edge Threat": ["first_step"], "El Toro": ["bull_rush"], Energizer: ["fresh_legs", "second_wind"],
  Enforcer: ["thunderclap", "freight", "long_arms"], Evasive: ["jump_cut"], Extender: ["ice_pocket"], "Extra Credit": ["full_tank", "closer"], Fastbreak: ["escape_key"], Fearless: ["ice_pocket", "comeback_kid"],
  "Flat Zone KO": ["sideline_sprint", ...ZONE_KO], "Gift-Wrapped": ["chain_mover"], "Goal Line Stuff": ["goal_stone"], Gunslinger: ["quick_trigger"], "High Point Deadeye": ["moon_ball"], "Human Joystick": ["crease_finder", "jump_cut"],
  "Inside Deadeye": ["chain_mover"], "Inside Shade": ["mirror"], "Inside Stuff": ["gap_shooter"], "Instant Rebate": ["full_tank"], "Interior Threat": ["first_step"], Ironman: ["route_jumper"], "Juke Box": ["jump_cut", "escape_key"],
  Linchpin: ["stunt_reader"], "Lofting Deadeye": ["moon_ball"], "Long Range Deadeye": ["moon_ball"], Lumberjack: ["strip_artist"], Lurker: ["lurker", "route_jumper"], "Matchup Nightmare": ["press_breaker", "outlet"],
  "Max Effort": ["hand_fighter", "closer"], "Medium Route KO": ROUTE_KO, "Mid In Elite": INSIDE, "Mid Out Elite": OUTSIDE.concat("outlet"), "Mid Zone KO": ZONE_KO, "Mr. Big Stop": ["fury"], "Nasty Streak": ["mauler"],
  "No Outsiders": ["long_arms", "gap_shooter"], "No-Look Deadeye": ["sleight", "off_balance"], "On The Ball": ["stay_home"], "One Step Ahead": ["mirror", "route_jumper"], "Out My Way": ["green_dog", "sideline_sprint", "hand_fighter"],
  Outmatched: ["screen_sniffer", "sideline_sprint"], "Outside Shade": ["mirror", "island"], "Pass Protector": ["silent_count", "iron_wrists"], "Pocket Deadeye": ["quick_trigger"], "Post Up": ["mauler", "surge"], "Puller Elite": ["escort"],
  "Quick Jump": ["first_step", "fury", "press_breaker", "closer"], "Reach For It": ["pile_mover"], Recuperation: ["full_tank", "sideline_sprint"], "Red Zone Deadeye": ["needle"], "Red Zone Threat": ["end_zone_magnet"], "Roaming Deadeye": ["quick_trigger"],
  "Route Technician": ["snap_break", "late_hands", "outlet"], "Run Protector": ["surge", "red_zone_road"], "Run Stopper": ["goal_stone", "long_arms"], "Runoff Elite": ["double_move"], "Screen Protector": ["escort"], "Secure Protector": ["iron_wrists", "anchor"],
  "Secure Tackler": ["long_arms", "freight"], "Short In Elite": INSIDE, "Short Out Elite": ["press_breaker", ...OUTSIDE], "Short Route KO": ["jam_artist", "third_lock", "green_dog", "screen_sniffer"], "Sideline Deadeye": ["frozen_rope"], "Slot-O-Matic": ["snap_break"],
  Steamroller: ["pile_mover"], "Swim Club": ["hand_fighter"], Tank: ["piledriver", "lead_hammer"], "Threat Detector": ["stunt_reader"], "Tough Nut": ["anchor"], "Under Pressure": ["closer", "fury"], Unpredictable: ["fury", "hand_fighter"], "Zen Kicker": ["ice_veins"],
};
/** One or two gifts past 99 for the men who are known for them. Everybody else stays inside EA's scale. */
const s = (team, a) => ({ team, a });
export const SPECIAL = {
  "patrick mahomes": s("KC", { thp: 108 }), "josh allen": s("BUF", { thp: 112, str: 88 }), "joe milton": s("PHI", { thp: 116 }), "justin herbert": s("LAC", { thp: 105 }), "matthew stafford": s("LAR", { thp: 104 }), "anthony richardson": s("IND", { thp: 106 }),
  "joe burrow": s("CIN", { tas: 104, tam: 105 }), "brock purdy": s("SF", { tam: 102 }), "lamar jackson": s("BAL", { spd: 103, agi: 108 }),
  "cam skattebo": s("NYG", { str: 104 }), "derrick henry": s("BAL", { str: 105 }), "jahmyr gibbs": s("DET", { spd: 105, agi: 104 }), "bijan robinson": s("ATL", { agi: 106 }), "saquon barkley": s("PHI", { agi: 103 }), "christian mccaffrey": s("SF", { rte: 100, bcv: 103 }), "kenneth walker": s("KC", { bcv: 102 }), "patrick ricard": s("NYG", { rbk: 104 }),
  "xavier worthy": s("KC", { spd: 110 }), "jameson williams": s("DET", { spd: 104 }), "kavontae turpin": s("DAL", { spd: 104, agi: 103 }), "jamarr chase": s("CIN", { cat: 105, awr: 102 }), "justin jefferson": s("MIN", { rte: 108 }), "puka nacua": s("LAR", { cat: 107 }), "jaxon smithnjigba": s("SEA", { rte: 106 }), "amonra st brown": s("DET", { cat: 104 }), "ceedee lamb": s("DAL", { cat: 102 }), "george pickens": s("DAL", { cat: 103 }), "drake london": s("ATL", { cat: 102 }), "mike evans": s("SF", { cat: 102 }),
  "trey mcbride": s("ARI", { cat: 106 }), "brock bowers": s("LV", { cat: 105 }), "travis kelce": s("KC", { awr: 104 }),
  "penei sewell": s("DET", { rbk: 108 }), "trent williams": s("SF", { rbk: 105 }), "jordan mailata": s("PHI", { str: 108 }), "quinn meinerz": s("DEN", { rbk: 104 }), "quenton nelson": s("SEA", { str: 104 }), "creed humphrey": s("KC", { rbk: 103 }), "garett bolles": s("DEN", { pbk: 103 }),
  "myles garrett": s("LAR", { prs: 114, str: 102 }), "micah parsons": s("GB", { prs: 109 }), "will anderson": s("HOU", { prs: 106 }), "aidan hutchinson": s("DET", { prs: 106 }), "maxx crosby": s("LV", { prs: 104, tak: 102 }), "tj watt": s("PIT", { prs: 103, awr: 104 }), "nick bosa": s("SF", { prs: 103 }), "aaron donald": s("LAR", { str: 108, prs: 106 }), "jeffery simmons": s("CHI", { str: 105 }), "vita vea": s("TB", { str: 112 }), "derrick brown": s("CAR", { str: 105 }), "dexter lawrence": s("CIN", { str: 108 }),
  "fred warner": s("SF", { awr: 110, tak: 103 }), "bobby wagner": s("DET", { tak: 102 }), "pat surtain": s("DEN", { mcv: 108 }), "trent mcduffie": s("LAR", { mcv: 103 }), "denzel ward": s("CLE", { mcv: 103 }), "jessie bates": s("JAX", { zcv: 103 }), "kyle hamilton": s("BAL", { zcv: 103, tak: 101 }), "derwin james": s("LAC", { tak: 103 }),
  "brandon aubrey": s("DAL", { kpw: 114 }), "cam little": s("JAX", { kpw: 113 }), "michael dickson": s("SEA", { kpw: 106, kac: 104 }), "evan mcpherson": s("CIN", { kac: 102 }),
};
