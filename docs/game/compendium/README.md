# Compendium: every asset, now and later

One entry per asset. The game ships to the MVP with **simple low-poly models from code**; this is where their detailed
versions are already designed, so a rework can start from any entry without asking.

| File | Holds |
| ---- | ----- |
| [colossus.md](colossus.md) | The Last Pilgrim and the attachments its upgrades show |
| [wayfarer.md](wayfarer.md) | The Wayfarer and the Wayfarer's Blade |
| [hollow.md](hollow.md) | The Hollow: swarm, pursuer, screamer, elite, the Ashen Maw |
| [ashen-marches.md](ashen-marches.md) | Pickups, discovery sites, terrain, ruins, props, the Black Gate |
| [effects.md](effects.md) | Footfalls, skills, supports, warnings, the Wake, pickups, the boon moment |
| [ui-and-audio.md](ui-and-audio.md) | Icons, the title picture, memory stills, sounds |
| [assets.md](assets.md) | Generated (from M0.B2): every asset as it builds now |

## An entry

- **The facts line:** id, category, size, material slots, nodes, sockets and clips. This is the **contract**: the game
  depends on it, and no rework changes it.
- **Now:** how the simple version is built in `assets/<category>/<id>/asset.ts`.
- **Redesign:** what the detailed version should be: forms, materials, motion, one detail with charm.
- **Image prompt:** for an image tool, to find or show the look.
- **3D prompt:** for a text-to-3D or image-to-3D tool; at most 2,000 characters.

`tools/validation` checks that every model the game data names (the Wayfarer, its weapon, the colossus, attachments,
structures, enemies, pickups, sites) has a complete entry. An asset's spec repeats none of this: it links its entry.

## The contract of every model

- World units: 1 u = 1 m = a map cell. +Y up, **+Z is the front**, the origin at the centre of the footprint on the
  ground. Cliffs are 3 u high (`ASSET_CONTRACT`).
- **The colossus** is one rig (ADR 0015): named sockets (`COLOSSUS_SOCKETS`: `back_1`, `back_2`, `back_shrine`,
  `shoulder_l`, `shoulder_r`, `arm_l`, `arm_r`, `crown`, `chest`) carry attachments; an attachment's origin sits on its
  socket. Its feet's places are in the data (`colossi/last_pilgrim.json`); the model's limbs must land there.
- Parts that move are separate **named nodes** with their pivot at the joint. Clips carry the names in the facts line;
  the simulation decides when they play and how long they last.
- Materials are slots (11-art-direction.md#material-slots), never colours; glows are emissive slots.
- Budgets: `ASSET_BUDGET` for the simple version, `REWORK_BUDGET` for the detailed one.

| Category | Now: triangles / slots | Rework: triangles / texture |
| -------- | ---------------------- | --------------------------- |
| colossus | 6,000 / 8 | 60,000 / 4096 |
| attachment | 400 / 3 | 4,000 / 1024 |
| character | 700 / 5 | 12,000 / 2048 |
| weapon | 120 / 2 | 2,000 / 512 |
| enemy | 500 / 4 | 6,000 / 1024 |
| boss | 2,500 / 5 | 30,000 / 2048 |
| pickup | 80 / 2 | 600 / 256 |
| terrain | 200 / 2 | 1,500 / 1024 |
| structure | 1,500 / 4 | 12,000 / 2048 |
| prop | 250 / 2 | 1,500 / 512 |

## The style lines

Add them to every prompt, so everything belongs to one world. They are written once, here.

**Image style line**

> Stylized dark fantasy, epic scale, a dying world of grey ash, broken stone roads and dead forests under a dim amber
> sky, ancient ruins with teal and pale-gold glowing runes, warm stone and moss against violet-black corruption, seen
> from an isometric camera about 50 degrees above, strong readable silhouettes, painterly but clean, hopeful light in a
> sad world, no text, no watermark.

**3D style line**

> Stylized game asset for an isometric action game on phones. Simplified chunky forms readable from 50 degrees above
> at small size, bevelled edges, hand-painted look with gentle gradients, emissive glow only where noted, no
> photorealism, no fine noise. Single object, centred, facing forward (+Z), standing on the ground at the origin, no
> base, no background, clean closed geometry, quad-friendly topology, separate meshes for the named moving parts.

**Avoid (negative prompt):** photorealistic, gore, blood, skulls in quantity, horror close-ups, modern objects, guns,
sci-fi panels, neon, dense surface detail, text, logos, several objects, cropped.

## Reworking an asset

1. Read its entry. Make two or three images with the image prompt; the director picks one.
2. Make the model (a 3D tool with the 3D prompt and the picked image, or by hand). Check the licence of the tool's
   output; note the tool and date in the entry.
3. Fit it to the contract: size, front, origin, sockets, named nodes, clip names, slots. `pnpm asset <id> --diff`
   compares it with the present one at game distance (M0.B2).
4. Keep the source in `assets/<category>/<id>/source/` (Git LFS) and record it in the entry.
5. Run the asset checks and look at it in the game, on a phone. The game code does not change.

Order that pays best (M8): **the Last Pilgrim** (the game's face), the Wayfarer and the blade, the attachments, the
Hollowling and Ravager, the Ashen Maw, the sites, the terrain family, then pickups and props. Never rework half a
family: a detailed colossus with plain attachments looks like a mistake, so its attachments come with it.
