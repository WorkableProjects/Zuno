/**
 * What the game page shows under the big title: quick facts and how to play.
 * Written for players, not hosts' file formats.
 */
export interface GameInfo {
  players: string;
  mode: "Online" | "One screen" | "One screen or online";
  length: string;
  /** Sections shown when you scroll down. */
  rules: Array<{ heading: string; points: string[] }>;
  /** Caption under the in-game screenshot (public/screens/<gameType>.webp). */
  shot: string;
  /** More gameplay screenshots shown beside the Play button (paths under public/screens). */
  gallery?: Array<{ file: string; caption: string }>;
}

export const GAME_INFO: Record<string, GameInfo> = {
  coldaisle: {
    shot: "Era 1, the spare room: one desk by a high window, the first server you built, and empty floor plots waiting around it.",
    players: "1",
    mode: "One screen",
    length: "Endless",
    rules: [
      { heading: "Build by hand", points: ["Seat the board, processor, cooler, memory, drives and power supply inside the chassis. Route every cable run before closing the panel."] },
      { heading: "Watch the tightest limit", points: ["The top line always names what holds the room back: power, cooling, memory, bandwidth, storage, data or space."] },
      { heading: "Expand the room", points: ["Buy adjacent plots to push the walls back and drop fresh floor tiles into place, from a single desk to a ring round the sun."] },
      { heading: "Saves", points: ["Three save slots in this browser with autosave, plus .zuno.json export and import."] },
    ],
  },
  upcycle: {
    shot: "Act 1, Street Hustle: one floor in focus, the Act Rail on the left and the supply ribbon on the right.",
    players: "1",
    mode: "One screen",
    length: "20–30+ hours",
    rules: [
      { heading: "Scavenge", points: ["Start manual in every Act with tongs, mallets, stamps and magnets. Heavy physics tools clear whole rooms later."] },
      { heading: "Escalate", points: ["Unlock five industries per Act across ten tiers, from soda cans and rubber ducks to Dyson mirrors and Hawking arbitrage."] },
      { heading: "Automate", points: ["Link helper bots with one click to haul piles and feed hoppers. Every cleared Act becomes a permanent passive engine."] },
      { heading: "Liquidate", points: ["Ride rare anomaly jackpots, alloy heat bands and market bubbles. Time your cash-out before the market buries your office."] },
      { heading: "Saves & NG+", points: ["Three browser save slots with .json export. Finishing Industry 50 unlocks Smuggled Tool NG+."] },
    ],
  },
  kithward: {
    shot: "Pim challenges you on Mill Run: every move shows its affinity, Verve cost and power, ▲ marks a strong hit, and the weather is on the HUD.",
    gallery: [
      { file: "kithward-world.webp", caption: "Brookfield at dusk: lit windows, the mill wheel and neighbours with something to say" },
      { file: "kithward-starter.webp", caption: "Elder Bryn's table: choose Cindle, Mossbun or Rillet" },
    ],
    players: "1",
    mode: "One screen",
    length: "7–9 hours",
    rules: [
      { heading: "Explore", points: ["Arrow keys or WASD to walk, Shift to run, Z or Enter to talk and pick things up, Tab or M for your journal. Gamepads and on-screen touch buttons work too.", "Wild kith wander the long grass where you can see them. Walk into one to meet it, or walk around it. Some only come out at dusk or night."] },
      { heading: "Battle", points: ["Battles are two of your kith against up to two. Every move shows its affinity, Verve cost and power; ▲ means strong against the target, ▼ weak.", "Moves cost Verve. Rest restores it and braces for a turn. Some moves leave a tile on the field, and certain moves landing on certain tiles trigger a Weave."] },
      { heading: "Earn Accord", points: ["You don't catch kith; they choose you. Press Read to see what a wild kith Wants: tire it out, feed it a Snack, show it the affinity it's curious about, and more.", "Meeting its Want raises Trust. Then offer a Knot: the higher the Trust (and the lower its HP), the likelier it joins. Knock it out and the chance is gone."] },
      { heading: "Relight the Waystones", points: ["Five Wardens hold five Trials across Hollowvale. Kith of each affinity at level 8 open the way: Tide crosses fords, Bloom parts bramble, Ember lights caves, Gale glides cliffs, Hum wakes old lifts.", "Kith ripen into new forms as they level. After the finale there are rematches, a hidden boss and a Fieldbook to finish."] },
      { heading: "Saves", points: ["Three save slots in this browser with autosave. Export any save to a .zuno.json file and load it back on any device."] },
    ],
  },
  tidewater: {
    shot: "Reeling in at Saltbell Coast: keep the tension needle in the green while the fish surges.",
    gallery: [
      { file: "tidewater-hatchery.webp", caption: "The hatchery: every egg shows its odds" },
      { file: "tidewater-altar.webp", caption: "The altar rolls random enchantments into your rod" },
    ],
    players: "1",
    mode: "One screen",
    length: "Endless",
    rules: [
      { heading: "Fishing", points: ["Hold to charge a cast and let go. Wait for the bobber to plunge, then press to set the hook. Don't pull on a nibble.", "Hold (or tap) to reel. Keep the tension needle inside the green zone: too much and the line snaps, too little and the fish swims off."] },
      { heading: "Build and enchant", points: ["Assemble custom rods from a blank, reel, line and hook, name them and paint them.", "Spend Sea Glass at the altar to roll random enchantments like Lure, Fortune, Midas and Twin Hook."] },
      { heading: "Grow", points: ["Open eggs for random pets, chase shiny and huge ones, make golden and rainbow pets in the machines and roll traits onto them.", "Wear gear sets, learn skills, buy upgrades and boats, and rebirth for permanent bonuses.", "Sixty-five species, each with times and weather. Fill the Fishdex, stock the aquarium, chase bounties and win tournaments."] },
      { heading: "Saves", points: ["Three save slots in this browser with autosave. Export any save to a .zuno.json file and load it back on any device."] },
    ],
  },
  gridiron: {
    shot: "A live snap in the 3D stadium, with the routes on the grass.",
    gallery: [
      { file: "gridiron-live.webp", caption: "First down, your ball. Read what they show you, then snap it" },
      { file: "gridiron-replay.webp", caption: "Any play again: drag through it, frame by frame, from any side" },
      { file: "gridiron-locker.webp", caption: "Road to Glory: everything in your locker is a way to something" },
      { file: "gridiron-hub.webp", caption: "Gameday in a franchise: both clubs and the week around them" },
      { file: "gridiron-plays.webp", caption: "Draw your own play and test it against a defense" },
      { file: "gridiron-depth.webp", caption: "Depth chart: the starters stand in formation" },
      { file: "gridiron-draft.webp", caption: "Draft night: who is on the clock, the board and every scouting report" },
    ],
    players: "1",
    mode: "One screen",
    length: "Career",
    rules: [
      { heading: "Road to Glory", points: ["Be the quarterback, from senior year to the Hall of Fame. Play your own snaps with a controller, the keys or a touchscreen."] },
      { heading: "Franchise", points: ["Run a club: start in high school, college or the pros, in the Zuno league or the NFL. Call the plays, take over any man on the field, or watch."] },
      { heading: "Your workshop", points: ["Draw plays and make gear once, and use them in every mode."] },
      { heading: "One drive", points: ["Try the passing game right here on the page: snap it, wait for a ring to open, and press his button."] },
    ],
  },
  jeopardy: {
    shot: "The host screen: pick a clue from the board; team scores sit underneath.",
    players: "Teams",
    mode: "One screen",
    length: "20–45 min",
    rules: [
      { heading: "Setup", points: ["Load a game file or build one. It holds the categories, clues and answers.", "Name your teams, then run the board from one shared screen."] },
      { heading: "Playing", points: ["A team picks a category and a point value. The clue appears for everyone.", "The host judges answers and awards or takes away the points.", "An optional timer keeps each clue moving."] },
      { heading: "Winning", points: ["When the board is clear (and the final round, if the file has one, is played), the team with the most points wins."] },
    ],
  },
  headbands: {
    shot: "One screen: the asking player's card is shown to the group, with yes / no answers below.",
    players: "2+",
    mode: "One screen or online",
    length: "10–30 min",
    rules: [
      { heading: "The idea", points: ["Each player gets a secret identity that everyone else can see, but they can't.", "Online, everyone sees the others' identities on their own phone."] },
      { heading: "Your turn", points: ["Ask the group one yes-or-no question about your identity, or make a guess.", "Depending on the host's rules, a yes may let you keep asking, and guesses may be limited."] },
      { heading: "Winning", points: ["Work out who, or what, you are before everyone else does."] },
    ],
  },
  liar: {
    shot: "Voting: each player picks which of the storyteller's three statements is the lie.",
    players: "3+",
    mode: "One screen or online",
    length: "15–40 min",
    rules: [
      { heading: "Telling", points: ["The storyteller shares three statements: two truths and one lie.", "Each statement can come with a follow-up question for the group to dig into."] },
      { heading: "Investigating", points: ["Everyone questions the storyteller and discusses before the vote."] },
      { heading: "Voting", points: ["Everyone votes on which statement is the lie. With scoring on, a correct vote scores, and streaks can earn a bonus.", "Then the lie is revealed and the next storyteller takes over."] },
    ],
  },
  rpg: {
    shot: "A duel: both players pick rock, paper or scissors before the clock runs out.",
    players: "2–12",
    mode: "One screen or online",
    length: "15–30 min",
    rules: [
      { heading: "On one screen", points: ["two to six players share a device, hand it over before each secret pick, and there is no shop or betting window."] },
      { heading: "Duels", points: ["Everyone starts with the same money. On your turn, challenge another player, with an optional wager you both put in.", "Duels are rock paper scissors, first to three round wins. Missing the clock loses the round."] },
      { heading: "Betting", points: ["Everyone else bets on who will win. Backers of the winner are paid double; the winner takes the whole pot."] },
      { heading: "Items", points: ["Between duels, buy items: Atomic Bomb, Nuke, Landmine, Interceptor, Shield, Pickpocket and Insurance. Tap the info button on any item to see exactly what it does."] },
      { heading: "Winning", points: ["Play until one player holds all the money, or the host ends the game. The richest player wins."] },
    ],
  },
  blackjack: {
    shot: "Your move: every hand at the table against the dealer, with Hit, Stand, Double and Split.",
    players: "1–7",
    mode: "One screen or online",
    length: "10–30 min",
    rules: [
      { heading: "On one screen", points: ["one to six seats share a device, bet then play in turn, with no timers except the dealer reveal."] },
      { heading: "Betting", points: ["Everyone bets at the same time, at or above the minimum. Anyone who doesn't bet sits the round out."] },
      { heading: "Your hand", points: ["You get two cards face up. The dealer shows one card and hides the other.", "Hit to take a card, Stand to keep your hand, Double to double your bet and take exactly one card, or Split a pair into two hands.", "Go over 21 and you bust."] },
      { heading: "The dealer", points: ["The dealer turns over the hidden card and draws until reaching 17 or more."] },
      { heading: "Payouts", points: ["A win pays even money, Blackjack pays 3 to 2, a tie returns your bet, and a loss or bust loses it.", "Most chips after the last round wins."] },
    ],
  },
  drawit: {
    shot: "The drawer's view: the secret word on top, the canvas and tools, and guesses on the side.",
    players: "2–12",
    mode: "One screen or online",
    length: "10–25 min",
    rules: [
      { heading: "On one screen", points: ["pass the device to the drawer, hide the word with hold-to-peek, and the host taps who got it."] },
      { heading: "Drawing", points: ["On your turn, privately pick one of three words and draw it. Everyone watches the drawing appear live.", "Use the brush, eraser, paint bucket, colours and sizes. Everyone sees which tool you're holding."] },
      { heading: "Guessing", points: ["Type guesses in the chat. Correct guesses stay hidden from everyone else.", "Letters are revealed as time runs low, and a guess one letter off gets a private \"close!\""] },
      { heading: "Scoring", points: ["Faster guesses score more. The drawer scores for every player who gets it.", "Everyone draws once per round. Highest score after the last round wins."] },
    ],
  },
  feud: {
    shot: "Hosting a round: the survey board, with guesses to match or strike.",
    players: "3–12",
    mode: "One screen or online",
    length: "15–30 min",
    rules: [
      { heading: "On one screen", points: ["two teams share a device, strikes and steals work as on TV, and the host reads the board."] },
      { heading: "Write a survey", points: ["Everyone writes a question and the answers they expect, each worth 1 to 100 points.", "Use / for alternatives, like \"car / auto\"."] },
      { heading: "Host your round", points: ["Each survey becomes a round, hosted by whoever wrote it. You see the full board and judge any answer the game can't match."] },
      { heading: "Answer", points: ["Players take turns giving one answer. Find one to score its points; miss and it's a strike.", "The round ends when the board is cleared or the strikes run out."] },
      { heading: "Winning", points: ["After every survey has been played, the highest score wins."] },
    ],
  },
};
