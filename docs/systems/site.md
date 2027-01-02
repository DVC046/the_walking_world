# The website

The game's home page at `/`, before the game's title at `/play/`: the Compendium's paintings alive on WebGL, the loop,
the six powers, the Hollow, the journey's three maps, the mystery, the Archive, why play, the road ahead, the questions
and the last call. Code: `apps/client/src/ui/site/`. Copy: `site.*` keys in `packages/game-data/locales/en/site.json`;
skills, supports, Hollow and maps speak with the content's own keys (`skill.dash.name` …). Paintings and their prompts:
[the Compendium's website page](../game/compendium/website.md). Modelled on the sites of castle_of_echoes and
keeper_of_the_seven_keys by way of evobloom's port, without their server parts (no server before the MVP).

## The route

- `flow.ts`: on the web, `/` (or `/index.html`) opens the `site` screen; `/play/` opens the title. A native shell, an
  installed app (`display-mode: standalone`) and development's screens (`?play`, `?gallery` …) open the game directly
  (`initialScreen`, `placeOf`). The manifest's `start_url` stays `/`: an installed app is the game anyway.
- `app/route.ts`: every Play on the site is a real link to `/play/` (a new tab, a crawler); a plain click pushes it and
  shows the title without a reload (`enterGame`). The browser's Back from the game's front screens (title, journeys,
  settings, result, sanctuary, Archive) shows the site again, Forward the title; Back during a map or a story beat puts
  the game's address back and the game goes on.
- The build writes `dist/play/index.html`, a copy of the page (vite.config.ts, `ww-offline`), so a static host serves
  `/play/` without a rewrite rule; offline, the service worker answers every page with `index.html`. `pnpm release`
  serves and caches it like `/` (`CACHE_RULES`).
- The site is its own lazy chunk, fetched at once by `main.tsx` when the page opens on it; the game's title never loads
  it. The e2e driver opens the game at `/play/`.

## The page

`Site.tsx` (the bar, the hero, the last call, the footer), `sections.tsx` (loop, powers, Hollow, maps, memory, Archive,
pillars, road ahead, questions), `site.css` and `site-sections.css`, colours only from the kit's tokens.

- **The bar** sticks to the top and darkens past the hero; its sections' links show from 960 px; Play always.
- **The hero:** the key art (upright on a tall screen: `web_key_art_portrait`), the title in Cinzel with a slow sheen,
  the tagline and pitch, Play and "How it plays", three facts. A desktop sets the words on the painting's calm left; a
  phone keeps the giant clear in the first screen's upper half and begins the words low over a deepening shade.
- **The loop:** four steps (walk, fight, explore, grow), paintings alternating sides, drifting slower than the page.
- **The powers:** six cards, the Wayfarer's three skills in its colour and the colossus's three supports in its
  (`--ww-target-*`), leaning toward a fine pointer and carrying its light.
- **The Hollow:** the panorama as a band, then the five Hollow with their role. **The maps:** three cards under
  "Everything that hurts warns first", the Black Gate's edged in danger. **The memory** (the Keeper's Hands) and **the
  Archive** share a split layout, the words over the painting's calm left. **The pillars**, **the road ahead** (now,
  next, later: breathing lamps), **the questions** (native `<details>`), **the last call**, the footer.
