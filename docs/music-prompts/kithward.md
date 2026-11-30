# Kithward — music prompt (v1)

**File name before merge:** `public/music/Kithward.mp3`
(Exact name, case-sensitive. Plays on the Kithward game page and in-game once `kithward: ["Kithward.mp3"]` is added to `TRACKS` in
`src/lib/audio.ts`. Until the file exists, Kithward is silent — no error.)

## Intent
One theme that sounds like walking home through a river valley at dusk with a lantern: curious, warm, a little brave. It should line
up loosely with the animated background's five ~10-second scenes (Brookfield dawn → Lantern Ford dusk → Fernhollow noon → Gloamcave →
Skyrest night) and sit under exploration for a long time without tiring. Later arrangements (battle, Trial) reuse the same melody.

## Prompt (Suno, Udio or similar)

> Warm adventurous folk-chiptune instrumental for a 2D creature-befriending RPG, 96 BPM, 4/4 with a light shuffle, G major with a
> lift to E minor in the cave section.
> Section A (mill village at dawn): plucked acoustic guitar and soft square-wave lead play a hopeful 8-bar melody, upright bass,
> brushed snare, a turning waterwheel rhythm on wooden clicks.
> Section B (river town at dusk): wooden flute takes the melody over gentle marimba, paper-lantern warmth, light hand percussion.
> Section C (fern forest at noon): bright pulse-wave arpeggios and pizzicato strings, birdsong-like flute trills, a bit playful.
> Section D (glowing cave): drop to E minor, soft triangle-wave bass pulse, music box and celesta echoing, mysterious but cozy, no
> percussion for four bars.
> Section E (ruins above the clouds at night): full ensemble returns with warm strings and a held horn, the main melody stated
> broadly and heroically, then settle back into Section A.
> Clean retro chip textures blended with real acoustic instruments, gentle tape warmth. No vocals, no lyrics, no EDM drops, no
> harsh distortion.
> Seamless loop, 2:30 to 3:00, ends on the tonic so it repeats invisibly.

**Style tags:** chiptune, folk, acoustic, adventure, cozy, instrumental, flute, marimba, pulse wave, loopable, RPG overworld

**Mix notes:** around −14 LUFS integrated so battle hits, kith cries and Accord chimes stay on top; no strong transient in the first
second so the loop seam is invisible; keep the lead out of 2–4 kHz peaks where dialogue blips sit.

## Later arrangements (optional, Phase 2)
Same melody, separate files, only after `TRACKS` supports per-scene switching:
`Kithward Battle.mp3` (140 BPM, driving), `Kithward Trial.mp3` (minor, bells), `Kithward Hearth.mp3` (solo guitar, slow).
