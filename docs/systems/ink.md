# Shattered Ink

The kit is painted in Shattered Ink (ADR 0026): panels on torn ash washes with Worldroots from a corner, buttons on dry
ash strokes, the primary on a wide teal stroke with crystal off its end, gilt rules under headings, brushed rings, teal
underlines and glows for the chosen and the focus. `ui/kit/ink/`: `kit.css` (the pieces), `screens.css` (journeys,
boons, rest, sanctuary, result, archive, settings), `textures.ts` (the list), `ink.ts` (the load). The textures
(`public/ink/*.webp`, 13 files, 108 kB) are drawn by `pnpm ink` (`tools/inkbrush`: the seeded brush in a page of the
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
- e2e `shot` (e2e/fixtures/test.ts) waits for `data-ink` (5 s at most), so screenshots show the brush. The HUD, the boss, a discovery, the
  lessons, the title and the story: M5.C8.

