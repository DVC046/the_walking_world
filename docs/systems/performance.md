# Performance

What the client costs, measured, and the budgets that hold it (cards M3.D2, M5.D2). The probe, the draw-call budget and the
pixel-ratio governor: client.md#the-game-canvas. The simulation's own cost: simulation.md#the-cost.

## The desk

The stage, `pnpm e2e stage` (Chrome with the GPU, dev desktop), 2026-12-24: 65 draws, 8k triangles, 13.3–13.5 ms (the
display's 75 Hz). The play screen, `pnpm e2e play --all`, 2026-12-24 with the colossus's model (M0.C4): 117–121 draws (the shadow pass too),
113k–265k triangles by the screen, 13.2–13.5 ms on every project (the display's rate); 60 Hollow: effects.md. A real
phone's: M0.G1 (playable.md). **The boss**, `pnpm e2e perf` on the dev server before M5.D2 (M3.D2, phone, WebGPU): the Maw and up to 19 Hollow, 20 s: **13.3 ms a frame**, worst 211–214 ms (the first
contact, fixed: M3.D3), 132–134 draws; **the step 274–320 µs**, 6× Node's (debt.md).

## The reference phone's stand-in

Until M0.G1 names a phone (M5.D2): Chrome's phone emulation with the CPU 4× slower on a
`profile` build (`vite build --mode profile`: React and three minified as released, `import.meta.env.DEV` kept for the dev
handle and the dev panel; never released). `pnpm e2e perf` builds and previews it (e2e/fixtures/build.ts) and holds the
budgets: the causeway's median frame at 60 fps, the boss's worst under 33 ms. 2026-12-25: the causeway **28.7–29 ms**, the
boss **38–40 ms** (worst 133–172), the step 485–490 µs: red, card M5.D6. A profile of the causeway's frames (CDP, 4×):
three's renderer is ~88 % of the frame, its work per drawn object leading (`_renderObjectDirect`, uniform `writeBuffer`),
the shadow pass ~22 %, the transparent objects ~33 %; the session's step ~1 %.

M5.D6 counted the objects (`window.__game.scene()`): half were empty effect batches, which three readies before it
skips their draw (hidden now once drawn), and the colossus took 18–22 (a part and a slot each; one a slot now). The
causeway 107 objects → 45 (27 casting), the boss's 120 → 58; 2026-12-25 on the stand-in: the causeway **15.5 ms**
(green on a quiet desk), the boss 22–27 ms with the governor at its last rung (ratio 1, no shadow), worst 70–150: red.
The ground's 24 batches (a role, a variant and a slot each; 11 cast) are 4 now, a family of roles each (client.md#the-map):
the causeway 45 objects → 26 (18 casting), 74 draws → 46, the boss's 62 → 39. The price is vertex work: an instance
runs every look of its family, so three counts 377k triangles at the causeway for 130k drawn (a phone's GPU: read at
M0.G1). The boss's long frames (40–80 ms, traced with JS samples): the ground refilling its view (its matrices now
worked out once a map), the sound's noises made at the first hit (made when idle after the first touch), the compass
laying the page out to measure itself (read at the next frame's start), and the governor's first seconds at the
top rungs (it falls faster now). Then every body one mesh on the kit material, its slots' looks and lights per vertex
(client.md#materials): the colossus, the Wayfarer and the Maw 8, 6 and 6 objects → 1 each, a landmark 2 → 1, a Hollow
kind's solid slots one batch; a glow part casts no shadow of its own. The causeway **46 draws → 20** (26 objects → 13,
5 casting), the boss's **68 → 32** (39 → 23, 8 casting). The HUD's beats (a zone hit, the compass and the recall far or
lost, the boss's roar) animated a background or a shadow, styled and painted each frame (~3.5 ms a frame at 4×, traced):
now a pseudo-element's opacity, the compositor's. `perf.spec` slows the CPU from the first page (the governor has
settled by the fight) and holds the step's aim over the fight's second half: a fresh page compiles the fight's code
through its first seconds (the same run replayed in Node: 166 µs a step over its first 1,200 steps, 45 warm). The boss's worst frames, traced
(a CPU profile lined up with each frame over 33 ms): 21–49 ms of the page's own work in each, the rest waiting on a busy
desk, and that work an ordinary frame's (three ~0.2 ms an object at 4× and its native side, the step), no stall of
its own. The effects' batches are hidden while empty, so merging them (a blow's debris and sparks) would save a
batch or two only while they show: left as they are. M5.D6 closed with the last runs on a desk 58 % busy (not
counted): the causeway **16.2–19.5 ms**, the boss **23–31 ms** (worst 76–242), the step 567–734 µs warm. Left: the
frame read on the reference phone (M0.G1, M5.G1; debt.md), React's HUD (~3 % of the frame). M5.A6 cut the step in Node by
over a third: the boss fight replayed from its frames, the step alone, **34–41 → 21–25 µs** on a busy desk (the flow
fields' fills led; now lazy, and the spatial hash's searches skip empty buckets: hollow.md), every hash unchanged.
Each run on the desk varies by a fifth, and a desk busy with other work (60–80 %) makes the stand-in's numbers
useless: `pnpm e2e perf` says so.

## The frame governor

`rendering/perf/governor.ts` (M5.D6) climbs down a ladder one rung per 30 frames averaging over 20 ms: the device's ratio
(at most 2) with the sun's shadow every frame, then the shadow every other frame (and whenever the light moves), then the
ratio a quarter lower a rung to 1, last no shadow (its camera sees an empty layer: no program rebuilt); a window far
over falls a rung for each 20 ms of its mean; up a rung after six quick windows (under 12 ms). The next map's canvas
starts on the rung the last one stood on. An instanced batch with nothing to draw is hidden once it has been drawn
(`instances.ts`): three readies an object's uniforms and pipeline before it skips an empty draw.

**Never `DynamicDrawUsage`:** three's WebGPU backend writes such an attribute whole every frame, changed or not. The look pass's
ground did (9.4 MB a frame): without it ~30 KB, and the causeway at 4× CPU went from 66 to 13 ms. Use `needsUpdate` alone.

## The first load

`pnpm e2e load` (M5.D2, the upright phone only): a production build that `vite preview` gzips as a static host would
(vite.config.ts `ww-preview-gzip`), a fresh visit at CPU 4× on a 4G line (9 Mbps, 60 ms). Budgets: **under 800 kB** over
the wire until the title's canvas has drawn, Begin answering a press **under 3.5 s**, the canvas drawn under 8 s (the
times read by the desk's load, fixtures/desk.ts). 2026-12-25: 27 requests, 636–680 kB (three's chunk 437 kB; the entry
and its preloads ~190 kB: the shell, Zod and the content, game-core), Begin at 2.3–2.8 s, drawn at 3.2–4.5 s. The title's
canvas (`TitleCanvas`, three) starts when the page is first idle, after the words, and builds its programs before its
first frame, an object at a time with the page answering between them (`rendering/probe/staged.tsx`: three's
`compileAsync`, the lights in place first; M5.D6): at 4× on the dev server its longest task while building ~170 ms where
one task took ~1.9 s, then a first frame of ~490 ms (the shadow pass and the output's programs, which `compileAsync`
does not build). `load.spec`'s "drawn" is the renderer's start, before that build. The content arrives parsed (the
registry written as its schemas output it, tooling.md#generated-files; M5.D7): no Zod before the title, Begin answering
at 1.3–2.1 s where it was 2.3–2.8 s. The service worker registers after the canvas starts (client.md#offline); the Shattered Ink textures and sheets come after its third frame (ink.md; 2026-12-26: 26 requests, 682 kB, none of them ink).
