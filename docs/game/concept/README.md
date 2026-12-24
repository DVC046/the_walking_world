# The concept

[the-walking-world-concept.docx](the-walking-world-concept.docx) (Git LFS) is the director's original playbook,
"The Last Pilgrim". It is the source of the GDD and stays unchanged. Where the two differ, **the GDD (`docs/game/`) is
what we build**.

## What we changed, and where it is decided

| The concept | We build | Why, and where |
| ----------- | -------- | -------------- |
| Android first, iOS later | One adaptive browser game first (phone and desktop alike), then Android, then desktop (Electron) | The director's request; ADR 0009 |
| Godot 4, GDScript | TypeScript end to end: React, three.js on WebGPU with a WebGL 2 fallback | A browser game from shared code; the same simulation runs in tests and tools; ADR 0001 |
| Node.js and PostgreSQL later, local saves first | No server before the MVP; saves on the device behind a host seam | The concept's own advice; ADR 0006 |
| Fixed maps | Maps assembled from modules along the colossus's route, by seed, checked for fairness | Every journey different, every map reachable; ADR 0012 |
| Stylized dark fantasy, detailed assets | Simple low-poly models now; the detailed look and prompts kept in the Compendium for a rework | The director's request; ADR 0005 |
| A modular colossus | One rig with named sockets; upgrades are attachments on sockets | ADR 0015 |
| Virtual joystick, auto-attack, three skills | The same, plus mouse and keyboard, tap-to-aim for the mark | One input boundary; ADR 0004, ADR 0010 |
| Enemy attacks "should be readable" | Every attack warns ≥ 30 steps (≥ 60 for big areas), hits capped at 35 | Fairness by construction; 07-fairness.md |
| Distance bands described loosely | Wake 14 m, exploring to 45 m, the colossus slows beyond, recall always | 05-exploration.md |
| Saves between maps | Saves at safe transitions only; a journey resumes at the next map | ADR 0025 |
| Monetisation ideas | None before the MVP; never power for money | docs/roadmap-full.md |
| Name "The Last Pilgrim" | The game is "The Walking World"; the colossus is "The Last Pilgrim" | The director's folder and file |

## Kept as written

The pitch, the core fantasy, the loop, the design pillars, the colossus's zones and supports, the Hollow's roles, the
three MVP maps, the boons and the colossus development, the Living Archive and the memories, the session lengths, the
art direction and the colour language, the success metrics (16-design-guidance.md).
