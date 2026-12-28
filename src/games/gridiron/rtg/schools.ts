/**
 * The schools of Road to Glory: a hundred colleges in ten conferences, and the high schools of the town you come from. All made up:
 * no real school's name, mark, mascot or song.
 */
import { clamp, gauss, hashSeed, pick, randInt, rngFor, shuffle, type Rng } from "../gmRandom";
import type { TeamSeed } from "../gmLeague";
import type { OffScheme } from "../gmTypes";

export type Region = "East" | "South" | "Midwest" | "Plains" | "Mountain" | "West";
export interface College {
  id: number;
  name: string;
  mascot: string;
  abbr: string;
  colors: [string, string];
  region: Region;
  conf: string;
  /** One to five: money, buildings, fame. It moves with what happens. */
  stars: number;
}
const C = (conf: string, region: Region, rows: string): Array<Omit<College, "id">> => rows.split(";").map((x) => {
  const [name, mascot, abbr, a, b, stars] = x.split(",");
  return { name, mascot, abbr, colors: [`#${a}`, `#${b}`], region, conf, stars: Number(stars) };
});
const ALL: Array<Omit<College, "id">> = [
  ...C("Harbor", "East", "Atlantic Point,Lightkeepers,APT,0b3c5d,f2c14e,4;Port Hollis,Mariners,PHO,12355b,e8e9eb,3;Eastmarch,Sentries,EMR,5b1a18,f0d9b5,5;Fairhaven,Terns,FHV,1f6f78,fefefe,2;Old Colony,Patrols,OCO,3d2c2e,d4a24c,3;Capital City,Ushers,CAP,2a2a72,d9d9d9,4;Tidewell,Rays,TDW,006d77,edf6f9,2;Granite Bay,Quarrymen,GRB,495057,ffb703,3;Northport,Foghorns,NPT,264653,e9c46a,2;Merrow,Herons,MRW,2b4141,8ab0ab,1"),
  ...C("Bluestone", "East", "Bluegrass,Trotters,BLG,1b4965,cae9ff,4;Stonegate,Rams,STG,6a040f,f8f9fa,3;Hollow Creek,Foxes,HCK,bc4b16,fff1e6,2;Ridgemont,Lancers,RDG,003049,fcbf49,5;Laurel Valley,Bobwhites,LVA,31572c,ecf39e,3;Coalton Tech,Drillers,CTC,212529,ff7b00,2;Highbridge,Tollmen,HBR,4a4e69,f2e9e4,3;Kingsway,Falconers,KGW,560bad,f7d716,4;Ashford,Kilns,ASH,7f5539,ede0d4,1;Marlow,Bellringers,MLW,03071e,ffba08,2"),
  ...C("Magnolia", "South", "Bayou State,Night Hawks,BYU,4b2e83,f4c430,5;Old Delta,Riverboats,DLS,7b2d26,f0f3f5,4;Gulf Coast,Pelicans,GFC,005f73,ee9b00,5;Southern Union,Drumline,SUN,9d0208,ffffff,5;Pinecrest,Woodsmen,PCR,1b4332,d8f3dc,4;Magnolia A&T,Bees,MAT,ff9f1c,2b2d42,3;Cypress,Gators,CYP,2d6a4f,b7e4c7,3;Palmetto Tech,Lanterns,PTC,14213d,fca311,4;Red Clay,Mules,RCL,a4161a,f5f3f4,2;Savannah Bay,Egrets,SVB,0081a7,fdfcdc,3"),
  ...C("Sunbelt Nine", "South", "Coastal Tech,Stormers,CST,0077b6,caf0f8,4;Orange Grove,Pickers,OGR,f77f00,003049,3;Keystone Beach,Marlins,KSB,00b4d8,03045e,3;Live Oak,Tree Frogs,LOK,344e41,dad7cd,2;Peachtree,Jackrabbits,PCH,ff6b6b,2f3e46,4;Tarwater,Shipwrights,TAR,22223b,c9ada7,2;Everglen,Panthers,EVG,386641,f2e8cf,4;Bay Minette,Shrimpers,BMN,ef476f,073b4c,1;Sweetwater,Bandsmen,SWR,8338ec,fefae0,2;Fort Alder,Cadets,FTA,4b5320,e6d690,3"),
  ...C("Lakes", "Midwest", "Lakeshore,Icebreakers,LKS,023e8a,ade8f4,5;Iron Range,Smelters,IRR,6c757d,d00000,4;Grandvale,Plowmen,GRV,283618,dda15e,4;Northern Plains,Bison,NPL,3a0ca3,f8f9fa,3;Three Rivers,Ferrymen,TRV,1d3557,a8dadc,3;Copper Harbor,Lookouts,CHB,b7410e,f1faee,2;Wheatland,Threshers,WHT,e9b44c,1c1c1c,3;Motor City Poly,Gearmen,MCP,343a40,48cae4,4;Birch Lake,Owls,BRW,f8f9fa,582f0e,2;Dunmore,Millers,DNM,540b0e,e09f3e,1"),
  ...C("Heartland", "Midwest", "Riverbend State,Barge Kings,RVS,0d3b66,f95738,5;Corn Belt State,Harvesters,CBS,ffd60a,003566,3;Union Prairie,Railmen,UPR,800e13,e5e5e5,4;Silo Tech,Weathervanes,SLT,48bfe3,2b2d42,2;Millbrook,Sawyers,MBK,606c38,fefae0,2;Fairmeadow State,Barnstormers,FFS,c1121f,fdf0d5,4;Oak Bluff,Badgers,OBF,582f0e,f4a261,3;Garnet Hill,Miners,GHL,9b2226,e9d8a6,3;Elkhorn,Trumpets,EKH,283845,f2d492,2;Quillon Tech,Clockmakers,QTC,3f37c9,f8f9fa,1"),
  ...C("Open Range", "Plains", "Mesa A&M,Wayfarers,MSA,7f1d1d,fef3c7,5;Prairie Star Tech,Twisters,PVT,3d405b,81b29a,4;Longhorn Flats,Drovers,LHF,bc6c25,fefae0,4;Dust Bowl State,Coyotes,DBS,cb997e,3f4238,2;Oilfield,Roughnecks,OLF,111111,ffd100,3;Big Sky Tech,Kestrels,BST,4cc9f0,240046,3;Red River,Paddlers,RDR,ae2012,ffffff,4;Buffalo Gap,Thunder,BGP,5f0f40,fb8b24,3;Sagebrush,Outriders,SGB,588157,f5ebe0,1;Windmill,Millwrights,WDM,1a759f,d9ed92,2"),
  ...C("High Country", "Mountain", "High Desert,Sidewinders,HDS,b5651d,264653,4;Summit,Climbers,SMT,2f3e46,cad2c5,5;Silverton,Prospectors,SLV,6c757d,14213d,3;Canyon State,Condors,CNS,d62828,fcbf49,4;Timberline,Lynx,TBL,1b4332,ff9f1c,3;Snowmass Tech,Avalanche,SNW,48cae4,ffffff,2;Four Corners,Traders,FCR,9c6644,ede0d4,2;Alpine Valley,Yodelers,ALP,006400,ffd60a,1;Ghost Ranch,Phantoms,GHR,231942,e0b1cb,3;Great Basin,Mustangs,GBN,774936,e0fbfc,2"),
  ...C("Pacific Crest", "West", "Cascade,Loggers,CSC,14532d,facc15,5;Redwood,Giants,RWD,7c2d12,d9f99d,4;Golden Coast,Surfmen,GDC,f59e0b,1e3a8a,5;Bridgeport West,Welders,BPW,334155,f97316,3;Vineyard State,Vintners,VYS,581c87,fef9c3,3;Harbor Point,Seals,HPT,0f766e,f0fdfa,2;Silicon Valley Poly,Circuits,SVP,0ea5e9,0f172a,3;High Sierra,Granites,SRA,57534e,fde68a,4;Rainwater,Umbrellas,RNW,1e40af,bbf7d0,2;Palisades,Cliff Swifts,PAL,be123c,ffe4e6,2"),
  ...C("Far West", "West", "Salton,Dune Runners,SLN,d97706,fffbeb,2;Orca Sound,Whalers,ORC,0c0a09,e0f2fe,4;Volcano Bay,Fire Walkers,VLC,dc2626,1c1917,3;Emerald Isle Tech,Rovers,EMI,15803d,f7fee7,3;Moonstone,Night Herons,MNS,312e81,c7d2fe,2;Tacoma Falls,Rapids,TFL,0891b2,ecfeff,2;Desert Bloom,Yuccas,DBL,65a30d,fdf4ff,1;Fault Line State,Tremblers,FLS,44403c,fb923c,3;Sundown,Riders,SDN,9a3412,fef08a,4;Kelp Forest,Otters,KLP,065f46,fcd34d,1"),
];
export const COLLEGES: readonly College[] = ALL.map((c, id) => ({ ...c, id }));
export const CONFERENCES = [...new Set(COLLEGES.map((c) => c.conf))];
export const collegeName = (c: Pick<College, "name" | "mascot">) => `${c.name} ${c.mascot}`;

