import {
  Activity, BookType, BrainCircuit, Bubbles, Certificate, CircleGauge,
  CopyCheck, Database, DatabaseBackup, DoorStairwell, Fence, Faucet, FileSignature, FileText,
  Film, FireExtinguisher, Focus, Grid3x3, HardDrive, HousePlus, Houses, ImagePlus,
  Images, LampDesk, LandPlot, Languages, Laptop, LibraryBig, LockKeyhole, Map, MemoryStick,
  MessageSquare, MicVocal, Package, PackageCheck, PackageOpen, PencilRuler, RobotArm, Save,
  SatelliteDish, ScanText, Screw, Server, ServerPlus, SolarPanel, SquareStack, StickyNotes,
  SunMoon, Tag, TicketCheck, ToolCase, Trash, UtilityPole, Workflow, createLucideIcon,
  type LucideIcon, type LucideIconNode,
} from "lucide-react";

type Part = [string, Record<string, string | number>];
const p = (d: string): Part => ["path", { d }];
const r = (x: number, y: number, w: number, h: number, rx = 1): Part => ["rect", { x, y, width: w, height: h, rx }];
const c = (cx: number, cy: number, rad: number): Part => ["circle", { cx, cy, r: rad }];
const e = (cx: number, cy: number, rx: number, ry: number): Part => ["ellipse", { cx, cy, rx, ry }];
/** Flat-top hexagon, the tile shape of the skill map. */
const hex = (cx: number, cy: number, rad: number): string => {
  const h = rad * 0.866;
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M${f(cx - rad)} ${f(cy)}l${f(rad / 2)} ${f(-h)}h${f(rad)}l${f(rad / 2)} ${f(h)}l${f(-rad / 2)} ${f(h)}l${f(-rad)} 0z`;
};
const icon = (name: string, ...body: Part[]): LucideIcon =>
  createLucideIcon(name, body.map(([tag, attrs], i): LucideIconNode => [tag, { ...attrs, key: `k${i}` }]));

// 1 to 18: first token, the rooms and the last tier.
const HelloWorld = icon("CaHelloWorld",
  p("M3 5h12v11H3z"), p("M6 9l2 2-2 2"), p("M16 3h5v5h-5z"), p("M18 4.5 19.5 6.5 17 6.5z"));
const ItGuessedALetter = icon("CaItGuessedALetter",
  p("M3 15h18v4H3z"), r(8, 4, 8, 11), p("M10 12l2-5 2 5M10.6 10.3h2.8"));
const FanNoise = icon("CaFanNoise",
  c(9, 12, 6), c(9, 12, 1.8),
  p("M9 10c-1-3 1-4 2-3 1 1 .5 2.5-1 3.5M11 12c3-1 4 1 3 2-1 1-2.5.5-3.5-1M9 14c1 3-1 4-2 3-1-1-.5-2.5 1-3.5M7 12c-3 1-4-1-3-2 1-1 2.5-.5 3.5 1"),
  p("M18 9c1.5 1.7 1.5 4.3 0 6M21 7c2.5 2.8 2.5 7.2 0 10"));
const TrippedBreaker = icon("CaTrippedBreaker",
  r(5, 4, 14, 16), p("M9 16l6-6"), c(15, 9, 1.5),
  p("M19 3l1-2M21 6l2-1M19 8l2 2"), p("M9 19h6"));
const PayingCustomer = icon("CaPayingCustomer",
  r(3, 5, 7, 14), p("M5 9h3M5 12h3"), r(12, 8, 9, 6), c(16.5, 11, 1),
  p("M13 17c1 2 3 3 5 3h3"));
const LossGoingDown = icon("CaLossGoingDown",
  p("M3 3v18h18"), p("M3 8h18M3 13h18"), p("M5 6c3 0 4 6 7 8s5 3 8 4"));
const BatchOfOne = icon("CaBatchOfOne",
  p("M3 13h18l-2 6H5z"), r(9, 4, 6, 9), p("M10.5 10.5 12 6l1.5 4.5M10.9 9.2h2.2"));
const OutOfTheBedroom = icon("CaOutOfTheBedroom",
  p("M3 3h8v18H3z"), p("M11 5l6-2v16l-6-2z"), c(9, 12, 0.8),
  p("M17 6h4v14h-4M17 10h4M17 14h4"));
const ClosetCase = icon("CaClosetCase",
  r(3, 3, 18, 18), p("M13 3l8-2v18l-8-2z"), p("M6 6h6v12H6z"),
  p("M6 10h6M6 14h6"), c(18, 12, 0.7));
const OwnTheMeter = icon("CaOwnTheMeter",
  r(4, 5, 16, 14), c(12, 11, 4), p("M12 11 14 8.5"),
  p("M8 19v2M16 19v2M2 10h2M20 10h2"), p("M9 16h6"));
const LowOrbit = icon("CaLowOrbit",
  p("M2 19c4-4 16-4 20 0"), p("M4 6c4-3 12-3 16 0"),
  r(9, 9, 6, 4), p("M7 11h2M15 11h2"), c(18, 4, 1));
const PastTheMap = icon("CaPastTheMap",
  p("M2 6l4-2 5 2 4-2v12l-4 2-5-2-4 2z"), p("M6 4v12M11 6v12"),
  r(16, 8, 6, 8), p("M18 11h2M18 14h2"), p("M14 12h2"));

// 19 to 26: tokens, a rising picture from one letter tile to a broken counter.
const AThousandWords = icon("CaAThousandWords",
  r(6, 4, 12, 12, 2), p("M9 13l3-7 3 7M10 10.8h4"), p("M3 19h18"), p("M19 3v3"));
const MillionTokenClub = icon("CaMillionTokenClub",
  r(2, 7, 6, 10), r(9, 7, 6, 10), r(16, 7, 6, 10),
  p("M4 14l2-5 2 5"), p("M11 10v4a2 2 0 0 0 2 0"), p("M20 10c-2 0-2 4 0 4"));
const QuadrillionQuips = icon("CaQuadrillionQuips",
  p("M3 20h18"), r(4, 6, 3, 12), r(8, 4, 3, 14), r(12, 7, 3, 11), r(16, 5, 3, 13),
  p("M4 10h3M12 11h3"));
const ScientificNotation = icon("CaScientificNotation",
  c(12, 12, 8), p("M4 12h16"), p("M7 8h4M13 8h4M8 16h3M13 16h4"));
const CounterGaveUp = icon("CaCounterGaveUp",
  r(3, 8, 18, 11), p("M6 12h2M11 12h2M16 12h2"), p("M8 8 6 3M12 8V2M16 8l2-5"),
  p("M6 16h12"));

// 27 to 31: money, from a ramen bowl to a rounding error.
const RamenMoney = icon("CaRamenMoney",
  p("M3 12h18c0 5-4 8-9 8s-9-3-9-8z"), p("M14 6 21 3M14 9l7-2"),
  c(7, 6, 2.5), p("M7 4.5v3"));
const SeedRound = icon("CaSeedRound",
  c(12, 15, 6), p("M12 9V4"), p("M12 7c-3 0-4-2-4-4 3 0 4 2 4 4z"),
  p("M12 6c3 0 4-2 4-4-3 0-4 2-4 4z"), p("M10 15h4"));
const Unicorn = icon("CaUnicorn",
  c(12, 13, 7), p("M12 6 15 2 12 3 9 2z"), p("M13.5 4.5 14.5 5M10.5 4.5l1 .5"),
  p("M9 14h6"));
const BiggerThanACountry = icon("CaBiggerThanACountry",
  c(15, 9, 6), p("M3 15l4-2 4 2 4-1v7l-4 1-4-2-4 2z"), p("M15 6v6M12 9h6"));
const MoneyIsARounding = icon("CaMoneyIsARounding",
  c(7, 9, 5), c(15, 9, 2), c(20, 9, 1.2), p("M10 14 20 17"), p("M7 7v4"));

// 32 to 41: racks, cables, aisles, cooling and plots.
const RowOfTwelve = icon("CaRowOfTwelve",
  p("M3 4h18v16H3z"), p("M9 4v16M15 4v16"), p("M3 8h18M3 12h18M3 16h18"));
const CableManagement = icon("CaCableManagement",
  p("M4 5h14M4 12h14M4 19h14"), r(3, 3, 3, 4), r(3, 10, 3, 4), r(3, 17, 3, 4),
  p("M19 3v18"));
const HotAisleColdAisle = icon("CaHotAisleColdAisle",
  r(3, 4, 5, 16), r(16, 4, 5, 16), p("M8 4v16M16 4v16"),
  p("M10 8h4M10 12h4M10 16h4"));
const LiquidAssets = icon("CaLiquidAssets",
  c(13, 13, 4), p("M13 11v4"),
  p("M6 2c1.5 2 2.5 3.2 2.5 4.2a2.5 2.5 0 0 1-5 0C3.5 5.2 4.5 4 6 2z"),
  p("M6 10v4a5 5 0 0 0 5 5h5"));
const PUE105 = icon("CaPUE105",
  p("M4 18a9 9 0 1 1 16 0"), p("M12 18V9"), c(12, 18, 2),
  p("M3 21h18"), p("M17 8l2 2"));
const Redundant = icon("CaRedundant",
  r(8, 5, 8, 14), p("M10 9h4M10 13h4"),
  p("M2 7h6M16 7h6M2 17h6M16 17h6"), c(4, 7, 1.2), c(20, 7, 1.2));
const Sprawl = icon("CaSprawl",
  p("M2 21h20"), p("M3 21V12h5v9M10 21V8h5v13M17 21V14h4v7"),
  p("M3 9l5-4M10 5l5-3M17 11l4-3"), p("M5 15h1M12 12h1M19 17h1"));
const ZoningBoardNightmare = icon("CaZoningBoardNightmare",
  p("M3 14h18v7H3z"), p("M7 14v7M11 14v7M15 14v7M3 17.5h18"),
  p("M8 6 14 2l3 4-6 4z"), p("M14 8 19 13"));
const EveryTimeZone = icon("CaEveryTimeZone",
  c(12, 12, 8), p("M4 12h16M12 4v16"),
  p("M7 5c3 3 3 11 0 14M17 5c-3 3-3 11 0 14"), c(18, 6, 2), p("M18 5v1l.8.5"));

// 49 to 52: language and memory.
const Autocomplete = icon("CaAutocomplete",
  p("M3 8h7M3 12h5"), r(13, 6, 6, 8), p("M15.5 11l1.5-3.5 1.5 3.5M16 9.6h2"), p("M11 10h2"));
const HasTools = icon("CaHasTools",
  p("M18 3a3 3 0 0 0-3 4l-6 6 2 2 6-6a3 3 0 0 0 4-3l-2 2-1-1z"),
  r(3, 15, 7, 5), p("M10 16h4v-3M10 19h5"));
const WorldBuilder = icon("CaWorldBuilder",
  c(12, 12, 8), p("M12 4v16M4 12h16"),
  p("M6.5 6.5c3 2 8 2 11 0M6.5 17.5c3-2 8-2 11 0"), r(10, 10, 4, 4));
const PureNoise = icon("CaPureNoise",
  r(3, 3, 18, 18),
  p("M7 7h.01M12 6h.01M17 8h.01M6 12h.01M10 11h.01M15 12h.01M19 14h.01M8 17h.01M13 16h.01M17 18h.01"));
const SixFingers = icon("CaSixFingers",
  p("M5 20v-7m3 7V8a1.4 1.4 0 0 1 2.8 0v7-9a1.4 1.4 0 0 1 2.8 0v9-8a1.4 1.4 0 0 1 2.8 0v8-6a1.4 1.4 0 0 1 2.8 0v8c0 2-2 3-5 3H5Zm-1-9-1-2a1.4 1.4 0 0 0-2.7 1l2 6"));
const FiveFingers = icon("CaFiveFingers",
  p("M7 20v-6m3 6V8a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v8c0 3-2 4-5 4H7Zm-1-9-1-2a1.5 1.5 0 0 0-3 1l2 6"));
const FiftySteps = icon("CaFiftySteps",
  r(4, 3, 13, 9), r(6, 8, 13, 9), r(8, 13, 13, 9),
  p("M7 6h7M9 11h7M11 16h7"));
const OneStepWonder = icon("CaOneStepWonder",
  r(3, 6, 7, 12), p("M5 9h.01M8 11h.01M5 14h.01"),
  p("M10 12h4M12 10l2 2-2 2"), r(15, 6, 7, 12), p("M17 15l2-3 2 2M19 9h.01"));

// 65 to 71: the skill hex map.
const FirstBranch = icon("CaFirstBranch",
  p("M7 7 11.5 9.5v5L7 17 2.5 14.5v-5z"),
  p("M17 7 21.5 9.5v5L17 17l-4.5-2.5v-5z"), p("M12.5 9.5v5"), c(7, 12, 1.5));
const Specialist = icon("CaSpecialist",
  p(hex(6, 8, 4)), p(hex(12, 11.5, 4)), p(hex(6, 15, 4)),
  c(6, 8, 1), c(12, 11.5, 1), c(6, 15, 1));
const DoubleMajor = icon("CaDoubleMajor",
  p(hex(6, 7, 3.5)), p(hex(6, 14, 3.5)), p(hex(17, 7, 3.5)), p(hex(17, 14, 3.5)),
  p("M6 10.5v3M17 10.5v3"));
const FullRide = icon("CaFullRide",
  p(hex(5, 6, 3)), p(hex(19, 6, 3)), p(hex(5, 18, 3)), p(hex(19, 18, 3)), p(hex(12, 12, 3)));
const KnowItAll = icon("CaKnowItAll",
  p([hex(12, 12, 4), hex(12, 4.5, 4), hex(12, 19.5, 4), hex(6, 8.2, 4), hex(18, 8.2, 4), hex(6, 15.8, 4), hex(18, 15.8, 4)].join(" ")),
  c(12, 12, 1), c(6, 8.2, 0.8), c(18, 15.8, 0.8));
const Keystone = icon("CaKeystone",
  p("M3 20V12a9 9 0 0 1 18 0v8"), p("M9 4l1 6h4l1-6z"), p("M3 16h6M15 16h6"));
const NoRegrets = icon("CaNoRegrets",
  p(hex(12, 12, 6)), p("M12 6v12"), p("M7 9l10 6"),
  p("M7 4a9 9 0 0 1 12 2M19 6V2M19 6h-4"));

// 72 to 82: releases, automation and shifts.
const VersionTwo = icon("CaVersionTwo",
  r(3, 9, 8, 11), r(13, 4, 8, 16), p("M5 13h4M15 8h4M15 12h4"), c(17, 16, 0.8));
const PointReleases = icon("CaPointReleases",
  r(3, 10, 4, 8), r(10, 8, 4, 10), r(17, 6, 4, 12),
  c(5, 7, 1), c(12, 5, 1), c(19, 3, 1));
const ModelZoo = icon("CaModelZoo",
  p("M2 6h20M2 18h20"), p("M5 6v12M12 6v12M19 6v12"),
  r(6, 11, 5, 7), r(13, 9, 5, 9));
const Deprecated = icon("CaDeprecated",
  r(4, 5, 16, 15), p("M4 8h16M8 5v15M12 8c0 2 2 2 2 4s-2 2-2 4"),
  p("M14 9l2-2 2 2M16 7v3M18 13l2 2-2 2M20 15h-3"));
const Heavyweight = icon("CaHeavyweight",
  p("M6 18h12l1 3H5z"), r(5, 14, 14, 4), r(7, 10, 10, 4), r(9, 6, 6, 4), p("M12 4v2"));
const SetAndForget = icon("CaSetAndForget",
  r(14, 5, 7, 15), c(6, 15, 3), p("M6 15V12M6 15l2 1"), p("M9 12l5-3"), p("M14 9h2v3"));
const LightsOut = icon("CaLightsOut",
  p("M3 19h18"), r(5, 7, 4, 12), r(10, 7, 4, 12), r(15, 7, 4, 12),
  r(2, 3, 4, 3), c(4, 4.5, 0.6));
const WhileYouWereOut = icon("CaWhileYouWereOut",
  c(8, 12, 6), p("M8 9v3l2 1"), e(16, 18, 4, 1.5), e(16, 15, 4, 1.5), e(16, 12, 2.5, 1));
const NightShift = icon("CaNightShift",
  p("M18 3a6 6 0 1 0 3 10 5 5 0 0 1-3-10z"), p("M2 21h20"),
  r(4, 12, 5, 9), r(11, 12, 5, 9), r(18, 12, 3, 9),
  p("M5 15h3M12 15h3M19 15h1"));
const PerfectBatch = icon("CaPerfectBatch",
  p("M3 16h18v4H3z"), r(4, 6, 4, 9), r(10, 6, 4, 9), r(16, 6, 4, 9));

// 84 to 99: forecasts, repairs and the world.
const GoodCall = icon("CaGoodCall",
  p("M3 19h18"), p("M4 15c4-2 7-6 10-7s4 1 6 0"), p("M5 6l3 3 6-6"));
const Speedrun = icon("CaSpeedrun",
  c(8, 13, 5), p("M8 13V10M8 13l2 1"), p("M7 3h2M8 3v2"),
  p("M15 20V7l5-2v15"), p("M15 12h5"));
const TurnItOffAndOn = icon("CaTurnItOffAndOn",
  r(4, 6, 16, 14), p("M12 6V2"), p("M7 10a6 6 0 1 0 10 0"),
  p("M17 10V6h-4"), c(8, 14, 1), c(16, 14, 1));
const TouchGrass = icon("CaTouchGrass",
  r(3, 3, 18, 18), p("M6 18c1-4 2-6 3-7M9 18c0-3 1-5 2-6M11 18c1-3 2-4 3-5"),
  p("M18 17c-1 0-2-1-3-2l2-2c1 1 2 2 2 3z"));
const AskItAnything = icon("CaAskItAnything",
  r(3, 14, 18, 7), p("M6 17l2 2-2 2"),
  p("M7 3h10a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-4l-3 2v-2H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"),
  p("M10.5 7a2 2 0 1 1 3 1.5c-.5.5-1.5 1-1.5 2M12 13h.01"));
const ItSaysSorry = icon("CaItSaysSorry",
  r(3, 4, 18, 16), p("M7 9c1-1 2-1 3 0M14 9c1-1 2-1 3 0"),
  p("M9 15c1-2 5-2 6 0"), p("M8 20h8"));
const FiveNines = icon("CaFiveNines",
  p("M2 8h3v8H2zM6 8h3v8H6zM10 8h3v8h-3zM14 8h3v8h-3zM18 8h3v8h-3z"),
  p("M2 19h19"), p("M4 5h16"));
const RateLimited = icon("CaRateLimited",
  p("M3 10h18"), r(9, 7, 6, 6),
  p("M3 17h.01M6 17h.01M9 17h.01M15 17h.01M18 17h.01M21 17h.01"));
const HouseholdName = icon("CaHouseholdName",
  p("M3 11 12 4l9 7"), p("M5 10v10h14V10"), r(8, 13, 8, 4), p("M10 15h4"),
  p("M19 6l1-2 1 2 2 1-2 1-1 2-1-2-2-1z"));
const SplitTheAtom = icon("CaSplitTheAtom",
  p("M4 8c4-4 12-4 16 0M4 16c4 4 12 4 16 0"),
  c(9, 12, 2), c(15, 12, 2), p("M12 3v4M12 17v4"));
const TourGuide = icon("CaTourGuide",
  p("M3 19h18"), p("M5 19v-6h4v6M11 19v-9h4v9M17 19v-5h3v5"),
  p("M8 7h8v5H8z"), c(12, 9.5, 1.5));
const Centurion = icon("CaCenturion",
  p("M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"),
  p("M9 7h6M9 17h6"), p("M10 12h4"));

// 102 to 119: the bench and the parts.
const ThreeShortBeeps = icon("CaThreeShortBeeps",
  p("M4 9h4l5-4v14l-5-4H4z"), c(16, 9, 1), c(16, 12, 1), c(16, 15, 1));
const WrongSocket = icon("CaWrongSocket",
  r(3, 4, 10, 10), p("M5 2v2M9 2v2M5 14v2M9 14v2"),
  r(11, 10, 10, 10), p("M13 20v2M17 20v2M13 12l6 6M19 12l-6 6"));
const PasteMaster = icon("CaPasteMaster",
  p("M5 8h9l3 3v8H5z"), p("M17 11h3v8h-3"), p("M8 14c2-2 4-2 6 0"), p("M7 5h5"));
const MagicSmoke = icon("CaMagicSmoke",
  r(6, 14, 12, 7), p("M9 14v-2M15 14v-2M9 21v2M15 21v2"),
  p("M12 12c-2-2-2-4 0-6s2-3 0-4"), p("M16 12c-1-2 0-3 2-4"));
const SilentNight = icon("CaSilentNight",
  p("M18 3a5 5 0 1 0 3 8 4 4 0 0 1-3-8z"), r(4, 11, 15, 9),
  p("M7 14h9M7 17h6M18 13v5"), p("M2 10l2 2M2 14h2"));
const Overclocker = icon("CaOverclocker",
  r(4, 12, 10, 8), p("M6 10V8M10 10V8M6 20v2M10 20v2"),
  p("M16 18a4 4 0 1 1 4-4"), p("M18 14l4-3"));
const EdgeOfStable = icon("CaEdgeOfStable",
  p("M4 18a8 8 0 0 1 16 0"), p("M12 18 18 10"),
  p("M17 6l2 3"), p("M2 18h20"), c(12, 18, 1.5));
const CleanBuild = icon("CaCleanBuild",
  r(4, 4, 12, 16), p("M6 8h8M6 12h8M6 16h8"),
  p("M16 6h4v4h2M16 12h6M16 18h4v-2h2"));
const SpaghettiCode = icon("CaSpaghettiCode",
  p("M6 3v6c0 2 2 3 3.5 3s3.5-1 3.5-3V3M10 12v9"),
  p("M3 15c3-3 11-3 14 0s-11 6-14 3 11-6 14-3"));
const Flagship = icon("CaFlagship",
  r(4, 7, 9, 14), p("M6 11h5M6 15h5"), p("M13 4v17"), p("M13 4h8l-2 3 2 3h-8"),
  c(8, 18, 0.8));
const FullSlots = icon("CaFullSlots",
  r(3, 4, 18, 16),
  p("M5 7h3v4H5zM9 7h3v4H9zM13 7h3v4h-3zM17 7h2v4h-2zM5 13h3v4H5zM9 13h3v4H9zM13 13h3v4h-3zM17 13h2v4h-2z"));
const UnderWater = icon("CaUnderWater",
  r(3, 4, 18, 16), p("M3 9c2-1 4 1 6 0s4 1 6 0 4 1 6 0"),
  r(7, 12, 10, 5), p("M9 14h6"), p("M5 17h.01M19 17h.01"));
const DeepBath = icon("CaDeepBath",
  r(4, 3, 16, 18), p("M4 8c2-1 4 1 6 0s4 1 6 0 4 1 4 0"),
  r(8, 11, 8, 8), p("M10 14h4M10 17h4"), p("M18 19v2"));

// 120 to 129: scale of the model and intelligence.
const OneMillion = icon("CaOneMillion",
  r(2, 6, 20, 12), p("M6 6v12M10 6v12M14 6v12M18 6v12"),
  p("M4 10v4"), c(8, 12, 0.8), c(12, 12, 0.8), c(16, 12, 0.8), c(20, 12, 0.8));
const BillionaireBrain = icon("CaBillionaireBrain",
  p("M6 14a7 7 0 0 1 14 0c0 2-1 3-2 4v3H8v-3c-1-1-2-2-2-4z"),
  e(12, 12, 4, 1.2), e(12, 9.5, 4, 1.2), e(12, 7, 3, 1), p("M10 18h4"));
const TrillionClub = icon("CaTrillionClub",
  p("M4 11 12 5l8 6"), p("M6 11v10h12V11"), r(10, 14, 4, 7),
  p("M3 21h18"), p("M9 9h6"));
const TooBigToFit = icon("CaTooBigToFit",
  p("M8 8h8v13H8z"), p("M8 12h8M8 16h8"), p("M2 4h20v6H2z"),
  p("M2 2v16M22 2v16M2 5h4M22 5h-4"));
const ShrinkRay = icon("CaShrinkRay",
  r(3, 5, 6, 14), p("M9 8l5 2M9 12h5M9 16l5-2"), r(15, 8, 6, 8), p("M2 8v8"));
const SmallButMighty = icon("CaSmallButMighty",
  r(3, 15, 6, 6), p("M9 17 13 12"), r(12, 4, 9, 7), p("M14 7h5"), p("M5 18h2"));
const SharpAsATack = icon("CaSharpAsATack",
  c(12, 7, 3), p("M9 9l3 12 3-12"), p("M4 7h3M17 7h3"), p("M12 4V2"));
const HonorRoll = icon("CaHonorRoll",
  p("M6 5h12v14H6z"), p("M6 5a2 2 0 0 0 0 4h12a2 2 0 0 0 0-4"),
  p("M6 19a2 2 0 0 0 0-4h12a2 2 0 0 0 0 4"),
  p("M12 9l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 11.3 11 11z"));
const OffTheChart = icon("CaOffTheChart",
  r(3, 4, 15, 15), p("M6 15l4-5 3 2"), p("M13 12 21 4"), p("M18 4h3v3"));

// 130 to 146: skills, data and teams.
const GoodTalker = icon("CaGoodTalker",
  p("M3 5h13v8H8l-5 3z"), p("M14 11h7v6h-3l-3 2v-2"),
  p("M9.5 6.5l.8 1.7 1.9.3-1.4 1.3.3 1.9-1.6-.9-1.6.9.3-1.9L7.3 8.5l1.9-.3z"));
const ReadTheWholePDF = icon("CaReadTheWholePDF",
  p("M6 3h9l4 4v14H6z"), p("M9 10h7M9 13h7"),
  c(8, 17, 2.5), c(16, 17, 2.5), p("M10.5 17h3"));
const TwentyTwenty = icon("CaTwentyTwenty",
  p("M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z"),
  c(12, 12, 3), c(12, 12, 1), p("M12 3v2M12 19v2"));
const ArtDepartment = icon("CaArtDepartment",
  p("M12 3a9 9 0 1 0 0 18c2 0 3-1 3-2.5s-1.5-2-1.5-3 1.5-2 3-2H19a3 3 0 0 0 3-3c0-4-4.5-7.5-10-7.5z"),
  c(7, 9, 1), c(11, 7, 1), c(6, 14, 1), p("M15 4 21 2"));
const GoldenVoice = icon("CaGoldenVoice",
  r(9, 3, 6, 10, 3), p("M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"),
  p("M3 8a4 4 0 0 0 0 6M21 8a4 4 0 0 1 0 6"));
const DirectorsCut = icon("CaDirectorsCut",
  p("M3 5h18v14H3z"),
  p("M6 5v14M18 5v14M3 9h3M3 15h3M18 9h3M18 15h3"),
  c(10, 16, 2), c(15, 16, 2), p("M11 14 18 7M14 14 7 7"));
const ShowYourWork = icon("CaShowYourWork",
  p("M5 3h13v18H5z"), p("M8 3v18"), p("M10 8h6M10 12h4M10 16h6"), p("M3 6h2M3 12h2M3 18h2"));
const CarryTheOne = icon("CaCarryTheOne",
  p("M4 7h6M4 12h6M3 16h8"), r(15, 4, 5, 5), p("M17.5 5.5v2"), p("M12 19h9"));
const CiteYourSources = icon("CaCiteYourSources",
  p("M5 3h10l4 4v14H5z"), p("M8 9h8M8 12h8"),
  p("M8 17h.01M11 17h7"), p("M8 20h.01M11 20h5"));
const PeerReview = icon("CaPeerReview",
  r(3, 4, 8, 16), r(13, 4, 8, 16), p("M5 8h4M5 11h3M15 8h4M15 11h3"),
  p("M11 12h2"), p("M6 16l1 1 2-2M16 16l1 1 2-2"));
const HandsOnDeck = icon("CaHandsOnDeck",
  p("M4 14h4l2-3h6l2 3h2v4H4z"), p("M8 14v-2M12 12V9M16 14v-2"),
  p("M12 3v9"), p("M9 3h6"));
const TeamPlayer = icon("CaTeamPlayer",
  r(9, 9, 6, 6), p("M9 10 5 6M15 10l4-4M9 14l-4 4M15 14l4 4"),
  c(4, 5, 2), c(20, 5, 2), c(4, 19, 2), c(20, 19, 2));
const DoNoHarm = icon("CaDoNoHarm",
  p("M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6z"),
  p("M9 14c1-2 5-2 6 0"), p("M9 10h6"), c(12, 16, 0.8));
const RenaissanceModel = icon("CaRenaissanceModel",
  p(hex(12, 12, 5)), p(hex(5, 6, 3)), p(hex(19, 6, 3)), p(hex(5, 18, 3)), p(hex(19, 18, 3)),
  p("M8 9l2 1M14 10l2-1M8 15l2-1M14 14l2 1"), c(12, 12, 1.5));
const DataMiner = icon("CaDataMiner",
  p("M4 5c4-2 9-1 13 3"), p("M10 7 5 20"), r(12, 11, 9, 9),
  p("M14 14h5M14 17h3"), p("M11 12l2 2"));
const FairAndSquare = icon("CaFairAndSquare",
  p("M12 4v16M7 20h10"), p("M4 8h16"), p("M5 8l-2 5h4zM19 8l-2 5h4z"),
  r(10, 12, 4, 4), p("M11 14h2"));
const Benchmarked = icon("CaBenchmarked",
  c(12, 9, 5), p("M12 9V6M12 9l2 1M11 3h2"),
  p("M3 21h18M6 21v-4h4v4M10 21v-7h4v7M14 21v-4h4v4"));
const Overfit = icon("CaOverfit",
  p("M3 3v16h18"), p("M4 17c2-9 3-1 5-5s2 4 4-2 3 4 5-4 2 3 3 1"),
  p("M6 13h.01M10 11h.01M14 10h.01M18 8h.01"));
const EarlyStopping = icon("CaEarlyStopping",
  p("M3 4v16h18"), p("M4 6c4-1 6 6 9 7s5 1 7 2"),
  p("M13 13v7M10 20h6"), c(13, 13, 1.2));
const NoSleep = icon("CaNoSleep",
  p("M3 18v-6h18v6M3 15h18"), p("M3 12V8h5v4"),
  c(18, 7, 3), p("M18 6v1.5l1 .5"));
const ContractKiller = icon("CaContractKiller",
  p("M4 7h13v13H4zM6 5h13v13"), p("M7 10h7M7 13h5"),
  r(13, 13, 6, 6), p("M14.5 16l1.2 1.2 2.3-2.4"));
const ParadigmShift = icon("CaParadigmShift",
  r(3, 6, 7, 12), p("M10 12h4"), p("M14 6l7 6-7 6-3-6z"), p("M10 7h2M10 17h2"));

// 160 to 200: secrets, milestones and the end of the line.
const FirstWords = icon("CaFirstWords",
  p("M3 5h18v11H9l-5 4v-4H3z"), p("M7 10h10"), p("M6 8h.01"));
const TheCat = icon("CaTheCat",
  r(3, 3, 18, 18), p("M3 9h18"), c(12, 14, 2.5),
  p("M10 12 9.5 9.5 11.5 11M14 12l.5-2.5-2 1.5"), p("M8 20c0-3 2-5 4-5s4 2 4 5"));
const CheatThermostat = icon("CaCheatThermostat",
  r(6, 3, 12, 18), c(12, 8, 3), p("M9 14h2M13 14h2M9 17h2M13 17h2"), p("M11 20h2"));
const ThreeAMThoughts = icon("CaThreeAMThoughts",
  c(8, 14, 6), p("M8 11v3l3 1"), c(16, 6, 2.5), p("M20 3h.01M14 3h.01"));
const DuckDebugger = icon("CaDuckDebugger",
  p("M4 18c0-4 3-6 7-6 3 0 5 2 5 5 0 2-2 3-6 3H6z"), c(15, 8, 3),
  p("M18 8l3-1"), p("M10 12c-1-2 0-4 2-4"), c(5, 8, 1.5), p("M3.5 8h3M5 6.5v3"));
const HelloAgain = icon("CaHelloAgain",
  p("M3 4h11v8H7l-3 3v-3H3z"), p("M10 11h11v8h-3l-3 3v-3h-5z"),
  p("M6 7h5M13 14h5"), p("M6 9h3"));
const BlueScreen = icon("CaBlueScreen",
  r(3, 4, 18, 13), p("M9 20h6M12 17v3"),
  p("M8 10c1-1 2-1 3 0M13 10c1-1 2-1 3 0"), p("M9 15c2-2 4-2 6 0"));
const FortyTwo = icon("CaFortyTwo",
  p("M2 21v-6h3v6M6.5 21v-8h3v8M11 21v-5h3v5M15.5 21v-9h3v9M20 21v-4h2v4"),
  p("M8 9V4l-3 4h5"), p("M14 5c2-2 5-1 5 1.5S14 9 14 10h5"));
const PleaseAndThankYou = icon("CaPleaseAndThankYou",
  p("M3 5h18v11H9l-5 4v-4H3z"), p("M8 10c1-1 2-1 3 0M13 10c1-1 2-1 3 0"),
  p("M9 13c2 1 4 1 6 0"), p("M17 19c1-1 2-1 3 0M17 21c1 1 2 1 3 0"));
const DoYouDream = icon("CaDoYouDream",
  r(6, 10, 12, 10), p("M9 8v2M15 8v2M9 20v2M15 20v2"),
  p("M9 15c1-1 2-1 3 0M14 15c1-1 2-1 3 0"),
  p("M17 4l.6 1.4L19 6l-1.4.6L17 8l-.6-1.4L15 6l1.4-.6z"), c(5, 5, 0.8));
const HauntedRack = icon("CaHauntedRack",
  r(3, 7, 18, 14), p("M3 12h18M3 16h18"),
  p("M8 15V7c0-3 2-5 4-5s4 2 4 5v8l2 2-2 2-2-2-2 2-2-2-2 2-2-2z"),
  c(10, 7, 0.5), c(14, 7, 0.5));
const TheOtherLab = icon("CaTheOtherLab",
  p("M3 21V9l9-5 9 5v12H3z"), r(6, 11, 5, 5), p("M6 11l5 5M11 11l-3 3"), r(14, 11, 4, 10));
const PixelPerfect = icon("CaPixelPerfect",
  r(3, 3, 18, 18), p("M9 3v18M15 3v18M3 9h18M3 15h18"),
  p("M9 9h6v3H9zM12 12h3v3h-3z"));
const MorseRack = icon("CaMorseRack",
  r(3, 4, 18, 16), p("M3 10h18M3 15h18"),
  p("M6 7h.01M8 7h.01M11 7h4"), p("M6 12h5M14 12h.01"),
  p("M6 17h.01M9 17h4M16 17h.01"));
const ZeroDays = icon("CaZeroDays",
  p("M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6z"), c(12, 11, 3), p("M7 18h10"));
const Meta = icon("CaMeta",
  p("M5 3h12v18H5z"), p("M8 3v18"), p("M10 8h5v8h-5z"), p("M11 8v8"));
const DayOneBeliever = icon("CaDayOneBeliever",
  r(3, 5, 18, 16), p("M3 10h18M8 3v4M16 3v4"), p("M7 16l3-2 3 2 4-2M10 14l3 3"));
const NoBurnouts = icon("CaNoBurnouts",
  r(6, 11, 12, 9), p("M9 9v2M15 9v2M9 20v2M15 20v2"),
  p("M4 7c3-3 6-3 8 0 2-3 5-3 8 0"), p("M11 15h2"));
const FirstTry = icon("CaFirstTry",
  c(12, 12, 8), c(12, 12, 5), c(12, 12, 2), p("M12 12 21 3"), p("M17 3h4v4"));
const Bootstrapped = icon("CaBootstrapped",
  p("M4 15h8l3 4h5v3H4z"), p("M4 8v7"), p("M8 9 12 5M12 5l-2-2M12 5l2-2"), p("M8 12h3"));
const HonestMachine = icon("CaHonestMachine",
  r(3, 4, 18, 14), p("M6 9h6M6 12h4"), c(16, 16, 4),
  p("M14 16l1.5 1.5 3-3"), p("M9 21h6"));
const ByHand = icon("CaByHand",
  c(12, 7, 3), p("M10.5 7h3"), p("M12 10v4"),
  p("M6 17h8l2-3h3v7H6z"), p("M9 14v3M13 14v3"));
const TheOriginal = icon("CaTheOriginal",
  r(5, 4, 14, 16), p("M8 8h8M8 12h8M8 16h8"),
  p("M2 9h3v6H2"), p("M19 9h3v6h-3"), c(16, 18, 0.8));
const TheOffer = icon("CaTheOffer",
  r(4, 3, 14, 18), p("M7 7h8M7 11h8"), p("M5 18 17 5"));
const BlackoutHero = icon("CaBlackoutHero",
  r(10, 5, 11, 15), p("M12 9h7M12 13h7"), r(3, 14, 7, 4),
  p("M6 10 4.5 13H6l-1 3"), p("M10 16h.01"));
const OneShotLaunch = icon("CaOneShotLaunch",
  p("M12 3c3 3 4 7 4 11H8c0-4 1-8 4-11z"), c(12, 9, 1.5),
  p("M8 11 5 15l3-1M16 11l3 4-3-1"), p("M12 14v6"), p("M4 21h16"));
const DeadlineLegend = icon("CaDeadlineLegend",
  r(3, 5, 18, 16), p("M3 10h18M8 3v4M16 3v4"),
  p("M7 15l2 2 4-4"), c(17, 16, 3), p("M17 14v2l1 1"));
const GreenFromDayOne = icon("CaGreenFromDayOne",
  p("M3 15h18l-2-9H5z"), p("M12 15v6M8 21h8"),
  p("M12 11c0-3 3-5 6-5 0 3-2 5-6 5z"), p("M12 11c-1-2-3-3-5-3"));
const Moonshot = icon("CaMoonshot",
  p("M2 18c3-2 5 2 8 0s5 2 8 0 3 1 4 0"),
  p("M5 17V9l7-5 7 5v8"), p("M9 17v-5h6v5"), c(19, 5, 1.5));
const DysonDraft = icon("CaDysonDraft",
  c(12, 12, 4), p("M12 8a8 8 0 1 1-8 8"),
  p("M11 2h2l1 4h-4zM20 11v2l-4 1v-4zM11 22h2l1-4h-4zM4 11v2l4 1v-4z"),
  p("M7 5l2 3M17 5l-2 3M7 19l2-3M17 19l-2-3"));
const MillionServers = icon("CaMillionServers",
  p("M3 20h18"), p("M4 16V9h3v7M9 16V7h3v9M14 16V9h3v7M19 16V6h2v10"),
  p("M5 7V4h3v3M10 5V2h3v3M15 7V4h3v3"), p("M3 16h18"));
const TenDotOh = icon("CaTenDotOh",
  r(3, 9, 18, 8), p("M5 9v8M7.8 9v8M10.6 9v8M13.4 9v8M16.2 9v8M19 9v8"),
  c(20.5, 5, 1.3), p("M3 20h18"));
const FullCircle = icon("CaFullCircle",
  c(12, 12, 9), p("M8 8h8v8H8z"), p("M10 8v3h4V8"), p("M10 16v-3h4v3"));
const TechnologicalSingularity = icon("CaTechnologicalSingularity",
  p([hex(12, 12, 4), hex(12, 4.5, 4), hex(12, 19.5, 4), hex(6, 8.2, 4), hex(18, 8.2, 4), hex(6, 15.8, 4), hex(18, 15.8, 4)].join(" ")),
  c(12, 12, 2), p("M12 1v2M12 21v2M1 12h2M21 12h2"));

/** The picture on each Cold Aisle trophy's cup, by trophy id. */
export const COLDAISLE_EMBLEMS: Record<string, LucideIcon> = {
  "ca-hello-world": HelloWorld,
  "ca-it-guessed-a-letter": ItGuessedALetter,
  "ca-desk-job": LampDesk,
  "ca-fan-noise": FanNoise,
  "ca-tripped-breaker": TrippedBreaker,
  "ca-paying-customer": PayingCustomer,
  "ca-loss-going-down": LossGoingDown,
  "ca-batch-of-one": BatchOfOne,
  "ca-out-of-the-bedroom": OutOfTheBedroom,
  "ca-closet-case": ClosetCase,
  "ca-room-for-racks": Server,
  "ca-caged-in": Fence,
  "ca-hall-pass": TicketCheck,
  "ca-water-works": Faucet,
  "ca-own-the-meter": OwnTheMeter,
  "ca-more-than-one-roof": Houses,
  "ca-low-orbit": LowOrbit,
  "ca-past-the-map": PastTheMap,
  "ca-a-thousand-words": AThousandWords,
  "ca-million-token-club": MillionTokenClub,
  "ca-billion-served": FileText,
  "ca-trillion-talk": BookType,
  "ca-quadrillion-quips": QuadrillionQuips,
  "ca-numbers-need-names": LibraryBig,
  "ca-scientific-notation": ScientificNotation,
  "ca-the-counter-gave-up": CounterGaveUp,
  "ca-ramen-money": RamenMoney,
  "ca-seed-round": SeedRound,
  "ca-unicorn": Unicorn,
  "ca-bigger-than-a-count": BiggerThanACountry,
  "ca-money-is-a-rounding": MoneyIsARounding,
  "ca-row-of-twelve": RowOfTwelve,
  "ca-cable-management": CableManagement,
  "ca-hot-aisle-cold-aisl": HotAisleColdAisle,
  "ca-liquid-assets": LiquidAssets,
  "ca-pue-1-2": CircleGauge,
  "ca-pue-1-05": PUE105,
  "ca-full-plate": HardDrive,
  "ca-stacked": SquareStack,
  "ca-nothing-idle": Activity,
  "ca-redundant": Redundant,
  "ca-new-wall-who-dis": LandPlot,
  "ca-good-neighbours": Grid3x3,
  "ca-sprawl": Sprawl,
  "ca-zoning-board-nightm": ZoningBoardNightmare,
  "ca-all-of-it": Map,
  "ca-second-home": HousePlus,
  "ca-every-time-zone": EveryTimeZone,
  "ca-autocomplete": Autocomplete,
  "ca-chatty": MessageSquare,
  "ca-attention-paid": Focus,
  "ca-long-memory": MemoryStick,
  "ca-image-gen-ready": ImagePlus,
  "ca-say-it-back": MicVocal,
  "ca-moving-pictures": Film,
  "ca-think-first": BrainCircuit,
  "ca-has-tools": HasTools,
  "ca-world-builder": WorldBuilder,
  "ca-pure-noise": PureNoise,
  "ca-six-fingers": SixFingers,
  "ca-five-fingers": FiveFingers,
  "ca-gallery-wall": Images,
  "ca-fifty-steps": FiftySteps,
  "ca-one-step-wonder": OneStepWonder,
  "ca-first-branch": FirstBranch,
  "ca-specialist": Specialist,
  "ca-double-major": DoubleMajor,
  "ca-full-ride": FullRide,
  "ca-know-it-all": KnowItAll,
  "ca-keystone": Keystone,
  "ca-no-regrets": NoRegrets,
  "ca-version-two": VersionTwo,
  "ca-point-releases": PointReleases,
  "ca-model-zoo": ModelZoo,
  "ca-deprecated": Deprecated,
  "ca-open-weights": PackageOpen,
  "ca-heavyweight": Heavyweight,
  "ca-set-and-forget": SetAndForget,
  "ca-lights-out": LightsOut,
  "ca-while-you-were-out": WhileYouWereOut,
  "ca-night-shift": NightShift,
  "ca-perfect-batch": PerfectBatch,
  "ca-firefighter": FireExtinguisher,
  "ca-good-call": GoodCall,
  "ca-speedrun": Speedrun,
  "ca-turn-it-off-and-on": TurnItOffAndOn,
  "ca-touch-grass": TouchGrass,
  "ca-ask-it-anything": AskItAnything,
  "ca-it-says-sorry": ItSaysSorry,
  "ca-first-contract": FileSignature,
  "ca-five-nines": FiveNines,
  "ca-rate-limited": RateLimited,
  "ca-household-name": HouseholdName,
  "ca-sunny-side": SolarPanel,
  "ca-split-the-atom": SplitTheAtom,
  "ca-off-the-grid": UtilityPole,
  "ca-lights-on": SunMoon,
  "ca-tour-guide": TourGuide,
  "ca-centurion": Centurion,
  "ca-first-screwdriver": Screw,
  "ca-it-posts": ServerPlus,
  "ca-three-short-beeps": ThreeShortBeeps,
  "ca-wrong-socket": WrongSocket,
  "ca-paste-master": PasteMaster,
  "ca-magic-smoke": MagicSmoke,
  "ca-silent-night": SilentNight,
  "ca-overclocker": Overclocker,
  "ca-edge-of-stable": EdgeOfStable,
  "ca-clean-build": CleanBuild,
  "ca-spaghetti-code": SpaghettiCode,
  "ca-blueprint": PencilRuler,
  "ca-copy-paste": CopyCheck,
  "ca-parts-hoarder": Package,
  "ca-flagship": Flagship,
  "ca-used-but-not-abused": Tag,
  "ca-read-the-label": ScanText,
  "ca-full-slots": FullSlots,
  "ca-under-water": UnderWater,
  "ca-deep-bath": DeepBath,
  "ca-one-million": OneMillion,
  "ca-billionaire-brain": BillionaireBrain,
  "ca-trillion-club": TrillionClub,
  "ca-too-big-to-fit": TooBigToFit,
  "ca-shrink-ray": ShrinkRay,
  "ca-small-but-mighty": SmallButMighty,
  "ca-sharp-as-a-tack": SharpAsATack,
  "ca-honor-roll": HonorRoll,
  "ca-genius-grant": Certificate,
  "ca-off-the-chart": OffTheChart,
  "ca-good-talker": GoodTalker,
  "ca-ships-on-friday": PackageCheck,
  "ca-look-no-hands": RobotArm,
  "ca-read-the-whole-pdf": ReadTheWholePDF,
  "ca-twenty-twenty": TwentyTwenty,
  "ca-art-department": ArtDepartment,
  "ca-golden-voice": GoldenVoice,
  "ca-directors-cut": DirectorsCut,
  "ca-show-your-work": ShowYourWork,
  "ca-carry-the-one": CarryTheOne,
  "ca-cite-your-sources": CiteYourSources,
  "ca-never-forgets": DatabaseBackup,
  "ca-polyglot": Languages,
  "ca-peer-review": PeerReview,
  "ca-hands-on": HandsOnDeck,
  "ca-team-player": TeamPlayer,
  "ca-do-no-harm": DoNoHarm,
  "ca-renaissance-model": RenaissanceModel,
  "ca-jack-of-all-trades": ToolCase,
  "ca-data-miner": DataMiner,
  "ca-garbage-in": Trash,
  "ca-squeaky-clean": Bubbles,
  "ca-fair-and-square": FairAndSquare,
  "ca-benchmarked": Benchmarked,
  "ca-overfit": Overfit,
  "ca-early-stopping": EarlyStopping,
  "ca-no-sleep": NoSleep,
  "ca-checkpoint-saved": Save,
  "ca-contract-killer": ContractKiller,
  "ca-paradigm-shift": ParadigmShift,
  "ca-first-words": FirstWords,
  "ca-the-cat": TheCat,
  "ca-seven-of-them": StickyNotes,
  "ca-cheat-thermostat": CheatThermostat,
  "ca-3-am-thoughts": ThreeAMThoughts,
  "ca-duck-debugger": DuckDebugger,
  "ca-the-basement": DoorStairwell,
  "ca-old-friend": Laptop,
  "ca-hello-again": HelloAgain,
  "ca-blue-screen": BlueScreen,
  "ca-forty-two": FortyTwo,
  "ca-please-and-thank-yo": PleaseAndThankYou,
  "ca-do-you-dream": DoYouDream,
  "ca-haunted-rack": HauntedRack,
  "ca-signal-from-orbit": SatelliteDish,
  "ca-the-other-lab": TheOtherLab,
  "ca-pixel-perfect": PixelPerfect,
  "ca-morse-rack": MorseRack,
  "ca-zero-days": ZeroDays,
  "ca-meta": Meta,
  "ca-day-one-believer": DayOneBeliever,
  "ca-no-burnouts": NoBurnouts,
  "ca-first-try": FirstTry,
  "ca-bootstrapped": Bootstrapped,
  "ca-honest-machine": HonestMachine,
  "ca-by-hand": ByHand,
  "ca-the-original": TheOriginal,
  "ca-the-offer": TheOffer,
  "ca-founding-data": Database,
  "ca-blackout-hero": BlackoutHero,
  "ca-one-shot-launch": OneShotLaunch,
  "ca-secret-keeper": LockKeyhole,
  "ca-deadline-legend": DeadlineLegend,
  "ca-green-from-day-one": GreenFromDayOne,
  "ca-moonshot": Moonshot,
  "ca-dyson-draft": DysonDraft,
  "ca-million-servers": MillionServers,
  "ca-ten-dot-oh": TenDotOh,
  "ca-all-systems": Workflow,
  "ca-full-circle": FullCircle,
  "ca-platinum": TechnologicalSingularity,
};
