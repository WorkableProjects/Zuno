# Tidewater — music prompt (v1.1)

**File name before merge:** `public/music/Tidewater.mp3`
(Plays on the Tidewater game page and in-game. Until the file exists, Tidewater is silent. Wired in `src/lib/audio.ts`.)

## Why it changed

The backdrop now travels through five waters (dawn harbour, coral reef, frozen aurora lake, the dark abyss, a lake above the clouds),
and the game gained hatching, rolling and rebirth moments. The track should move through those moods in sections that line up with
the background's roughly 9-second scenes, while staying calm enough to sit under fishing for hours.

## Prompt (Suno, Udio or similar)

> Cozy lo-fi sea shanty instrumental for a 2D fishing adventure, 80 BPM, 6/8 swing, D major with a lift to G major in the middle.
> Section A (dawn harbour): warm nylon-string guitar picking a lilting melody, soft upright bass, brushed snare, harbour waves, a distant buoy bell.
> Section B (coral reef): bright marimba and glockenspiel answer the guitar, light shaker, bubbly plucked synth arpeggio low in the mix.
> Section C (frozen aurora lake): strip back to felt piano and airy pad, slow chimes like falling snow, bass drops out for four bars.
> Section D (the abyss): deep warm bass drone, muted kalimba notes echoing, heartbeat-soft kick, mysterious but not scary.
> Section E (above the clouds): full band returns with accordion and whistled melody, a little celebratory, then settle back into Section A.
> Dusty tape saturation, gentle vinyl warmth, relaxed and patient. No vocals, no lyrics, no EDM drops, no harsh transients.
> Seamless loop, 3:00 to 3:30, ends on the tonic so it repeats invisibly.

**Style tags:** lofi, sea shanty, acoustic, cozy, instrumental, 6/8, marimba, accordion, harbour ambience, loopable

**Mix notes:** around −14 LUFS integrated so hatch and catch sounds stay on top; no strong transient in the first second so the loop seam is invisible.
