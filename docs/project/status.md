# Status

Counts and free cards: the board (`pnpm work`), never copied here. Updated 2026-12-25.

A card edits this file only when it moves the picture (workflow.md, step 5).

## Where we are

- **The base is laid** (M0.D0a–c): the workspace and the board; content schemas with the MVP's Wayfarer, blade,
  three skills, the Last Pilgrim with three supports, a turret, four upgrades, 14 boons, five Hollow, four
  resources, four sites, a memory, three encounters, nine modules, three maps, the region and four journeys as
  validated data; the client shell with its kit and four layouts; the title diorama (the colossus walking) on
  WebGPU and WebGL 2; the game canvas (materials, light, the follow camera) on `/?stage`; e2e on five screens and WebGL 2.
- **The design is written:** the GDD (16 chapters), the Compendium with redesigns and prompts for every asset,
  25 ADRs, all cards up to the MVP, an outline of what follows.
- **The first journey** (Begin the journey): the causeway beside the colossus; Hollow fight, the Mark calls
  Groundbreaker, a fall is lifted, a recall brings it home, the map ends on a result.
- **Underneath:** `game-core` has the world, the 60 Hz step, the InputFrame, events and the hash, and the Wayfarer
  moves (acceleration, facing, circles sliding on the cells), the colossus walks and fights (colossus.md), attacks warn then strike through one damage path (combat.md), the Hollow fight (hollow.md), a map ends won or lost (journey.md), the skills run in the step, and a run is a file: the input log, `run` replaying it, golden runs pinned, scripted players measured over 50 seeds by `pnpm balance` (scripted.md); `worldgen` assembles a map by seed (1,000 seeds of each map pass) and checks the colossus's feet, the Wayfarer's
  reach and a safe start; `tools/assetkit` builds checked low-poly models from code into
  deterministic glb files with clips, motion, variants and sockets, and `tools/pipeline` builds them to hashed files with a manifest
  the client is served, and draws review sheets; the game's assets: the Last Pilgrim, the Wayfarer and its blade, the ground kit, the Hollowling and the Ravager; `host` keeps a versioned profile (the settings so far) on the device, never silently reset; the Archive is closed.

## Next

M2 is built but for its gate (M2.G1: players on phones). M3 is open in every lane (since M3.G0): the director's
kinds (A1), Screamers and projectiles (A2), expeditions (A5), the Screamer and the Maw (B1), the Black Gate's map
(B2), room for a full fight (C5), frame checks that measure the game (D3).

## Waits on the director

Nothing blocks a card. Open on the gates: M0.G1 a phone walk (the rest green), M1.G1 is fighting beside the giant fun,
M2.G1 do players want to leave it (the CHECK lines in playtest.md). Later: a static host and a domain (M5.G1).

## Top risks

- Whether fighting beside a slow giant is fun, and whether the mark feels powerful (M1.G1).
- A 14 m colossus on screen with 60 Hollow at 60 fps on a mid phone is an aim, not a measurement (M0.G1, M3.D2).
- The colossus hiding the fight from the isometric camera (M2.C2).
- Maps from modules that are fair and varied at once (M2.A6, M3.A6).
