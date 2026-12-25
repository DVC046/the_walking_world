# Audio

Every sound is synthesised from a recipe (docs/game/12-audio.md): data in `packages/game-data/data/sounds/`, one file
each, validated by `Sound` (`packages/shared/src/schemas/sound.ts`), played by a small Web Audio synthesiser in the
client (`apps/client/src/audio/`). Recipes by M5.B1; the game playing them (buses, positions, music by moment) by M5.C1.
A recipe can later be replaced by a recorded file behind the same id.

## Recipes

A sound is a `cue` (it answers an event) or a `music` piece (layers of notes for a moment); times in seconds.

- **A voice** is a source through an optional filter and an envelope: a tone (`sine`, `square`, `sawtooth`,
  `triangle`; `freq` gliding to `to`) or noise (`white`, `pink`, `brown`); `gain` its peak; `delay` after the cue;
  `env` attack → peak, decay → `sustain` (a share), `hold`, `release` to silence; `filter` (`lowpass`, `highpass`,
  `bandpass`, its corner moving from `freq` to `to`, `q`); `wobble` on the gain (tremolo) or the pitch (vibrato).
- **A cue**: `group` (`colossus`, `wayfarer`, `hollow`, `world`, `ui`: the colossus's go to its own volume, the rest to
  the effects'), `gain`, 1–8 `voices`, `loop` (held until stopped: the core's hum, the wind), `warning` (`small` or
  `big`), `range` (heard between `from` and `to` m of where it happens), `on` (what calls it, below).
