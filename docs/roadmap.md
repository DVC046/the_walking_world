# Roadmap

Milestones end playable, tested and documented. Each has task cards in `docs/milestones/`; the live state is
**`pnpm work`** (claims and done records, never edited here). How several people work at once:
docs/project/collaboration.md.

## The MVP (M0–M5)

| Milestone | Goal | Proof at its gate |
| --------- | ---- | ----------------- |
| **M0 Foundation** | The Wayfarer walks beside the colossus on phone and desktop | The simulation, the map along a route, the asset kit, the canvas and input meet; a log replays to the same hash in browser and Node |
| **M1 The guardian and the giant** | Is fighting beside the giant fun? | The blade, Dash, Arc Burst, the Mark; the colossus's footfalls, sweep and Groundbreaker; Hollowlings and Ravagers that warn; a map that ends; the director says "fun" |
| **M2 Beyond the Wake** | Do players want to leave it? | The Wake and distance bands, recall, sites, resources, a relic carried home, the Hollow Stalker, maps from modules by seed |
| **M3 The journey** | A whole expedition, fair | Encounters (pursuit, siege, boss), Screamers, the Ashen Maw, three maps in a row, saves between maps, fairness over thousands of seeds |
| **M4 Growth** | A reason to come back | Boons from the Resonator, colossus upgrades shown on its body, the Crystal Turret, the Pulse, the Living Archive, the memory and the ending |
| **M5 The MVP** | Give it to strangers | Lessons, balance, sound and the colossus's theme, polish, settings, offline, speed, release; **M5.G1: the MVP gate** |

━━━━━━━━━━━━━━━━━━━━━━━━━━━━ **the MVP boundary** ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

## The full release (M6+), in outline

Android shell · desktop shell (Electron) · the detailed asset rework (the colossus first) · new regions and chapters ·
the Wayfarer's equipment and a deeper colossus · public launch · living game: docs/roadmap-full.md. No cards yet; each
starts with a planning card.

## How the work flows

Four lanes in parallel (**A** rules and simulation · **B** world and art · **C** client and feel · **D** platform;
`docs/lanes/`). A card is free when its needs are done and nobody holds it; a gate (`G`) closes a milestone, a planning
card (`M<n>.G0`) opens the next. Sizes (S ≈ 60k · M ≈ 150k · L ≈ 250k tokens) bound a session.

## Critical path to the MVP

The step and the map (M0.A1, A2) → the Wayfarer moves, the colossus walks (A3, A4) → the session (C3) → damage, the blade,
skills, Hollow, the colossus fights → title, journey, result (M1.C4) → **M1.G1** → the Wake, sites, maps by seed (M2) →
encounters, the Maw, expeditions, saves (M3) → boons, upgrades, the Archive (M4) → lessons, release (M5) → M5.G1.
**Fun first:** if the director says M1 is not fun, its fixes come first; a verdict still awaited holds nothing back.

## Decisions that shape the plan

The director, 2026-12-24: one adaptive browser build first (phone and desktop alike), Android then desktop (Electron)
after the MVP · simple low-poly in-house assets now, detailed redesigns and prompts kept in the Compendium · several
developers at once on `main` with claims · nothing that waits on the director blocks work before the MVP. Taken in
the setup: web TypeScript instead of Godot, no server before the MVP, one modular colossus, maps from modules along
its route, saves between maps (docs/game/concept/README.md).

## What needs the director

The GitHub repository (`origin`; the board works locally until then) · playing at each gate (open on the gate
cards; no card waits on it), on a real phone · a static host and a domain
(deployed at M5.G1) · later the look of the rework, store accounts, prices.