/** How they like to play: fixed for a school, so an offer can be weighed by it. */
export const schemeOf = (id: number): OffScheme => (["West Coast", "Air Raid", "Power Run", "Spread", "Pro-Style"] as const)[hashSeed("scheme", id) % 5];

const TOWN_A = ["Maple", "Cedar", "Iron", "River", "Stone", "Clear", "Pine", "Fox", "Oak", "Silver", "West", "East", "North", "Mill", "Eagle", "Sand", "Black", "Spring", "Harvest", "Lake"];
const TOWN_B = ["ton", " Creek", "ville", " Falls", " Ridge", " Grove", "field", " Hill", "brook", " Point", "dale", " Junction", " Springs", "wood", " Bend", " Park"];
const MASCOTS = ["Bulldogs", "Wildcats", "Tigers", "Pioneers", "Warhawks", "Mustangs", "Cougars", "Rangers", "Chargers", "Hornets", "Bobcats", "Rockets", "Panthers", "Stallions", "Comets", "Red Foxes", "Generals", "Thunderbirds", "Miners", "Lancers"];
const HS_COLORS: Array<[string, string]> = [["#7f1d1d", "#fef3c7"], ["#1e3a8a", "#f8fafc"], ["#14532d", "#fde68a"], ["#111827", "#f59e0b"], ["#581c87", "#fafafa"], ["#b45309", "#0f172a"], ["#0f766e", "#f1f5f9"], ["#be123c", "#e5e7eb"], ["#334155", "#fbbf24"], ["#0369a1", "#fef08a"], ["#9a3412", "#fff7ed"], ["#166534", "#f8fafc"]];
export interface School { name: string; mascot: string; abbr: string; colors: [string, string]; stars: number; /** A logo of his own instead of the one the school comes with. */ image?: import("../gmLogoImage").LogoImage }
const short = (name: string) => name.replace(/[^A-Za-z ]/g, "").split(" ").map((w, i, l) => (l.length > 1 ? w.slice(0, i ? 1 : 2) : w.slice(0, 3))).join("").toUpperCase().slice(0, 4);
export const rollSchool = (r: Rng, stars = clamp(Math.round(gauss(r, 2.6, 1)), 1, 5)): School => {
  const name = `${pick(r, TOWN_A)}${pick(r, TOWN_B)}`;
  return { name, mascot: pick(r, MASCOTS), abbr: short(name), colors: pick(r, HS_COLORS), stars };
};
/** The other seven schools you meet in high school. The second is the rival, and the last ones are the best. */
export function neighbours(seed: number, mine: School): School[] {
  const r = rngFor(seed, "county"), out: School[] = [], taken = new Set([mine.name]);
  for (let i = 0; out.length < 7; i++) {
    const s = rollSchool(r, clamp(randInt(r, 1, 4) + (out.length > 4 ? 1 : 0), 1, 5));
    if (taken.has(s.name) || out.some((x) => x.mascot === s.mascot || x.colors[0] === s.colors[0]) || s.colors[0] === mine.colors[0] || s.mascot === mine.mascot) { if (i < 400) continue; }
    taken.add(s.name);
    out.push(s);
  }
  return out;
}
export const seedOf = (s: { name: string; mascot: string; abbr: string; colors: [string, string] }): TeamSeed => ({ city: s.name, name: s.mascot, abbr: s.abbr, colors: s.colors });

/** Thirty-two colleges are played for real in a season: yours, its conference, and the strongest of the rest. */
export function fieldOf(mine: number, seed: number, year: number, stars: (id: number) => number): number[] {
  const conf = COLLEGES[mine].conf, own = COLLEGES.filter((c) => c.conf === conf && c.id !== mine).map((c) => c.id), r = rngFor(seed, "field", year);
  const rest = shuffle(r, COLLEGES.filter((c) => c.conf !== conf).map((c) => c.id)).sort((a, b) => stars(b) - stars(a));
  return [mine, ...own, ...rest.slice(0, 32 - 1 - own.length)];
}
