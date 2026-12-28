<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/ZunoLogosv2/zuno-lockup-dark.svg">
    <img src="public/ZunoLogosv2/zuno-lockup-horizontal.svg" alt="Zuno" width="160">
  </picture>
</p>

<p align="center"><em>Pick. Build. Play.</em></p>

Zuno is a browser-based party game launcher and builder. Pick a game, play it on one screen or with everyone on their phones, or build your own game file. It runs entirely in the browser; online rooms and profiles use an optional free Firebase project.

**Version 5.0.0**

## Highlights

- **Games**: Jeopardy, Headbands, LIAR, Rock Paper Gamble, Blackjack, Draw It and Survey Feud. Rock Paper Gamble, Blackjack, Draw It and Survey Feud can now be played on one shared screen as well as online with phones.
- **Solo games**: Gridiron GM (football franchise) and Tidewater (2D fishing RPG with custom rods, enchantments, pets and gear), each with three browser save slots and file export. Plan: `docs/tidewater/PLAN.md`.
- **Gridiron GM**: games play out in a 3D stadium with a broadcast scorebug, menus set inside that same stadium, weekly decisions from your locker room, player abilities and growth, free-form playbook routes, contract negotiation and season recaps.
- **Tidewater**: seasons with festivals, rod mastery, a kitchen with timed buffs, the Sunken Archive, and collections with trophies and titles.
- **Builder**: visual editors for Jeopardy, Headbands, LIAR, Rock Paper Gamble, Draw It and Survey Feud, plus an AI prompt guide for Jeopardy and Headbands. Visual editors produce a `.zuno.json` game file. Files are validated before hosting and never executed.
- **Offline and accessible**: installable as an app and usable offline, library search (`/`), and accessibility settings for motion, contrast, colour vision and text size.
- **What changed in 5.0**: see [`docs/release-notes/5.0.md`](docs/release-notes/5.0.md).
- **Online rooms**: room codes, QR join links, profile pictures and per-player notepads.
- **Profiles**: a Profile page (`#/profile`, or `#/profile/<id>` for another player) with your name and picture, account details, avatar decorations, name styles and trophies. Equipped cosmetics show everywhere you appear: the home screen, lobbies, player lists and chat.
- **Interface**: a console home screen. Pick who is playing, move along one row of games, and each one brings up its own moving scene, music and page. Works with mouse, touch, keys or a controller, in six themes, with reduced-motion support. The motion is in `src/components/console/homeMotion.css` (the home screen) and `pageMotion.css` (everything around it).
- **Control center**: press `V` (or the PS / Xbox button) anywhere, even in a game, for the volume, Zuno Radio, the soundboard, chat and the way home. Solo games with a running clock pause while it is open.
- **Trophies**: every game has bronze, silver, gold and one platinum, which comes with the last of its others (`src/lib/achievements.ts`). Unlocks show at the top right, over any game. Games with saves also have missable ones, marked as such.
- **Stats**: level, trophies and time played per game, from the first block on the home screen. Play time is counted on the device.
- **Sound**: the interface sounds are synthesized live (`src/lib/sfx.ts`) in D major, the key of the home theme, which `scripts/zuno-home-theme.py` renders.

## Run it

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22. Run these one at a time in a terminal.

Get the code (only the first time):

```bash
git clone https://github.com/WorkableProjects/Zuno.git
```

```bash
cd Zuno
```

To try an update before it is merged, switch to its branch. For the 10.0 update:

```bash
git switch claude/decembersNXTupdate
```

Install what it needs (the first time, and after every update):

```bash
npm install
```

Start it, then open <http://localhost:5173>:

```bash
npm run dev
```

Press `Ctrl+C` in the terminal to stop it. If port 5173 is taken, the terminal shows the address to use instead.

**For the smoothest games,** run the finished build instead and open <http://localhost:4173>:

```bash
npm run build
```

```bash
npm run preview
```

**On a phone in the same Wi-Fi,** start it with this and open the "Network" address it prints:

```bash
npm run dev -- --host
```

**To get the newest version later,** run this inside the Zuno folder, then `npm install` again:

```bash
git pull
```

**With a controller,** connect it, open Zuno on the computer itself (`localhost`) and press any button on it, because browsers hide a controller until then. In Gridiron GM, choose to play the game yourself.

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and builds the static site into `dist/` |
| `npm run preview` | Serves the production build |
| `npm test` | Runs the validator and engine tests |
| `npm run test:rules` | Runs the database security-rules tests in the Firebase emulator (needs Java) |
| `node scripts/bake-scenes.mjs` | Cuts the drawings behind the games into the pictures in `public/scenes` (needs Playwright). Run it after changing a scene |
| `npm run logo:export` | Re-renders the PNG app icons from `public/ZunoLogosv2` (needs Playwright) |

The build is fully static, so any static host works. Sample games are in `public/samples/`.

## Online play (optional)

Online rooms use Firebase Realtime Database on the free Spark plan. Without it, Zuno still works and the online buttons are hidden.

1. Create a Firebase project and a Realtime Database.
2. Publish the rules in [`database.rules.json`](database.rules.json) (republish when that file changes).
3. Add a Web app and put its `apiKey`, `databaseURL`, `projectId` and `appId` in `.env.production`, or in `.env.local` for local work (see `.env.example`).

To test without a project, run `npx firebase-tools emulators:start --only database --project demo-zuno` and build with `VITE_FIREBASE_EMULATOR=127.0.0.1:9000`.

## Admin

The account `itzdutchs@gmail.com` (with a verified email) is the Zuno admin. It gets an Admin page (`#/admin`) to search accounts, give trophies (they pop right away or at the next login), and grant or revoke avatar decorations and name styles, and it owns the exclusive Zuno decoration and Zuno Logo name style. Zuno has no app server: every admin check is in `database.rules.json`, which Firebase enforces on its servers, so hiding the page is only a convenience. After changing cosmetics in `src/lib/cosmetics.ts`, run `python3 scripts/rules-cosmetics.py` to regenerate the matching rules, run `npm run test:rules`, and republish the rules.

## Adding a game

Register an engine in `src/games/registry.ts` with its validator, then map its host and builder screens in `src/app/App.tsx`. The launcher, importer and file validation are shared. Product specs are in [`docs/`](docs).

## Logo files

All current brand assets are in `public/ZunoLogosv2/`. The previous set is kept in `public/ZunoLogosv1/`.

| File | Use |
| --- | --- |
| `zuno-lockup-horizontal.svg` | Mark and wordmark for light backgrounds |
| `zuno-lockup-dark.svg` | Lockup on a dark background |
| `zuno-lockup-mono.svg` | One-color lockup (inherits text color) |
| `zuno-mark.svg`, `zuno-mark-dark.svg` | Standalone mark |
| `zuno-mark-mono.svg`, `zuno-mark-black.svg` | One-color mark |
| `zuno-app-icon.svg` | App icon and favicon |
| `zuno-icon-512.png`, `-192.png`, `-64.png` | PNG app icons |

## Deploying to GitHub Pages

In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**, then push to `main`. Deploying straight from the branch serves unbuilt source and fails.

## Credits

Zuno is a Workable Projects product with Dutch & Friends.

The interface was designed with the unslop method by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.
