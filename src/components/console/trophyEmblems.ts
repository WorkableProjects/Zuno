import {
  Sparkles,
  Axe, Bird, Cake, Car, Cat, Cherry, CloudLightning, Coffee, Crosshair, Dog, Drama, Eye, Guitar, Heart, Key, Origami, Pickaxe, Pizza, Plane, Rabbit, Rainbow, Rocket, Shield, Skull, Snowflake, Star, Sword, Telescope, Tent, TreePalm, Turtle, Volleyball,
  Anchor, Apple, Archive, Asterisk, Award, Baby, BadgeDollarSign, Ban, Banknote, BedDouble, BellRing, BicepsFlexed, Blocks, Bomb, BookOpen, BookOpenText, Bot, Boxes, Brain, Brush, Bug, Building2, Calculator,
  CalendarCheck, Castle, ChartCandlestick, ChartPie, CircleDot, ClipboardCheck, Clock, Clover, Club, Cog, Coins, Compass, Copy, Cpu, Crown, Diamond, Dices, DollarSign, DoorOpen, Droplet, Droplets, Earth, Eraser,
  EyeOff, Factory, Feather, Fingerprint, Fish, FishSymbol, Flame, FlameKindling, Footprints, Gamepad2, Gauge, Gavel, Gem, Ghost, Gift, Globe, Goal, GraduationCap, Hammer, Hand, HandCoins, HandHeart, Handshake, Hash,
  HeartHandshake, HeartPulse, History, House, Image, Infinity as Endless, Lamp, LayoutGrid, Lightbulb, ListChecks, Magnet, MapPinX, Medal, Megaphone, Meh, MessagesSquare, Mic, Moon, Mountain, MousePointerClick,
  Music, Navigation, Network, NotebookPen, Orbit, Paintbrush, Palette, PartyPopper, PawPrint, Pencil, PenLine, Percent, Quote, Recycle, Repeat, Sailboat, Scissors, ScrollText, Shapes, Shell, Ship, ShieldAlert,
  ShoppingBag, Shovel, Shrink, Smartphone, Spade, Speech, Sprout, Store, Sun, Swords, Syringe, Tags, Target, TreePine, TrendingDown, TrendingUp, Undo2, UserCheck, Users, Utensils, Vault, VenetianMask, Vote, Wallet,
  WandSparkles, WashingMachine, Waves, Waypoints, Weight, Wrench, type LucideIcon,
} from "lucide-react";

