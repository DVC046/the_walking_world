# The story's beats

The awakening and the Black Gate's ending (card M4.C4; the design: docs/game/02-story.md#the-awakening-mvp,
#chapters): short scripted sequences, skippable, in the client alone. The simulation knows nothing of them.

## When they play

- **The awakening** opens the first journey begun on a device (docs/game/10-journey.md#sessions: the first launch starts
  the expedition with it): the title's Begin, or Again, while the profile's `awakening` is false. `main.tsx` hands it to
  the flow store (`awakened`) before the first render; `begin()` then goes to `awakening` instead of `play`. Its end, or
  Skip, calls `awake()` (on to `play`, the journey's first map) and the host's `sawAwakening()` (host.md): later journeys,
  and later visits, begin walking. Continue (a saved journey) never shows it.
- **The ending** plays after an expedition completed (`game/journey.ts` `endsStory`: kind `expedition`, end
  `completed`; the MVP's one expedition ends at the Black Gate, whose map is won only once the Ashen Maw has fallen,
  boss.md). `afterMap` returns `ending`, `finish(result, ending)` shows `ending` with the result held, and its end goes
  to `result`. A quick journey, a fall or a journey left go straight to the result.

## The frame

`ui/screens/Story.tsx` (light: the title's chunk): the scene filling the window under a letterbox, the beat's line (a
text key, `ui.story.*`) in a panel below it, the beats as marks, and **Skip** (focused as it opens: Enter or Space, and
Escape, skip). The beats run on their own clock, a timer per beat (`rendering/story/beats.ts`: each beat's line and
seconds; the awakening 12.5 s, the ending 16 s, both under 20 s); after the last one, or at Skip, it ends once.
`Awakening.tsx` and `Ending.tsx` are its two uses; the memory (M4.C5) can play in the same frame. `data-beat` on the
section says which beat shows.

## The scenes

`rendering/story/StoryCanvas.tsx` (a lazy chunk, three.js): the kit's models (the colossus and the Wayfarer of the data,
the gate of the map that has one) on the ash under a map's sky, a fixed camera per scene fitted to each layout. Each
beat gives every actor a **cue**: its clip (looped, once over a length, or held at its first or last pose) and where it
stands or walks from and to over the beat; and how bright the colossus's core burns (a teal light on its `core` node).

| Beat | The awakening (dusk) | The ending (the gate's red) |
| ---- | -------------------- | --------------------------- |
| 1 | It lies like a hill (`rest`); the Wayfarer runs up | It walks up to the shut gate; the Wayfarer beside it |
| 2 | The Wayfarer at its flank (`interact`); the core lights | It stops (`idle`); the Wayfarer's Resonator hums; the core flares |
| 3 | It rises (`rise`, once) | The gate opens (`open`, once), unasked |
| 4 | It walks (`walk`) | It walks through the open gate |

Reduced motion draws each beat's last pose once. The canvas counts its frames for the renderer probe.

## Testing

`app/flow.test.ts` (the awakening once, the ending before the result), `game/journey.test.ts` (`endsStory`),
`packages/host/src/host.test.ts` (`sawAwakening` kept for the next visit). `pnpm e2e story --all`: the awakening on the
first Begin, its beats, its own end on the first map, the profile keeping it, none after Again or a new visit; the
expedition crossed by the dev panel's arrive, the Maw called (`phase(5)`) and felled (Fell every Hollow, `slay`), the
ending before the completed result, Skip (`screenshots/e2e-story-awakening*.png`, `e2e-story-ending*.png`). Specs that
begin a journey on a fresh profile skip the awakening (`journey.spec.ts` `begin`) or seed it seen (`sanctuary.spec.ts`).
