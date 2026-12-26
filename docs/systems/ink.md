# Shattered Ink

The kit is painted in Shattered Ink (ADR 0026): panels on torn ash washes with Worldroots from a corner, buttons on dry
ash strokes, the primary on a wide teal stroke with crystal off its end, gilt rules under headings, brushed rings, teal
underlines and glows for the chosen and the focus. `ui/kit/ink/`: `kit.css` (the pieces), `screens.css` (journeys,
boons, rest, sanctuary, result, archive, settings), `play.css` (the HUD, the skills, the boss, a discovery, the pause, the
lessons), `story.css` (the title, the story, the result won or fallen), `textures.ts` (the list), `ink.ts` (the load). The textures
(`public/ink/*.webp`, 17 files, 159 kB of a 170 kB budget in `textures.ts`) are drawn by `pnpm ink` (`tools/inkbrush`: the seeded brush in a page of the
e2e's Chromium; the recipe in `brush.js`; the washes baked from the `--ww-ink-wash-*` tokens, the masks coloured by
tokens in CSS).

- **Out of the first load:** `paintInk()` (main.tsx) waits for the title's third frame (or no 3D, another screen, 10 s),
  then the next idle moment; it fetches and decodes the textures, imports the sheets (a lazy chunk) and sets
  `data-ink="ready"` on the root (`plain` if a file failed). Until then the plain kit of ADR 0011 stands.
- **Every rule under `:root[data-ink]`** (`tools/validation/src/ink.test.ts`): it outranks the plain kit and the screens'
  lazy sheets whatever their order. The structure and sizes stay kit.css's: the brush is pseudo-elements, masks and
  `border-image` (painted around a box, never clipped by its own scrolling).
- **Decoration never scrolls a box sideways:** a wide button keeps its stroke inside it, `.ww-scroll` and the boon panel
  clip sideways, shards stay off text (`boons.spec` checks no piece overflows).
- **Quiet in play:** the HUD has ink strokes behind its sides and its line, meters with dry ends, a gilt rule for the
  route, skills in brushed rings (gilt; teal armed or aiming; open when blocked; the cost a teal hexagon), no shards
  but the boss's (Hollow violet off its name) and a discovery's (a gold burst behind its wash). Its strokes stay inside
  their boxes sideways (`hud.spec` measures that no text overflows them); the warnings stay the loudest thing on screen.
- **Loud in the story:** the title's name in gilt over a brushed splash, a rule and a Worldroot under it, crystal
  flung toward the giant; the story's line on a wide stroke, its beats crystals; the result's crystal off the panel's
  corner, ember and an ember heading when the map was lost.
- e2e `shot` (e2e/fixtures/test.ts) waits for `data-ink` (5 s at most), so screenshots show the brush.
