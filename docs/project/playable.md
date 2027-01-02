# What plays

What a person can do in the running game today, and how to get there. Update it whenever that changes (a new Hollow,
boon, site, upgrade, screen or dev parameter).

`pnpm dev` → http://localhost:5530 (+10 per `DEV_SLOT`) opens the **website** (docs/systems/site.md): the key art and the
Compendium's paintings alive (embers, ash, the teal core breathing, the Hollow's violet), the loop, the six powers, the
Hollow, the three maps, the Keeper's Hands, the Archive, the road ahead, questions; every Play goes to the game at
`/play/` (Back returns to the site). Each map opens behind a **loading screen**: one of five paintings (the map's own the
first time), the map's name, a tip and a bar that follows the load. At `/play/` the title shows the Last Pilgrim walking across the ash (a
diorama from primitives: knuckle-walking, the shrine on its back, the core pulsing, the Wayfarer beside its hand,
pillars passing, embers), the version, the renderer and where saves live. The first time, **Begin the journey** begins the
Ashen Marches expedition; after that it opens the **journey hub** (**Continue** when a journey waits between maps): Continue
the saved journey at its next map, the expedition, or a quick journey of one map for each map reached (the causeway from
the start; the others locked, naming the map that opens them, until an expedition reaches them). Reaching the Ravine opens the second
expedition, **The Long Way Round**: the Pale Drifts (open ash, ambushes from both sides), the Cinder Wood (a night walk
among dead trees, the Stalker by a workshop), the Sunken Court (walled yards at dawn, a siege), then the Black Gate; Again on
the result plays the same journey anew (each journey on a new seed; the first on a device opens on the **awakening**: the colossus
lying in the ash, the Wayfarer at its flank, the core lit, it rises and walks, about 12 s, Skip): the Broken Causeway, the Hollow Ravine, the Black Gate built from
their modules; a map on which the Forgotten Shrine was woken first plays its memory (The Keeper's Hands: three sepia
stills of the colossus and the keeper, its four lines, Skip; once per profile); a map completed fades to the rest (the colossus sunk at rest in the ash, three stones for the maps, what the map
counted and gathered, the vitality rested, the next map's name, Continue, the sanctuary or Leave); the **Sanctuary** (from
the title and the rest) shows the colossus on its feet with its zones as hotspots: the arms and back buy Stone Knuckles, Quake
Fists, the Crystal Turret and Twin Turrets with the materials carried home, worn on the model at once and on the walking colossus in the run, its turrets turning to fire teal bolts from its
back and dimming while the back is broken;
the **Living Archive** (from the title) shows its six sections with their counts, what the profile has met by name
and words, the rest as silhouettes with a hint, and plays a memory known again in its scene (Remember again). Fragments fill the Resonator's bar under the health; full (or a shrine found), it glows and the game waits on the
boon choice: three cards (a tap selects, a second tap or Choose takes it; keys 1–3 and Enter), the chosen one flying to
the Wayfarer's or the colossus's side of the HUD (the dev panel's **Fill the Resonator** opens one; `&boons=first` takes
the first card at once). A journey ends on the result screen (an expedition completed after the Black Gate's **ending**: the colossus
stops at the gate, the Resonator hums, the gate opens unasked and it walks through, Skip; completed, fallen or left, in a warm sentence; Hollow defeated, the time, the lifts, the zones broken,
the colossus's vitality and zones), then Walk again or the title. **Settings** sets the volumes and mute, the stick's side, the Mark by tap or drag, auto-aim, screen shake, reduced motion, colour-blind warnings, text size and the language, kept on the device across reloads, and exports, imports or resets the progress
(`/?fresh` plays a new profile in memory). `/?gallery` shows the kit (buttons, chips,
meters, panels, boon cards, toggles, a slider, icons); `?lang=qps` stretches every text; `?gl=webgl2` forces the fallback
renderer. `/?stage` shows the game canvas: a field of boxes in every material slot round a 14 m block under
the dusk sun, ash motes drifting, the camera following a stand-in Wayfarer walking round it; buttons switch the frame
(Wake, exploring, boss) and start a colossus moment; `&frame=boss` starts in a frame. `?perf` lays the frame time, draw
calls, triangles and pixel ratio over it. `/?input` is the input pad: a marker walks by the floating stick (left two
thirds), the mouse held toward a place, or WASD and arrows; the three skill buttons and their keys light the readout,
and the Mark aims a reticle by a drag from its button, E at the cursor, or a click on it then on the place.
`/?play` is the first walk: the Wayfarer (its model, the blade in hand, running and standing) on the sample causeway
(`?play=broken_causeway` builds that map, under its sky with its landmark: the amber Causeway's broken aqueduct, the dusk Ravine's
kneeling statue, each solid: nothing walks through its footprint; `&sky=gate` the Black Gate's red; `?play=the_black_gate` builds the Black Gate from its gate modules, the gate standing across the route at its end, its slabs fading as you come near and opening once the Maw has fallen; the Maw (the dev panel sends it) fights with its own model, its bar with the phase notches under the top, the camera holding it and the colossus; `&seed=<s>` lays a map out by that seed, `&layout=fixed` keeps its fixed one; in development the pause menu saves a replay and `?replay=<url>` plays one back at speed) drawn with the ground kit, by the stick, the mouse held or WASD; the colossus, its
model now, knuckle-walks the road beside them (its feet on the simulation's, dust and a light shake at each footfall,
its parts fading where they hide the Wayfarer, who is outlined behind anything opaque, as the Hollow are); the route runs up the screen (the camera at 225°,
coming closer out of the Wake, pulling back to show the Mark's slam beside the Wayfarer), and the map ends at its north edge
with the Wayfarer in the Wake, or is lost when the colossus or an unlifted Wayfarer falls (M1.A6), and 2.4 s later the result shows. A fallen
Wayfarer kneels 3 s under a column of the core's light while the colossus's core flares, then is set down beside it
with half its health for 40 core energy, the core's 12 m ring shown on the ground and its wave burning the Hollow round it; hurt below
40 % in the Wake, the Wayfarer is mended 30 by the same wave (30 energy, 20 s rest): the colossus rises, its core swells and a teal ring
spreads 12 m, rings of light rising round the Wayfarer it mends; a lifted one is carried down from its back. Trail of
Light's line glows on the ground after each dash (`&upgrades=turret_mount,twin_turrets`, `&held=trail_of_light` start a
`?play` run holding them). The causeway's Hollow come (its encounter): Hollowlings and a Ravager by their models, crawling,
rearing over each bite while its ember line fills on the ground, flashing when the blade's teal arc or the burst hits them,
crumbling to ash with a violet wisp; a Ravager makes for the legs, winds up over a 6 m ember line and charges along it
(a Wayfarer in its way is charged); the screen's edge reddens when one bites the Wayfarer. `&crowd=60` sends sixty at once (`&pursuers=6` adds six Ravagers).
The skills (M1.A5, on screen M1.C2): the buttons show their cooldown rings and the Mark its 25 energy (dashed when a
mark would fail); a dash carries the Wayfarer 5 m, half seen (a fine dither), along a teal streak; the burst shows its ring; the Mark (tap,
drag to aim with a preview, click then click, E) lays a teal sigil, the colossus's ring fills on the ground, its fists glow,
and Groundbreaker lands with a flash, a shock ring, debris, a crater and a shake; a mark it cannot answer shows an ember
cross. The sweep raises dust along its strip. The HUD (M1.C3): health, the colossus's vitality, energy and three zone
icons that redden and crack, the route's progress, the encounter's line, the compass past the Wake, ember chevrons for
warnings off screen; pause (the button, Esc, P) offers Resume, Settings and Leave, which ends the journey as left; `?perf` shows the numbers.
The Wake and the way back (M2.C1): a faint teal ring of 14 m round the colossus brightens when the Wayfarer crosses it;
leaving it draws the route ahead as faint dashes for 4 s (always outside it in a quiet phase); the compass takes the
band's colour (exploring gold, far ember pulsing, lost ember thicker and faster); outside the Wake a recall button
stands above the skill buttons: held a second (thumb, mouse, or R) its ring fills, a tether runs to the colossus, and
the Wayfarer flies back to it along a streak in 0.6 s, the camera gliding with it, and lands in the Wake with a ring; then it rests 60 s (none beyond 70 m).
The sites (M2.C3): on `?play=broken_causeway` the Forgotten Shrine and the Ancient Workshop stand off the road, turned to it,
each under a tall gold column of light; coming near, a gold ring marks the reach and the shrine's stone lifts (the
workshop's door opens); in reach an Interact button (a star, F) shows beside the recall: held, its gold ring fills over the
channel (a hit restarts it), then a gold burst, the column sinks and a card names the site, what it gave and a line. The
workshop's relic parts and ashstone spin on the ground and drift in with trailing motes; a relic carried is held before the
Wayfarer's chest. The Hollow Stalker guarding the Ravine's hidden workshop lights its eyes when roused and crouches, then
leaps. The Ravine's Screamers (its siege, or a group from the dev panel) stand on three stilts 10 to 14 m off,
their throat sacs swelling before each spit; each spit flies as a violet ball with a trail onto an ember ring, a violet
chevron at the edge marking a Screamer off screen as it winds up; a scream warms the Hollow it hastens. At the Ravine's
rocks the colossus slams each strike while a bar under the HUD fills; a boulder falls at each blow.
In development a **Dev** button at the left edge opens the dev panel (M1.D2): god mode, show shapes, fill or empty core energy, a fall,
a group of any of the map's Hollow, a jump to any phase of its encounter, the Wayfarer set 50 or 75 m from the colossus, Arrive, Fill the Resonator, Fell every Hollow (the Maw's map won
without its fight), Beside a site (the Wayfarer set down within reach of any of the map's sites).

A profile's first journey teaches as it goes (M5.C5): one short line under the HUD with an arrow to the colossus, the
nearest Hollow, the Dash or Mark button, the mark's place, the Resonator, a site, Interact or Recall, each once and never
while an attack warns near; **Skip all** ends them; Settings → Your progress → **Show the lessons again** brings them back.

A production build (`pnpm -F @ww/client build`, then `preview` on 5531 + 10·slot) installs as an app where the browser
offers it (Chrome's own prompt, Safari's Add to Home Screen) and, once loaded, plays offline; a new version takes over at the
title, never mid-map (M5.D1). The dev server has no offline.

The reference phone for budgets is not chosen yet (M0.G1 names it).
