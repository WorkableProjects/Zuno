# Gridiron GM stadium sounds

Every clip is CC0 1.0 (public domain dedication); the licence was checked on each source page. Excerpts were trimmed, filtered, evened out and encoded as MP3 with ffmpeg.

| File | Source | Author |
|---|---|---|
| crowd.mp3 | https://freesound.org/s/829454/ (Millerntor Stadium, general ambience) | itmightgetloud |
| cheer2.mp3 | https://freesound.org/s/829453/ (Millerntor Stadium, excited) | itmightgetloud |
| murmur.mp3 | https://freesound.org/s/868982/ (Norwegian football match) | Vogyik, from habbis92 |
| roar.mp3 | https://freesound.org/s/328623/ (College football game) | timmyg62 |
| cheer.mp3 | https://freesound.org/s/397434/ (Crowd cheer) | FoolBoyMedia |
| groan.mp3 | https://freesound.org/s/763880/ (Crowd sigh in disappointment) | ShangusBurger |
| gasp.mp3 | https://freesound.org/s/324898/ (Crowd shock) | deleted_user_2104797 |
| boo.mp3 | https://freesound.org/s/264378/ (Crowd booing) | HowardV |
| whistle.mp3 | https://freesound.org/s/218318/ (Referee whistle) | SpliceSound |
| horn.mp3 | https://freesound.org/s/653781/ (Raven horn) | Streetpoptunez |
| drums.mp3 | https://freesound.org/s/760376/ (Drumline) | exxocar |
| hit1.mp3, hit2.mp3, hit3.mp3 | https://freesound.org/s/322927/ (Football practice, pad hits) | phillyfan972 |
| turf1.mp3, turf2.mp3 | https://freesound.org/s/662107/ (Soccer tackle sounds) | MPooman |
| kick.mp3 | https://freesound.org/s/555042/ (Soccer ball kick) | bittermelonheart |
| sky-drizzle.mp3 | https://freesound.org/s/551310/ (Sudden rain storm, Orange, California: its first drops) | courter |
| sky-rain.mp3 | https://freesound.org/s/848030/ (Rain, garden, evening) | JW_Audio |
| sky-downpour.mp3 | https://freesound.org/s/827255/ (Torrential downpour) | RealSquink |
| sky-storm.mp3 | https://freesound.org/s/645918/ (Rain and thunder in the countryside, Gasel, Switzerland) | BonnyOrbit |
| sky-flurries.mp3 | https://freesound.org/s/450237/ (Snow falling on a recorder and a jacket, Quaqtaq, Nunavik) | kyles |
| sky-snow.mp3 | https://freesound.org/s/719961/ (Snowfall crackling on a cold night) | Kinoton |
| sky-blizzard.mp3 | https://freesound.org/s/505999/ (Howling winter storm) | DBlover |
| sky-breezy.mp3 | https://freesound.org/s/434079/ (Flag in the wind, its cable knocking on the mast) | felix.blume |
| sky-gale.mp3 | https://freesound.org/s/876000/ (Heavy gusts of a storm, Dundee, Scotland) | SignatureSoundsOrg |
| sky-dust.mp3 | https://freesound.org/s/627055/ (Saharan dust storm at night, southern Spain) | samwd |
| thunder1.mp3, thunder2.mp3, thunder3.mp3 | https://freesound.org/s/574412/, https://freesound.org/s/574416/, https://freesound.org/s/717909/ | TRP |

`voices.mp3` was not recorded by anybody: its lines are spoken by the text-to-speech model Kokoro-82M (Apache License 2.0) and turned into shouting by `scripts/gridiron/voices.py`.

Still synthesized in code: the small touches on the ball (snap, handoff, throw, catch, drop, bounce) and the broadcast stings.

- `ground.mp3`, `wall.mp3`: made for Zuno by `scripts/gridiron/ground.py`, from sine waves, noise and the crowd recordings listed above.

The weather is cut by `scripts/gridiron/weather.py`: trimmed, freed of rumble, made to loop and set to one loudness. None of it is generated.

- `calls.mp3`: the words and calls of a cadence, spoken by the same text-to-speech model as `voices.mp3`.

## Openings

`hooks/*.mp3`: published pieces by several artists, promoted by free-stock-music.com, CC BY 3.0 and 4.0. The full list is in `hooks/CREDITS.md`.

The map in `public/nfl/us.json` comes from us-atlas (Michael Bostock, ISC license), made from U.S. Census Bureau shapes.

## Shoes and bodies in the weather

Cut by `scripts/gridiron/steps.py`, all CC0 1.0 (checked on their pages on December 28, 2026).

| File | Source | By |
|---|---|---|
| steps-snow.mp3, dive-snow.mp3 | https://opengameart.org/content/42-snow-and-gravel-footsteps | Corsica_S, cut by Iwan Gabovitch |
| steps-dust.mp3, and the ground in steps-wet.mp3 | https://opengameart.org/content/fantozzis-footsteps-grasssand-stone | Fantozzi |
| the water in steps-wet.mp3, dive-wet.mp3 | https://opengameart.org/content/water-splash-and-sand-footsteps | OpenGameArt |
- `booth-tw.mp3`, `booth-sc.mp3`, `booth-colossus.mp3`: the people in the booth, spoken by the same text-to-speech model (Kokoro-82M, Apache License 2.0) with `scripts/gridiron/booth.py`. No real person is imitated.
