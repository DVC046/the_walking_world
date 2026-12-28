# Status

Counts and free cards: the board (`pnpm work`), never copied here. Updated 2026-12-28.

A card edits this file only when it moves the picture (workflow.md, step 5).

## Where we are

- **The base is laid** (M0.D0a–c): the workspace and the board; content schemas with the MVP's Wayfarer, blade,
  three skills, the Last Pilgrim with three supports, a turret, four upgrades, 14 boons, five Hollow, four
  resources, four sites, a memory, three encounters, nine modules, three maps, the region and four journeys as
  validated data; the client shell with its kit and four layouts; the title diorama on
  WebGPU and WebGL 2; the game canvas (materials, light, the follow camera) on `/?stage`; e2e on five screens and WebGL 2.
- **The design is written:** the GDD (16 chapters), the Compendium with redesigns and prompts for every asset,
  25 ADRs, all cards up to the MVP, an outline of what follows.
- **The journey hub** (Continue, quick journeys); **the expedition:** three maps, a rest and a save between; the Hollow fight, the Mark
  calls Groundbreaker, a siege, the Ashen Maw, a recall, a result. Heard: cues, loops, music (audio.md).
- **The website** at `/` (the game at `/play/`): 24 living paintings, the loop, the powers, the Hollow, the maps; each
  map opens behind a painted loading screen (site.md).
- **Underneath:** `game-core` has the world, the 60 Hz step, the InputFrame, events and the hash, and the Wayfarer
  moves (acceleration, facing, circles sliding on the cells), the colossus walks and fights (colossus.md), attacks warn then strike through one damage path (combat.md), the Hollow fight (hollow.md), a map ends won or lost (journey.md), the skills run in the step, and a run is a file: the input log, `run` replaying it, golden runs pinned, scripted players measured over 50 seeds by `pnpm balance` (scripted.md); `worldgen` assembles a map by seed (5,000 seeds of each pass) and checks the colossus's feet, the Wayfarer's
  reach and a safe start; `tools/assetkit` builds checked low-poly models from code into
  deterministic glb files with clips, motion, variants and sockets, and `tools/pipeline` builds them to hashed files with a manifest
  the client is served, and draws review sheets; the game's assets: the Last Pilgrim, the Wayfarer, the ground kit, the Hollow and the Maw, landmarks; `host` keeps a versioned profile (settings, a journey, what maps gave), never silently reset.

## Next

M4 is built but for its gate and M4.D4. M5 (the last before the MVP) is open in every lane; what the MVP still lacks:
15-scope.md.

## Waits on the director

Nothing blocks a card. Open on the gates: M0.G1 a phone walk, M1.G1 is it fun, M2.G1 do players leave the Wake,
M3.G1 is the expedition fair, M4.G1 a reason to come back (playtest.md). Later: a static host and a domain (M5.G1).

## Top risks

- Whether fighting beside a slow giant is fun, and whether the mark feels powerful (M1.G1).
- A 14 m colossus on screen with 60 Hollow at 60 fps on a mid phone is an aim, not a measurement (M0.G1, M3.D2).
- The colossus hiding the fight from the isometric camera (M2.C2).
- Maps from modules that are varied as well as fair (M3.A6).
