# 11 · Art direction

**Epic stylized dark fantasy, readable on a phone.** A dying world of ash, broken stone and dead forests; the colossus
an ancient ruin made of stone, root and warm light; the Hollow dark and shapeless with violet glow; ancient
technology teal and gold. Epic but never grim: hope is the warm light that walks.

## Two stages of assets

- **Now (to the MVP): simple low-poly in-house models**, built from code in `tools/assetkit` (ADR 0005): faceted shapes,
  flat or soft-shaded material slots, few nodes, emissive glow where it reads. Silhouettes and colour language carry
  them, not detail.
- **Later (M8, docs/roadmap-full.md): the detailed rework.** Each asset's Compendium entry (`compendium/`) holds its
  detailed redesign and its image and 3D prompts; a rework replaces the model behind the same id, slots, nodes, sockets
  and clips, and the game does not change.

## Silhouettes

| Who | Shape | Read at a glance |
| --- | ----- | ---------------- |
| The colossus | Huge, broad, horizontal; knuckle-walking on four limbs; a ruined shrine on its back, crystal growths on its shoulders, a glowing core in its chest | Always the biggest, warm, slow |
| The Wayfarer | Small, upright, a hooded cloak with a bright teal resonator at the chest and a long blade | The brightest small shape near the centre |
| Hollow | Low, ragged, hunched; violet eyes; elites taller, bosses wide and armoured | Dark against the ash, a violet glow |
| Sites | Vertical ruins with a gold glow | Gold = something to find |

## Colour language

`rendering/palette.ts` and `ui/kit/tokens.css` hold the values.

| Colour | Means |
| ------ | ----- |
| Warm stone, moss, pale gold | The colossus; safety |
| **Teal resonance** | The Wayfarer's power, ancient technology, the Wake's edge, the colossus's core |
| Gold glow | Discoveries, relics, the boon offer's frame |
| Violet / deep purple | The Hollow and their corruption |
| Ember red-orange | Danger: telegraphs, areas about to hurt, low health |
| Ash grey, charcoal, rust | The dying world: ground, ruins, dead trees |
| Pale blue | Healing |

Danger shapes always also carry a **shape** (rings, lines, arcs filling) and never rely on hue alone (13-ui-ux.md#rules).

## Material slots

A model names a slot, never a colour (`MATERIAL_SLOTS` in `packages/shared/src/rules/assets.ts`): `stone`,
`stone_dark`, `tissue`, `root`, `gold`, `cloth`, `leather`, `skin`, `metal`, `hollow_flesh`, `hollow_shell`, `ash`,
`road`, `cliff`, `ruin`, `ruin_dark`, `dead_wood`, `dry_grass`, `ancient_metal`, and the glows `glow_energy`, `glow_core`,
`glow_resonator`, `glow_hollow`, `glow_eye`, `glow_discovery`, `glow_ancient`. The client maps slots to TSL materials.

## Camera and light

- **Isometric follow** (ADR 0024): an orthographic-feeling perspective at about 50° down and 45° around; the Wayfarer
  slightly below centre; the colossus kept in frame or shown by the compass; a wider frame while in the Wake, closer
  while exploring, wider still for a boss. No free camera rotation in the MVP.
- One warm low sun, cool ambient from the sky, soft fog that hides the map's edge; emissive glows (the core, the
  resonator, the Hollow's eyes) read in shade. Ash motes in the air. Each map names its sky (06-maps.md#maps): amber
  over the Causeway, dusk in the Ravine, a darker, redder sky at the Black Gate; pale ashfall over the Drifts, a blue
  night in the Cinder Wood, a clear gold dawn in the Sunken Court.

## Motion

The colossus is slow and heavy: a footfall lands with a camera shake and dust, the body sways with the gait (a lateral
quadruped walk, 04-colossus.md#gait). The Wayfarer is quick and light. The Hollow twitch and crawl. Warnings pulse and
fill toward their strike. Clip names are the contract (`MOTION_KINDS`); a rework keeps them.

## Readability on a phone

At 360×640 the Wayfarer, every Hollow and every telegraph read at once; effects never hide a warning; screen shake is
light and can be turned off (13-ui-ux.md#settings). The colossus's body may cover the field: the Wayfarer and the Hollow
behind it show through as outlines. Sunlight on a phone washes hue out, so what must read on the ash differs from it
in lightness: the Hollow's bodies darker by a contrast of 1.4 or more, the Wayfarer's cloak, ember and gold lighter
by 3 or more (`rendering/materials/looks.test.ts`).
