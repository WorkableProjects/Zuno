# Zuno Gridiron GM — Music Prompt (Suno AI)

**Save the generated track as:** `public/music/Gridiron GM.mp3` (exact name, with the space). It replaces the track there now; the theme is already wired in `src/lib/audio.ts`.

It loops on the Gridiron GM game page, on the library tile hover and behind the career screens, under the synthesized whistle, crowd, hit and touchdown-horn effects. It has to sit underneath crowd noise without fighting it, so keep the low-mids clean and leave room around 1–3 kHz.

## Prompt for the game page (current)

Written for the night-game play page: the stadium before a snap, the ball in the air, the yellow first-down marker. Suno Custom mode, Instrumental on. Paste the first block into **Style**, the second into **Lyrics** (section tags only, so nothing is sung), and the third into **Exclude**. Tags steer Suno but do not bind it, so take a few generations.

**Style**

> Instrumental night-game football theme, marching drumline and low brass over heavy half-time hip-hop drums, D minor, 92 BPM, patient and confident, big open stadium air, tight dry snare, warm tuba bass, clean wide mix, no vocals, seamless loop

**Lyrics**

```
[Instrumental]
[Tempo: 92 BPM, Key: D Minor moving to F Major]

[Intro - Tunnel & Stadium Lights]
Lone rimshot drumline cadence, distant bass drum, low sustained trombones swelling like lights warming up, wide open night air, restrained and expectant.

[Verse 1 - Break the Huddle]
Half-time kick and fat clap lock in, tuba and sub bass walk a short riff, muted trumpets answer in two-note calls, dry stick clicks counting the snap.

[Build-Up - Under Center]
Snare roll tightens, toms climb, horns hold a rising suspended chord, everything thins out for one beat of near silence.

[Chorus - Deep Ball]
Full brass section lifts into F major with a proud four-note fanfare, crash and bass drum on the downbeat, quad toms tumbling, soaring French horn line that hangs in the air and lands.

[Bridge - Two-Minute Drill]
Ticking hi-hats, pulsing low synth, staccato low strings, snare ghost notes, tense and focused, no melody.

[Outro - Seamless Loop]
Drums strip back to the opening rimshot cadence and a low D in the trombones that resolves straight into the Intro.
```

**Exclude**

> vocals, choir, rap, chanting, announcer, crowd samples, whistle, fade out, lofi, EDM drop

## Tips

- Generate 3–4 takes and keep the one whose first and last 4 bars match best; if needed, trim in any editor so the loop point lands on a downbeat.
- Export as MP3 at 192 kbps or higher. Aim for about −14 LUFS so it matches the other game tracks.
- Replace `public/music/Gridiron GM.mp3` with the result. The old track stays wired until you do.
