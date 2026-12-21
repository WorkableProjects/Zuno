# UPCYCLE — music prompt

**File name before merge:** `public/music/UPCYCLE.mp3`
(Plays on the UPCYCLE play page and in-game. Until the file exists, UPCYCLE is silent. Wired in `src/lib/audio.ts`. Plan: `docs/upcycle/PLAN.md` §11.)

## Why it is built this way

The backdrop climbs from a rainy alley (Act 1) to the edge of space (Act 10), and the palette shifts with each Act. The track should
follow the same climb: lo-fi and warm at the start, industrial and motorised in the middle, cosmic and bright at the end. Each
section should loop on its own and still sit under play for hours.

## Style prompt (Suno: paste into the Style field)

> Lo-fi industrial chill-hop evolving into synthwave cosmic ambient, 108 BPM, crisp analog drum loop, soft Rhodes electric piano chords, metallic foley percussion (subtle coin clinks, rhythmic mechanical clicks, distant muffled thuds), warm vinyl crackle, deep rounded sub-bass, nostalgic tactile indie game soundtrack, seamless loopable groove, hypnotic focus music, uplifting gradual harmonic build, clean modern master, bright crisp highs, no distortion, no harsh vocals, instrumental

## Structure prompt (Suno Custom Mode, for the full loop or a trailer)

```text
[Instrumental]
[Tempo: 108 BPM, Key: D Minor moving to F Major]

[Intro - Alleyway Rain & Humble Start]
Minimal sparse felt piano, soft rain texture, distant low-pass lo-fi kick, tiny metallic coin clink rhythm, cozy warm analog tape saturation, quiet and contemplative.

[Verse 1 - Building Momentum]
Tight brushed snare enters, warm funky bassline locks in, light plucky arpeggio synth starts ticking like a mechanical cash register, steady head-nodding groove, clean tactile percussion.

[Build-Up - Industrial Scale]
Layered filtered synth pads widen across the stereo field, rhythmic hydraulic pulses join the offbeat, subtle rising shimmer effect, energetic sense of gears turning and factories humming.

[Chorus - Exponential Payoff]
Full lush synthwave chords open up into major key warmth, punchy crisp drums, bright crystalline bell lead carrying an infectious 4-bar hook, glowing sub-bass foundation, euphoric dopamine rush without feeling aggressive.

[Bridge - High Finance & Orbit]
Drums drop to half-time atmospheric pulse, shimmering granular arpeggios echo infinitely, deep warm brass-like synth swell, vast cosmic sense of scale looking down at Earth.

[Outro - Seamless Loop]
Gradually strips back to Rhodes chords, faint ticking arpeggio, and warm sub-bass tail that cleanly resolves back into the Intro.
```

## Exclude / negative tags (if supported)

> vocals, singing, speech, aggressive dubstep, heavy metal, screamo, trap hi-hats, muddy bass, chaotic tempo changes, sudden silence

## Style tags

lofi, industrial, synthwave, ambient, instrumental, rhodes, tactile percussion, loopable, 108 BPM

## Mix notes

- Around −14 LUFS integrated so stamp, coin and crash sounds stay on top.
- No strong transient in the first second, so the loop seam is inaudible.
- Bubble crashes and the Universal Liquidation finale duck the music for their length (`docs/upcycle/PLAN.md` §11).
