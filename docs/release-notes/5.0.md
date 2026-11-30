# Zuno 5.0.0 release notes

## Summary

Zuno 5.0.0 adds three new ways to play. Rock Paper Gamble, Blackjack, Draw It and Survey Feud can now be played on one shared screen as well as online. The Gridiron GM and Tidewater solo games get large feature additions: free-form playbook routes, contract negotiation, injuries with severity, seasons, rod mastery, a kitchen, and a new water. Jeopardy, Headbands, LIAR, Rock Paper Gamble, Draw It and Survey Feud all gain visual builders. The app shell has a visual cleanup, an installable offline mode, library search, an intro tour and accessibility settings. Achievements expand to 20 new game achievements with rarity levels.

Saves from earlier versions load and upgrade automatically. See [Save format changes](#save-format-changes) for the details.

## Gridiron GM

- **Free-form route drawing.** The playbook editor now lets you draw routes for up to four receivers (wide receivers and tight ends). Running backs and fullbacks cannot be drawn. Drawn routes are used in the game. Runs do not use routes. If a derived concept is illegal for the formation or personnel, the draft concept is kept.
- **Contract negotiation.** Re-signing and extending players, and signing free agents, use a negotiation panel with years, salary per year and guaranteed money sliders, a mood meter and a round counter. A negotiation lasts up to three rounds. A player can walk away, and a walked player will not sign with your team that season. Accepted offers still respect the salary cap and roster limits.
- **Injuries with severity.** Each injury is rated as short (one day or less), medium (up to six weeks) or season-long. Injured players can play through an injury. Playing through lowers ratings for the duration and carries a risk of aggravation each week. Healing restores the ratings. Season-long injuries are not placed on injured reserve automatically. Use the injured reserve button.
- **In-season progression.** Each week during the season, young players with snaps can improve and players aged 31 and older can decline. The inbox lists up to three weekly movers.
- **Draft combine.** The draft room shows the shuttle time and an athletic score for each prospect. The combine results are visible in every draft phase.
- **Game day presentation.** Games have a commentary lower-third that appears after each play animation. Commentary can be turned on or off with the controls or the M key. Player-of-the-play and drive summary cards appear during games, and a bottom ticker shows other games and drive summaries. The ball casts a shadow, tackles show a pile-up, and touchdowns have an end-zone celebration. Touchdown plays hold on the final frame for about 1.8 seconds at normal speed.
- **Season recap and league history.** Each season ends with a recap that gives the season a letter grade, a finish, trophy count and key leaders. The recap appears once per save. The Hub has a recap card. League history now has Seasons, Awards, Hall of Fame and Records tabs. The bracket highlights your games and seeds. Records include computed career leaders. Single-game records are not tracked.

## Tidewater

- **Seasons.** The year is split into four seasons of seven days. Each season changes which fish appear, and market prices move with it. Festivals run on days six and seven of each season and count as limited-time tournaments. Festivals reward colours and, for first place, a title. Festivals do not award coins, glass or eggs.
- **Weather.** Rain and storms change bite chance. Storms also raise the weight of epic and rarer fish. Light snow flurries appear in winter. Fog is visual only.
- **Rod mastery.** Each rod levels up through catches. The mastery tiers unlock at 25, 100, 300, 800 and 2000 XP, and each tier shows a trim on the rod. Perks are +2 luck, +3 control, +4 power, +1 bucket capacity and an Echo-ready flag at the top tier. The Rods screen shows the tier, progress bar and perk list.
- **Kitchen.** Seven recipes turn fish into meals. Meals are stored in the pantry and give timed buffs when eaten. Four bait recipes turn fish into bait. Junk is sold automatically and is never stored. Active buffs and their time left appear on screen.
- **Sunken Archive.** A new water below the Abyss. Six bottle notes are found while fishing. The Archive unlocks after three notes, and the legendary Archivist is available after all six notes are found. The water has eight species. The Echo enchantment, at level 45, shows a fish's silhouette and rarity once it nibbles. The archive reward is the Scribe Crab pet.
- **Collections.** Each water has claim rewards at 25, 50 and 100 percent of its Fishdex. The 100 percent claim gives a title and a rod colour. The trophy room holds up to 12 mounted record fish, one per species. Titles can be equipped and show in the top bar and dock.

## App-wide

- **Games on one screen or online.** Rock Paper Gamble, Blackjack, Draw It and Survey Feud can be played on one shared screen, online with phones, or from the import screen with a choice of either.
- **Visual cleanup.** The Vice theme is flat pink and cyan with dark ink on pink for contrast. Glows, gradient text and uppercase tracked labels were removed. Spacing uses a 4 px grid. Focus outlines are visible on launcher controls.
- **What's new card.** The home screen has a dismissible "What's new in 5.0" card.
- **Installable and offline.** Zuno can be installed as an app from Settings. A service worker caches the app for offline use. The service worker is registered only in production builds.
- **Library search.** Press `/` to focus search in the library. Escape clears it.
- **Intro tour.** A three-step tour runs on first launch. It can be replayed from Settings.
- **Accessibility settings.** Settings include motion (follow the system, reduced, or full), contrast, colour-vision display modes and text scale. Reduced motion is honoured across transitions, backgrounds and game animations.
- **Chat.** You can mute individual players by display name. Muting is local to your browser and never hides your own messages. Chat reactions are local only, as described under [Known limitations](#known-limitations).
- **Notepad checklists.** Lines that start with `- [ ]` or `- [x]` show as checkboxes in the notepad, and an "Add checklist item" button appends new items.

## Jeopardy

- The board is split into smaller components with no change in rules.
- Arrow keys move between playable cells. Enter opens a clue.
- Undo keeps the last 10 steps.
- Local keyboard buzzers work as before: keys 1 to 6 for teams, first press answers, later presses queue, and a wrong answer locks out that team until the host clears the buzzers.
- The timer bar is wider and changes colour at five seconds or less.
- Touch targets are at least 44 px.

## Headbands

- New rules: a whole-round timer (off, 60, 90 or 120 seconds) and a pass limit (unlimited, 1 or 3). The timer pauses with the game and ends the game at zero. It appears on the host device only.
- The recap shows each solve time (including paused time) and the passes used.
- The screen is split into smaller components with no change in rules.

## LIAR

- Votes are revealed one at a time. With reduced motion, all votes show at once.
- A score history shows points per turn and totals during play and on the final screen.
- A discussion countdown runs during discussion. It does not advance the game.
- Sounds for reveal, vote, the last five seconds, caught, fooled and the end of a round.
- A builder creates prompt packs. You can add, delete, reorder and bulk-paste prompts, and rules can be set for players, rounds, scoring and abstaining.

## Rock Paper Gamble

- Local pass-and-play for 2 to 6 players on one device. Each duelist picks in private behind a hand-off screen. There are no real-time clocks in local play.
- Two new shop items: Mirror ($1,400) makes the next Pickpocket against you take 15 percent of the thief's coins instead. Spoils ($1,800) takes 10 percent of the loser's remaining coins when you win a duel as a duelist.
- A builder sets money, player cap, four timers, the item shop on or off, and item prices with limits.

## Blackjack, Draw It and Survey Feud

- **Blackjack.** Local play for 1 to 6 seats. Online lobbies gained house rules: 1 to 8 decks, dealer hits or stands on soft 17, and a blackjack payout of 3:2 or 6:5.
- **Draw It.** Local pass-and-draw with a hand-off screen and a hidden word. The host marks who guessed correctly. A builder edits a word pack of up to 2000 words.
- **Survey Feud.** Local play for two teams with strikes, steals and a bank. A builder edits survey questions with 3 to 8 answers and points for each. Local play falls back to three starter questions if the file has none.
- Sounds for each game follow the app sound settings.

## Achievements

- 20 new game achievements, plus rarity levels (text and colour) on all achievements.
- The Profile page groups achievements into General and one group per game. It has an All, Unlocked and Locked filter and shows an unlock date.
- Progress for achievement IDs this version does not know is kept, so older clients do not drop newer progress.

## Builder

- The builder hub lists every game with a builder. It offers Continue draft, Start blank and Start from sample.
- Visual builders now exist for Jeopardy, Headbands, LIAR, Rock Paper Gamble, Draw It and Survey Feud.
- AI prompt guides exist for Jeopardy and Headbands only.
- Game files are validated before hosting. Draw It and Survey Feud content (word packs and questions) is now validated on import. Files are never executed.
- Drafts autosave in the browser.

## Save format changes

- **Gridiron GM save format 3.** Adds optional negotiations, season recaps, injury severity and play-through penalties, and drawn routes on custom plays. Saves in format 1 and 2 are upgraded when loaded. Missing optional fields are filled with defaults.
- **Tidewater save format 7.** Adds seasons, rod mastery, pantry and buffs, collections, trophies, titles, and Sunken Archive progress. Format 4, 5 and 6 saves are upgraded when loaded. Archive notes are restored from the save, and titles that are not earned are cleared.
- Older saves are migrated automatically on load. The app reports the upgrade in its notes (for example, "Upgraded from save format 6 to 7").

## Known limitations

- **Jeopardy phone buzzers are not included.** Buzzing from phones needs a new per-clue path in the online room framework and a change to the database rules, so only local keyboard buzzers are available in 5.0.
- **Chat reactions are local only.** The database rules accept only the text, time and sender fields on a chat message, so reactions are shown only to the person who reacted and are not stored.
- **Drawn route catch point.** Drawn routes are not scaled to simulated air yards, so the catch point is the drawn end of the route. The final spot still matches the game engine.
- **Season-long injuries are not placed on injured reserve automatically.** Use the injured reserve button. The inbox reminds you.
- **Gridiron records are career totals only.** Single-game records are not tracked.