- **Every device:** 44 px targets; touch and mouse directly; the keyboard by Tab from a skip link; reduced motion (the
  setting or the device's) stills it all.

## The paintings

24 paintings, made with Smart Assets (`../smart_assets`: Google's image tool, one job per id, the prompt expanded from
the Compendium's entry: the ratio, the web anchor, the scene, the cast it names, what to avoid). They were made under
`tww_<id>` in its output folder; masters in `apps/client/brand/web/<id>.jpg` (Git LFS, as the tool paints: 1344 px on
the long side for 16:9).

`pnpm -F @ww/client web-art` (`apps/client/scripts/web-art.mjs`; `--import <dir> --prefix tww_` copies
`<dir>/tww_<id>.jpg` to the masters first) cuts them, named by the hash of the master and its recipe (cached for good:
`/art/*` is immutable in `release.mjs`):

- the website's, `public/art/web/<id>-<width>.<hash>.{avif,webp}` at the widths of their use (full 960/1600, panels
  640/1280, cards 420/840; never wider than the master): **fetched as the page asks, never kept offline** (the service
  worker leaves `art/web/` out);
- the loading screens', `public/art/load/<id>-1344.<hash>.webp`, one WebP each, kept offline with the game;
- `src/ui/site/art.json`, the manifest (each painting's size, widths, formats, hash and a 24 px blurred placeholder
  inline), read by `art.ts`; and the social card `art/web/social-card.<hash>.jpg` (1200×630, the key art with the icon).

## Living paintings

`LivingArt.tsx` draws the `<picture>` (AVIF, WebP, the layout's `sizes`, the placeholder behind) and, once it is near
the screen and motion is welcome, lays a WebGL 2 canvas over it (`living-gl.ts`), faded in on its first frame and freed
1.5 s after it leaves. One fragment pass reads the painting's own colours: its embers and gold flicker with a heat
shimmer, its teal resonance (the core, the runes, the Resonator) breathes, the Hollow's violet throbs; light rays sweep
through the dust, mist drifts low, embers rise, ash falls, teal motes float, lightning lights the clouds over the Hollow
and the Black Gate; the frame leans toward the pointer, which carries a faint lantern. Each painting's mix is a row of
`looks.ts`. The texture is the `<img>`'s own decoded picture (an `ImageBitmap`), the program links in parallel where
the driver can; at most six run at once (three on a phone, at 30 fps), capped at 2.4 megapixels. Without WebGL 2 or with
reduced motion, the picture stays and breathes in CSS. castle_of_echoes' living paintings, its crimson banners turned
into the Hollow's violet and god rays added.

### The title

The game's title (`ui/screens/Title.tsx`) is the key art, up with the words as a plain picture (upright or wide by the
window). When the page is idle `rendering/title/TitleCanvas.tsx` draws the same picture in the same place
(`layout.ts`: `cover`, the focus) and wakes it: the teal breathes, shafts of sun cross, cloud and dust move, embers rise. Reduced
motion: one still frame. Its two files are kept offline (`vite.config.ts`, `TITLE_ART`).

## Motion

`effects.ts`: sections rise into view (`.reveal` gains `is-in`; hidden only under `site--moving`, so a page without
script or with reduced motion shows everything), the bar darkens past the hero, a glowing line measures the scroll,
`[data-drift]` paintings slide slower than the page, `[data-tilt]` cards lean toward a fine pointer. CSS: the hero's
words rise in turn, the title's sheen, the lead call pulses with a glint, the road's lamps breathe.

## The loading screen

`src/ui/loading/`: over the `play` screen from its first moment to the map's first frames, over the game's lazy chunk
too (App renders it beside `Play`'s `Suspense`). `load-store.ts` begins a load each time the flow enters `play`
(`followFlow`, from `main.tsx`); the play screen tells its steps: the chunk is in (`game`), the map laid out and named
(`map`, `loadTitle`), then `game/LoadWatch.tsx`, inside the canvas, the models (`models`: none under way in
`rendering/map/models.ts` for 3 frames) and the first frames (`prepare`: 4 more, where the shaders compile); two frames
later it fades in 320 ms. It lets the map through after 20 s whatever is still on its way, and steps aside at once
without a map or a 3D context.

It shows the map's own painting (`load_causeway`, `load_ravine`, `load_black_gate`) the first time that map opens in a
visit, else its own or one of no map (`load_shrine`, `load_rest`) in turn, never another map's; the Pale Drifts, the Cinder Wood and the Sunken Court have
none yet and borrow `load_causeway`, `load_rest` and `load_shrine` (`BORROWED`, debt). A load not named
within 0.7 s shows one of no map, and a late name brings the map's own in its place once (`loading-art.test.ts`); the region, the map's name, one of eight tips
(`ui.loading.tip.*`) and the bar with its step's line. Only transforms and opacity move (the painting drifts, warm rays
slide, embers rise), so the compositor keeps it moving while the page compiles; no WebGL of its own. It never takes a
pointer or a key.

## Search and sharing

`headPlugin` (vite.config.ts) writes into `index.html` the description and the title from `site.json`, Open Graph and
X cards with the social card, and JSON-LD (`VideoGame`). `SITE_URL` (the environment or `.env`, set at deploy) makes
the addresses absolute and adds the canonical link. The page is not prerendered: its words arrive with its chunk.

## Tests

`pnpm e2e site` (`e2e/specs/site.spec.ts`; the area matches `sites.spec.ts` too): the hero with its key art arrived
(alive where WebGL 2 is), every section and every painting arrived, the six powers and the five Hollow, Play to
`/play/`, Back to `/` and Forward; the keyboard's skip link (not on touch); `?lang=qps` without sideways overflow; a map
behind its loading screen, its painting chosen, then gone. Screenshots `screenshots/e2e-site-*.png`, `e2e-loading.png`.
Unit: `flow.test.ts` (the route's first screen), `load-store.test.ts`.

## Not built

A prerendered page (castle_of_echoes renders it in Node at build), `robots.txt` and `sitemap.xml` (they need
`SITE_URL`), a news page, other languages' copy (the site falls back to English key by key), a link from the game's
title back to the site, Lighthouse on the deployed site.
