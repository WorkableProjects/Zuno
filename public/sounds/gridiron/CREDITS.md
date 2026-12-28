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
| rain.mp3 | https://freesound.org/s/167034/ (Light rain) | soundrecorder7 |
| wind.mp3 | https://freesound.org/s/697217/ (Gentle wind ambience) | dhallcomposer |

`voices.mp3` was not recorded by anybody: its lines are spoken by the text-to-speech model Kokoro-82M (Apache License 2.0) and turned into shouting by `scripts/gridiron/voices.py`.

Still synthesized in code: the small touches on the ball (snap, handoff, throw, catch, drop, bounce) and the broadcast stings.

- `ground.mp3`, `wall.mp3`: made for Zuno by `scripts/gridiron/ground.py`, from sine waves, noise and the crowd recordings listed above.