- **A piece**: `moment`, `bpm`, `beats` a bar, `bars`, `loop`, `gain`, 1–8 `layers`. A layer is an instrument (1–4
  voices whose tones sit at `ratio` × the note's pitch, gliding to `glide` ×) and its `notes` (`at` and `len` in
  beats, `note` by name `D4`, `F#3`, `Bb2`, `vel`); `thin` (it plays while the music's thinness is at most this: the
  Wake's bands, `musicThin` in `game/wake/look.ts`), `rise` (it joins at intensity 1 or 2: the encounter's phase),
  `on: footfall` (its first note sounds on each of the colossus's footfalls instead of in the sequence).

The rules beyond the shape (`cueProblems`, `musicProblems`; 12-audio.md#rules): a cue lasts at most 6 s unless it loops;
a loop holds a sustain; **a warning starts with its telegraph** (its first voice within 0.05 s); a big warning lasts at
least 1 s and reaches 160 Hz or lower, a small one lasts at most 1.2 s; every note inside its piece; some layer plays
in the sequence at the calmest. `noteHz`, `cueSeconds`, `musicSeconds`, `lowestHz` are shared with the client.

## Cues

What calls a cue is data: `on` lists triggers, an event of the simulation by its type (`EVENT_TYPES`,
docs/systems/simulation.md#events) with the content id its `ref` carries when the cue is only for that one, or a moment
of the client (`CLIENT_MOMENTS`: `tap`, `back`, `upgrade_bought`, `in_play`). `cuesFor(sounds, event, ref, distance)`
(`audio/plan.ts`) picks the cues naming the ref if any do, else those naming the event alone (a fragment chimes, other
pickups clink), then by the hearer's distance (`footfall_near` within 18 m, `footfall_far` beyond).

The MVP's 41 (the files are the list): the colossus's `footfall_near`, `footfall_far`, `core_hum` (loop), `stone_strain`
(staggered), `groundbreaker_charge` (big warning) and `_impact`, `sweep_charge` (big warning) and `sweep`,
`pulse_charge` and `pulse`, `mark_failed`, `turret_shot`; the Wayfarer's `blade_swing`, `blade_hit`, `dash`,
`arc_burst`, `mark_placed`, `wayfarer_hurt`; for each Hollow a call (spawned, roused, an elite entering, the Maw's roar)
and a warning (`warned` by its id; the Maw's big), and `hollow_dies`; `fragment_pickup`, `material_pickup`,
`resonator_full`, `boon_chosen`; `site_found` (a warm bell), `relic_delivered`, `upgrade_bought`, `recall`, `wake_edge`
(the chime coming back), `wind` (loop, outside the Wake); `menu_tap`, `menu_back`.

## Music

The colossus's theme is four bars in D minor at 60 bpm (`colossus_theme`): D F A, G F E F, D C A, home on D, over D, B♭,
F, D. Its short form `colossus_strike` (D F A on brass, 90 bpm) is for its strikes and the transitions' sting. The
pieces: `title_music` (drone, the Resonator's glassy hum, the pad, then the theme), `exploration_music` (a drone, the
pad thinning out at 0.6, bell fragments at 0.3, its steps on the footfalls), `combat_music` (90 bpm: a bass pulse, the
theme thinning out at 0.5, drums on the footfalls, off-beat drums at rise 1, brass at rise 2), `boss_music` (the theme
in a darker minor over a choir, ending on A), `memory_music` (the theme alone, looped), and under the story's beats
(docs/systems/story.md) `awakening_music` (12.5 s: drone under the ash, the Resonator's hum at 3 s, the theme rising at
6 s) and `ending_music` (16 s: the theme from the recognition, home on D major as they pass through). A test holds the
two as long as their beats.

## The synthesiser

`audio/plan.ts` (pure, tested): `envelopePoints` (a voice's loudness ramps), `planMusic` (a pass's notes at a mood:
`thin` and `rise`), `footfallLayers`, `cuesFor`. `audio/synth.ts` follows it with Web Audio: one context made on the
first `play` after the page is touched (a pointer or a key anywhere; before it every play is silent), noise buffers seeded
by `Rng` (the same every visit), `playCue(cue, { gain, delay, dest })` and `playMusic(piece, mood, { dest })` returning a
handle to `stop` (a short fade) and, for music, `footfall()` and `setMood(mood)`: every layer plays on its own gain, those
the mood leaves out silent, so a thinning or a rise is heard at once (a 1.5 s fade) rather than at the next pass. A looped
piece schedules its next pass half a second ahead and lets go of the voices that have ended. A hidden tab suspends the
context (`visibilitychange`); shown again, it resumes.

## In the game (M5.C1)

- **The mix** (`mixer.ts`): three buses, `music`, `effects`, `colossus`, through one mute into the output; a cue's
  group picks its bus (the colossus's to its own, the rest to the effects'). `setVolumes({ music, effects, colossus,
  muted })` is heard at once, mute never fades; defaults music 0.7, the others 1. The settings keep them: debt [M5.C2].
- **Where a cue is heard from** (`place.ts`): whole within 6 m of the Wayfarer, then 1 / (1 + (d − 6) / 18), the last
  quarter of a cue's `range` fading to nothing; panned by where it lies across the follow camera's screen (at most 0.7,
  reached 24 m aside). A throttle starts one id at most once in 0.06 s and eight cues a frame, a warning never held back
  by the count: sixty deaths in a frame are one sound.
- **The game's audio** (`game.ts`, mounted as `GameSound` on the canvas after the session's clock): each frame the
  hearer stands at the Wayfarer and the session's events call their cues (`cuesFor`, by the distance to where each
  happened), placed and throttled. The growl and the roar come by their hooks (`game/hollow/growl.ts`,
  `game/boss/roar.ts`), the music's thinning by its own (`game/wake/music.ts`). **Loops**: a looped cue starts on its
  trigger and holds: the core's hum from `in_play` (the map's first frame) to the screen's end, following the colossus
  (a colossus cue's loop does); the wind from `wake_left` to `wake_entered` (and from the start on a map begun outside
  the Wake). A loop asked for before the first touch starts when sound can.
- **The map's music** (`score.ts`): the encounter's `phase` picks the piece: `quiet` exploration; `wave`, `elite`,
  `objective` combat; `boss` the boss's, back to exploration on its fall. `rise` counts the fighting phases before this
  one (0, 1, 2); `thin` is the band's. The strike motif (`colossus_strike`) plays over it on the Mark's answer (a support
  firing within 300 steps of `mark_placed`), the boss's fall and a map `completed`. The colossus's footfalls sound the
  piece's footfall layers.
- **One piece at a time** (`music.ts`): `setMusic(moment)` cross-fades over 1.2 s; `setMood`, `playSting`. A screen names
  its own with `useMusic`: the title, a memory, the awakening and the ending. Asked before the first touch, it starts on it.
- **The interface** (`menu.ts`): a kit button's press is `tap`, `back` when its icon is the back arrow (`data-icon`); a
  page about sound marks itself `data-quiet` (the listening page); a build in the sanctuary is `upgrade_bought`.
- **The dev handle**: `window.__game.audio()` (`stats.ts`): touched, the context's state, the volumes, the music playing
  and asked for, and the session's cues heard (the count, by id, the loops, the moment).

## Listening

The gallery (`/?gallery`, `ui/screens/GallerySounds.tsx`) lists every recipe as a button, cues by group and then the
music; a cue plays at once, a loop or a piece until **Stop** (or its end), a piece's footfall layers on a stand-in beat
every 1.6 s. `pnpm e2e ui-gallery` checks a button per file and that a cue and the theme play and stop without a page
error.

## Testing

`packages/shared/src/schemas/sound.test.ts` (the rules), `apps/client/src/audio/plan.test.ts` (the plan; every trigger an
event or a moment with refs that exist; every Hollow a call and a warning, every support a sound; music for every
moment; the story's two pieces as long as their beats), `pnpm content:validate`, `pnpm e2e ui-gallery`; `audio/place.test.ts` (distance, pan, the throttle, the map's music),
`audio/game.test.ts` (every cue an event calls sounds, the loops start and stop, the music by phase and band, a frame of
200 events under 0.5 ms); `pnpm e2e sound` (silent before a touch, heard after it, a hidden tab suspends, the frame time
with the sound running within 0.5 ms of the frames before).
