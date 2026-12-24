# How the project was set up

2026-12-24, from the director's request: a new game from the concept (docs/game/concept/), with three earlier games as
models; browser first and good on phones and desktops alike, then Android and desktop (Electron); simple low-poly
assets now, a Compendium with detailed instructions and prompts for a rework; the road detailed up to the MVP and
outlined beyond; several developers at once; nothing that waits on the director blocks work before the MVP.

| Source | What it gave |
| ------ | ------------ |
| The concept (The Walking World.docx, "The Last Pilgrim") | The game: the colossus, the Wayfarer, the Hollow, exploration, the loop, the MVP list, the first thing to prove |
| EvoBloom | The base snapshot: tooling, the board, budgets, tests, the docs' and cards' form, the adaptive client shell, e2e on phones |
| Underkeep | The board with claims, the asset kit and pipeline to port, attacks that warn, the isometric camera |
| Verdant Crown | The touch-first client with screen classes, audio by recipe, the PWA |

What was decided on the way is in `docs/adr/`, what differs from the concept in docs/game/concept/README.md. This file is
not kept up to date.