/** The picture on each trophy's cup, by trophy id. No two share one (tests/console.test.ts), so a new trophy needs a line here. */
export const EMBLEMS: Record<string, LucideIcon> = {
  "zuno-god": Sparkles, "first-game": Gamepad2, regular: CalendarCheck, marathon: Footprints, explorer: Compass, host: DoorOpen, builder: Hammer, stylist: Palette, "first-platinum": Award,

  "gridiron-td-10": Goal, "gridiron-win": Medal, "gridiron-td-50": Cog, "gridiron-comeback": Undo2, "gridiron-win-10": TrendingUp, "gridiron-dynasty": Crown, "gridiron-rookie": Clover, "gridiron-platinum": Vote,

  "tide-first": Fish, "tide-ten": Anchor, "tide-hundred": Ship, "tide-thousand": Sailboat, "tide-rare": Gem, "tide-epic": ScrollText, "tide-legend": Shell, "tide-mythic": FishSymbol, "tide-dex25": NotebookPen,
  "tide-dexall": ListChecks, "tide-crafter": Wrench, "tide-enchanter": WandSparkles, "tide-pet": PawPrint, "tide-treasure": MapPinX, "tide-heavy": Weight, "tide-perfect": Target, "tide-tourney": Swords, "tide-clean": Feather,
  "tide-upstart": Baby, "tide-allbiomes": Globe, "tide-mythic-5": Droplets, "tide-archivist": Archive, "tide-collector": Boxes, "tide-platinum": Waves,

  "kw-starter": HandHeart, "kw-friends-5": Users, "kw-seal-1": Lightbulb, "kw-seal-3": Lamp, "kw-friends-10": TreePine, "kw-small-circle": CircleDot, "kw-wardened": ShieldAlert, "kw-seal-5": Castle, "kw-friends-16": Mountain,
  "kw-hollow": HeartHandshake, "kw-platinum": FlameKindling,

  "up-first-purchase": Store, "up-first-bot": Bot, "up-act-01-cleared": Coins, "up-act-02-cleared": Sprout, "up-act-03-cleared": Magnet, "up-act-04-cleared": Cpu, "up-act-05-cleared": Factory, "up-act-06-cleared": Smartphone,
  "up-act-07-cleared": ChartCandlestick, "up-act-08-cleared": Earth, "up-act-09-cleared": Sun, "up-act-10-cleared": Orbit, "up-own-10": Blocks, "up-own-100": Building2, "up-own-1000": Copy, "up-income-1e3": Gauge,
  "up-income-1e6": DollarSign, "up-income-1e9": BadgeDollarSign, "up-income-1e12": Banknote, "up-income-1e15": Calculator, "up-income-1e18": Percent, "up-income-1e21": Hash, "up-income-1e24": Endless, "up-anomaly-1": Gift,
  "up-anomaly-25": BellRing, "up-anomaly-100": Bug, "up-liquidate-1": HandCoins, "up-liquidate-10": Clock, "up-liquidate-50": Gavel, "up-crash-1": TrendingDown, "up-crash-5": ShoppingBag, "up-equity-1": ChartPie,
  "up-equity-100": Network, "up-equity-1000": Diamond, "up-golden-tongs-r5": Utensils, "up-ledger-accord-r5": Handshake, "up-steady-hands-r5": Syringe, "up-long-streak-r5": Flame, "up-hype-reservoir-r5": Megaphone,
  "up-bubble-sense-r5": Droplet, "up-feeder-discount-r5": Tags, "up-offline-heart-r5": HeartPulse, "up-constellation-1": Waypoints, "up-constellation-10": Asterisk, "up-constellation-30": Navigation, "up-compress-1": Shrink,
  "up-compress-5": BookOpenText, "up-compress-9": Apple, "up-universal-liquidation": Bomb, "up-ngplus-1": History, "up-ngplus-3": Repeat, "up-manual-1": Hand, "up-manual-100": MousePointerClick, "up-manual-1000": BicepsFlexed,
  "up-manual-10000": Shovel, "up-offline-1h": Moon, "up-offline-8h": BedDouble, "up-purity-100": WashingMachine, "up-no-anomaly": EyeOff, "up-no-crash": Music, "up-hype-cap": PartyPopper, "up-platinum": Recycle,

  "jeo-sweep": Paintbrush, "jeo-final": PenLine, "jeo-sweep-5": Eraser, "jeo-sweep-20": GraduationCap, "jeo-platinum": Quote,
  "head-first": UserCheck, "head-mind": Brain, "head-mind-50": BookOpen, "head-platinum": Fingerprint,
  "liar-first": Meh, "liar-silver": Speech, "liar-gold": Ghost, "liar-platinum": VenetianMask,
  "rpg-local": House, "rpg-local-5": Scissors, "rpg-local-15": Dices, "rpg-platinum": Wallet,
  "bj-first-21": Spade, "bj-21": Club, "bj-21-50": Ban, "bj-platinum": Vault,
  "draw-first": Pencil, "draw-picasso": Shapes, "draw-gallery": Image, "draw-platinum": Brush,
  "feud-clear": LayoutGrid, "feud-sweep": ClipboardCheck, "feud-sweep-10": MessagesSquare, "feud-platinum": Mic,
};

/** The pictures the admin can choose from for a trophy of their own. None is on another trophy. */
export const CUSTOM_EMBLEMS: Record<string, LucideIcon> = {
  star: Star, heart: Heart, rocket: Rocket, skull: Skull, cat: Cat, dog: Dog, rabbit: Rabbit, bird: Bird, turtle: Turtle, pickaxe: Pickaxe, axe: Axe, sword: Sword, shield: Shield, key: Key, crosshair: Crosshair, guitar: Guitar,
  pizza: Pizza, cake: Cake, coffee: Coffee, cherry: Cherry, snowflake: Snowflake, storm: CloudLightning, volleyball: Volleyball, car: Car, plane: Plane, palm: TreePalm, telescope: Telescope, eye: Eye, theater: Drama, origami: Origami, rainbow: Rainbow, tent: Tent,
};
